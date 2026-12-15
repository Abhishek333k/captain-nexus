import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { build, preview } from 'vite';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'mobile', width: 390, height: 844 }
];

const AGENT_STEPS = [
  { id: 'agent-rooms-tab', target: 'tour-rooms', title: 'Rooms Tab' },
  { id: 'agent-create-room', target: 'tour-create-room', title: 'Open 30-Min Document Room' },
  { id: 'agent-tools-hub', target: 'tour-tools-hub', title: 'Tools Hub' },
  { id: 'agent-tools-merger', target: 'tour-tools-merger', title: 'Image Merger' },
  { id: 'agent-tools-scripts', target: 'tour-tools-scripts', title: 'Quick Links & Scripts' },
  { id: 'agent-guide-mindmap', target: 'tour-guide-root', title: 'Interactive Mind-Map Guide' },
  { id: 'agent-bug-button', target: 'tour-bug', title: 'Report Bug / Bottleneck' },
  { id: 'agent-bug-modal-category', target: 'tour-bug-category', title: 'Select Issue Category' },
  { id: 'agent-bug-modal-details', target: 'tour-bug-details', title: 'Notes, Screenshot & Submit' },
  { id: 'agent-blocklist-modal', target: 'tour-blocklist-form', title: 'Blocked Captains' }
];

const ADMIN_STEPS = [
  { id: 'admin-kpis', target: 'tour-kpis', title: 'Live Ops KPIs' },
  { id: 'admin-agent-load', target: 'tour-agent-load', title: 'Active Executive Load' },
  { id: 'admin-rooms-table', target: 'tour-rooms-table', title: 'Rooms Filter & Moderation' },
  { id: 'admin-export', target: 'tour-export', title: 'Export CSV' },
  { id: 'admin-blocklist-modal', target: 'tour-blocklist-form', title: 'Captain Mobile Blocklist' },
  { id: 'admin-access-tabs', target: 'tour-access-tabs', title: 'Executive Access Control' },
  { id: 'admin-access-form', target: 'tour-access-form', title: 'Manage Executive Emails' },
  { id: 'admin-bug-reports-modal', target: 'tour-bug-reports-header', title: 'Bug Reports Inbox' },
  { id: 'admin-report-bug-modal', target: 'tour-bug-category', title: 'Report Admin Issue' }
];

