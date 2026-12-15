(() => {
  if (document.getElementById('omni-rc')) return;

  const h = location.hostname.toLowerCase();
  const t = document.title.toLowerCase();
  const site = h.includes('parivahan')
    ? 'vahan'
    : (h.includes('pbwheels') || t.includes('pb wheels'))
    ? 'pbwheels'
    : (h.includes('spinny') || t.includes('spinny'))
    ? 'spinny'
    : (h.includes('vehicleinfo') || t.includes('vehicleinfo'))
    ? 'vehicleinfo'
    : (h.includes('carinfo') || t.includes('carinfo'))
    ? 'carinfo'
    : 'generic';

  const names = {
    vahan: 'Vahan Permit',
    pbwheels: 'PB Wheels',
    spinny: 'Spinny RC',
    vehicleinfo: 'Vehicleinfo',
    carinfo: 'CarInfo',
    generic: 'Omni RC'
  };

  const rcRx = /^[A-Z]{2}\s*[0-9]{1,2}\s*[A-Z]{0,3}\s*[0-9]{3,4}$/i;
  const mk = (tag, css, txt) => {
    const e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (txt !== undefined) e.textContent = txt;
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

  let qRc, qCh;
  let hiddenNodes = [];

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

  const render = (target, vName, vSub, rcNum, sections) => {
    restorePage();
    const cleanRc = rcNum && rcNum !== 'N/A' ? rcNum.toUpperCase().replace(/\s+/g, '') : '';
    const pageTitle = document.title.trim() || names[site];
    const srcUrl = location.origin + location.pathname;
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
      const w = box.offsetWidth;
      const h = box.offsetHeight;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml">${clone.outerHTML}</div></foreignObject></svg>`;
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = w * 2;
        canvas.height = h * 2;
        const ctx = canvas.getContext('2d');
        ctx.scale(2, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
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
      if (ch !== b && ch.id !== 'omni-rc-print') {
        hiddenNodes.push({ el: ch, disp: ch.style.display });
        ch.style.display = 'none';
      }
    });
    target.insertBefore(box, target.firstChild);
    bTbl.textContent = 'Compact Table';
  };

  bTbl.onclick = async () => {
    if (document.getElementById('compact-summary')) return;

    // Temporarily hide #omni-rc while reading document.body.innerText so widget text is never scraped
    b.style.display = 'none';
    const rawBodyText = document.body.innerText;
    b.style.display = '';

    if (site === 'vahan') {
      const panels = Array.from(document.querySelectorAll('.ui-panel')).filter((p) => !p.querySelector('.ui-panel'));
      if (!panels.length) return alert('Details panel not found!');
      const target = document.getElementById('permitForm') || panels[0].closest('form') || panels[0].parentElement;
      const vBan = document.querySelector('input[value*="Vehicle No"]');
      const tM = rawBodyText.match(/Service\s+For\s+Vehicle\s+No\s*:\s*([A-Z0-9]+)/i);
      const bRc = vBan ? vBan.value.split(':').pop().trim().toUpperCase() : tM ? tM[1].toUpperCase() : '';
      const rcNum = bRc || (qRc ? qRc.value.trim().toUpperCase() : '');
      const vSub = document.querySelector('h1.header-main')?.innerText.trim() || '';
      const sections = [];

      panels.forEach((p) => {
        const title = p.querySelector('.ui-panel-title')?.innerText.trim() || 'Details';
        if (/insurance/i.test(title)) return;
        const cols = p.querySelectorAll('.ui-grid-col-4,.ui-grid-col-3,.ui-grid-col-6');
        const rows = [];
        cols.forEach((c) => {
          const lbl = c.querySelector('.ui-outputlabel-label,label')?.innerText.trim();
          const inp = c.querySelector('input[type="text"],textarea');
          const sel = c.querySelector('.ui-selectonemenu-label');
          let val = inp ? inp.value : sel ? sel.innerText.trim() : '';
          if (val.startsWith('Select ')) val = '-';
          if (lbl && (inp || sel)) rows.push({ label: lbl, val: val || '-' });
        });
        if (rows.length) sections.push({ title, rows });
      });

      render(target, 'Vehicle & Permit Details', vSub, rcNum, sections);
    } else if (site === 'pbwheels') {
      bTbl.textContent = 'Reading...';
      const root = document.querySelector('[class*="vehiclePage"]') || document.body;
      const vName = root.querySelector('[class*="carDetails"] h2')?.innerText.trim() || 'Vehicle Details';
      const plate = Array.from(root.querySelectorAll('[class*="numberPlate"] span'))
        .map((s) => s.innerText.trim().toUpperCase())
        .filter((x) => rcRx.test(x));
      let rcNum = plate[0] || '';

      const getRows = (el) => {
        const r = [];
        el.querySelectorAll('li').forEach((li) => {
          const holder = li.children.length === 1 && li.children[0].children.length >= 2 ? li.children[0] : li;
          const kids = Array.from(holder.children).map((c) => c.innerText.trim()).filter(Boolean);
          if (kids.length >= 2) { r.push({ label: kids[0], val: kids.slice(1).join(' ') }); return; }
          const tx = li.innerText.split('\n').map((x) => x.trim()).filter(Boolean);
          if (tx.length >= 2) r.push({ label: tx[0], val: tx.slice(1).join(' ') });
        });
        return r;
      };

      const sections = [];
      const seen = new Set();
      for (const item of document.querySelectorAll('[class*="accordionItem"]')) {
        const st = item.querySelector('h4,button')?.innerText.trim() || 'Details';
        if (/insurance|vehicle essentials/i.test(st)) continue;
        if (!item.querySelector('li')) {
          item.querySelector('button')?.click();
          await new Promise((r) => setTimeout(r, 400));
        }
        const rows = getRows(item);
        if (rows.length && !seen.has(st)) {
          seen.add(st);
          sections.push({ title: st, rows });
        }
      }

      root.querySelectorAll('ul').forEach((ul) => {
        if (ul.closest('[class*="accordionItem"]') || ul.closest('[class*="insurance"]')) return;
        const rows = getRows(ul);
        if (rows.length) {
          let prev = ul.previousElementSibling;
          while (prev && !/^H[2-4]$/.test(prev.tagName)) prev = prev.previousElementSibling;
          const title = prev ? prev.innerText.trim() : 'RTO Details';
          if (!seen.has(title) && !/insurance|vehicle essentials/i.test(title)) {
            seen.add(title);
            sections.push({ title, rows });
          }
        }
      });

      if (!rcNum) {
        for (const s of sections) {
          const f = s.rows.find((r) => /registration number/i.test(r.label));
          if (f && f.val && f.val !== '-') rcNum = f.val.toUpperCase();
        }
      }
      if (!rcNum) {
        const m = root.innerText.split('\n').map((x) => x.trim().toUpperCase()).find((l) => rcRx.test(l));
        if (m) rcNum = m;
      }
      render(root, vName, '', rcNum || 'N/A', sections);
    } else if (site === 'spinny') {
      const root =
        document.querySelector('[class*="VehicleDetailsData__rtoDetailsInnerContainer"]') ||
        document.querySelector('main') ||
        document.body;
      const rcEl = root.querySelector('[class*="NumberPlate__container"] p');
      const rcNum = (rcEl ? rcEl.innerText.trim() : '').toUpperCase() || 'N/A';
      const vName = root.querySelector('[data-id="car-model"],[class*="carModel"]')?.innerText.trim() || 'Vehicle Details';
      const vSub = root.querySelector('[class*="carType"]')?.innerText.trim() || '';

      const sections = [];
      let lastSection = null;
      const topLabels = {
        'OWNER DETAILS': 'Owner Name',
        'VEHICLE DETAILS': 'Manufacturer',
        'DOCUMENTATION': 'Insurer'
      };

      root.querySelectorAll('section[class*="InfoCard__infoCardContainer"]').forEach((sec) => {
        const h2 = sec.querySelector('h2')?.innerText.trim().toUpperCase();
        const sub = sec.querySelector('[class*="InfoCard__subHeading"]')?.innerText.trim();
        const rows = [];

        if (sub) {
          rows.push({ label: (h2 && topLabels[h2]) || 'Highlight', val: sub });
        }

        sec.querySelectorAll('tr').forEach((tr) => {
          const lbl = tr.querySelector('td[class*="InfoCard__label"]')?.innerText.trim();
          const val = tr.querySelector('td[class*="InfoCard__value"]')?.innerText.trim();
          if (lbl && !/insurance.*(ad|quote|buy|renew|offer)/i.test(lbl)) {
            rows.push({ label: lbl, val: val || '-' });
          }
        });

        if (h2) {
          lastSection = { title: h2, rows };
          sections.push(lastSection);
        } else if (lastSection && rows.length) {
          lastSection.rows.push(...rows);
        }
      });

      if (!sections.length) return alert('Spinny details not found!');
      render(root, vName, vSub, rcNum, sections);
    } else {
      // CarInfo, Vehicleinfo & Generic RC pages — label-aware pairing prevents shifted rows
      const h2s = Array.from(document.querySelectorAll('h2,h3'));
      let lines = rawBodyText.split('\n').map((s) => s.trim()).filter(Boolean); if (lines.length < 8) { lines = Array.from(document.querySelectorAll('h2,h3,p,span,td,th,li,div')).filter((el) => el.children.length === 0).map((el) => el.textContent.trim()).filter(Boolean); }
      const hdrRc = (document.querySelector('[data-testid="title-header-title"]')?.innerText || '').trim().toUpperCase();
      const rcLine = rcRx.test(hdrRc) ? hdrRc : lines.map((l) => l.toUpperCase()).find((l) => rcRx.test(l)) || '';
      const rcNum = rcLine || 'N/A';
      const mainTtl = document.querySelector('[data-testid="main-title"]')?.innerText.trim() || '';
      const modelEl = h2s.find(
        (el) =>
          el.getAttribute('data-testid') !== 'title-header-title' &&
          !rcRx.test(el.innerText.trim().toUpperCase()) &&
          !/navigation|top features|support|contact|owner details|ownership details|vehicle details/i.test(el.innerText)
      );
      const vName = mainTtl || (modelEl ? modelEl.innerText.trim() : 'Vehicle Details');

      const tileContainers = Array.from(document.querySelectorAll('[data-testid="expandable-info-tile-container"]'));
      if (tileContainers.length) {
        const tileSections = [];
        tileContainers.forEach((boxEl) => {
          const title = boxEl.querySelector('[data-testid="expandable-info-tile-header-title"]')?.innerText.trim() || 'Details';
          const rows = [];
          boxEl.querySelectorAll('[data-testid^="expandable-info-tile-item-"]').forEach((itemEl) => {
            const lblEl = itemEl.querySelector('[data-testid^="expandable-info-tile-item-title-"]');
            const valEl = itemEl.querySelector('[data-testid^="expandable-info-tile-item-subtitle-"], [data-testid^="expandable-info-tile-item-badge-"]');
            const lbl = lblEl?.innerText.trim();
            const val = valEl?.innerText.trim();
            if (lbl && !/insurance.*(ad|quote|buy|renew|offer)/i.test(lbl)) {
              rows.push({ label: lbl, val: val || '-' });
            }
          });
          if (rows.length) tileSections.push({ title: title.toUpperCase(), rows });
        });
        if (tileSections.length) {
          render(document.body, vName, '', rcNum, tileSections);
          return;
        }
      }
      const knownSections = new Set([
        'owner details',
        'ownership details',
        'vehicle details',
        'documentation',
        'under the hood',
        'important dates',
        'other info',
        'rto details'
      ]);
      const knownLabels = new Set([
        "owner's name",
        'owner name',
        'ownership',
        'rto',
        'manufacturer',
        'model',
        'variant',
        'class',
        'fuel type',
        'emission norm',
        'seating capacity',
        'rc status',
        'financier name',
        'engine number',
        'chassis number',
        'cubic capacity',
        'number of cylinders',
        'vehicle age',
        'registration date',
        'fitness upto',
        'tax upto',
        'pucc upto'
      ]);

      const sections = [];
      let cur = null;
      let buf = [];

      const flush = () => {
        if (!cur) return;
        const rows = [];
        for (let i = 0; i < buf.length; ) {
          const lbl = buf[i];
          const next = buf[i + 1];
          // If the next line is itself a known label, the current label had a blank value
          if (next && knownLabels.has(next.toLowerCase())) {
            rows.push({ label: lbl, val: '-' });
            i += 1;
          } else {
            rows.push({ label: lbl, val: next || '-' });
            i += 2;
          }
        }
        if (rows.length) sections.push({ title: cur.title, rows });
        buf = [];
      };

      for (const line of lines) {
        const low = line.toLowerCase();
        if (knownSections.has(low)) {
          flush();
          cur = { title: line.toUpperCase() };
          continue;
        }
        if (low === 'alerts' || /insurance.*(ad|quote|buy|renew|offer)/i.test(low)) {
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
      render(document.body, vName, '', rcNum, sections);
    }
  };
})();
