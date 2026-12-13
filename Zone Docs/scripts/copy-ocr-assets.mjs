import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const nodeModulesDir = path.join(projectRoot, 'node_modules');
const outDir = path.join(projectRoot, 'public', 'ocr');

function ensureFileNonEmpty(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing OCR asset: ${filePath}`);
  }
  const stat = fs.statSync(filePath);
  if (!stat.isFile() || stat.size === 0) {
    throw new Error(`Empty or invalid OCR asset: ${filePath}`);
  }
}

function resolveTrainedDataGzPath() {
  const candidates = [
    path.join(nodeModulesDir, '@tesseract.js-data', 'eng', '4.0.0_best_int', 'eng.traineddata.gz'),
    path.join(nodeModulesDir, '@tesseract.js-data', 'eng', '4.0.0', 'eng.traineddata.gz'),
    path.join(nodeModulesDir, '@tesseract.js-data', 'eng', 'eng.traineddata.gz')
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error('Could not locate eng.traineddata.gz in @tesseract.js-data/eng.');
}

function main() {
  fs.mkdirSync(outDir, { recursive: true });

  const copiedFiles = [];

  // 1. Copy tesseract.js browser worker script
  const workerSrc = path.join(nodeModulesDir, 'tesseract.js', 'dist', 'worker.min.js');
  ensureFileNonEmpty(workerSrc);
  const workerDest = path.join(outDir, 'worker.min.js');
  fs.copyFileSync(workerSrc, workerDest);
  ensureFileNonEmpty(workerDest);
  copiedFiles.push('worker.min.js');

  // 2. Copy all tesseract.js-core .wasm.js and .wasm files
  const coreDir = path.join(nodeModulesDir, 'tesseract.js-core');
  if (!fs.existsSync(coreDir)) {
    throw new Error(`Missing tesseract.js-core directory at ${coreDir}`);
  }
  const coreEntries = fs.readdirSync(coreDir);
  const coreAssets = coreEntries.filter(
    (name) => name.endsWith('.wasm.js') || name.endsWith('.wasm')
  );
  if (coreAssets.length === 0) {
    throw new Error('No .wasm.js or .wasm files found in tesseract.js-core.');
  }

  for (const fileName of coreAssets) {
    const src = path.join(coreDir, fileName);
    const dest = path.join(outDir, fileName);
    ensureFileNonEmpty(src);
    fs.copyFileSync(src, dest);
    ensureFileNonEmpty(dest);
    copiedFiles.push(fileName);
  }

  // 3. Extract uncompressed eng.traineddata (served with gzip: false to avoid double-decompression)
  const trainedDataGzSrc = resolveTrainedDataGzPath();
  ensureFileNonEmpty(trainedDataGzSrc);
  const compressed = fs.readFileSync(trainedDataGzSrc);
  const uncompressed = zlib.gunzipSync(compressed);
  if (!uncompressed || uncompressed.length === 0) {
    throw new Error('Gunzipped eng.traineddata is empty.');
  }
  const trainedDataDest = path.join(outDir, 'eng.traineddata');
  fs.writeFileSync(trainedDataDest, uncompressed);
  ensureFileNonEmpty(trainedDataDest);
  copiedFiles.push('eng.traineddata');

  console.log(`[copy-ocr-assets] Prepared ${copiedFiles.length} OCR assets in ${outDir}`);
}

main();
