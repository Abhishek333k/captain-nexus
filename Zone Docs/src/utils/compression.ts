import { collection, doc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { ChannelAttachment, UserRole } from '../types';

/**
 * Client-side image optimization and message helpers for Zone Docs uploads.
 * Preserves sharp text readability for documents while keeping payloads compact.
 */
export interface CompressedResult {
  blob: Blob;
  fileName: string;
  mimeType: string;
  originalBytes: number;
  compressedBytes: number;
}

export const MAX_RAW_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_STORED_BYTES = 650 * 1024;
export const MAX_DATA_URL_CHARS = 900_000;
export const MAX_MESSAGE_TEXT_CHARS = 4_000;

const MAX_DIMENSION = 1600;
const WEBP_QUALITY_STEPS = [0.82, 0.65, 0.5] as const;

export async function compressDocumentFile(file: File): Promise<CompressedResult> {
  const originalBytes = file.size;

  if (file.type === 'application/pdf') {
    return {
      blob: file,
      fileName: file.name,
      mimeType: 'application/pdf',
      originalBytes,
      compressedBytes: originalBytes
    };
  }

  if (file.type === 'image/svg+xml') {
    throw new Error('SVG files are not supported. Please upload a PNG, JPG, or PDF.');
  }

  if (file.type.startsWith('image/')) {
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      throw new Error('Unable to read this image file. Please choose another photo.');
    }

    try {
      let { width, height } = bitmap;

      if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
        const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        bitmap.close();
        return {
          blob: file,
          fileName: file.name,
          mimeType: file.type,
          originalBytes,
          compressedBytes: originalBytes
        };
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(bitmap, 0, 0, width, height);
      bitmap.close();

      const outType = 'image/webp';
      const baseName = file.name.replace(/\.[^.]+$/, '');
      let smallestBlob: Blob | null = null;

      for (const quality of WEBP_QUALITY_STEPS) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), outType, quality)
        );
        if (!blob) continue;

        if (!smallestBlob || blob.size < smallestBlob.size) {
          smallestBlob = blob;
        }

        if (
          blob.size <= MAX_STORED_BYTES &&
          (blob.size < originalBytes || originalBytes > MAX_STORED_BYTES)
        ) {
          return {
            blob,
            fileName: `${baseName}.webp`,
            mimeType: outType,
            originalBytes,
            compressedBytes: blob.size
          };
        }
      }

      if (
        smallestBlob &&
        (smallestBlob.size < originalBytes || originalBytes > MAX_STORED_BYTES)
      ) {
        return {
          blob: smallestBlob,
          fileName: `${baseName}.webp`,
          mimeType: outType,
          originalBytes,
          compressedBytes: smallestBlob.size
        };
      }
    } catch {
      bitmap.close();
      // Fallback to original decoded image if canvas export fails
    }
  }

  return {
    blob: file,
    fileName: file.name,
    mimeType: file.type || 'application/octet-stream',
    originalBytes,
    compressedBytes: originalBytes
  };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(blob);
  });
}

export async function prepareAttachmentUpload(
  file: File,
  docCategory?: string
): Promise<ChannelAttachment> {
  if (!file || file.size === 0) {
    throw new Error('Selected file is empty.');
  }

  const mime = file.type ?? '';
  if (mime === 'image/svg+xml') {
    throw new Error('SVG files are not supported. Please upload a PNG, JPG, or PDF.');
  }

  const isImage = mime.startsWith('image/');
  const isPdf = mime === 'application/pdf';

  if (!isImage && !isPdf) {
    throw new Error('Only PNG, JPG, or standard photo images and PDFs are supported.');
  }

  if (isImage && file.size > MAX_RAW_IMAGE_BYTES) {
    throw new Error('Selected photo exceeds the 10 MB limit.');
  }

  if (isPdf && file.size > MAX_STORED_BYTES) {
    throw new Error('Selected PDF exceeds the 650 KB limit. Please choose a smaller PDF or photo.');
  }

  const processed = await compressDocumentFile(file);
  if (processed.compressedBytes > MAX_STORED_BYTES) {
    throw new Error('Selected file exceeds the 650 KB limit. Please choose a smaller photo or PDF.');
  }

  const url = await blobToDataUrl(processed.blob);
  if (!url || url.length > MAX_DATA_URL_CHARS) {
    throw new Error('Selected file is too large to send. Please choose a smaller photo or PDF.');
  }

  return {
    name: processed.fileName,
    ...(docCategory ? { docCategory } : {}),
    mimeType: processed.mimeType,
    url,
    originalBytes: processed.originalBytes,
    compressedBytes: processed.compressedBytes
  };
}

export async function sendChannelMessage(
  channelId: string,
  params: {
    senderRole: UserRole;
    senderLabel: string;
    text: string;
    attachment?: ChannelAttachment;
  }
): Promise<void> {
  if (!channelId) {
    throw new Error('No active room selected.');
  }

  const trimmed = (params.text ?? '').trim().slice(0, MAX_MESSAGE_TEXT_CHARS);
  if (!trimmed && !params.attachment) {
    return;
  }

  const now = Date.now();
  const previewText = params.attachment
    ? `📎 [${params.attachment.docCategory ?? 'Doc'}] ${params.attachment.name}`
    : trimmed;
  const lastMessage = previewText.slice(0, 240);

  const batch = writeBatch(db);
  const messageRef = doc(collection(db, 'doc_channels', channelId, 'messages'));
  batch.set(messageRef, {
    senderRole: params.senderRole,
    senderLabel: params.senderLabel,
    text: trimmed,
    ...(params.attachment ? { attachment: params.attachment } : {}),
    createdAt: now
  });
  batch.update(doc(db, 'doc_channels', channelId), {
    lastMessage,
    lastUpdatedAt: now
  });
  await batch.commit();
}
