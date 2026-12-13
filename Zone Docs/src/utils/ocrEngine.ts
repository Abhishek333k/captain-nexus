import { OcrExtractionResult, parseIndianDocumentOcr } from './ocrParser';

export interface OcrExtractOptions {
  docCategoryHint?: string;
  onProgress?: (percent: number) => void;
}

type TesseractWorkerInstance = {
  recognize: (image: HTMLCanvasElement | Blob | string) => Promise<{
    data: { text: string; confidence: number };
  }>;
  terminate: () => Promise<unknown>;
};

let workerPromise: Promise<TesseractWorkerInstance> | null = null;
let workerEpoch = 0;
let activeProgressCallback: ((percent: number) => void) | null = null;
let activeAbortReject: ((err: Error) => void) | null = null;
let activeJobKey: string | null = null;
let activeJobPromise: Promise<OcrExtractionResult> | null = null;
let jobQueue: Promise<void> = Promise.resolve();

const IMAGE_READ_ERROR = 'Unable to read this image for text extraction.';
const EXTRACTION_FAILED_ERROR = 'Text extraction could not complete. Please try again.';
const EXTRACTION_CANCELLED_ERROR = 'Text extraction was cancelled.';

function isCrossOriginHttpUrl(url: string): boolean {
  if (!/^https?:\/\//i.test(url)) return false;
  if (typeof window === 'undefined') return true;
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.origin !== window.location.origin;
  } catch {
    return true;
  }
}

function loadImageElement(imageUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const lower = imageUrl.trim().toLowerCase();

    if (!lower.startsWith('data:') && !lower.startsWith('blob:') && isCrossOriginHttpUrl(imageUrl)) {
      img.crossOrigin = 'anonymous';
    }

    img.onload = () => {
      if (img.naturalWidth === 0 || img.naturalHeight === 0) {
        reject(new Error(IMAGE_READ_ERROR));
        return;
      }
      resolve(img);
    };
    img.onerror = () => reject(new Error(IMAGE_READ_ERROR));
    img.src = imageUrl;
  });
}

function preprocessImageToCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;

  if (!srcWidth || !srcHeight) {
    throw new Error(IMAGE_READ_ERROR);
  }

  let targetWidth = srcWidth;
  let targetHeight = srcHeight;

  if (srcWidth < 1000) {
    const targetMinWidth = Math.min(1400, Math.round(srcWidth * 2));
    const scale = targetMinWidth / srcWidth;
    targetWidth = Math.round(srcWidth * scale);
    targetHeight = Math.round(srcHeight * scale);
  }

  const maxDimension = 2400;
  if (targetWidth > maxDimension || targetHeight > maxDimension) {
    const clampRatio = Math.min(maxDimension / targetWidth, maxDimension / targetHeight);
    targetWidth = Math.max(1, Math.round(targetWidth * clampRatio));
    targetHeight = Math.max(1, Math.round(targetHeight * clampRatio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error(IMAGE_READ_ERROR);
  }

  try {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);
    const pixels = imageData.data;
    const totalPixels = targetWidth * targetHeight;
    const histogram = new Uint32Array(256);

    // Pass 1: convert to grayscale luminance and collect histogram
    for (let i = 0; i < pixels.length; i += 4) {
      const lum = Math.round(
        0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]
      );
      pixels[i] = lum;
      pixels[i + 1] = lum;
      pixels[i + 2] = lum;
      histogram[lum] += 1;
    }

    // Find 1st and 99th percentile bounds for gentle contrast stretch
    const lowThreshold = Math.floor(totalPixels * 0.01);
    const highThreshold = Math.ceil(totalPixels * 0.99);
    let cumulative = 0;
    let pLow = 0;
    let pHigh = 255;

    for (let v = 0; v < 256; v += 1) {
      cumulative += histogram[v];
      if (cumulative >= lowThreshold) {
        pLow = v;
        break;
      }
    }

    cumulative = 0;
    for (let v = 0; v < 256; v += 1) {
      cumulative += histogram[v];
      if (cumulative >= highThreshold) {
        pHigh = v;
        break;
      }
    }

    const span = pHigh - pLow;
    if (span >= 20 && (pLow > 8 || pHigh < 245)) {
      const scale = 255 / span;
      for (let i = 0; i < pixels.length; i += 4) {
        const stretched = Math.max(0, Math.min(255, Math.round((pixels[i] - pLow) * scale)));
        pixels[i] = stretched;
        pixels[i + 1] = stretched;
        pixels[i + 2] = stretched;
      }
    }

    ctx.putImageData(imageData, 0, 0);
    return canvas;
  } catch {
    throw new Error(IMAGE_READ_ERROR);
  }
}

