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
const V7_SCRIPT_PATH = path.join(ZONE_DOCS_ROOT, 'tools', 'omni_rc_v7.js');
const V7_BOOKMARKLET_PATH = path.join(ZONE_DOCS_ROOT, 'tools', 'omni_rc_v7_bookmarklet.txt');
const TOOLS_WORKSPACE_PATH = path.join(ZONE_DOCS_ROOT, 'src', 'components', 'ToolsWorkspace.tsx');

const v7Source = fs.readFileSync(V7_SCRIPT_PATH, 'utf8');
const v7Bookmarklet = fs.readFileSync(V7_BOOKMARKLET_PATH, 'utf8');
const toolsWorkspaceSource = fs.readFileSync(TOOLS_WORKSPACE_PATH, 'utf8');

interface SummaryRow {
  label: string;
  val: string;
}

interface SummarySection {
  title: string;
  rows: SummaryRow[];
}

interface ParsedSummary {
  portalHeading: string;
  vehicleTitle: string;
  rcPill: string | null;
  savePngBtn: HTMLButtonElement | null;
  printBtn: HTMLButtonElement | null;
  sections: SummarySection[];
  flatRows: Array<{ section: string; label: string; val: string }>;
}

const activeDoms: JSDOMInstance[] = [];

afterEach(() => {
  while (activeDoms.length) {
    const dom = activeDoms.pop();
    dom?.window.close();
  }
});

function norm(s: string | null | undefined): string {
  return (s ?? '').replace(/\s+/g, ' ').trim();
}

function loadCaptureHtml(fileName: string): string {
  const fullPath = path.join(RC_CAPTURES_DIR, fileName);
  return fs.readFileSync(fullPath, 'utf8');
}

function createPortalDom(html: string, url: string) {
  const dom = new JSDOM(html, { url, runScripts: 'outside-only' });
  activeDoms.push(dom);
  const win = dom.window;
  const doc = win.document;

  // Saved browser HTML captures (e.g. MyMotor) may contain a serialized static #omni-rc widget;
  // clear any stale widget nodes before injecting the fresh bookmarklet script.
  doc.getElementById('omni-rc')?.remove();
  doc.getElementById('omni-rc-print')?.remove();
  doc.getElementById('compact-summary')?.remove();

  const printSpy = vi.fn();
  const alertSpy = vi.fn();
  Object.defineProperty(win, 'print', { value: printSpy, configurable: true, writable: true });
  Object.defineProperty(win, 'alert', { value: alertSpy, configurable: true, writable: true });

  win.eval(v7Source);

  const findWidgetButton = (text: string): HTMLElement | null => {
    const widget = doc.getElementById('omni-rc');
    if (!widget) return null;
    const divs = Array.from(widget.querySelectorAll('div'));
    return (divs.find((d) => norm(d.textContent) === text) as HTMLElement | undefined) ?? null;
  };

  const clickCompactAndWait = async (timeoutMs = 4000): Promise<ParsedSummary> => {
    const btn = findWidgetButton('Compact Table');
    expect(btn).not.toBeNull();
    btn!.click();

    const deadline = Date.now() + timeoutMs;
    while (!doc.getElementById('compact-summary') && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 20));
    }

    const summaryEl = doc.getElementById('compact-summary');
    expect(summaryEl).not.toBeNull();
    return parseSummary(doc);
  };

  return {
    dom,
    win,
    doc,
    printSpy,
    alertSpy,
    findWidgetButton,
    clickCompactAndWait
  };
}

function parseSummary(doc: Document): ParsedSummary {
  const box = doc.getElementById('compact-summary');
  if (!box) {
    throw new Error('#compact-summary not found');
  }
  const topBar = box.firstElementChild as HTMLElement;
  const left = topBar.children[0] as HTMLElement;
  const right = topBar.children[1] as HTMLElement;

  const portalHeading = norm(left.querySelector('div')?.textContent);
  const vehicleTitle = norm(left.querySelector('h3')?.textContent);

  const spans = Array.from(right.querySelectorAll('span'));
  const rcSpan = spans.find((s) => /^RC:/i.test(norm(s.textContent)));
  const rcPill = rcSpan ? norm(rcSpan.textContent) : null;

  const buttons = Array.from(right.querySelectorAll('button'));
  const savePngBtn = buttons.find((b) => norm(b.textContent) === 'Save PNG') ?? null;
  const printBtn = buttons.find((b) => norm(b.textContent) === 'Print') ?? null;

  const sections: SummarySection[] = [];
  const flatRows: Array<{ section: string; label: string; val: string }> = [];

  for (const tbl of Array.from(box.querySelectorAll('table'))) {
    const titleEl = tbl.previousElementSibling;
    const title = norm(titleEl?.textContent) || 'UNTITLED';
    const rows: SummaryRow[] = [];

    for (const tr of Array.from(tbl.querySelectorAll('tr'))) {
      const tds = Array.from(tr.querySelectorAll('td'));
      for (let i = 0; i + 1 < tds.length; i += 2) {
        const label = norm(tds[i].textContent);
        const val = norm(tds[i + 1].textContent);
        if (label) {
          rows.push({ label, val });
          flatRows.push({ section: title, label, val });
        }
      }
    }

    sections.push({ title, rows });
  }

  return {
    portalHeading,
    vehicleTitle,
    rcPill,
    savePngBtn,
    printBtn,
    sections,
    flatRows
  };
}

