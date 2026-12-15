import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);

interface JSDOMInstance {
  window: Window &
    typeof globalThis & {
      eval: (code: string) => unknown;
    };
}

const { JSDOM } = require('jsdom') as {
  JSDOM: new (
    html: string,
    options?: {
      url?: string;
      runScripts?: 'dangerously' | 'outside-only';
    }
  ) => JSDOMInstance;
};

const ZONE_DOCS_ROOT = path.resolve(__dirname, '..', '..');
const RC_CAPTURES_DIR = path.resolve(ZONE_DOCS_ROOT, '..', 'RC');
const V7_BOOKMARKLET_PATH = path.join(ZONE_DOCS_ROOT, 'tools', 'omni_rc_v7_bookmarklet.txt');

const bookmarkletRaw = fs.readFileSync(V7_BOOKMARKLET_PATH, 'utf8').trim();
const decodedBookmarklet = decodeURIComponent(bookmarkletRaw.slice('javascript:'.length));

const activeDoms: JSDOMInstance[] = [];

afterEach(() => {
  while (activeDoms.length) {
    activeDoms.pop()?.window.close();
  }
});

function norm(s: string | null | undefined): string {
  return (s ?? '').replace(/\s+/g, ' ').trim();
}

function getSummaryRows(doc: Document): Array<{ section: string; label: string; val: string }> {
  const box = doc.getElementById('compact-summary');
  if (!box) return [];
  const rows: Array<{ section: string; label: string; val: string }> = [];
  for (const tbl of Array.from(box.querySelectorAll('table'))) {
    const section = norm(tbl.previousElementSibling?.textContent) || 'UNTITLED';
    for (const tr of Array.from(tbl.querySelectorAll('tr'))) {
      const tds = Array.from(tr.querySelectorAll('td'));
      for (let i = 0; i + 1 < tds.length; i += 2) {
        const label = norm(tds[i].textContent);
        const val = norm(tds[i + 1].textContent);
        if (label) rows.push({ section, label, val });
      }
    }
  }
  return rows;
}

async function injectAndCompact(
  html: string,
  url: string,
  setup?: (win: Window, doc: Document) => void
) {
  const dom = new JSDOM(html, { url, runScripts: 'outside-only' });
  activeDoms.push(dom);
  const win = dom.window;
  const doc = win.document;
  Object.defineProperty(win, 'print', { value: vi.fn(), configurable: true, writable: true });
  Object.defineProperty(win, 'alert', { value: vi.fn(), configurable: true, writable: true });
  setup?.(win, doc);

  // Execute decoded bookmarklet payload as single-line code (matching browser bookmarklet execution)
  win.eval(decodedBookmarklet.replace(/\r?\n/g, ' ').trim());

  const widget = doc.getElementById('omni-rc');
  const compactBtn = Array.from(widget?.querySelectorAll('div') ?? []).find(
    (d) => norm(d.textContent) === 'Compact Table'
  ) as HTMLElement | undefined;

  compactBtn?.click();

  const deadline = Date.now() + 1500;
  while (!doc.getElementById('compact-summary') && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 20));
  }

  return {
    win,
    doc,
    widget,
    compactBtn,
    box: doc.getElementById('compact-summary'),
    rows: getSummaryRows(doc),
    rcPill: norm(doc.getElementById('compact-summary')?.firstElementChild?.children[1]?.querySelector('span')?.textContent)
  };
}