function findCachedChromiumExecutable() {
  const localAppData = process.env.LOCALAPPDATA;
  if (!localAppData) return null;
  const cacheDir = path.join(localAppData, 'ms-playwright');
  if (!fs.existsSync(cacheDir)) return null;

  const entries = fs.readdirSync(cacheDir, { withFileTypes: true }).filter((d) => d.isDirectory());
  const headlessDirs = entries
    .filter((d) => d.name.startsWith('chromium_headless_shell-'))
    .sort((a, b) => b.name.localeCompare(a.name, undefined, { numeric: true }));

  for (const dir of headlessDirs) {
    const exe = path.join(cacheDir, dir.name, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
    if (fs.existsSync(exe)) return exe;
  }

  const fullDirs = entries
    .filter((d) => d.name.startsWith('chromium-'))
    .sort((a, b) => b.name.localeCompare(a.name, undefined, { numeric: true }));

  for (const dir of fullDirs) {
    const exe = path.join(cacheDir, dir.name, 'chrome-win64', 'chrome.exe');
    if (fs.existsSync(exe)) return exe;
  }

  return null;
}

async function launchBrowser() {
  try {
    return await chromium.launch({ headless: true });
  } catch (err) {
    const cached = findCachedChromiumExecutable();
    if (!cached) throw err;
    console.log(`[e2e] Using cached Chromium executable: ${cached}`);
    return await chromium.launch({ headless: true, executablePath: cached });
  }
}

function boxDistance(a, b) {
  const dx = Math.max(0, b.x - (a.x + a.width), a.x - (b.x + b.width));
  const dy = Math.max(0, b.y - (a.y + a.height), a.y - (b.y + b.height));
  return Math.hypot(dx, dy);
}

async function assertStepAnchoredAndStyled(page, step, index, total, viewport) {
  const tooltip = page.getByTestId('portal-tour-tooltip');
  try {
    await tooltip.waitFor({ state: 'visible', timeout: 6000 });
  } catch (err) {
    const diag = await page.evaluate((targetName) => {
      const targetEl = document.querySelector(`[data-tour="${targetName}"]`);
      const targetRect = targetEl ? targetEl.getBoundingClientRect() : null;
      const floater = document.querySelector('.react-joyride__floater');
      return {
        targetExists: Boolean(targetEl),
        targetRect,
        floaterStyle: floater ? floater.getAttribute('style') : null,
        tooltipExists: Boolean(document.querySelector('[data-testid="portal-tour-tooltip"]')),
        docScroll: { sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight, st: document.documentElement.scrollTop }
      };
    }, step.target);
    throw new Error(
      `Tooltip not visible on ${step.id} (step ${index + 1}/${total}) @ ${viewport.width}x${viewport.height}: ${JSON.stringify(diag)}`,
      { cause: err }
    );
  }

  const headerBadgeText = await tooltip.textContent();
  assert.ok(
    headerBadgeText?.includes(`Step ${index + 1} of ${total}`),
    `Expected tooltip to include "Step ${index + 1} of ${total}", got "${headerBadgeText}"`
  );
  assert.ok(
    headerBadgeText?.includes(step.title),
    `Expected tooltip to include title "${step.title}", got "${headerBadgeText}"`
  );

  // Wait for react-joyride scroll & fade-in to reach active LIFECYCLE.TOOLTIP (opacity === 1)
  await page.mouse.move(0, 0);
  await page.waitForFunction(
    () => {
      const floater = document.querySelector('.react-joyride__floater');
      return floater && parseFloat(window.getComputedStyle(floater).opacity) >= 0.95;
    },
    null,
    { timeout: 6000 }
  );

  const target = page.locator(`[data-tour="${step.target}"]`).first();
  await target.waitFor({ state: 'visible', timeout: 6000 });

  const targetBox = await target.boundingBox();
  assert.ok(targetBox, `Missing boundingBox for target [data-tour="${step.target}"] on step ${step.id}`);
  assert.ok(
    targetBox.width > 0 && targetBox.height > 0,
    `Target [data-tour="${step.target}"] has zero dimensions: ${JSON.stringify(targetBox)}`
  );

  const tooltipBox = await tooltip.boundingBox();
  assert.ok(tooltipBox, `Missing boundingBox for tooltip on step ${step.id}`);
  assert.ok(
    tooltipBox.x >= -1 &&
      tooltipBox.y >= -1 &&
      tooltipBox.x + tooltipBox.width <= viewport.width + 1 &&
      tooltipBox.y + tooltipBox.height <= viewport.height + 1,
    `Tooltip out of ${viewport.width}x${viewport.height} viewport on step ${step.id}: ${JSON.stringify(tooltipBox)}`
  );

  const dist = boxDistance(targetBox, tooltipBox);
  assert.ok(
    dist <= 160,
    `Tooltip appears unanchored from target on step ${step.id} (distance=${dist.toFixed(1)}px, target=${JSON.stringify(
      targetBox
    )}, tooltip=${JSON.stringify(tooltipBox)})`
  );

  const styles = await tooltip.evaluate((el) => {
    const cs = window.getComputedStyle(el);
    const header = el.firstElementChild;
    const headerCs = header ? window.getComputedStyle(header) : null;
    const primaryBtn = el.querySelector('[data-action="primary"]');
    const primaryCs = primaryBtn ? window.getComputedStyle(primaryBtn) : null;
    return {
      cardBg: cs.backgroundColor,
      cardBorder: cs.borderTopColor,
      cardColor: cs.color,
      headerBg: headerCs?.backgroundColor ?? null,
      primaryBg: primaryCs?.backgroundColor ?? null,
      primaryColor: primaryCs?.color ?? null
    };
  });

  assert.equal(styles.cardBg, 'rgb(255, 255, 255)', `Expected white card bg on step ${step.id}`);
  assert.equal(styles.cardBorder, 'rgb(249, 200, 14)', `Expected Rapido yellow border on step ${step.id}`);
  assert.equal(styles.cardColor, 'rgb(15, 23, 42)', `Expected slate-950 text color on step ${step.id}`);
  assert.equal(styles.headerBg, 'rgb(249, 200, 14)', `Expected Rapido yellow header bg on step ${step.id}`);
  assert.equal(styles.primaryBg, 'rgb(249, 200, 14)', `Expected Rapido yellow primary btn on step ${step.id}`);
  assert.equal(styles.primaryColor, 'rgb(15, 23, 42)', `Expected slate-950 primary btn text on step ${step.id}`);
}

async function assertStepInnerControls(page, stepId) {
  switch (stepId) {
    case 'agent-create-room':
      await page.getByPlaceholder('10-digit mobile or +91...').waitFor({ state: 'visible', timeout: 4000 });
      break;
    case 'agent-tools-hub':
      await page.getByRole('button', { name: 'All Tools' }).waitFor({ state: 'visible', timeout: 4000 });
      await page.getByText('Combine Front + Back document photos into one clear file.').waitFor({ state: 'visible', timeout: 4000 });
      break;
    case 'agent-tools-merger':
      await page.getByText('Photo Studio').waitFor({ state: 'visible', timeout: 4000 });
      await page.getByRole('button', { name: '+ Add Photos' }).waitFor({ state: 'visible', timeout: 4000 });
      break;
    case 'agent-tools-scripts':
      await page.getByText('RC Omni v7 (Recommended)').waitFor({ state: 'visible', timeout: 4000 });
      await page.getByText('Vahan Online Permit (National — All States Cab/Vehicle Permits)').waitFor({
        state: 'visible',
        timeout: 4000
      });
      break;
    case 'agent-guide-mindmap':
      await page.getByText('Driving Licence (DL) Lifecycle in India').waitFor({ state: 'visible', timeout: 4000 });
      break;
    case 'agent-bug-button':
      assert.equal(await page.getByRole('dialog').count(), 0, 'Expected no modal open on agent-bug-button');
      break;
    case 'agent-bug-modal-category':
      await page.getByRole('dialog', { name: 'Report a Bug' }).waitFor({ state: 'visible', timeout: 4000 });
      await page.locator('[data-tour="tour-bug-category"] select').waitFor({ state: 'visible', timeout: 4000 });
      break;
    case 'agent-bug-modal-details':
      await page.locator('[data-tour="tour-bug-details"] textarea').waitFor({ state: 'visible', timeout: 4000 });
      await page.getByRole('button', { name: 'Submit Report' }).waitFor({ state: 'visible', timeout: 4000 });
      break;
    case 'agent-blocklist-modal':
      await page.getByRole('dialog', { name: 'Captain Blocklist' }).waitFor({ state: 'visible', timeout: 4000 });
      await page.getByRole('button', { name: 'Block Mobile Number' }).waitFor({ state: 'visible', timeout: 4000 });
      break;
    case 'admin-kpis':
      await page.locator('[data-tour="tour-kpis"]').getByRole('button', { name: /Refresh/ }).waitFor({
        state: 'visible',
        timeout: 4000
      });
      break;
    case 'admin-agent-load':
      await page.locator('[data-tour="tour-agent-load"]').getByText('Active Executive Load').waitFor({
        state: 'visible',
        timeout: 4000
      });
      break;
    case 'admin-rooms-table':
      await page
        .getByPlaceholder('10-digit phone (global) or filter current page...')
        .waitFor({ state: 'visible', timeout: 4000 });
      break;
    case 'admin-export':
      assert.equal(await page.getByRole('dialog').count(), 0, 'Expected no modal open on admin-export');
      break;
    case 'admin-blocklist-modal':
      await page.getByRole('dialog', { name: 'Captain Blocklist' }).waitFor({ state: 'visible', timeout: 4000 });
      await page.getByRole('button', { name: 'Unblock' }).first().waitFor({ state: 'visible', timeout: 4000 });
      break;
    case 'admin-access-tabs':
      await page.getByRole('button', { name: /Allowlist \(/ }).waitFor({ state: 'visible', timeout: 4000 });
      await page.getByRole('button', { name: '+ Add to Allowlist' }).waitFor({ state: 'visible', timeout: 4000 });
      break;
    case 'admin-access-form':
      await page.getByRole('button', { name: '+ Block Email' }).waitFor({ state: 'visible', timeout: 4000 });
      break;
    case 'admin-bug-reports-modal':
      await page.getByRole('dialog', { name: 'Bug Reports' }).waitFor({ state: 'visible', timeout: 4000 });
      await page.getByRole('button', { name: 'Mark Resolved' }).first().waitFor({ state: 'visible', timeout: 4000 });
      break;
    case 'admin-report-bug-modal':
      await page.getByRole('dialog', { name: 'Report a Bug' }).waitFor({ state: 'visible', timeout: 4000 });
      await page.locator('[data-tour="tour-bug-category"] select').waitFor({ state: 'visible', timeout: 4000 });
      break;
    default:
      break;
  }
}

async function assertCleanExit(page, exitMethod) {
  if (exitMethod === 'done') {
    await page.getByTestId('portal-tour-tooltip').getByRole('button', { name: 'Done' }).click();
  } else if (exitMethod === 'skip') {
    await page.getByTestId('portal-tour-tooltip').getByRole('button', { name: 'Skip' }).click();
  } else if (exitMethod === 'close') {
    await page.getByTestId('portal-tour-tooltip').getByRole('button', { name: 'Close' }).click();
  } else if (exitMethod === 'escape') {
    await page.keyboard.press('Escape');
  }

  await page.getByTestId('portal-tour-tooltip').waitFor({ state: 'detached', timeout: 5000 });
  try {
    await page.waitForFunction(
      () =>
        document.querySelectorAll('[role="dialog"]').length === 0 &&
        !document.getElementById('react-joyride-portal'),
      null,
      { timeout: 5000 }
    );
  } catch {
    const diag = await page.evaluate(() => ({
      joyridePortalExists: Boolean(document.getElementById('react-joyride-portal')),
      joyrideHtml: document.getElementById('react-joyride-portal')?.innerHTML?.slice(0, 300) ?? null,
      activeTab: document.querySelector('[role="tab"][aria-selected="true"]')?.textContent ?? null,
      dialogs: Array.from(document.querySelectorAll('[role="dialog"]')).map((e) => ({
        ariaLabel: e.getAttribute('aria-label'),
        text: (e.textContent || '').slice(0, 80)
      }))
    }));
    assert.fail(`Expected zero open modals and closed tour portal after ${exitMethod} exit: ${JSON.stringify(diag)}`);
  }
}

async function verifyPortalTour(browser, baseUrl, portal, viewport) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  const steps = portal === 'admin' ? ADMIN_STEPS : AGENT_STEPS;
  const helpButtonLabel = portal === 'admin' ? 'Admin Guide' : 'Portal Guide';

  try {
    await page.goto(`${baseUrl}/e2e/tour-harness.html?portal=${portal}`, { waitUntil: 'networkidle' });

    // On mobile ExecutivePortal, also pre-select a room so we prove Step 2 temporarily reveals tour-create-room!
    if (portal === 'agent' && viewport.name === 'mobile') {
      await page.getByText('Ramesh K').first().click();
      await page.getByText('Close Session').waitFor({ state: 'visible', timeout: 4000 });
    }

    // 1. Open tour and walk forward through all steps
    await page.getByRole('button', { name: helpButtonLabel }).click();
    for (let i = 0; i < steps.length; i += 1) {
      await assertStepAnchoredAndStyled(page, steps[i], i, steps.length, viewport);
      await assertStepInnerControls(page, steps[i].id);
      if (i < steps.length - 1) {
        await page.getByTestId('portal-tour-tooltip').getByRole('button', { name: 'Next →' }).click();
      }
    }

    // 2. Step backward across modal and tab boundaries
    const backStopIndex = portal === 'admin' ? 3 : 1; // admin-export (3) or agent-create-room (1)
    for (let i = steps.length - 2; i >= backStopIndex; i -= 1) {
      await page.getByTestId('portal-tour-tooltip').getByRole('button', { name: 'Back' }).click();
      await assertStepAnchoredAndStyled(page, steps[i], i, steps.length, viewport);
      await assertStepInnerControls(page, steps[i].id);
    }

    // 3. Advance back to final step and exit via Done
    for (let i = backStopIndex; i < steps.length - 1; i += 1) {
      await page.getByTestId('portal-tour-tooltip').getByRole('button', { name: 'Next →' }).click();
      await assertStepAnchoredAndStyled(page, steps[i + 1], i + 1, steps.length, viewport);
    }
    await assertCleanExit(page, 'done');

    // 4. Test Skip, Close (✕), and Escape while inside a modal step
    const modalStepTargetIndex = portal === 'admin' ? 4 : 7; // CaptainBlocklistModal / BugReportModal
    for (const exitMethod of ['skip', 'close', 'escape']) {
      await page.getByRole('button', { name: helpButtonLabel }).click();
      for (let i = 0; i < modalStepTargetIndex; i += 1) {
        await assertStepAnchoredAndStyled(page, steps[i], i, steps.length, viewport);
        await page.getByTestId('portal-tour-tooltip').getByRole('button', { name: 'Next →' }).click();
      }
      await assertStepAnchoredAndStyled(
        page,
        steps[modalStepTargetIndex],
        modalStepTargetIndex,
        steps.length,
        viewport
      );
      await assertStepInnerControls(page, steps[modalStepTargetIndex].id);
      await assertCleanExit(page, exitMethod);
    }

    assert.deepEqual(consoleErrors, [], `Console errors in ${portal} (${viewport.name}): ${consoleErrors.join('; ')}`);
    assert.deepEqual(pageErrors, [], `Page errors in ${portal} (${viewport.name}): ${pageErrors.join('; ')}`);
    console.log(`[e2e] PASS ${portal} @ ${viewport.name} (${viewport.width}x${viewport.height}) — ${steps.length} steps + Back + Done/Skip/Close/Escape`);
  } finally {
    await context.close();
  }
}

async function main() {
  const configFile = path.resolve(__dirname, 'vite.e2e.config.ts');
  const tmpOutDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zone-docs-e2e-'));

  let previewServer;
  let browser;
  try {
    await build({
      configFile,
      logLevel: 'silent',
      build: {
        outDir: tmpOutDir,
        emptyOutDir: true
      }
    });

    previewServer = await preview({
      configFile,
      build: { outDir: tmpOutDir },
      preview: { host: '127.0.0.1', port: 0 },
      logLevel: 'silent'
    });

    const addr = previewServer.httpServer?.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to resolve Vite E2E preview port');
    }
    const baseUrl = `http://127.0.0.1:${addr.port}`;
    console.log(`[e2e] Vite E2E harness listening on ${baseUrl}`);

    browser = await launchBrowser();

    for (const portal of ['agent', 'admin']) {
      for (const viewport of VIEWPORTS) {
        await verifyPortalTour(browser, baseUrl, portal, viewport);
      }
    }

    console.log('[e2e] ALL PORTAL TOUR VERIFICATIONS PASSED');
  } finally {
    if (browser) {
      await browser.close();
    }
    if (previewServer) {
      await previewServer.close();
    }
    fs.rmSync(tmpOutDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('[e2e] FAILED:', err);
  process.exitCode = 1;
});
