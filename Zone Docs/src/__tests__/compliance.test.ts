import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const ZONE_DOCS_ROOT = path.resolve(__dirname, '..', '..');
const REPO_ROOT = path.resolve(ZONE_DOCS_ROOT, '..');
const SRC_ROOT = path.join(ZONE_DOCS_ROOT, 'src');

const PAYMENT_PRICING_REGEX =
  /\b(fares?|prices?|pricing|payslabs?|money|payouts?|tariffs?|commissions?|earnings?|rupees?)\b|₹/i;

const DEV_JARGON_REGEX =
  /\b(firestore|wasm|tesseract|webp|regex|doc_captain_blocklist|api|ai-powered)\b/i;

const VANITY_LABEL_REGEX =
  /\b(v\d+\s*(?:premium|pro|ultra)|next-?gen|enterprise-grade|revolutionary|magic|powered\s+by|pro\s+max|world-class)\b/i;

function walkFiles(dir: string, excludeDirNames: string[] = []): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (excludeDirNames.includes(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath, excludeDirNames));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }
  return results;
}

function collectNonTestSourceFiles(): string[] {
  const srcFiles = walkFiles(SRC_ROOT, ['__tests__', 'node_modules', 'dist']).filter((filePath) =>
    /\.(ts|tsx|js|jsx|css)$/i.test(filePath)
  );
  const indexHtml = path.join(ZONE_DOCS_ROOT, 'index.html');
  if (fs.existsSync(indexHtml)) {
    srcFiles.push(indexHtml);
  }
  return srcFiles;
}

function stripExemptRoadTax(content: string): string {
  return content.replace(/Road\s+Tax/gi, '');
}

const USER_FACING_JSX_ATTRS = new Set([
  'placeholder',
  'title',
  'aria-label',
  'alt',
  'label',
  'emptyLabel'
]);

function isDiagnosticFilterCheck(node: ts.Node): boolean {
  let current: ts.Node | undefined = node.parent;
  while (current) {
    if (ts.isCallExpression(current)) {
      const expr = current.expression;
      if (ts.isPropertyAccessExpression(expr)) {
        const methodName = expr.name.text;
        if (methodName === 'includes' || methodName === 'startsWith' || methodName === 'endsWith') {
          return true;
        }
      }
      if (ts.isIdentifier(expr)) {
        const fnName = expr.text;
        if (fnName === 'doc' || fnName === 'collection' || fnName === 'require' || fnName === 'import') {
          return true;
        }
      }
    }
    if (ts.isImportDeclaration(current) || ts.isExportDeclaration(current)) {
      return true;
    }
    if (ts.isCallExpression(current) && current.expression.kind === ts.SyntaxKind.ImportKeyword) {
      return true;
    }
    current = current.parent;
  }
  return false;
}

function isInternalLiteral(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (/^image\/[a-z0-9.+-]+$/i.test(trimmed)) return true;
  if (/^application\/[a-z0-9.+-]+$/i.test(trimmed)) return true;
  if (/^VITE_[A-Z0-9_]+$/.test(trimmed)) return true;
  if (trimmed === 'doc_captain_blocklist' || trimmed === 'tesseract.js') return true;
  if (trimmed.startsWith('/ocr/')) return true;
  return false;
}

function isInsideErrorOrUiExpression(node: ts.Node): boolean {
  let current: ts.Node | undefined = node.parent;
  while (current) {
    if (ts.isJsxAttribute(current)) {
      const attrName = current.name.getText();
      return USER_FACING_JSX_ATTRS.has(attrName);
    }
    if (ts.isJsxExpression(current)) {
      const parentAttr = current.parent;
      if (ts.isJsxAttribute(parentAttr) && parentAttr.name.getText() === 'className') {
        return false;
      }
      return true;
    }
    if (ts.isThrowStatement(current)) {
      return true;
    }
    if (ts.isNewExpression(current) && current.expression.getText() === 'Error') {
      return true;
    }
    if (ts.isCallExpression(current)) {
      const callee = current.expression.getText();
      if (
        callee === 'Error' ||
        callee === 'setError' ||
        callee === 'setComposerError' ||
        callee === 'onError' ||
        callee === 'setStatusNote' ||
        callee === 'formatBlockError' ||
        callee === 'formatLoginError' ||
        callee === 'formatCreateRoomError' ||
        callee === 'formatAgentActionError' ||
        callee === 'formatCaptainActionError'
      ) {
        return true;
      }
    }
    if (ts.isVariableDeclaration(current)) {
      const varName = current.name.getText();
      if (/(MESSAGE|ERROR|TITLE|LABEL|COPY|PROMPT|NOTE)$/i.test(varName)) {
        return true;
      }
    }
    if (ts.isReturnStatement(current)) {
      let fn: ts.Node | undefined = current.parent;
      while (fn && !ts.isFunctionLike(fn)) {
        fn = fn.parent;
      }
      if (fn && ts.isFunctionDeclaration(fn) && fn.name && /Error/i.test(fn.name.text)) {
        return true;
      }
    }
    current = current.parent;
  }
  return false;
}