describe('Omni RC v7 empirical regression probes', () => {
  it('MyMotor saved capture with pre-existing inert #omni-rc should re-initialize and extract summary on Compact Table click', async () => {
    const html = fs.readFileSync(
      path.join(RC_CAPTURES_DIR, 'RC Search – Check Vehicle Owner & Registration Details Online.html'),
      'utf8'
    );
    const { box, rcPill, rows } = await injectAndCompact(
      html,
      'https://www.mymotor.in/rc-details/AP07DG2927'
    );

    expect(box).not.toBeNull();
    expect(rcPill).toBe('RC: AP07DG2927');
    expect(rows.some((r) => /^owner name$/i.test(r.label) && /M R\*{4}h B\*\*u/i.test(r.val))).toBe(true);
  });

  it('MyMotor desktop extracts Registration Details (tabs[0]) even when a later tab is initially active', async () => {
    const html = `<!doctype html><html><head><title>RC Search</title></head><body>
      <div data-test-id="rc-details-page">
        <h2>Search Results for 24BH1234AB</h2>
        <div class="grid">
          <div><p>Manufacturer</p><p>Tata</p></div>
          <div><p>Make Model</p><p>Punch</p></div>
          <div><p>Owner</p><p>V K***r</p></div>
        </div>
        <div data-test-id="rc-results" class="overflow-hidden">
          <div>
            <button data-test-id="rc-results-tab-key_information">Registration Details</button>
            <button data-test-id="rc-results-tab-insurance_details">Insurance Details</button>
            <button data-test-id="rc-results-tab-permit_details">Permit Details</button>
          </div>
          <div id="pane">
            <div class="flex flex-col"><p>insurance valid upto</p><p>01-Jan-2027</p></div>
          </div>
        </div>
      </div>
    </body></html>`;

    const { box, rcPill, rows } = await injectAndCompact(
      html,
      'https://www.mymotor.in/rc-details/24BH1234AB',
      (_win, doc) => {
        const pane = doc.getElementById('pane')!;
        const tabMap: Record<string, string> = {
          'rc-results-tab-key_information':
            '<div class="flex flex-col"><p>owner name</p><p>V K***r</p></div><div class="flex flex-col"><p>registration date</p><p>02-Feb-2024</p></div>',
          'rc-results-tab-insurance_details':
            '<div class="flex flex-col"><p>insurance valid upto</p><p>01-Jan-2027</p></div>',
          'rc-results-tab-permit_details':
            '<div class="flex flex-col"><p>permit valid upto</p><p>01-Feb-2029</p></div>'
        };
        doc.querySelectorAll('[data-test-id^="rc-results-tab-"]').forEach((btn) => {
          btn.addEventListener('click', () => {
            pane.innerHTML = tabMap[btn.getAttribute('data-test-id') ?? ''] ?? '';
          });
        });
      }
    );

    expect(box).not.toBeNull();
    expect(rcPill).toBe('RC: 24BH1234AB');
    expect(rows.some((r) => /REGISTRATION DETAILS/i.test(r.section) && /^registration date$/i.test(r.label) && r.val === '02-Feb-2024')).toBe(true);
    expect(rows.some((r) => /INSURANCE DETAILS/i.test(r.section) && /^insurance valid upto$/i.test(r.label) && r.val === '01-Jan-2027')).toBe(true);
    expect(rows.some((r) => /PERMIT DETAILS/i.test(r.section) && /^permit valid upto$/i.test(r.label) && r.val === '01-Feb-2029')).toBe(true);
  });

  it('CARS24 preserves multi-leaf value containers without misaligning date as label', async () => {
    const html = `<!doctype html><html><head><title>CARS24</title></head><body>
      <div>
        <div>
          <img alt="india" /><span>IND</span><span>24 BH 1234 AB</span>
          <div><img alt="user" /><span>Verified</span><h4>M R****h</h4></div>
          <p>Second owner</p>
          <p>Registered on: 10 Jan 2024</p>
          <p>Registered RTO: PUNE MH12</p>
        </div>
        <div>
          <h4>Important dates</h4>
          <div class="Kbx7j">
            <div><p>Insurance expiry</p><div><p>12 Dec 2026</p><span>Active</span></div></div>
            <div><p>Fitness up to</p><h4>11 Jan 2039</h4></div>
            <div></div>
          </div>
        </div>
      </div>
    </body></html>`;

    const { box, rcPill, rows } = await injectAndCompact(
      html,
      'https://www.cars24.com/rto-details/'
    );

    expect(box).not.toBeNull();
    expect(rcPill).toBe('RC: 24BH1234AB');
    expect(rows.some((r) => /^owner name$/i.test(r.label) && /M R\*{4}h/i.test(r.val))).toBe(true);
    expect(rows.some((r) => /^insurance expiry$/i.test(r.label) && /12 Dec 2026/i.test(r.val))).toBe(true);
    expect(rows.some((r) => /^12 Dec 2026$/i.test(r.label))).toBe(false);
  });

  it('CarInfo / Vehicleinfo extracts all vehicle-details-card blocks when multiple cards exist on a page', async () => {
    const html = `<!doctype html><html><head><title>CarInfo</title></head><body>
      <h2 data-testid="title-header-title">24 BH 1234 AB</h2>
      <div data-testid="vehicle-details-card">
        <h3>Maruti Brezza</h3>
        <div class="flex justify-between"><span>Owner Name</span><span>R S***a</span></div>
      </div>
      <div data-testid="vehicle-details-card">
        <div class="flex justify-between"><span>Permit Valid Upto</span><span>31 Dec 2028</span></div>
      </div>
    </body></html>`;

    const { box, rcPill, rows } = await injectAndCompact(
      html,
      'https://www.carinfo.app/rc-details/24BH1234AB'
    );

    expect(box).not.toBeNull();
    expect(rcPill).toBe('RC: 24BH1234AB');
    expect(rows.some((r) => /^owner name$/i.test(r.label) && r.val === 'R S***a')).toBe(true);
    expect(rows.some((r) => /^permit valid upto$/i.test(r.label) && r.val === '31 Dec 2028')).toBe(true);
  });

  it('PB Wheels extracts split-span BH plate and Ownership tag inside a row wrapper', async () => {
    const html = `<!doctype html><html><head><title>PB Wheels</title></head><body>
      <div class="_vehiclePage_1">
        <div class="_carDetails_1">
          <h2>Creta</h2>
          <div class="_numberPlate_1"><span>IND</span><span>24</span><span>BH</span><span>1234</span><span>AB</span></div>
        </div>
        <div class="_accordionItem_1">
          <h4><button type="button">Ownership</button></h4>
          <ul>
            <li>
              <div class="_rowWrap_1">
                <div><div class="_headingAccord_1">Owner name</div><div class="_subHeadingAccord_1">S RAO</div></div>
                <div class="_tag_1">1st Owner</div>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </body></html>`;

    const { box, rcPill, rows } = await injectAndCompact(
      html,
      'https://carinfo.pbwheels.com/vahan'
    );

    expect(box).not.toBeNull();
    expect(rcPill).toBe('RC: 24BH1234AB');
    expect(rows.some((r) => /^owner name$/i.test(r.label) && r.val === 'S RAO')).toBe(true);
    expect(rows.some((r) => /^ownership$/i.test(r.label) && /1st Owner/i.test(r.val))).toBe(true);
  });
});
