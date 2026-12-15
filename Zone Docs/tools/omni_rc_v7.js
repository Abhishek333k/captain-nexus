(() => {
  const existing = document.getElementById('omni-rc');
  const existingTbl =
    document.getElementById('omni-rc-tbl') ||
    (existing && Array.from(existing.querySelectorAll('div')).find((d) => typeof d.onclick === 'function'));
  if (existing && existingTbl && typeof existingTbl.onclick === 'function') return;
  if (existing) existing.remove();
  const existingPrint = document.getElementById('omni-rc-print');
  if (existingPrint) existingPrint.remove();

  const txt = (el) => {
    if (!el) return '';
    const raw = typeof el.innerText === 'string' && el.innerText.length ? el.innerText : el.textContent;
    return (raw || '').replace(/\s+/g, ' ').trim();
  };

  const txtLines = (el) => {
    if (!el) return [];
    const raw = typeof el.innerText === 'string' && el.innerText.length ? el.innerText : el.textContent;
    return (raw || '')
      .split('\n')
      .map((s) => s.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
  };

  const rcRx = /^(?:[A-Z]{2}\s*-?\s*[0-9]{1,2}\s*-?\s*[A-Z]{0,3}\s*-?\s*[0-9]{3,4}|[0-9]{2}\s*-?\s*BH\s*-?\s*[0-9]{4}\s*-?\s*[A-Z]{1,2})$/i;
  const rcFindRx = /\b([A-Z]{2}\s*-?\s*[0-9]{1,2}\s*-?\s*[A-Z]{0,3}\s*-?\s*[0-9]{3,4}|[0-9]{2}\s*-?\s*BH\s*-?\s*[0-9]{4}\s*-?\s*[A-Z]{1,2})\b/i;
  const cleanPlate = (s) => {
    const c = (s || '').toUpperCase().replace(/[\s-]+/g, '');
    return c.startsWith('IND') && rcRx.test(c.slice(3)) ? c.slice(3) : c;
  };
  const isRc = (s) => rcRx.test((s || '').trim());

  const h = location.hostname.toLowerCase();
  const t = document.title.toLowerCase();
  let site = h.includes('parivahan')
    ? 'vahan'
    : h.includes('pbwheels') || t.includes('pb wheels')
    ? 'pbwheels'
    : h.includes('vahango') || t.includes('vahango')
    ? 'vahango'
    : h.includes('cars24') || t.includes('cars24')
    ? 'cars24'
    : h.includes('mymotor') || t.includes('mymotor')
    ? 'mymotor'
    : h.includes('spinny') || t.includes('spinny')
    ? 'spinny'
    : h.includes('vehicleinfo') || t.includes('vehicleinfo')
    ? 'vehicleinfo'
    : h.includes('carinfo') || t.includes('carinfo')
    ? 'carinfo'
    : 'generic';

  if (site === 'generic') {
    if (document.querySelector('[data-test-id="rc-results"],[data-test-id="rc-results-mobile"],[data-test-id="rc-details-page"]')) {
      site = 'mymotor';
    } else if (document.querySelector('section[class*="InfoCard__infoCardContainer"],[class*="VehicleDetailsData__rtoDetailsInnerContainer"]')) {
      site = 'spinny';
    } else if (document.querySelector('[class*="vehiclePage"],[class*="accordionItem"] [class*="headingAccord"]')) {
      site = 'pbwheels';
    } else if (document.querySelector('[data-testid="expandable-info-tile-container"],[data-testid="vehicle-details-card"]')) {
      site = 'carinfo';
    } else if (
      document.querySelector('img[alt="india"]') &&
      Array.from(document.querySelectorAll('p,span,div')).some((el) => el.children.length === 0 && /^Registered\s*on\s*:/i.test(txt(el)))
    ) {
      site = 'cars24';
    }
  }

  const names = {
    vahan: 'Vahan Permit',
    pbwheels: 'PB Wheels',
    vahango: 'VahanGo',
    cars24: 'CARS24 RTO',
    mymotor: 'MyMotor',
    spinny: 'Spinny RC',
    vehicleinfo: 'Vehicleinfo',
    carinfo: 'CarInfo',
    generic: 'Omni RC'
  };

  const mk = (tag, css, label) => {
    const e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (label !== undefined) e.textContent = label;
    return e;
  };

  if (!document.getElementById('omni-rc-print')) {
    const st = document.createElement('style');
    st.id = 'omni-rc-print';
    st.textContent = '@media print{#omni-rc,.omni-no-print{display:none!important}}';
    document.head.appendChild(st);
  }

  const b = mk(
    'div',
    'all:initial;position:fixed;bottom:15px;right:15px;z-index:999999;background:#fff;border:2px solid #0056b3;border-radius:10px;padding:12px;box-shadow:0 6px 18px rgba(0,0,0,0.28);font-family:Arial,sans-serif;width:260px;box-sizing:border-box;'
  );
  b.id = 'omni-rc';

  const hdr = mk('div', 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;');
  hdr.append(mk('strong', 'font-size:13px;color:#0056b3;font-family:Arial,sans-serif;', `Omni RC v7 - ${names[site]}`));
  const cls = mk('span', 'cursor:pointer;color:#666;font-size:16px;font-weight:bold;padding:0 4px;font-family:Arial,sans-serif;', '✕');
  cls.onclick = () => b.remove();
  hdr.append(cls);
  b.append(hdr);

  let qRc;
  let qCh;
  let hiddenNodes = [];
  let isBusy = false;

  if (site === 'vahan') {
    const inCss =
      'all:unset;display:block;width:100%;box-sizing:border-box;padding:7px 8px;margin-bottom:8px;border:1px solid #ccc;border-radius:4px;text-transform:uppercase;font-size:13px;background:#fff;color:#000;font-family:Arial,sans-serif;';
    qRc = mk('input', inCss);
    qRc.placeholder = 'Paste RC Number';
    qCh = mk('input', inCss);
    qCh.placeholder = 'Last 5 Chassis Digits';
    qCh.maxLength = 5;

    const r1 = mk('div', 'display:flex;gap:6px;margin-bottom:6px;');
    const bFill = mk(
      'div',
      'flex:2;box-sizing:border-box;padding:8px 6px;background:#0056b3;color:#fff;border-radius:4px;font-weight:bold;cursor:pointer;font-size:12px;text-align:center;user-select:none;',
      'Fill & Captcha'
    );
    const bClr = mk(
      'div',
      'flex:1;box-sizing:border-box;padding:8px 6px;background:#dc3545;color:#fff;border-radius:4px;font-weight:bold;cursor:pointer;font-size:12px;text-align:center;user-select:none;',
      'Clear'
    );

    bFill.onclick = () => {
      const rc = qRc.value.trim().toUpperCase();
      const ch = qCh.value.trim().toUpperCase();
      const rIn = document.getElementById('regn_no');
      const cIn = document.getElementById('chasis_no');
      const cap = document.getElementById('vhn_cap:CaptchaID');
      if (!rIn || !cIn) return alert('Not on login screen! Click Next Vehicle first.');
      if (rc) {
        rIn.value = rc;
        rIn.dispatchEvent(new Event('change', { bubbles: true }));
      }
      setTimeout(() => {
        if (ch) {
          cIn.value = ch;
          cIn.dispatchEvent(new Event('change', { bubbles: true }));
        }
        if (cap) cap.focus();
      }, 300);
    };

    bClr.onclick = () => {
      qRc.value = '';
      qCh.value = '';
      ['regn_no', 'chasis_no', 'vhn_cap:CaptchaID'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      const ref = document.querySelector('[id^="vhn_cap:"][onclick*="ref_captcha"]');
      if (ref) ref.click();
      qRc.focus();
    };

    r1.append(bFill, bClr);
    b.append(qRc, qCh, r1);
  }

  const r2 = mk('div', 'display:flex;gap:6px;');
  const bTbl = mk(
    'div',
    'flex:1;box-sizing:border-box;padding:8px 6px;background:#198754;color:#fff;border-radius:4px;font-weight:bold;cursor:pointer;font-size:12px;text-align:center;user-select:none;',
    'Compact Table'
  );
  bTbl.id = 'omni-rc-tbl';
  const bNxt = mk(
    'div',
    'flex:1;box-sizing:border-box;padding:8px 6px;background:#6c757d;color:#fff;border-radius:4px;font-weight:bold;cursor:pointer;font-size:12px;text-align:center;user-select:none;',
    site === 'vahan' ? 'Next Vehicle' : 'Reset Page'
  );

  const restorePage = () => {
    const old = document.getElementById('compact-summary');
    if (old) old.remove();
    hiddenNodes.forEach((x) => {
      x.el.style.display = x.disp;
    });
    hiddenNodes = [];
    bTbl.textContent = 'Compact Table';
  };

  bNxt.onclick = async () => {
    if (site === 'vahan') {
      try {
        localStorage.clear();
        sessionStorage.clear();
      } catch {}
      document.cookie.split(';').forEach((c) => {
        const n = c.split('=')[0].trim();
        document.cookie = `${n}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`;
        document.cookie = `${n}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/onlinepermit`;
        document.cookie = `${n}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/onlinepermit/vahan`;
      });
      if (window.indexedDB && indexedDB.databases) {
        try {
          const dbs = await indexedDB.databases();
          dbs.forEach((db) => indexedDB.deleteDatabase(db.name));
        } catch {}
      }
      window.location.assign('https://vahan.parivahan.gov.in/onlinepermit/vahan/loginpage.xhtml');
    } else if (hiddenNodes.length) {
      restorePage();
    } else {
      location.reload();
    }
  };

  r2.append(bTbl, bNxt);
  b.append(r2);
  document.body.appendChild(b);
  if (qRc) qRc.focus();

  const skipTags = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG']);
  const blockTags = new Set([
    'DIV', 'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'TR', 'TD', 'TH',
    'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'ASIDE', 'MAIN', 'NAV',
    'UL', 'OL', 'DL', 'DT', 'DD', 'TABLE', 'FORM', 'LABEL', 'BR', 'HR'
  ]);

  const getBodyLines = (root = document.body) => {
    if (!root) return [];
    const lines = [];
    let buf = '';
    const flushBuf = () => {
      const s = buf.replace(/\s+/g, ' ').trim();
      if (s) lines.push(s);
      buf = '';
    };
    const walk = (node) => {
      if (!node) return;
      if (node.nodeType === 3) {
        buf += ' ' + (node.nodeValue || '');
        return;
      }
      if (node.nodeType !== 1) return;
      if (skipTags.has(node.tagName)) return;
      if (node.id === 'omni-rc' || node.id === 'omni-rc-print' || node.id === 'compact-summary') return;
      const isBlock = blockTags.has(node.tagName);
      if (isBlock) flushBuf();
      for (let i = 0; i < node.childNodes.length; i++) walk(node.childNodes[i]);
      if (isBlock) flushBuf();
    };
    walk(root);
    flushBuf();
    return lines;
  };

  const promoRx = /insurance.*(ad|quote|buy|renew|offer|plan)|check\s*e?-?challan|check\s*and\s*pay|curated\s*for\s*you|avoid\s*any\s*penalties|download\s*app|buy\s*insurance|renew\s*plans?|view\s*plans?|add\s*to\s*garage|have\s*you\s*cleared|vehicle\s*essentials|looking\s*to\s*buy\s*this\s*car/i;
  const isPromo = (s) => promoRx.test((s || '').trim());

  const pushRow = (rows, seen, label, val) => {
    const lbl = (label || '').replace(/\s+/g, ' ').replace(/:$/, '').trim();
    const v = (val || '').replace(/\s+/g, ' ').trim() || '-';
    if (!lbl || isPromo(lbl)) return;
    const key = `${lbl.toLowerCase()}|${v.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    rows.push({ label: lbl, val: v });
  };

  const render = (target, vName, vSub, rcNum, sections) => {
    restorePage();
    const rawRc = rcNum && rcNum !== 'N/A' ? cleanPlate(rcNum) : '';
    const cleanRc = rawRc && rawRc !== 'N/A' ? rawRc : '';
    const pageTitle = document.title.trim() || names[site];
    const srcUrl = (location.origin && location.origin !== 'null' ? location.origin : '') + location.pathname;
    const ts = new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

    const box = mk(
      'div',
      'font-family:Arial,sans-serif;max-width:820px;margin:15px auto 90px auto;background:#fff;border:1px solid #ccc;padding:16px;box-shadow:0 2px 8px rgba(0,0,0,0.12);border-radius:8px;color:#222;'
    );
    box.id = 'compact-summary';

    const top = mk(
      'div',
      'display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0056b3;padding-bottom:10px;margin-bottom:12px;gap:8px;flex-wrap:wrap;'
    );
    const left = mk('div');
    left.append(
      mk('div', 'font-size:11px;color:#555;text-transform:uppercase;font-weight:bold;', `${names[site]} Summary${vSub ? ` (${vSub})` : ''}`),
      mk('h3', 'margin:2px 0 0 0;font-size:17px;color:#111;', vName)
    );
    top.append(left);

    const right = mk('div', 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;');
    if (cleanRc) {
      right.append(
        mk('span', 'background:#0056b3;color:#fff;padding:5px 10px;border-radius:4px;font-size:13px;font-weight:bold;letter-spacing:0.5px;', `RC: ${cleanRc}`)
      );
    }
    const btnPng = mk(
      'button',
      'padding:5px 10px;background:#7c3aed;color:#fff;border:none;border-radius:4px;font-size:11px;font-weight:bold;cursor:pointer;',
      'Save PNG'
    );
    btnPng.className = 'omni-no-print';
    btnPng.onclick = () => {
      const clone = box.cloneNode(true);
      clone.querySelectorAll('.omni-no-print').forEach((el) => el.remove());
      clone.style.margin = '0';
      const w = Math.max(box.offsetWidth || 820, 320);
      const hBox = Math.max(box.offsetHeight || 400, 200);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${hBox}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml">${clone.outerHTML}</div></foreignObject></svg>`;
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = w * 2;
        canvas.height = hBox * 2;
        const ctx = canvas.getContext('2d');
        ctx.scale(2, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, hBox);
        ctx.drawImage(img, 0, 0);
        const a = document.createElement('a');
        a.download = `RC_${cleanRc || 'SUMMARY'}.png`;
        a.href = canvas.toDataURL('image/png');
        a.click();
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    };

    const btnPrint = mk(
      'button',
      'padding:5px 10px;background:#0f766e;color:#fff;border:none;border-radius:4px;font-size:11px;font-weight:bold;cursor:pointer;',
      'Print'
    );
    btnPrint.className = 'omni-no-print';
    btnPrint.onclick = () => window.print();
    right.append(btnPng, btnPrint);
    top.append(right);
    box.append(top);

    sections.forEach((sec) => {
      if (!sec.rows || !sec.rows.length) return;
      box.append(
        mk('div', 'font-weight:bold;font-size:13px;background:#f0f4f8;padding:6px 10px;margin-top:10px;border:1px solid #d0d7de;border-bottom:none;border-radius:4px 4px 0 0;', sec.title)
      );
      const tbl = mk('table', 'width:100%;border-collapse:collapse;font-size:12px;margin-bottom:8px;table-layout:fixed;');
      const tb = mk('tbody');

      for (let i = 0; i < sec.rows.length; i += 2) {
        const a = sec.rows[i];
        const c = sec.rows[i + 1];
        const tr = mk('tr');
        tr.append(
          mk('td', 'border:1px solid #ddd;padding:6px 8px;font-weight:bold;background:#fafafa;width:22%;word-wrap:break-word;', a.label),
          mk('td', 'border:1px solid #ddd;padding:6px 8px;width:28%;word-wrap:break-word;', a.val),
          mk('td', 'border:1px solid #ddd;padding:6px 8px;font-weight:bold;background:#fafafa;width:22%;word-wrap:break-word;', c ? c.label : ''),
          mk('td', 'border:1px solid #ddd;padding:6px 8px;width:28%;word-wrap:break-word;', c ? c.val : '')
        );
        tb.append(tr);
      }
      tbl.append(tb);
      box.append(tbl);
    });

    const ft = mk(
      'div',
      'margin-top:12px;padding-top:8px;border-top:1px dashed #ccc;font-size:10px;color:#555;font-family:monospace;display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px;'
    );
    ft.append(mk('span', '', `Source: ${pageTitle} (${srcUrl})`), mk('span', '', `Captured: ${ts}`));
    box.append(ft);

    Array.from(target.children).forEach((ch) => {
      if (ch !== b && ch.id !== 'omni-rc-print' && !skipTags.has(ch.tagName) && ch.tagName !== 'LINK') {
        hiddenNodes.push({ el: ch, disp: ch.style.display });
        ch.style.display = 'none';
      }
    });
    target.insertBefore(box, target.firstChild);
    bTbl.textContent = 'Compact Table';
  };

  const knownSections = new Set([
    'owner details',
    'ownership details',
    'vehicle details',
    'documentation',
    'under the hood',
    'important dates',
    'other info',
    'other information',
    'rto details',
    'registration details',
    'insurance details',
    'pucc details',
    'puc details',
    'fitness details',
    'tax details',
    'permit details',
    'permits',
    'permit'
  ]);

  const knownLabels = new Set([
    "owner's name",
    'owner name',
    'owner',
    'ownership',
    'registration number',
    'registration date',
    'registered on',
    'registered rto',
    'registration authority',
    'rto',
    'rto code',
    'rc state code',
    'rc rto code',
    'rc reg no',
    'rc expiry',
    'rc expiry date',
    'manufacturer',
    'make model',
    'make & model',
    'model',
    'variant',
    'class',
    'vehicle class',
    'fuel type',
    'colour',
    'color',
    'emission norm',
    'emission norms',
    'seating capacity',
    'rc status',
    'financier',
    'financier name',
    'financer',
    'engine number',
    'engine no.',
    'engine no',
    'chassis number',
    'chassis no.',
    'chassis no',
    'insurance provider',
    'insurer',
    'policy number',
    'insurance expiry',
    'insurance valid upto',
    'insurance valid up to',
    'insurance validity',
    'hypothecation',
    'rto noc issued',
    'manufactured in',
    'manufactured on',
    'cubic capacity',
    'number of cylinders',
    'vehicle age',
    'fitness upto',
    'fitness up to',
    'fitness valid upto',
    'tax upto',
    'tax up to',
    'tax valid upto',
    'road tax',
    'pucc upto',
    'pucc up to',
    'pucc valid upto',
    'pucc no',
    'pollution upto',
    'pollution up to',
    'pollution validity (pucc)',
    'puc expiry',
    'puc expiry date',
    'unloaded weight (kg)',
    'permit type',
    'permit number',
    'permit no.',
    'permit no',
    'permit valid from',
    'permit valid upto',
    'permit valid up to',
    'permit upto',
    'permit expiry',
    'permit issue date',
    'permit status',
    'permit category',
    'permit authority',
    'national permit valid upto',
    'national permit upto'
  ]);

  const parseLinesFallback = (lines) => {
    const sections = [];
    let cur = null;
    let buf = [];

    const flush = () => {
      if (!cur) return;
      const rows = [];
      const seenRow = new Set();
      for (let i = 0; i < buf.length; ) {
        const lbl = buf[i];
        const next = buf[i + 1];
        if (next && knownLabels.has(next.toLowerCase())) {
          pushRow(rows, seenRow, lbl, '-');
          i += 1;
        } else {
          const val = next || '-';
          if (!(val === '-' && !knownLabels.has(lbl.toLowerCase()))) {
            pushRow(rows, seenRow, lbl, val);
          }
          i += 2;
        }
      }
      if (rows.length) sections.push({ title: cur.title, rows });
      buf = [];
    };

    for (const line of lines) {
      const low = line.toLowerCase();
      if (/check\s*e?-?challan|check\s*and\s*pay|curated\s*for\s*you|avoid\s*any\s*penalties|download\s*app|buy\s*insurance|challan\s*details|everything\s*your\s*vehicle\s*needs|^in\s*one\s*app$/i.test(low)) {
        continue;
      }
      if (knownSections.has(low)) {
        flush();
        cur = { title: line.toUpperCase() };
        continue;
      }
      if (low === 'alerts' || /insurance.*(ad|quote|buy|renew|offer|plan)/i.test(low)) {
        flush();
        cur = null;
        continue;
      }
      if (low === 'top features' || low === 'add to garage' || low === 'navigation') {
        flush();
        cur = null;
        break;
      }
      if (!cur) continue;
      buf.push(line);
    }
    flush();
    return sections;
  };

  bTbl.onclick = async () => {
    if (isBusy || document.getElementById('compact-summary')) return;
    isBusy = true;

    try {
      const bodyLines = getBodyLines(document.body);

      if (site === 'vahan') {
        const panels = Array.from(document.querySelectorAll('.ui-panel')).filter((p) => !p.querySelector('.ui-panel'));
        if (!panels.length) return alert('Details panel not found!');
        const target = document.getElementById('permitForm') || panels[0].closest('form') || panels[0].parentElement;
        const vBan = document.querySelector('input[value*="Vehicle No"]');
        const tM = bodyLines.join('\n').match(/Service\s+For\s+Vehicle\s+No\s*:\s*([A-Z0-9]+)/i);
        const bRc = vBan ? vBan.value.split(':').pop().trim().toUpperCase() : tM ? tM[1].toUpperCase() : '';
        const rcNum = bRc || (qRc ? qRc.value.trim().toUpperCase() : '');
        const vSub = txt(document.querySelector('h1.header-main'));
        const sections = [];

        panels.forEach((p) => {
          const title = txt(p.querySelector('.ui-panel-title')) || 'Details';
          if (/insurance/i.test(title)) return;
          const cols = p.querySelectorAll('.ui-grid-col-4,.ui-grid-col-3,.ui-grid-col-6');
          const rows = [];
          cols.forEach((c) => {
            const lbl = txt(c.querySelector('.ui-outputlabel-label,label'));
            const inp = c.querySelector('input[type="text"],textarea');
            const sel = c.querySelector('.ui-selectonemenu-label');
            let val = inp ? inp.value : txt(sel);
            if (val.startsWith('Select ')) val = '-';
            if (lbl && (inp || sel)) rows.push({ label: lbl, val: val || '-' });
          });
          if (rows.length) sections.push({ title, rows });
        });

        render(target, 'Vehicle & Permit Details', vSub, rcNum, sections);
      } else if (site === 'pbwheels') {
        bTbl.textContent = 'Reading...';
        const root = document.querySelector('[class*="vehiclePage"]') || document.body;
        const vName = txt(root.querySelector('[class*="carDetails"] h2')) || 'Vehicle Details';
        const plateSpans = Array.from(root.querySelectorAll('[class*="numberPlate"] span')).map((s) => cleanPlate(txt(s)));
        const plateContainers = Array.from(root.querySelectorAll('[class*="numberPlate"]')).map((el) => cleanPlate(txt(el)));
        const plate = [...plateSpans, ...plateContainers].filter((x) => isRc(x));
        let rcNum = plate[0] || '';

        const getRows = (el) => {
          const rows = [];
          const seenRow = new Set();
          el.querySelectorAll('li').forEach((li) => {
            const headEl = li.querySelector('[class*="headingAccord"]');
            const subEl = li.querySelector('[class*="subHeadingAccord"]');
            if (headEl) {
              const lbl = txt(headEl);
              let val = txt(subEl) || '-';
              const tagParts = [];
              let cur = headEl.parentElement;
              while (cur) {
                Array.from(cur.children).forEach((ch) => {
                  if (ch === headEl || ch === subEl || ch.tagName === 'BUTTON') return;
                  if (ch.contains(headEl) || (subEl && ch.contains(subEl))) return;
                  const tVal = txt(ch);
                  if (tVal && !/^(remind\s*me|edit|check)$/i.test(tVal)) tagParts.push(tVal);
                });
                if (cur === li) break;
                cur = cur.parentElement;
              }
              const tag = tagParts.join(' ').trim();
              if (/^owner\s*name$/i.test(lbl) && /owner/i.test(tag)) {
                pushRow(rows, seenRow, lbl, val);
                pushRow(rows, seenRow, 'Ownership', tag);
                return;
              }
              if (tag && val !== '-' && !val.toLowerCase().includes(tag.toLowerCase())) {
                val = `${val} (${tag})`;
              } else if (tag && val === '-') {
                val = tag;
              }
              pushRow(rows, seenRow, lbl, val);
              return;
            }

            const lblEl = li.querySelector('label');
            const pEl = li.querySelector('p');
            if (lblEl && pEl) {
              pushRow(rows, seenRow, txt(lblEl), txt(pEl) || '-');
              return;
            }

            const holder = li.children.length === 1 && li.children[0].children.length >= 2 ? li.children[0] : li;
            const kids = Array.from(holder.children).map((c) => txt(c)).filter(Boolean);
            if (kids.length >= 2) {
              pushRow(rows, seenRow, kids[0], kids.slice(1).join(' '));
              return;
            }

            const tx = txtLines(li);
            if (tx.length >= 2) {
              pushRow(rows, seenRow, tx[0], tx.slice(1).join(' '));
            }
          });
          return rows;
        };

        const sections = [];
        const seen = new Set();
        for (const item of root.querySelectorAll('[class*="accordionItem"]')) {
          const st = txt(item.querySelector('h4,button')) || 'Details';
          if (/insurance.*(ad|quote|buy|renew|offer|plan)|vehicle essentials/i.test(st)) continue;
          if (!item.querySelector('li')) {
            const btn = item.querySelector('button');
            if (btn) {
              btn.click();
              for (let w = 0; w < 15; w++) {
                if (item.querySelector('li')) break;
                await new Promise((r) => setTimeout(r, 30));
              }
            }
          }
          const rows = getRows(item);
          if (rows.length && !seen.has(st.toLowerCase())) {
            seen.add(st.toLowerCase());
            sections.push({ title: st, rows });
          }
        }

        root.querySelectorAll('ul').forEach((ul) => {
          if (ul.closest('[class*="accordionItem"]') || ul.closest('[class*="insurance"]')) return;
          const rows = getRows(ul);
          if (rows.length) {
            let prev = ul.previousElementSibling;
            while (prev && !/^H[2-4]$/.test(prev.tagName)) prev = prev.previousElementSibling;
            const title = prev ? txt(prev) : 'RTO Details';
            if (!seen.has(title.toLowerCase()) && !/insurance.*(ad|quote|buy|renew|offer|plan)|vehicle essentials/i.test(title)) {
              seen.add(title.toLowerCase());
              sections.push({ title, rows });
            }
          }
        });

        if (!rcNum) {
          for (const s of sections) {
            const f = s.rows.find((r) => /registration\s*number/i.test(r.label));
            if (f && f.val && f.val !== '-') {
              const cand = cleanPlate(f.val);
              if (isRc(cand)) rcNum = cand;
            }
          }
        }
        if (!rcNum) {
          const m = getBodyLines(root).map(cleanPlate).find((l) => isRc(l));
          if (m) rcNum = m;
        }
        render(root, vName, '', rcNum || 'N/A', sections);
      } else if (site === 'cars24') {
        const outsideNav = (el) => el && !el.closest('header,nav,script,style,noscript,#omni-rc');
        const indiaImg = Array.from(document.querySelectorAll('img[alt="india"]')).find(outsideNav);
        let rcNum = indiaImg && indiaImg.parentElement ? cleanPlate(txt(indiaImg.parentElement)) : '';
        if (!isRc(rcNum)) rcNum = '';

        const leafEls = Array.from(document.querySelectorAll('p,span,div,h1,h2,h3,h4,h5,h6')).filter(
          (el) => el.children.length === 0 && outsideNav(el)
        );
        const regOnEl = leafEls.find((el) => /^Registered\s*on\s*:/i.test(txt(el)));
        const regRtoEl = leafEls.find((el) => /^Registered\s*RTO\s*:/i.test(txt(el)));
        const regDate = regOnEl ? txt(regOnEl).replace(/^Registered\s*on\s*:\s*/i, '').trim() : '';
        const regRto = regRtoEl ? txt(regRtoEl).replace(/^Registered\s*RTO\s*:\s*/i, '').trim() : '';

        const ownershipRx = /^(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\d+(?:st|nd|rd|th))\s*owner$/i;
        let ownerCard = null;
        let probe = regOnEl || regRtoEl || indiaImg;
        for (let i = 0; i < 6 && probe && probe !== document.body; i++) {
          if (probe.closest('header,nav')) break;
          const hasUser = Array.from(probe.querySelectorAll('img[alt="user"]')).some(outsideNav);
          const hasOwnTxt = Array.from(probe.querySelectorAll('p,span,h4,div')).some(
            (el) => el.children.length === 0 && ownershipRx.test(txt(el))
          );
          if (hasUser || hasOwnTxt) {
            ownerCard = probe;
            break;
          }
          probe = probe.parentElement;
        }
        if (!ownerCard) {
          const uImg = Array.from(document.querySelectorAll('img[alt="user"]')).find((im) => {
            if (!outsideNav(im)) return false;
            let p = im.parentElement;
            for (let k = 0; k < 4 && p && p !== document.body; k++) {
              if (p.querySelector('img[alt="india"],img[alt="model"]')) return true;
              p = p.parentElement;
            }
            return false;
          });
          if (uImg) ownerCard = uImg.parentElement && uImg.parentElement.parentElement ? uImg.parentElement.parentElement : uImg.parentElement;
        }

        let ownerName = '';
        let ownership = '';
        let vName = '';
        if (ownerCard) {
          const uImg = Array.from(ownerCard.querySelectorAll('img[alt="user"]')).find(outsideNav);
          if (uImg && uImg.parentElement) {
            const nameEl =
              uImg.parentElement.querySelector('h4,h3,h2') ||
              Array.from(uImg.parentElement.querySelectorAll('p,span')).find((el) => {
                const s = txt(el);
                return s && !/^(verified|hello,?\s*account)$/i.test(s);
              });
            const cand = txt(nameEl || uImg.parentElement);
            if (cand && !/^(verified|hello,?\s*account)$/i.test(cand)) ownerName = cand;
          }
          const ownEl = Array.from(ownerCard.querySelectorAll('p,span,h4,div')).find(
            (el) => el.children.length === 0 && ownershipRx.test(txt(el))
          );
          if (ownEl) ownership = txt(ownEl);

          const modelBlock = regOnEl && regOnEl.parentElement ? regOnEl.parentElement : ownerCard;
          const titleParts = [];
          Array.from(modelBlock.querySelectorAll('h1,h2,h3,p')).forEach((el) => {
            if (el.children.length > 0) return;
            const s = txt(el);
            if (!s || s === ownerName || s === ownership || /^Registered\s*(on|RTO)\s*:/i.test(s) || isRc(cleanPlate(s))) return;
            titleParts.push(s);
          });
          if (titleParts.length) vName = titleParts.slice(0, 2).join(' ');
        }

        const sections = [];
        const ownerRows = [];
        const seenOwner = new Set();
        if (ownerName) pushRow(ownerRows, seenOwner, 'Owner Name', ownerName);
        if (ownership) pushRow(ownerRows, seenOwner, 'Ownership', ownership);
        if (regDate) pushRow(ownerRows, seenOwner, 'Registration Date', regDate);
        if (regRto) pushRow(ownerRows, seenOwner, 'Registered RTO', regRto);
        if (ownerRows.length) sections.push({ title: 'OWNER DETAILS', rows: ownerRows });

        const cardHeadingRx = /^(vehicle details|documentation|important dates|other info|permit(\s*(details?|info|information))?|registration details?)$/i;
        const headings = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"]')).filter(
          (el) => outsideNav(el) && cardHeadingRx.test(txt(el))
        );

        const seenSec = new Set();
        headings.forEach((hEl) => {
          const title = txt(hEl).toUpperCase();
          const card = hEl.parentElement;
          if (!card || seenSec.has(title)) return;
          const rows = [];
          const seenRow = new Set();

          if (title === 'VEHICLE DETAILS' && !vName) {
            const sumP = Array.from(card.querySelectorAll('p')).find(
              (p) => p.children.length === 0 && p.parentElement && p.parentElement.querySelector('h4,div') && txt(p).length > 3
            );
            if (sumP && sumP.nextElementSibling && sumP.nextElementSibling.querySelector('h4')) {
              vName = txt(sumP);
            }
          }

          const consumed = new Set();
          card.querySelectorAll('div').forEach((el) => {
            if (consumed.has(el) || el.contains(hEl) || el.children.length < 2) return;
            const c0 = el.children[0];
            const c1 = el.children[1];
            if (!c0 || !c1) return;
            if (!/^(P|LABEL)$/.test(c0.tagName) || c0.children.length > 0) return;
            const lbl = txt(c0);
            if (!lbl) return;

            let val = '';
            if (/^(H[1-6]|P|SPAN)$/.test(c1.tagName) && c1.children.length === 0) {
              val = txt(c1);
            } else if (c1.tagName === 'DIV') {
              if (
                c1.querySelector('h4,h3,h2,label') ||
                Array.from(c1.querySelectorAll('div')).some((d) => d.children.length >= 2 || d.querySelector('p,span'))
              ) {
                return;
              }
              const clone = c1.cloneNode(true);
              clone.querySelectorAll('button').forEach((btn) => btn.remove());
              const parts = Array.from(clone.querySelectorAll('p,span,h5,h6'))
                .filter((x) => x.children.length === 0)
                .map((x) => txt(x))
                .filter(Boolean);
              if (parts.length > 1) {
                val = `${parts[0]} (${parts.slice(1).join(' ')})`;
              } else {
                val = txt(clone);
              }
              if (val) {
                consumed.add(c1);
                c1.querySelectorAll('div').forEach((d) => consumed.add(d));
              }
            } else {
              return;
            }
            if (!val) return;
            pushRow(rows, seenRow, lbl, val);
          });

          if (rows.length) {
            seenSec.add(title);
            sections.push({ title, rows });
          }
        });

        if (!rcNum) {
          const uMatch = location.href.match(rcFindRx);
          if (uMatch && isRc(cleanPlate(uMatch[1]))) rcNum = cleanPlate(uMatch[1]);
        }
        if (!rcNum) {
          const lMatch = bodyLines.map(cleanPlate).find((l) => isRc(l));
          if (lMatch) rcNum = lMatch;
        }
        if (sections.length <= (ownerRows.length ? 1 : 0)) {
          const fb = parseLinesFallback(bodyLines);
          fb.forEach((s) => {
            if (!seenSec.has(s.title)) sections.push(s);
          });
        }
        render(document.body, vName || 'Vehicle Details', '', rcNum || 'N/A', sections);
      } else if (site === 'spinny') {
        const root =
          document.querySelector('[class*="VehicleDetailsData__rtoDetailsInnerContainer"]') ||
          document.querySelector('main') ||
          document.body;
        const rcEl = root.querySelector('[class*="NumberPlate__container"] p');
        let rcNum = cleanPlate(txt(rcEl));
        if (!isRc(rcNum)) rcNum = '';
        if (!rcNum) {
          const uMatch = decodeURIComponent(location.href).match(rcFindRx);
          if (uMatch && isRc(cleanPlate(uMatch[1]))) rcNum = cleanPlate(uMatch[1]);
        }
        if (!rcNum) {
          const lMatch = getBodyLines(root).map(cleanPlate).find((l) => isRc(l));
          if (lMatch) rcNum = lMatch;
        }

        const vName = txt(root.querySelector('[data-id="car-model"],[class*="carModel"]')) || 'Vehicle Details';
        const vSub = txt(root.querySelector('[class*="carType"]'));

        const sections = [];
        let lastSection = null;
        const topLabels = {
          'OWNER DETAILS': 'Owner Name',
          'VEHICLE DETAILS': 'Manufacturer / Model',
          'DOCUMENTATION': 'Insurer'
        };

        root.querySelectorAll('section[class*="InfoCard__infoCardContainer"]').forEach((sec) => {
          const h2 = txt(sec.querySelector('h2')).toUpperCase();
          const sub = txt(sec.querySelector('[class*="InfoCard__subHeading"]'));
          const rows = [];
          const seenRow = new Set();

          if (sub) {
            pushRow(rows, seenRow, (h2 && topLabels[h2]) || 'Highlight', sub);
          }

          sec.querySelectorAll('tr').forEach((tr) => {
            const lbl = txt(tr.querySelector('td[class*="InfoCard__label"]'));
            const val = txt(tr.querySelector('td[class*="InfoCard__value"]'));
            if (lbl) pushRow(rows, seenRow, lbl, val || '-');
          });

          if (h2) {
            lastSection = { title: h2, rows };
            sections.push(lastSection);
          } else if (lastSection && rows.length) {
            const existing = new Set(lastSection.rows.map((r) => `${r.label.toLowerCase()}|${r.val.toLowerCase()}`));
            rows.forEach((r) => pushRow(lastSection.rows, existing, r.label, r.val));
          }
        });

        if (!sections.length) return alert('Spinny details not found!');
        render(root, vName, vSub, rcNum || 'N/A', sections);
      } else if (site === 'mymotor') {
        const fmtLbl = (s) => {
          const clean = (s || '').replace(/\s+/g, ' ').replace(/:$/, '').trim();
          if (!clean) return '';
          if (clean !== clean.toLowerCase()) return clean;
          return clean
            .split(' ')
            .map((w) => (/^(rc|rto|pucc|puc|noc|cc|id)$/i.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
            .join(' ');
        };

        const readCellVal = (cell, labelEl) => {
          const clone = cell.cloneNode(true);
          if (labelEl) {
            const ps = clone.querySelectorAll('p');
            const lt = txt(labelEl).toLowerCase();
            if (ps.length && txt(ps[0]).toLowerCase() === lt) ps[0].remove();
          }
          clone.querySelectorAll('button,[data-test-id*="remind-me"]').forEach((n) => n.remove());
          return txt(clone) || '-';
        };

        const isVisible = (el) => {
          if (!el) return false;
          try {
            return window.getComputedStyle(el).display !== 'none';
          } catch {
            return true;
          }
        };

        let rcNum = '';
        for (const h2 of document.querySelectorAll('h2,h1')) {
          const m = txt(h2).match(/Search\s+Results\s+for\s+([A-Z0-9\s-]+)/i);
          if (m && isRc(cleanPlate(m[1]))) {
            rcNum = cleanPlate(m[1]);
            break;
          }
        }
        if (!rcNum) {
          for (const el of document.querySelectorAll('.font-barlow')) {
            const cand = cleanPlate(txt(el));
            if (isRc(cand)) {
              rcNum = cand;
              break;
            }
          }
        }
        if (!rcNum) {
          const um = location.pathname.match(/\/rc-details\/([A-Z0-9-]+)/i);
          if (um && isRc(cleanPlate(um[1]))) rcNum = cleanPlate(um[1]);
        }
        if (!rcNum) {
          const lm = bodyLines.map(cleanPlate).find((l) => isRc(l));
          if (lm) rcNum = lm;
        }

        const sections = [];
        const seenSec = new Set();

        const summaryGrids = Array.from(document.querySelectorAll('div')).filter((d) => {
          if (d.closest('[data-test-id="rc-results"],[data-test-id="rc-results-mobile"],#omni-rc')) return false;
          if (!d.className || typeof d.className !== 'string' || !/\bgrid\b/.test(d.className)) return false;
          const tAll = txt(d);
          return /Manufacturer/i.test(tAll) && (/Owner/i.test(tAll) || /Make\s*Model/i.test(tAll));
        });
        const chosenGrid = summaryGrids.find((g) => !g.closest('.md\\:hidden') && isVisible(g)) || summaryGrids[0];
        let vMake = '';
        let vModel = '';

        if (chosenGrid) {
          const ovRows = [];
          const seenOv = new Set();
          Array.from(chosenGrid.children).forEach((cell) => {
            const p0 = cell.querySelector('p');
            if (!p0) return;
            const lbl = fmtLbl(txt(p0));
            const val = readCellVal(cell, p0);
            if (!lbl || seenOv.has(lbl.toLowerCase())) return;
            seenOv.add(lbl.toLowerCase());
            ovRows.push({ label: lbl, val });
            if (/^manufacturer$/i.test(lbl) && val !== '-') vMake = val;
            if (/^make\s*model$/i.test(lbl) && val !== '-') vModel = val;
          });
          if (ovRows.length) {
            seenSec.add('VEHICLE OVERVIEW');
            sections.push({ title: 'VEHICLE OVERVIEW', rows: ovRows });
          }
        }

        const extractPaneCells = (container) => {
          const rows = [];
          const seenRow = new Set();
          container.querySelectorAll('div').forEach((cell) => {
            const clsStr = typeof cell.className === 'string' ? cell.className : '';
            if (!/\bflex\b/.test(clsStr) || !/\bflex-col\b/.test(clsStr)) return;
            if (cell.querySelector('div.flex.flex-col')) return;
            const p0 = cell.querySelector('p');
            if (!p0) return;
            const lbl = fmtLbl(txt(p0));
            const val = readCellVal(cell, p0);
            pushRow(rows, seenRow, lbl, val);
          });
          return rows;
        };

        const deskResults = document.querySelector('[data-test-id="rc-results"]');
        const mobResults = document.querySelector('[data-test-id="rc-results-mobile"]');

        if (deskResults && isVisible(deskResults)) {
          bTbl.textContent = 'Reading...';
          const pane = deskResults.children[1] || deskResults;
          const tabs = Array.from(deskResults.querySelectorAll('[data-test-id^="rc-results-tab-"]'));
          const seenPaneSigs = new Set();

          for (let i = 0; i < tabs.length; i++) {
            const tab = tabs[i];
            const tid = tab.getAttribute('data-test-id') || '';
            const tabTitle = txt(tab.querySelector('p') || tab) || 'Details';
            if (tid.includes('challan') || /^challan/i.test(tabTitle)) continue;

            const prevSig = txt(pane);
            if (tabs.length > 1 || !prevSig) {
              tab.click();
              for (let w = 0; w < 4; w++) {
                await new Promise((r) => setTimeout(r, 15));
                if (txt(pane) && txt(pane) !== prevSig) break;
              }
            }

            const curSig = txt(pane);
            if (!curSig || /have\s*you\s*cleared\s*your\s*challans/i.test(curSig)) continue;
            if (i > 0 && seenPaneSigs.has(curSig)) continue;
            seenPaneSigs.add(curSig);

            const rows = extractPaneCells(pane);
            const secTitle = tabTitle.toUpperCase();
            if (rows.length && !seenSec.has(secTitle)) {
              seenSec.add(secTitle);
              sections.push({ title: secTitle, rows });
            }
          }
        } else if (mobResults) {
          bTbl.textContent = 'Reading...';
          const mobTabs = Array.from(mobResults.querySelectorAll('[data-test-id^="rc-results-mobile-tab-"]'));
          for (const btn of mobTabs) {
            const tid = btn.getAttribute('data-test-id') || '';
            const tabTitle = txt(btn.querySelector('p') || btn) || 'Details';
            if (tid.includes('challan') || /^challan/i.test(tabTitle)) continue;

            let panel = btn.nextElementSibling;
            if (!panel || !extractPaneCells(panel).length) {
              btn.click();
              for (let w = 0; w < 6; w++) {
                await new Promise((r) => setTimeout(r, 25));
                panel = btn.nextElementSibling;
                if (panel && extractPaneCells(panel).length) break;
              }
            }
            if (!panel) continue;
            const pTxt = txt(panel);
            if (/have\s*you\s*cleared\s*your\s*challans/i.test(pTxt)) continue;

            const rows = extractPaneCells(panel);
            const secTitle = tabTitle.toUpperCase();
            if (rows.length && !seenSec.has(secTitle)) {
              seenSec.add(secTitle);
              sections.push({ title: secTitle, rows });
            }
          }
        }

        const vName = [vMake, vModel].filter(Boolean).join(' ') || 'Vehicle Details';
        render(document.body, vName, '', rcNum || 'N/A', sections);
      } else {
        const h2s = Array.from(document.querySelectorAll('h2,h3'));
        const hdrRc = cleanPlate(txt(document.querySelector('[data-testid="title-header-title"]')));
        const rcLine = isRc(hdrRc) ? hdrRc : bodyLines.map(cleanPlate).find((l) => isRc(l)) || '';
        const rcNum = rcLine || 'N/A';
        const mainTtl = txt(document.querySelector('[data-testid="main-title"]'));
        const modelEl = h2s.find(
          (el) =>
            el.getAttribute('data-testid') !== 'title-header-title' &&
            !isRc(cleanPlate(txt(el))) &&
            !/navigation|top features|support|contact|owner details|ownership details|vehicle details/i.test(txt(el))
        );
        let vName = mainTtl || (modelEl ? txt(modelEl) : '');

        const tileSections = [];
        const seenSec = new Set();

        const tileContainers = Array.from(document.querySelectorAll('[data-testid="expandable-info-tile-container"]'));
        tileContainers.forEach((boxEl) => {
          let title = txt(boxEl.querySelector('[data-testid="expandable-info-tile-header-title"]'));
          if (!title) {
            const prev = boxEl.previousElementSibling;
            const cand = prev ? txt(prev) : '';
            if (cand && cand.length <= 60 && !isPromo(cand)) title = cand;
          }
          if (!title && boxEl.parentElement && boxEl.parentElement.firstElementChild !== boxEl) {
            const firstCand = txt(boxEl.parentElement.firstElementChild);
            if (firstCand && firstCand.length <= 60 && !isPromo(firstCand)) title = firstCand;
          }
          title = title || 'Details';

          const rows = [];
          const seenRow = new Set();
          boxEl.querySelectorAll('[data-testid^="expandable-info-tile-item-"]').forEach((itemEl) => {
            const lblEl = itemEl.querySelector('[data-testid^="expandable-info-tile-item-title-"]');
            if (!lblEl) return;
            const lbl = txt(lblEl);
            const sub = txt(itemEl.querySelector('[data-testid^="expandable-info-tile-item-subtitle-"]'));
            const badge = txt(itemEl.querySelector('[data-testid^="expandable-info-tile-item-badge-"]'));
            let val = '-';
            if (sub && badge) {
              val = sub.toLowerCase().includes(badge.toLowerCase()) ? sub : `${sub} (${badge})`;
            } else {
              val = sub || badge || '-';
            }
            pushRow(rows, seenRow, lbl, val);
          });

          const secKey = title.toUpperCase();
          if (rows.length && !seenSec.has(secKey)) {
            seenSec.add(secKey);
            tileSections.push({ title: secKey, rows });
          }
        });

        const detailCards = Array.from(document.querySelectorAll('[data-testid="vehicle-details-card"]'));
        if (detailCards.length) {
          const vdSec = tileSections.find((s) => s.title === 'VEHICLE DETAILS');
          const vdRows = vdSec ? vdSec.rows : [];
          const seenVd = new Set(vdRows.map((r) => `${r.label.toLowerCase()}|${r.val.toLowerCase()}`));

          detailCards.forEach((cardEl) => {
            if (!vName) {
              const hCand = txt(cardEl.querySelector('h1,h2,h3'));
              if (hCand && !isRc(cleanPlate(hCand))) vName = hCand;
            }
            cardEl.querySelectorAll('div').forEach((rowEl) => {
              if (rowEl.children.length < 2) return;
              const c0 = rowEl.children[0];
              const c1 = rowEl.children[1];
              if (c0.querySelector('div') || c1.querySelector('div.flex.justify-between')) return;
              const kTxt = txt(c0);
              const clone1 = c1.cloneNode(true);
              clone1.querySelectorAll('button').forEach((btn) => btn.remove());
              const vTxt = txt(clone1);
              if (kTxt && vTxt && kTxt.length <= 60 && !rowEl.querySelector('[data-testid^="expandable-info-tile-"]')) {
                pushRow(vdRows, seenVd, kTxt, vTxt);
              }
            });
          });

          if (vdRows.length && !vdSec) {
            seenSec.add('VEHICLE DETAILS');
            tileSections.push({ title: 'VEHICLE DETAILS', rows: vdRows });
          }
        }

        const infoTiles = Array.from(document.querySelectorAll('[data-testid="info-tile-container"]')).filter(
          (el) => !el.closest('[data-testid="expandable-info-tile-container"]')
        );
        if (infoTiles.length) {
          const extraRows = [];
          const seenExtra = new Set();
          const alreadyHasLabel = (lbl) =>
            tileSections.some((sec) => sec.rows.some((r) => r.label.toLowerCase().includes(lbl.toLowerCase())));

          infoTiles.forEach((tile) => {
            const heading = txt(tile.querySelector('[data-testid="info-tile-heading"]'));
            if (!heading || /^challan/i.test(heading) || isPromo(heading)) return;
            const badge = txt(tile.querySelector('[data-testid="info-tile-badge"]'));
            const sub = txt(tile.querySelector('[data-testid="info-tile-subtitle"]'));
            const val = sub && badge ? (sub.toLowerCase().includes(badge.toLowerCase()) ? sub : `${sub} (${badge})`) : sub || badge;
            if (val && !alreadyHasLabel(heading)) {
              pushRow(extraRows, seenExtra, heading, val);
            }
          });
          if (extraRows.length) {
            tileSections.push({ title: 'VALIDITY HIGHLIGHTS', rows: extraRows });
          }
        }

        if (tileSections.length) {
          render(document.body, vName || 'Vehicle Details', '', rcNum, tileSections);
          return;
        }

        const sections = parseLinesFallback(bodyLines);
        render(document.body, vName || 'Vehicle Details', '', rcNum, sections);
      }
    } finally {
      isBusy = false;
      if (!document.getElementById('compact-summary')) bTbl.textContent = 'Compact Table';
    }
  };
})();