function extractUserFacingStringsFromTsx(filePath: string, content: string): string[] {
  const scriptKind = filePath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sourceFile = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true, scriptKind);
  const strings: string[] = [];

  function visit(node: ts.Node): void {
    if (ts.isJsxText(node)) {
      const text = node.getText(sourceFile).replace(/\s+/g, ' ').trim();
      if (text) strings.push(text);
    } else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (!isDiagnosticFilterCheck(node) && isInsideErrorOrUiExpression(node)) {
        const text = node.text.trim();
        if (!isInternalLiteral(text)) {
          strings.push(text);
        }
      }
    } else if (ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      if (!isDiagnosticFilterCheck(node) && isInsideErrorOrUiExpression(node)) {
        const text = node.text.trim();
        if (!isInternalLiteral(text)) {
          strings.push(text);
        }
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return strings;
}

function extractUserFacingStringsFromHtml(content: string): string[] {
  const withoutScripts = content
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ');
  const textOnly = withoutScripts.replace(/<[^>]+>/g, '\n');
  return textOnly
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

describe('Compliance & Security Rules Audit', () => {
  it('enforces Zero Payment/Pricing Rule across all non-test Zone Docs source files (V9)', () => {
    const files = collectNonTestSourceFiles();
    expect(files.length).toBeGreaterThan(10);

    const violations: Array<{ file: string; match: string }> = [];

    for (const filePath of files) {
      const raw = fs.readFileSync(filePath, 'utf8');
      const scrubbed = stripExemptRoadTax(raw);
      const match = scrubbed.match(PAYMENT_PRICING_REGEX);
      if (match) {
        violations.push({
          file: path.relative(ZONE_DOCS_ROOT, filePath),
          match: match[0]
        });
      }
    }

    expect(violations).toEqual([]);
  });

  it('contains zero developer jargon or vanity labels in user-facing UI strings & error messages (V9)', () => {
    const uiFiles = [
      ...walkFiles(path.join(SRC_ROOT, 'components'), ['__tests__']).filter((f) =>
        /\.(ts|tsx)$/i.test(f)
      ),
      ...walkFiles(path.join(SRC_ROOT, 'utils'), ['__tests__']).filter((f) =>
        /\.(ts|tsx)$/i.test(f)
      ),
      ...walkFiles(path.join(SRC_ROOT, 'hooks'), ['__tests__']).filter((f) =>
        /\.(ts|tsx)$/i.test(f)
      ),
      path.join(SRC_ROOT, 'App.tsx'),
      path.join(ZONE_DOCS_ROOT, 'index.html')
    ];

    expect(uiFiles.length).toBeGreaterThan(5);

    const jargonViolations: Array<{ file: string; text: string; match: string }> = [];
    const vanityViolations: Array<{ file: string; text: string; match: string }> = [];

    for (const filePath of uiFiles) {
      const content = fs.readFileSync(filePath, 'utf8');
      const uiStrings = filePath.endsWith('.html')
        ? extractUserFacingStringsFromHtml(content)
        : extractUserFacingStringsFromTsx(filePath, content);

      for (const text of uiStrings) {
        const jargonMatch = text.match(DEV_JARGON_REGEX);
        if (jargonMatch) {
          jargonViolations.push({
            file: path.relative(ZONE_DOCS_ROOT, filePath),
            text,
            match: jargonMatch[0]
          });
        }
        const vanityMatch = text.match(VANITY_LABEL_REGEX);
        if (vanityMatch) {
          vanityViolations.push({
            file: path.relative(ZONE_DOCS_ROOT, filePath),
            text,
            match: vanityMatch[0]
          });
        }
      }
    }

    expect(jargonViolations).toEqual([]);
    expect(vanityViolations).toEqual([]);
  });

  it('keeps OCR completely client-side with self-hosted assets and zero external OCR APIs or keys (V5)', () => {
    const ocrEnginePath = path.join(SRC_ROOT, 'utils', 'ocrEngine.ts');
    const ocrEngineSource = fs.readFileSync(ocrEnginePath, 'utf8');

    // Lazy dynamic import of tesseract.js, no static top-level import
    expect(ocrEngineSource).toMatch(/await\s+import\(['"]tesseract\.js['"]\)/);
    expect(ocrEngineSource).not.toMatch(/^\s*import\s+.*['"]tesseract\.js['"]/m);

    // Self-hosted same-origin worker/core/lang paths
    expect(ocrEngineSource).toContain('workerBlobURL: false');
    expect(ocrEngineSource).toContain('gzip: false');
    expect(ocrEngineSource).toContain("'/ocr/worker.min.js'");
    expect(ocrEngineSource).toContain("'/ocr/'");

    // Zero external OCR endpoints, fetch calls, or API keys
    expect(ocrEngineSource).not.toMatch(/https?:\/\/[a-z0-9.-]+/i);
    expect(ocrEngineSource).not.toMatch(/\bfetch\s*\(/);
    expect(ocrEngineSource).not.toMatch(/\b(apiKey|api_key|Authorization|Bearer|x-api-key)\b/i);

    // Asset copy script & generated public/ocr assets
    const copyScriptPath = path.join(ZONE_DOCS_ROOT, 'scripts', 'copy-ocr-assets.mjs');
    expect(fs.existsSync(copyScriptPath)).toBe(true);
    const copyScript = fs.readFileSync(copyScriptPath, 'utf8');
    expect(copyScript).toContain('worker.min.js');
    expect(copyScript).toContain('.wasm');
    expect(copyScript).toContain('eng.traineddata');

    const publicOcrDir = path.join(ZONE_DOCS_ROOT, 'public', 'ocr');
    expect(fs.existsSync(publicOcrDir)).toBe(true);
    const ocrFiles = fs.readdirSync(publicOcrDir);
    expect(ocrFiles).toContain('worker.min.js');
    expect(ocrFiles).toContain('eng.traineddata');
    expect(ocrFiles.some((f) => f.endsWith('.wasm.js'))).toBe(true);
    expect(ocrFiles.some((f) => f.endsWith('.wasm'))).toBe(true);

    for (const essential of ['worker.min.js', 'eng.traineddata']) {
      const stat = fs.statSync(path.join(publicOcrDir, essential));
      expect(stat.size).toBeGreaterThan(0);
    }

    const gitignorePath = path.join(REPO_ROOT, '.gitignore');
    const gitignore = fs.readFileSync(gitignorePath, 'utf8');
    expect(gitignore).toContain('Zone Docs/public/ocr/');
  });

  it('enforces doc_captain_blocklist and doc_channels contract in firestore.rules (V2)', () => {
    const rulesPath = path.join(REPO_ROOT, 'firestore.rules');
    const rules = fs.readFileSync(rulesPath, 'utf8');

    // Helper function contract
    expect(rules).toMatch(/function\s+isCaptainNotBlocked\s*\(\s*phone\s*\)/);
    expect(rules).toContain("phone.matches('^[0-9]{10}$')");
    expect(rules).toContain('/databases/$(database)/documents/doc_captain_blocklist/$(phone)');
    expect(rules).toContain(".data.get('active', true) == false");

    // doc_captain_blocklist match rules
    const blocklistMatch = rules.match(
      /match\s+\/doc_captain_blocklist\/\{phone\}\s*\{([\s\S]*?)\n\s{4}\}/
    );
    expect(blocklistMatch).not.toBeNull();
    const blocklistBlock = blocklistMatch![1];

    expect(blocklistBlock).toContain('allow get: if true;');
    expect(blocklistBlock).toContain('allow list: if isExecutive();');
    expect(blocklistBlock).toContain('allow create: if isAdmin() ||');
    expect(blocklistBlock).toContain('isExecutive()');
    expect(blocklistBlock).toContain('request.resource.data.phone == phone');
    expect(blocklistBlock).toContain('request.resource.data.active == true');
    expect(blocklistBlock).toContain('request.resource.data.blockedBy == request.auth.token.email.lower()');
    expect(blocklistBlock).toContain("request.resource.data.blockedByRole == 'agent'");
    expect(blocklistBlock).toContain('request.resource.data.reason.size() <= 500');
    expect(blocklistBlock).toContain('allow update, delete: if isAdmin();');

    // canCreateChannelMessage auth & expiry enforcement (R3 #1, #2)
    const canCreateMsgMatch = rules.match(
      /function\s+canCreateChannelMessage\s*\(\s*channelId\s*\)\s*\{([\s\S]*?)\n\s{4}\}/
    );
    expect(canCreateMsgMatch).not.toBeNull();
    const canCreateMsgBlock = canCreateMsgMatch![1];
    expect(canCreateMsgBlock).toContain('request.auth != null');
    expect(canCreateMsgBlock).toContain("channel.status == 'active'");
    expect(canCreateMsgBlock).toContain('channel.expiresAt is number');
    expect(canCreateMsgBlock).toContain('request.time.toMillis() < channel.expiresAt');

    // doc_channels and messages blocklist, auth & expiry enforcement
    const channelsMatch = rules.match(
      /match\s+\/doc_channels\/\{channelId\}\s*\{([\s\S]*?)\n\s{4}\}/
    );
    expect(channelsMatch).not.toBeNull();
    const channelsBlock = channelsMatch![1];

    expect(channelsBlock).toContain('allow read: if request.auth != null;');
    expect(channelsBlock).toContain('resource.data.expiresAt is number');
    expect(channelsBlock).toContain('request.time.toMillis() < resource.data.expiresAt');
    expect(channelsBlock).toContain('isCaptainNotBlocked(request.resource.data.captainPhone)');
    expect(channelsBlock).toContain('isCaptainNotBlocked(resource.data.captainPhone)');
    expect(channelsBlock).toContain('request.resource.data.captainPhone == resource.data.captainPhone');
    expect(channelsBlock).toMatch(/match\s+\/messages\/\{messageId\}/);
    expect(channelsBlock).toContain('allow read: if request.auth != null;');

    const hasInlineChannelBlockCheck = channelsBlock.includes('isCaptainNotBlocked(channel.captainPhone)');
    const hasHelperChannelBlockCheck =
      rules.includes('canCreateChannelMessage(channelId)') &&
      rules.includes('isCaptainNotBlocked(channel.captainPhone)') &&
      channelsBlock.includes('canCreateChannelMessage(channelId)');
    expect(hasInlineChannelBlockCheck || hasHelperChannelBlockCheck).toBe(true);

    // Default catch-all denies all unmatched reads & writes (R3 #1)
    const catchAllMatch = rules.match(
      /match\s+\/\{document=\*\*\}\s*\{([\s\S]*?)\n\s{4}\}/
    );
    expect(catchAllMatch).not.toBeNull();
    expect(catchAllMatch![1]).toContain('allow read, write: if false;');
    expect(catchAllMatch![1]).not.toMatch(/allow\s+read\s*:\s*if\s+true/);
  });

  it('uses support@silenvault.com as the sole support contact email across Zone Docs UI & source (R5)', () => {
    const files = collectNonTestSourceFiles();
    const emailRegex = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
    const unexpectedSupportEmails: Array<{ file: string; email: string }> = [];

    for (const filePath of files) {
      const content = fs.readFileSync(filePath, 'utf8');
      const rel = path.relative(ZONE_DOCS_ROOT, filePath).replace(/\\/g, '/');
      const uiStrings = filePath.endsWith('.html')
        ? extractUserFacingStringsFromHtml(content)
        : /\.(ts|tsx)$/i.test(filePath)
        ? extractUserFacingStringsFromTsx(filePath, content)
        : [];

      for (const text of uiStrings) {
        const matches = text.match(emailRegex) ?? [];
        for (const email of matches) {
          const lower = email.toLowerCase();
          const isPlaceholder = rel === 'src/components/AgentAllowlistModal.tsx' && lower === 'executive@ally.rapido.bike';
          if (lower !== 'support@silenvault.com' && !isPlaceholder) {
            unexpectedSupportEmails.push({ file: rel, email });
          }
        }
      }
    }

    expect(unexpectedSupportEmails).toEqual([]);
    expect(fs.readFileSync(path.join(SRC_ROOT, 'components', 'ToolsWorkspace.tsx'), 'utf8')).toContain(
      'support@silenvault.com'
    );
    expect(fs.readFileSync(path.join(SRC_ROOT, 'components', 'LegalPages.tsx'), 'utf8')).toContain(
      'support@silenvault.com'
    );
    expect(fs.readFileSync(path.join(SRC_ROOT, 'components', 'ImageMergerWorkspace.tsx'), 'utf8')).toBeTruthy();
  });

  it('enforces isolated per-site login without cross-role sessionStorage switching (V11)', () => {
    const appSource = fs.readFileSync(path.join(SRC_ROOT, 'App.tsx'), 'utf8');
    const loginGateSource = fs.readFileSync(path.join(SRC_ROOT, 'components', 'LoginGate.tsx'), 'utf8');

    for (const source of [appSource, loginGateSource]) {
      expect(source).not.toContain('INTENDED_ROLE_KEY');
      expect(source).not.toContain('zone_docs_intended_role');
    }
  });
});