async function getOrCreateWorker(expectedEpoch: number): Promise<TesseractWorkerInstance> {
  if (expectedEpoch !== workerEpoch) {
    throw new Error(EXTRACTION_CANCELLED_ERROR);
  }
  if (workerPromise) {
    return workerPromise;
  }

  const createdPromise = (async () => {
    const tesseract = await import('tesseract.js');
    const origin = window.location.origin;

    const worker = await tesseract.createWorker('eng', 1, {
      workerBlobURL: false,
      gzip: false,
      workerPath: new URL('/ocr/worker.min.js', origin).href,
      corePath: new URL('/ocr/', origin).href,
      langPath: new URL('/ocr/', origin).href,
      errorHandler: () => {},
      logger: (message) => {
        if (!activeProgressCallback) return;
        if (message && typeof message.progress === 'number') {
          const base =
            message.status === 'recognizing text'
              ? 35 + Math.round(message.progress * 65)
              : Math.round(message.progress * 35);
          activeProgressCallback(Math.max(0, Math.min(99, base)));
        }
      }
    });

    if (expectedEpoch !== workerEpoch) {
      await worker.terminate().catch(() => {});
      throw new Error(EXTRACTION_CANCELLED_ERROR);
    }

    return worker as unknown as TesseractWorkerInstance;
  })();

  workerPromise = createdPromise;

  try {
    return await createdPromise;
  } catch (err) {
    if (workerPromise === createdPromise) {
      workerPromise = null;
    }
    throw err;
  }
}

export async function terminateOcrWorker(): Promise<void> {
  workerEpoch += 1;
  activeProgressCallback = null;
  activeJobPromise = null;
  activeJobKey = null;

  const abortReject = activeAbortReject;
  activeAbortReject = null;
  if (abortReject) {
    abortReject(new Error(EXTRACTION_CANCELLED_ERROR));
  }

  const pendingWorker = workerPromise;
  workerPromise = null;
  if (!pendingWorker) return;

  try {
    const worker = await pendingWorker;
    await worker.terminate();
  } catch {
    // Ignore teardown errors
  }
}

async function runExtractionJob(
  imageUrl: string,
  options?: OcrExtractOptions
): Promise<OcrExtractionResult> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error(IMAGE_READ_ERROR);
  }
  if (!imageUrl || !imageUrl.trim()) {
    throw new Error(IMAGE_READ_ERROR);
  }

  const jobEpoch = workerEpoch;
  const abortPromise = new Promise<never>((_, reject) => {
    activeAbortReject = reject;
  });

  try {
    options?.onProgress?.(5);
    const img = await Promise.race([loadImageElement(imageUrl), abortPromise]);
    if (jobEpoch !== workerEpoch) {
      throw new Error(EXTRACTION_CANCELLED_ERROR);
    }

    const canvas = preprocessImageToCanvas(img);
    options?.onProgress?.(15);

    activeProgressCallback = options?.onProgress ?? null;
    const worker = await Promise.race([getOrCreateWorker(jobEpoch), abortPromise]);
    if (jobEpoch !== workerEpoch) {
      throw new Error(EXTRACTION_CANCELLED_ERROR);
    }

    const response = await Promise.race([worker.recognize(canvas), abortPromise]);
    if (jobEpoch !== workerEpoch) {
      throw new Error(EXTRACTION_CANCELLED_ERROR);
    }

    options?.onProgress?.(100);

    const rawText = response?.data?.text ?? '';
    const confidence = response?.data?.confidence ?? 0;

    return parseIndianDocumentOcr(rawText, {
      docCategoryHint: options?.docCategoryHint,
      confidence
    });
  } catch (err) {
    if (jobEpoch === workerEpoch) {
      await terminateOcrWorker();
    }
    if (err instanceof Error && (err.message === IMAGE_READ_ERROR || err.message === EXTRACTION_CANCELLED_ERROR)) {
      throw err;
    }
    throw new Error(EXTRACTION_FAILED_ERROR);
  } finally {
    activeProgressCallback = null;
    activeAbortReject = null;
  }
}

export function extractDocumentInfoFromImage(
  imageUrl: string,
  options?: OcrExtractOptions
): Promise<OcrExtractionResult> {
  const key = `${imageUrl}::${options?.docCategoryHint ?? ''}`;
  if (activeJobPromise && activeJobKey === key) {
    return activeJobPromise;
  }

  const nextJob = jobQueue.then(() => {
    activeJobKey = key;
    return runExtractionJob(imageUrl, options);
  });

  activeJobPromise = nextJob;
  jobQueue = nextJob.then(
    () => {
      if (activeJobPromise === nextJob) {
        activeJobPromise = null;
        activeJobKey = null;
      }
    },
    () => {
      if (activeJobPromise === nextJob) {
        activeJobPromise = null;
        activeJobKey = null;
      }
    }
  );

  return nextJob;
}