function expectRowMatch(
  summary: ParsedSummary,
  labelPattern: RegExp,
  valuePattern: RegExp,
  contextHint?: string
) {
  const matches = summary.flatRows.filter((r) => labelPattern.test(r.label));
  expect(
    matches.length,
    `Expected label matching ${labelPattern}${contextHint ? ` (${contextHint})` : ''}. Got labels: ${summary.flatRows
      .map((r) => `${r.label}=${r.val}`)
      .join(' | ')}`
  ).toBeGreaterThan(0);

  const valueMatched = matches.some((m) => valuePattern.test(m.val));
  expect(
    valueMatched,
    `Expected value matching ${valuePattern} for ${labelPattern}${
      contextHint ? ` (${contextHint})` : ''
    }, got: ${matches.map((m) => `${m.label}="${m.val}"`).join(', ')}`
  ).toBe(true);
}

describe('Omni RC v7 bookmarklet sync, syntax, and workspace references', () => {
  it('keeps tools/omni_rc_v7_bookmarklet.txt strictly in sync with tools/omni_rc_v7.js', () => {
    const expectedBookmarklet = 'javascript:' + encodeURIComponent(v7Source.trim());
    expect(v7Bookmarklet.trim()).toBe(expectedBookmarklet);
  });

  it('produces valid single-line JavaScript without // line comments', () => {
    const encoded = v7Bookmarklet.trim().replace(/^javascript:/, '');
    const decoded = decodeURIComponent(encoded);
    expect(() => new Function(decoded)).not.toThrow();

    const singleLine = decoded.replace(/\r?\n/g, ' ').trim();
    expect(() => new Function(singleLine)).not.toThrow();
    expect(() => new Function(`void (${singleLine.replace(/;\s*$/, '')})`)).not.toThrow();
  });

  it('syncs ToolsWorkspace.tsx with omni_rc_v7_bookmarklet.txt?raw, title, and Spinny /rto-details/ URL', () => {
    expect(toolsWorkspaceSource).toContain("omni_rc_v7_bookmarklet.txt?raw");
    expect(toolsWorkspaceSource).toContain("'RC Omni v7 (Recommended)'");
    expect(toolsWorkspaceSource).toContain('https://www.spinny.com/rto-details/');
    expect(toolsWorkspaceSource).not.toContain('https://www.spinny.com/rc-details/');
  });
});

describe('Real captured HTML fixtures (AP07DG2927)', () => {
  it('CarInfo capture extracts header controls, RC pill, owner, registration date, validities, and badge-only RC status', async () => {
    const html = loadCaptureHtml('CarInfo - RTO vehicle information _ Search Challan _ RC Search.html');
    const { doc, win, printSpy, clickCompactAndWait, findWidgetButton } = createPortalDom(
      html,
      'https://www.carinfo.app/rc-details/AP07DG2927'
    );

    const summary = await clickCompactAndWait();
    expect(summary.rcPill).toBe('RC: AP07DG2927');
    expect(summary.savePngBtn).not.toBeNull();
    expect(summary.printBtn).not.toBeNull();
    expect(summary.savePngBtn!.classList.contains('omni-no-print')).toBe(true);
    expect(summary.printBtn!.classList.contains('omni-no-print')).toBe(true);

    expectRowMatch(summary, /^owner'?s?\s*name$/i, /M R\*{4}h B\*\*u/i, 'CarInfo');
    expectRowMatch(summary, /^ownership$/i, /1st Owner/i, 'CarInfo');
    expectRowMatch(summary, /^registration date$/i, /25 May 2017/i, 'CarInfo');
    expectRowMatch(summary, /^fitness/i, /24 May 2032/i, 'CarInfo');
    expectRowMatch(summary, /^insurance/i, /09 August 2026/i, 'CarInfo');
    expectRowMatch(summary, /pollution|pucc/i, /-- --- ----/i, 'CarInfo');
    expectRowMatch(summary, /^rc status$/i, /ACTIVE/i, 'CarInfo');

    summary.printBtn!.click();
    expect(printSpy).toHaveBeenCalledTimes(1);

    const resetBtn = findWidgetButton('Reset Page');
    expect(resetBtn).not.toBeNull();
    resetBtn!.click();
    expect(doc.getElementById('compact-summary')).toBeNull();
    expect(doc.getElementById('omni-rc')).not.toBeNull();
    expect(win.document.body.children.length).toBeGreaterThan(1);
  });

  it('Vehicleinfo capture extracts header controls, RC pill, owner, registration date, validities, and RTO', async () => {
    const html = loadCaptureHtml('Vehicleinfo - RTO Vehicle Information, RC Details & E Challan Online.html');
    const { clickCompactAndWait } = createPortalDom(
      html,
      'https://www.vehicleinfo.app/rc-details/AP07DG2927'
    );

    const summary = await clickCompactAndWait();
    expect(summary.rcPill).toBe('RC: AP07DG2927');
    expect(summary.savePngBtn).not.toBeNull();
    expect(summary.printBtn).not.toBeNull();

    expectRowMatch(summary, /^owner'?s?\s*name$/i, /M R\*{4}h B\*\*u/i, 'Vehicleinfo');
    expectRowMatch(summary, /^rto$/i, /GUNTUR RTA/i, 'Vehicleinfo');
    expectRowMatch(summary, /^registration date$/i, /25 May 2017/i, 'Vehicleinfo');
    expectRowMatch(summary, /^fitness/i, /24 May 2032/i, 'Vehicleinfo');
    expectRowMatch(summary, /^insurance/i, /09 August 2026/i, 'Vehicleinfo');
    expectRowMatch(summary, /pollution|pucc/i, /-- --- ----/i, 'Vehicleinfo');
    expectRowMatch(summary, /^rc status$/i, /ACTIVE/i, 'Vehicleinfo');
  });

  it('Spinny capture extracts header controls, RC pill, owner, registration date, validities, tax, and Manufacturer/Model', async () => {
    const html = loadCaptureHtml('Check RC Status Online - Vehicle RC Details, Owner Details at Spinny.html');
    const { clickCompactAndWait } = createPortalDom(
      html,
      'https://www.spinny.com/rto-details/AP07DG2927'
    );

    const summary = await clickCompactAndWait();
    expect(summary.rcPill).toBe('RC: AP07DG2927');
    expect(summary.savePngBtn).not.toBeNull();
    expect(summary.printBtn).not.toBeNull();

    expectRowMatch(summary, /^owner name$/i, /M\*R\*m\*s\* \*a\*u/i, 'Spinny');
    expectRowMatch(summary, /^owner$/i, /1st Owner/i, 'Spinny');
    expectRowMatch(summary, /^registered on$/i, /25th May 2017/i, 'Spinny');
    expectRowMatch(summary, /^registered rto$/i, /Guntur Rta/i, 'Spinny');
    expectRowMatch(summary, /manufacturer/i, /Maruti Suzuki/i, 'Spinny');
    expectRowMatch(summary, /^insurance expiry$/i, /9th Aug 2027/i, 'Spinny');
    expectRowMatch(summary, /^fitness up to$/i, /24th May 2032/i, 'Spinny');
    expectRowMatch(summary, /^tax up to$/i, /24th May 2032/i, 'Spinny');
    expectRowMatch(summary, /^pollution up to$/i, /^NA$/i, 'Spinny');
    expectRowMatch(summary, /^rc status$/i, /Active/i, 'Spinny');
  });

  it('CARS24 capture extracts decoupled owner card, validities, tax, and ignores script MH01AB1234 & navbar user', async () => {
    const html = loadCaptureHtml('Check RTO Vehicle Registration Details Online _ Cars24.html');
    const { clickCompactAndWait } = createPortalDom(
      html,
      'https://www.cars24.com/rto-details/AP07DG2927'
    );

    const summary = await clickCompactAndWait();
    expect(summary.rcPill).toBe('RC: AP07DG2927');
    expect(summary.rcPill).not.toContain('MH01AB1234');
    expect(summary.savePngBtn).not.toBeNull();
    expect(summary.printBtn).not.toBeNull();

    expectRowMatch(summary, /^owner name$/i, /M\*R\*m\*s\* \*a\*u/i, 'Cars24');
    expectRowMatch(summary, /^ownership$/i, /First owner/i, 'Cars24');
    expectRowMatch(summary, /^registration date$/i, /25 May 2017/i, 'Cars24');
    expectRowMatch(summary, /^registered rto$/i, /GUNTUR RTA, ANDHRA PRADESH/i, 'Cars24');
    expectRowMatch(summary, /^insurance provider$/i, /Universal Sompo/i, 'Cars24');
    expectRowMatch(summary, /^insurance expiry$/i, /9 Aug 2026/i, 'Cars24');
    expectRowMatch(summary, /^fitness up to$/i, /24 May 2032/i, 'Cars24');
    expectRowMatch(summary, /^tax up to$/i, /24 May 2032/i, 'Cars24');
    expectRowMatch(summary, /^pollution upto$/i, /^NA$/i, 'Cars24');
    expectRowMatch(summary, /^rc status$/i, /ACTIVE/i, 'Cars24');

    const serialized = JSON.stringify(summary.flatRows);
    expect(serialized).not.toContain('Hello, Account');
    expect(serialized).not.toContain('MH01AB1234');
  });

  it('MyMotor capture detects portal via URL and DOM fingerprint fallback, extracts overview + registration without duplicates or Remind me', async () => {
    const html = loadCaptureHtml('RC Search – Check Vehicle Owner & Registration Details Online.html');

    for (const url of [
      'https://www.mymotor.in/rc-details/AP07DG2927',
      'https://saved.local/offline-capture.html'
    ]) {
      const { doc, clickCompactAndWait } = createPortalDom(html, url);
      const summary = await clickCompactAndWait();

      expect(summary.rcPill).toBe('RC: AP07DG2927');
      expect(summary.savePngBtn).not.toBeNull();
      expect(summary.printBtn).not.toBeNull();

      expectRowMatch(summary, /^owner name$/i, /M R\*{4}h B\*\*u/i, url);
      expectRowMatch(summary, /^ownership$/i, /First ownership/i, url);
      expectRowMatch(summary, /^registration date$/i, /25-May-2017/i, url);
      expectRowMatch(summary, /^rto$/i, /Guntur RTA, Andhra Pradesh/i, url);
      expectRowMatch(summary, /^rc status$/i, /Active/i, url);

      // No duplicate overview rows from desktop + mobile markup
      const overviewSection = summary.sections.find((s) => /overview/i.test(s.title));
      if (overviewSection) {
        const labels = overviewSection.rows.map((r) => r.label.toLowerCase());
        expect(new Set(labels).size).toBe(labels.length);
      }

      const fullSummaryText = norm(doc.getElementById('compact-summary')?.textContent);
      expect(fullSummaryText).not.toMatch(/remind me/i);
      expect(fullSummaryText).not.toMatch(/have you cleared your challans/i);
    }
  });
});

describe('Targeted synthetic & interactive JSDOM fixtures', () => {
  it('PB Wheels: handles single-open Radix accordions, sibling tags (1st Owner/Expired), rtoDetailsList, and Permit rows', async () => {
    const html = `<!doctype html><html><head><title>PB Wheels Vehicle Details</title></head><body>
      <div class="_vehiclePage_abc">
        <div class="_carDetails_abc">
          <h2>Maruti Suzuki Ertiga</h2>
          <div class="_numberPlate_abc"><span>AP07DG2927</span></div>
        </div>
        <div class="_accordionItem_1">
          <h4><button type="button">Ownership &amp; Registration</button></h4>
          <ul>
            <li>
              <div>
                <div class="_headingAccord_1">Owner name</div>
                <div class="_subHeadingAccord_1">M RAMESH BABU</div>
              </div>
              <div class="_tag_1">1st Owner</div>
            </li>
            <li>
              <div>
                <div class="_headingAccord_1">Registration number</div>
                <div class="_subHeadingAccord_1">AP07DG2927</div>
              </div>
            </li>
            <li>
              <div>
                <div class="_headingAccord_1">Registration date</div>
                <div class="_subHeadingAccord_1">25 May 2017</div>
              </div>
            </li>
          </ul>
        </div>
        <div class="_accordionItem_2">
          <h4><button type="button">Important dates</button></h4>
        </div>
        <div class="_accordionItem_3">
          <h4><button type="button">Permit details</button></h4>
        </div>
        <div class="_accordionItem_4">
          <h4><button type="button">Vehicle Essentials</button></h4>
        </div>
        <h3>RTO Details</h3>
        <ul class="_rtoDetailsList_1">
          <li><div><label>Registered RTO</label><p>GUNTUR RTA, AP</p></div></li>
        </ul>
      </div>
    </body></html>`;

    const { doc, clickCompactAndWait } = createPortalDom(
      html,
      'https://carinfo.pbwheels.com/vehicle-details/AP07DG2927'
    );

    const panels: Record<string, string> = {
      'Ownership & Registration': `<ul>
        <li><div><div class="_headingAccord_1">Owner name</div><div class="_subHeadingAccord_1">M RAMESH BABU</div></div><div class="_tag_1">1st Owner</div></li>
        <li><div><div class="_headingAccord_1">Registration number</div><div class="_subHeadingAccord_1">AP07DG2927</div></div></li>
        <li><div><div class="_headingAccord_1">Registration date</div><div class="_subHeadingAccord_1">25 May 2017</div></div></li>
      </ul>`,
      'Important dates': `<ul>
        <li><div><div class="_headingAccord_1">Fitness upto</div><div class="_subHeadingAccord_1">24 May 2032</div></div></li>
        <li><div><div class="_headingAccord_1">Insurance expiry</div><div class="_subHeadingAccord_1">09 Aug 2026</div></div><div class="_tag_1">Insurance Expired</div></li>
        <li><div><div class="_headingAccord_1">Pollution upto</div><div class="_subHeadingAccord_1">15 Nov 2025</div></div><div class="_tag_1">Pollution Expired</div></li>
        <li><div><div class="_headingAccord_1">Tax upto</div><div class="_subHeadingAccord_1">24 May 2032</div></div></li>
      </ul>`,
      'Permit details': `<ul>
        <li><div><div class="_headingAccord_1">Permit type</div><div class="_subHeadingAccord_1">National Permit</div></div></li>
        <li><div><div class="_headingAccord_1">Permit number</div><div class="_subHeadingAccord_1">NP/AP07/2024/1122</div></div></li>
        <li><div><div class="_headingAccord_1">Permit valid from</div><div class="_subHeadingAccord_1">01 Jan 2024</div></div></li>
        <li><div><div class="_headingAccord_1">Permit valid upto</div><div class="_subHeadingAccord_1">31 Dec 2028</div></div></li>
        <li><div><div class="_headingAccord_1">National permit valid upto</div><div class="_subHeadingAccord_1">31 Dec 2028</div></div></li>
      </ul>`
    };

    // Simulate Radix single-open accordion: opening one unmounts li elements from all others
    const accItems = Array.from(doc.querySelectorAll('[class*="accordionItem"]'));
    for (const item of accItems) {
      const btn = item.querySelector('button');
      const title = norm(btn?.textContent);
      btn?.addEventListener('click', () => {
        for (const other of accItems) {
          other.querySelectorAll('ul').forEach((ul) => ul.remove());
        }
        if (panels[title]) {
          item.insertAdjacentHTML('beforeend', panels[title]);
        }
      });
    }

    const summary = await clickCompactAndWait();
    expect(summary.rcPill).toBe('RC: AP07DG2927');
    expect(summary.savePngBtn).not.toBeNull();
    expect(summary.printBtn).not.toBeNull();

    // Critical alignment check: Owner name must NOT become "1st Owner"
    expectRowMatch(summary, /^owner name$/i, /^M RAMESH BABU$/i, 'PB Wheels');
    expectRowMatch(summary, /^ownership$/i, /^1st Owner$/i, 'PB Wheels');
    expectRowMatch(summary, /^registration date$/i, /^25 May 2017$/i, 'PB Wheels');
    expectRowMatch(summary, /^fitness upto$/i, /^24 May 2032$/i, 'PB Wheels');
    expectRowMatch(summary, /^insurance expiry$/i, /09 Aug 2026.*Insurance Expired/i, 'PB Wheels');
    expectRowMatch(summary, /^pollution upto$/i, /15 Nov 2025.*Pollution Expired/i, 'PB Wheels');
    expectRowMatch(summary, /^tax upto$/i, /^24 May 2032$/i, 'PB Wheels');
    expectRowMatch(summary, /^permit type$/i, /^National Permit$/i, 'PB Wheels');
    expectRowMatch(summary, /^permit number$/i, /^NP\/AP07\/2024\/1122$/i, 'PB Wheels');
    expectRowMatch(summary, /^permit valid from$/i, /^01 Jan 2024$/i, 'PB Wheels');
    expectRowMatch(summary, /^permit valid upto$/i, /^31 Dec 2028$/i, 'PB Wheels');
    expectRowMatch(summary, /^national permit valid upto$/i, /^31 Dec 2028$/i, 'PB Wheels');
    expectRowMatch(summary, /^registered rto$/i, /^GUNTUR RTA, AP$/i, 'PB Wheels');
  });

  it('MyMotor interactive desktop tabs & Remind me button stripping + challan skip', async () => {
    const html = `<!doctype html><html><head><title>RC Search – Check Vehicle Owner &amp; Registration Details Online</title></head><body>
      <div data-test-id="rc-details-page">
        <h2>Search Results for TS09UA1234</h2>
        <div class="grid">
          <div><p>Manufacturer</p><p>Toyota</p></div>
          <div><p>Make Model</p><p>Innova Crysta</p></div>
          <div><p>Owner</p><p>R K***r</p></div>
          <div><p>Ownership</p><p>1st Owner</p></div>
        </div>
        <div class="md:hidden">
          <div><p>Manufacturer</p><p>Toyota</p></div>
          <div><p>Make Model</p><p>Innova Crysta</p></div>
          <div><p>Owner</p><p>R K***r</p></div>
        </div>
        <div data-test-id="rc-results" class="overflow-hidden rounded-xl border">
          <div>
            <button type="button" data-test-id="rc-results-tab-key_information">Registration Details</button>
            <button type="button" data-test-id="rc-results-tab-insurance_details">Insurance Details</button>
            <button type="button" data-test-id="rc-results-tab-puc_details">PUCC Details</button>
            <button type="button" data-test-id="rc-results-tab-permit_details">Permit Details</button>
            <button type="button" data-test-id="rc-results-tab-challan_details">Challan Details</button>
          </div>
          <div id="mymotor-pane"></div>
        </div>
      </div>
    </body></html>`;

    const tabContents: Record<string, string> = {
      'rc-results-tab-key_information': `
        <div class="flex flex-col"><p>owner name</p><p>R K***r</p></div>
        <div class="flex flex-col"><p>registration date</p><p>12-Mar-2021</p></div>
        <div class="flex flex-col"><p>fitness valid upto</p><div><p>11-Mar-2036</p><button data-test-id="remind-me-fit">Remind me</button></div></div>
        <div class="flex flex-col"><p>tax valid upto</p><p>31-Mar-2026</p></div>
      `,
      'rc-results-tab-insurance_details': `
        <div class="flex flex-col"><p>insurance company</p><p>HDFC ERGO</p></div>
        <div class="flex flex-col"><p>insurance valid upto</p><div><p>18-Sep-2026</p><button data-test-id="remind-me-ins">Remind me</button></div></div>
      `,
      'rc-results-tab-puc_details': `
        <div class="flex flex-col"><p>pucc valid upto</p><div><p>20-Oct-2026</p><button data-test-id="remind-me-puc">Remind me</button></div></div>
      `,
      'rc-results-tab-permit_details': `
        <div class="flex flex-col"><p>permit type</p><p>All India Tourist Permit</p></div>
        <div class="flex flex-col"><p>permit number</p><p>TS09/AITP/8899</p></div>
        <div class="flex flex-col"><p>permit valid from</p><p>01-Apr-2024</p></div>
        <div class="flex flex-col"><p>permit valid upto</p><div><p>31-Mar-2029</p><button data-test-id="remind-me-perm">Remind me</button></div></div>
        <div class="flex flex-col"><p>national permit valid upto</p><p>31-Mar-2029</p></div>
      `,
      'rc-results-tab-challan_details': `<div><p>Have you cleared your challans?</p></div>`
    };

    const { doc, clickCompactAndWait } = createPortalDom(
      html,
      'https://www.mymotor.in/rc-details/TS09UA1234'
    );

    const pane = doc.getElementById('mymotor-pane')!;
    pane.innerHTML = tabContents['rc-results-tab-key_information'];

    doc.querySelectorAll('[data-test-id^="rc-results-tab-"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-test-id') || '';
        pane.innerHTML = tabContents[id] || '';
      });
    });

    const summary = await clickCompactAndWait();
    expect(summary.rcPill).toBe('RC: TS09UA1234');
    expect(summary.vehicleTitle).toMatch(/Toyota.*Innova Crysta/i);

    expectRowMatch(summary, /^owner name$/i, /^R K\*\*\*r$/i, 'MyMotor desktop');
    expectRowMatch(summary, /^registration date$/i, /^12-Mar-2021$/i, 'MyMotor desktop');
    expectRowMatch(summary, /^fitness valid upto$/i, /^11-Mar-2036$/i, 'MyMotor desktop');
    expectRowMatch(summary, /^tax valid upto$/i, /^31-Mar-2026$/i, 'MyMotor desktop');
    expectRowMatch(summary, /^insurance valid upto$/i, /^18-Sep-2026$/i, 'MyMotor desktop');
    expectRowMatch(summary, /^pucc valid upto$/i, /^20-Oct-2026$/i, 'MyMotor desktop');
    expectRowMatch(summary, /^permit type$/i, /^All India Tourist Permit$/i, 'MyMotor desktop');
    expectRowMatch(summary, /^permit number$/i, /^TS09\/AITP\/8899$/i, 'MyMotor desktop');
    expectRowMatch(summary, /^permit valid from$/i, /^01-Apr-2024$/i, 'MyMotor desktop');
    expectRowMatch(summary, /^permit valid upto$/i, /^31-Mar-2029$/i, 'MyMotor desktop');
    expectRowMatch(summary, /^national permit valid upto$/i, /^31-Mar-2029$/i, 'MyMotor desktop');

    const fullText = norm(doc.getElementById('compact-summary')?.textContent);
    expect(fullText).not.toMatch(/remind me/i);
    expect(fullText).not.toMatch(/have you cleared your challans/i);
  });

  it('MyMotor mobile accordion expansion works when desktop rc-results is display:none', async () => {
    const html = `<!doctype html><html><head><title>MyMotor RC</title></head><body>
      <div data-test-id="rc-details-page">
        <div class="font-barlow">TS 09 UA 1234</div>
        <div data-test-id="rc-results" style="display: none;"></div>
        <div data-test-id="rc-results-mobile">
          <div>
            <button type="button" data-test-id="rc-results-mobile-tab-key_information"><p>Registration Details</p></button>
            <div>
              <div class="flex flex-col"><p>owner name</p><p>A S***h</p></div>
              <div class="flex flex-col"><p>registration date</p><p>05-Jan-2022</p></div>
            </div>
          </div>
          <div>
            <button type="button" data-test-id="rc-results-mobile-tab-insurance_details"><p>Insurance Details</p></button>
          </div>
          <div>
            <button type="button" data-test-id="rc-results-mobile-tab-permit_details"><p>Permit Details</p></button>
          </div>
          <div>
            <button type="button" data-test-id="rc-results-mobile-tab-challan_details"><p>Challan Details</p></button>
          </div>
        </div>
      </div>
    </body></html>`;

    const mobilePanels: Record<string, string> = {
      'rc-results-mobile-tab-insurance_details': `<div>
        <div class="flex flex-col"><p>insurance valid upto</p><div><p>04-Jan-2027</p><button data-test-id="remind-me-mob">Remind me</button></div></div>
      </div>`,
      'rc-results-mobile-tab-permit_details': `<div>
        <div class="flex flex-col"><p>permit type</p><p>Contract Carriage</p></div>
        <div class="flex flex-col"><p>permit valid upto</p><p>04-Jan-2029</p></div>
      </div>`,
      'rc-results-mobile-tab-challan_details': `<div><p>Have you cleared your challans?</p></div>`
    };

    const { doc, clickCompactAndWait } = createPortalDom(
      html,
      'https://www.mymotor.in/rc-details/TS09UA1234'
    );

    doc.querySelectorAll('[data-test-id^="rc-results-mobile-tab-"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-test-id') || '';
        if (!btn.nextElementSibling && mobilePanels[id]) {
          btn.insertAdjacentHTML('afterend', mobilePanels[id]);
        }
      });
    });

    const summary = await clickCompactAndWait();
    expect(summary.rcPill).toBe('RC: TS09UA1234');
    expectRowMatch(summary, /^owner name$/i, /^A S\*\*\*h$/i, 'MyMotor mobile');
    expectRowMatch(summary, /^registration date$/i, /^05-Jan-2022$/i, 'MyMotor mobile');
    expectRowMatch(summary, /^insurance valid upto$/i, /^04-Jan-2027$/i, 'MyMotor mobile');
    expectRowMatch(summary, /^permit type$/i, /^Contract Carriage$/i, 'MyMotor mobile');
    expectRowMatch(summary, /^permit valid upto$/i, /^04-Jan-2029$/i, 'MyMotor mobile');
    expect(norm(doc.getElementById('compact-summary')?.textContent)).not.toMatch(/remind me/i);
  });

  it('extracts Permit dates across CARS24, CarInfo/Vehicleinfo, and Spinny DOM structures', async () => {
    // 1. CARS24 Permit card
    const cars24Html = `<!doctype html><html><head><title>CARS24 RTO</title></head><body>
      <div>
        <div>
          <img alt="india" /><span>TS 09 UA 1234</span>
          <div><img alt="user" /><h4>S K***r</h4></div>
          <p>First owner</p>
          <p>Registered on: 10 Feb 2020</p>
          <p>Registered RTO: KHAIRATABAD RTA</p>
        </div>
        <div>
          <h4>Permit Details</h4>
          <div class="Kbx7j">
            <div><p>Permit Type</p><h4>National Permit</h4></div>
            <div><p>Permit Number</p><div><p>TS09/NP/2024/55</p></div><div></div></div>
            <div><p>Permit Valid From</p><h4>10 Feb 2024</h4></div>
            <div><p>Permit Valid Upto</p><h4>09 Feb 2029</h4></div>
            <div><p>National Permit Valid Upto</p><h4>09 Feb 2029</h4></div>
          </div>
        </div>
      </div>
    </body></html>`;
    const c24 = createPortalDom(cars24Html, 'https://www.cars24.com/rto-details/TS09UA1234');
    const c24Summary = await c24.clickCompactAndWait();
    expect(c24Summary.rcPill).toBe('RC: TS09UA1234');
    expectRowMatch(c24Summary, /^permit type$/i, /^National Permit$/i, 'CARS24 permit');
    expectRowMatch(c24Summary, /^permit number$/i, /^TS09\/NP\/2024\/55$/i, 'CARS24 permit');
    expectRowMatch(c24Summary, /^permit valid from$/i, /^10 Feb 2024$/i, 'CARS24 permit');
    expectRowMatch(c24Summary, /^permit valid upto$/i, /^09 Feb 2029$/i, 'CARS24 permit');
    expectRowMatch(c24Summary, /^national permit valid upto$/i, /^09 Feb 2029$/i, 'CARS24 permit');

    // 2. CarInfo / Vehicleinfo Permit tile
    const carInfoHtml = `<!doctype html><html><head><title>CarInfo</title></head><body>
      <h2 data-testid="title-header-title">TS09UA1234</h2>
      <h2 data-testid="main-title">Dzire Tour</h2>
      <div data-testid="expandable-info-tile-container">
        <div data-testid="expandable-info-tile-header-title">Permit details</div>
        <div class="max-h-0 opacity-0">
          <div data-testid="expandable-info-tile-item-0">
            <span data-testid="expandable-info-tile-item-title-0">Permit Type</span>
            <span data-testid="expandable-info-tile-item-subtitle-0">State Permit</span>
          </div>
          <div data-testid="expandable-info-tile-item-1">
            <span data-testid="expandable-info-tile-item-title-1">Permit Number</span>
            <span data-testid="expandable-info-tile-item-subtitle-1">TS/SP/7788</span>
          </div>
          <div data-testid="expandable-info-tile-item-2">
            <span data-testid="expandable-info-tile-item-title-2">Permit Valid From</span>
            <span data-testid="expandable-info-tile-item-subtitle-2">01 Jan 2023</span>
          </div>
          <div data-testid="expandable-info-tile-item-3">
            <span data-testid="expandable-info-tile-item-title-3">Permit Valid Upto</span>
            <span data-testid="expandable-info-tile-item-subtitle-3">31 Dec 2027</span>
          </div>
          <div data-testid="expandable-info-tile-item-4">
            <span data-testid="expandable-info-tile-item-title-4">National Permit Valid Upto</span>
            <span data-testid="expandable-info-tile-item-subtitle-4">31 Dec 2028</span>
          </div>
        </div>
      </div>
    </body></html>`;
    const ci = createPortalDom(carInfoHtml, 'https://www.carinfo.app/rc-details/TS09UA1234');
    const ciSummary = await ci.clickCompactAndWait();
    expect(ciSummary.rcPill).toBe('RC: TS09UA1234');
    expectRowMatch(ciSummary, /^permit type$/i, /^State Permit$/i, 'CarInfo permit');
    expectRowMatch(ciSummary, /^permit number$/i, /^TS\/SP\/7788$/i, 'CarInfo permit');
    expectRowMatch(ciSummary, /^permit valid from$/i, /^01 Jan 2023$/i, 'CarInfo permit');
    expectRowMatch(ciSummary, /^permit valid upto$/i, /^31 Dec 2027$/i, 'CarInfo permit');
    expectRowMatch(ciSummary, /^national permit valid upto$/i, /^31 Dec 2028$/i, 'CarInfo permit');

    // 3. Spinny Permit InfoCard
    const spinnyHtml = `<!doctype html><html><head><title>Spinny RC</title></head><body>
      <div class="VehicleDetailsData__rtoDetailsInnerContainer_1">
        <div class="NumberPlate__container_1"><p>ts09ua1234</p></div>
        <div data-id="car-model">Maruti Dzire</div>
        <section class="InfoCard__infoCardContainer_1">
          <h2>PERMIT DETAILS</h2>
          <table>
            <tr><td class="InfoCard__label_1">Permit Type</td><td class="InfoCard__value_1">All India Tourist</td></tr>
            <tr><td class="InfoCard__label_1">Permit Number</td><td class="InfoCard__value_1">AITP/9012</td></tr>
            <tr><td class="InfoCard__label_1">Permit Valid From</td><td class="InfoCard__value_1">15 Mar 2024</td></tr>
            <tr><td class="InfoCard__label_1">Permit Valid Upto</td><td class="InfoCard__value_1">14 Mar 2029</td></tr>
            <tr><td class="InfoCard__label_1">National Permit Valid Upto</td><td class="InfoCard__value_1">14 Mar 2029</td></tr>
          </table>
        </section>
      </div>
    </body></html>`;
    const sp = createPortalDom(spinnyHtml, 'https://www.spinny.com/rto-details/TS09UA1234');
    const spSummary = await sp.clickCompactAndWait();
    expect(spSummary.rcPill).toBe('RC: TS09UA1234');
    expectRowMatch(spSummary, /^permit type$/i, /^All India Tourist$/i, 'Spinny permit');
    expectRowMatch(spSummary, /^permit number$/i, /^AITP\/9012$/i, 'Spinny permit');
    expectRowMatch(spSummary, /^permit valid from$/i, /^15 Mar 2024$/i, 'Spinny permit');
    expectRowMatch(spSummary, /^permit valid upto$/i, /^14 Mar 2029$/i, 'Spinny permit');
    expectRowMatch(spSummary, /^national permit valid upto$/i, /^14 Mar 2029$/i, 'Spinny permit');
  });

  it('CarInfo / Vehicleinfo: extracts vehicle-details-card, badge-only RC status, subtitle+badge, collapsed tiles, and widgetHeader fallback', async () => {
    const html = `<!doctype html><html><head><title>CarInfo RC</title></head><body>
      <h2 data-testid="title-header-title">KA01AB1234</h2>
      <div data-testid="vehicle-details-card">
        <h3>Hyundai Creta</h3>
        <div class="flex w-full items-center justify-between"><span>Owner Name</span><span>K M***n</span></div>
        <div class="flex w-full items-center justify-between"><span>Registration Date</span><span>14 Jul 2021</span></div>
      </div>
      <div>
        <div class="widgetHeader"><h3>Validity &amp; Status</h3></div>
        <div data-testid="expandable-info-tile-container">
          <div class="max-h-0 opacity-0">
            <div data-testid="expandable-info-tile-item-0">
              <span data-testid="expandable-info-tile-item-title-0">RC status</span>
              <span data-testid="expandable-info-tile-item-badge-0">ACTIVE</span>
            </div>
            <div data-testid="expandable-info-tile-item-1">
              <span data-testid="expandable-info-tile-item-title-1">Insurance validity</span>
              <span data-testid="expandable-info-tile-item-subtitle-1">09 August 2026</span>
              <span data-testid="expandable-info-tile-item-badge-1">Active</span>
              <button data-testid="expandable-info-tile-item-cta-1">Renew now</button>
            </div>
          </div>
        </div>
      </div>
    </body></html>`;

    const { clickCompactAndWait } = createPortalDom(
      html,
      'https://www.carinfo.app/rc-details/KA01AB1234'
    );
    const summary = await clickCompactAndWait();

    expect(summary.rcPill).toBe('RC: KA01AB1234');
    expectRowMatch(summary, /^owner name$/i, /^K M\*\*\*n$/i, 'vehicle-details-card');
    expectRowMatch(summary, /^registration date$/i, /^14 Jul 2021$/i, 'vehicle-details-card');
    expectRowMatch(summary, /^rc status$/i, /^ACTIVE$/i, 'badge-only');
    expectRowMatch(summary, /^insurance validity$/i, /09 August 2026.*Active/i, 'subtitle+badge');
    expect(summary.sections.some((s) => /VALIDITY & STATUS/i.test(s.title))).toBe(true);
    expect(JSON.stringify(summary.flatRows)).not.toContain('Renew now');
  });

  it('Spinny: uses Manufacturer / Model subheading, plate fallback, and Save PNG download pipeline', async () => {
    const html = `<!doctype html><html><head><title>Spinny RC</title></head><body>
      <div class="VehicleDetailsData__rtoDetailsInnerContainer_1">
        <div data-id="car-model">Hyundai i20</div>
        <div class="VehicleDetailsData__carType_1">Hatchback</div>
        <section class="InfoCard__infoCardContainer_1">
          <h2>VEHICLE DETAILS</h2>
          <p class="InfoCard__subHeading_1">Hyundai</p>
          <table>
            <tr><td class="InfoCard__label_1">Fuel type</td><td class="InfoCard__value_1">Petrol</td></tr>
          </table>
        </section>
      </div>
    </body></html>`;

    const { win, doc, clickCompactAndWait } = createPortalDom(
      html,
      'https://www.spinny.com/rto-details/?filterObject=%7B%22regno%22%3A%22KA05MN9988%22%7D'
    );

    const summary = await clickCompactAndWait();
    expect(summary.rcPill).toBe('RC: KA05MN9988');
    expectRowMatch(summary, /manufacturer\s*\/\s*model/i, /^Hyundai$/i, 'Spinny subheading');
    expectRowMatch(summary, /^fuel type$/i, /^Petrol$/i, 'Spinny');

    // Verify Save PNG builds SVG and downloads RC_KA05MN9988.png cleanly
    const mockCtx = {
      scale: vi.fn(),
      fillStyle: '',
      fillRect: vi.fn(),
      drawImage: vi.fn()
    };
    const origCreateElement = doc.createElement.bind(doc);
    let downloadedName = '';
    vi.spyOn(doc, 'createElement').mockImplementation((tagName: string) => {
      const el = origCreateElement(tagName);
      if (tagName.toLowerCase() === 'canvas') {
        (el as unknown as HTMLCanvasElement).getContext = vi.fn(() => mockCtx) as unknown as HTMLCanvasElement['getContext'];
        (el as unknown as HTMLCanvasElement).toDataURL = vi.fn(() => 'data:image/png;base64,AAAA');
      }
      if (tagName.toLowerCase() === 'a') {
        el.click = vi.fn(() => {
          downloadedName = (el as HTMLAnchorElement).download;
        });
      }
      return el;
    });

    class MockImage {
      onload: (() => void) | null = null;
      set src(_val: string) {
        this.onload?.();
      }
    }
    Object.defineProperty(win, 'Image', { value: MockImage, configurable: true, writable: true });

    summary.savePngBtn!.click();
    expect(downloadedName).toBe('RC_KA05MN9988.png');
    expect(mockCtx.drawImage).toHaveBeenCalledTimes(1);
  });

  it('guards Compact Table against rapid double-click async re-entrancy', async () => {
    const html = `<!doctype html><html><head><title>PB Wheels</title></head><body>
      <div class="_vehiclePage_1">
        <div class="_carDetails_1">
          <h2>Swift</h2>
          <div class="_numberPlate_1"><span>DL01CA1111</span></div>
        </div>
        <div class="_accordionItem_1">
          <h4><button type="button">Registration</button></h4>
        </div>
      </div>
    </body></html>`;

    const { doc, findWidgetButton } = createPortalDom(
      html,
      'https://carinfo.pbwheels.com/vehicle-details/DL01CA1111'
    );

    let mountCount = 0;
    const item = doc.querySelector('[class*="accordionItem"]')!;
    item.querySelector('button')!.addEventListener('click', () => {
      mountCount += 1;
      setTimeout(() => {
        if (!item.querySelector('ul')) {
          item.insertAdjacentHTML(
            'beforeend',
            '<ul><li><div><div class="_headingAccord_1">Owner name</div><div class="_subHeadingAccord_1">R VERMA</div></div></li></ul>'
          );
        }
      }, 40);
    });

    const btn = findWidgetButton('Compact Table')!;
    btn.click();
    btn.click(); // immediate second click while first async extraction is in flight

    const deadline = Date.now() + 3000;
    while (!doc.getElementById('compact-summary') && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 20));
    }
    await new Promise((r) => setTimeout(r, 80));

    expect(mountCount).toBe(1);
    expect(doc.querySelectorAll('#compact-summary').length).toBe(1);
    expect(norm(btn.textContent)).toBe('Compact Table');
    const summary = parseSummary(doc);
    expect(summary.rcPill).toBe('RC: DL01CA1111');
    expectRowMatch(summary, /^owner name$/i, /^R VERMA$/i, 're-entrancy');
  });

  it('preserves existing Vahan Permit .ui-panel extraction without regression', async () => {
    const html = `<!doctype html><html><head><title>Vahan Online Permit</title></head><body>
      <form id="permitForm">
        <h1 class="header-main">National Permit</h1>
        <input type="text" value="Service For Vehicle No : AP07DG2927" />
        <div class="ui-panel">
          <div class="ui-panel-title">Permit Details</div>
          <div class="ui-grid-col-4">
            <label class="ui-outputlabel-label">Owner Name</label>
            <input type="text" value="M RAMESH BABU" />
          </div>
          <div class="ui-grid-col-4">
            <label class="ui-outputlabel-label">Permit Valid Upto</label>
            <input type="text" value="31-Dec-2028" />
          </div>
        </div>
      </form>
    </body></html>`;

    const { clickCompactAndWait } = createPortalDom(
      html,
      'https://vahan.parivahan.gov.in/onlinepermit/vahan/permit.xhtml'
    );
    const summary = await clickCompactAndWait();
    expect(summary.rcPill).toBe('RC: AP07DG2927');
    expectRowMatch(summary, /^owner name$/i, /^M RAMESH BABU$/i, 'Vahan');
    expectRowMatch(summary, /^permit valid upto$/i, /^31-Dec-2028$/i, 'Vahan');
  });
});
