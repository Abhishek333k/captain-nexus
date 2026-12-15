import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';

export interface ImageMergerWorkspaceProps {
  onSendToRoom?: (file: File) => Promise<void>;
  canSendToRoom?: boolean;
  isRoomSending?: boolean;
}

interface LoadedImageItem {
  id: string;
  name: string;
  url: string;
  img: HTMLImageElement;
  width: number;
  height: number;
}

type MergeOrientation = 'vertical' | 'horizontal';
type BackgroundPreset = '#FFFFFF' | '#F1F5F9' | '#0F172A';
type ExportFormat = 'image/png' | 'image/jpeg';

const GAP_PRESETS: readonly number[] = [0, 12, 24];

const BACKGROUND_PRESETS: ReadonlyArray<{
  value: BackgroundPreset;
  shortLabel: string;
  label: string;
  swatchClass: string;
}> = [
  { value: '#FFFFFF', shortLabel: 'White', label: 'White (#FFFFFF)', swatchClass: 'bg-white border-slate-300' },
  { value: '#F1F5F9', shortLabel: 'Soft Gray', label: 'Soft Gray (#F1F5F9)', swatchClass: 'bg-slate-100 border-slate-300' },
  { value: '#0F172A', shortLabel: 'Dark', label: 'Dark (#0F172A)', swatchClass: 'bg-slate-900 border-slate-700' }
];

const ACCEPTED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function isAcceptedImageFile(file: File): boolean {
  if (ACCEPTED_MIME_TYPES.has(file.type.toLowerCase())) {
    return true;
  }
  return /\.(jpe?g|png|webp)$/i.test(file.name);
}

function createMergedFile(canvas: HTMLCanvasElement, format: ExportFormat): Promise<File> {
  return new Promise((resolve, reject) => {
    const ext = format === 'image/jpeg' ? 'jpg' : 'png';
    const quality = format === 'image/jpeg' ? 0.92 : undefined;

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Unable to export the merged image. Please try another format or smaller photos.'));
          return;
        }
        const file = new File([blob], `merged-document.${ext}`, {
          type: format,
          lastModified: Date.now()
        });
        resolve(file);
      },
      format,
      quality
    );
  });
}

function triggerWebDownload(file: File): void {
  const downloadUrl = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = file.name;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(downloadUrl);
  }, 1500);
}

export const ImageMergerWorkspace: React.FC<ImageMergerWorkspaceProps> = ({
  onSendToRoom,
  canSendToRoom = false,
  isRoomSending = false
}) => {
  const [images, setImages] = useState<LoadedImageItem[]>([]);
  const [orientation, setOrientation] = useState<MergeOrientation>('vertical');
  const [gap, setGap] = useState<number>(12);
  const [bgColor, setBgColor] = useState<BackgroundPreset>('#FFFFFF');
  const [format, setFormat] = useState<ExportFormat>('image/png');
  const [outputDimensions, setOutputDimensions] = useState<{ width: number; height: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlsRef = useRef<Set<string>>(new Set());

  const revokeUrl = useCallback((url: string) => {
    if (objectUrlsRef.current.has(url)) {
      URL.revokeObjectURL(url);
      objectUrlsRef.current.delete(url);
    }
  }, []);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || images.length < 2) {
      setOutputDimensions(null);
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setError('Image preview is unavailable in this browser.');
      setOutputDimensions(null);
      return;
    }

    const safeGap = Math.max(0, Math.min(200, Number(gap) || 0));

    let width = 0;
    let height = 0;

    if (orientation === 'vertical') {
      width = Math.max(...images.map((item) => item.width));
      height =
        images.reduce((sum, item) => sum + item.height, 0) + safeGap * (images.length - 1);
    } else {
      width =
        images.reduce((sum, item) => sum + item.width, 0) + safeGap * (images.length - 1);
      height = Math.max(...images.map((item) => item.height));
    }

    if (width <= 0 || height <= 0) {
      setOutputDimensions(null);
      return;
    }

    canvas.width = width;
    canvas.height = height;

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, width, height);

    if (orientation === 'vertical') {
      let y = 0;
      for (const item of images) {
        const x = Math.round((width - item.width) / 2);
        ctx.drawImage(item.img, x, y);
        y += item.height + safeGap;
      }
    } else {
      let x = 0;
      for (const item of images) {
        const y = Math.round((height - item.height) / 2);
        ctx.drawImage(item.img, x, y);
        x += item.width + safeGap;
      }
    }

    setOutputDimensions({ width, height });
  }, [images, orientation, gap, bgColor]);

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    setError(null);
    setNotice(null);

    const loaded: LoadedImageItem[] = [];
    for (const file of files) {
      if (!isAcceptedImageFile(file)) {
        setError('Only JPEG or PNG photo files are supported.');
        continue;
      }

      const url = URL.createObjectURL(file);
      objectUrlsRef.current.add(url);

      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Could not decode image'));
          el.src = url;
        });

        loaded.push({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          url,
          img,
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height
        });
      } catch {
        revokeUrl(url);
        setError(`Could not load "${file.name}". Please choose a clear photo file.`);
      }
    }

    if (loaded.length > 0) {
      setImages((prev) => [...prev, ...loaded]);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleMoveImage = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= images.length) return;
    setNotice(null);
    setImages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
  };

  const handleRemoveImage = (id: string) => {
    setNotice(null);
    setImages((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        revokeUrl(target.url);
      }
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleClearAll = () => {
    images.forEach((item) => revokeUrl(item.url));
    setImages([]);
    setOutputDimensions(null);
    setError(null);
    setNotice(null);
  };

  const handleSaveMergedImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas || images.length < 2 || isExporting) return;

    setError(null);
    setNotice(null);
    setIsExporting(true);

    try {
      const file = await createMergedFile(canvas, format);
      const isNative = Capacitor.isNativePlatform();
      let canShare = false;
      try {
        canShare =
          typeof navigator !== 'undefined' &&
          typeof navigator.canShare === 'function' &&
          navigator.canShare({ files: [file] });
      } catch {
        canShare = false;
      }

      if (canShare && typeof navigator.share === 'function') {
        try {
          await navigator.share({
            files: [file],
            title: file.name
          });
          setNotice('Merged image shared.');
          return;
        } catch (shareErr: unknown) {
          if (shareErr instanceof Error && shareErr.name === 'AbortError') {
            return;
          }
          if (isNative) {
            setError(
              onSendToRoom
                ? 'Could not save directly on this device. Tap "Use in Active Room" to send it directly.'
                : 'Could not open the device share sheet for this image.'
            );
            return;
          }
        }
      }

      if (isNative) {
        setError(
          onSendToRoom
            ? 'Direct file download is unavailable on this device. Tap "Use in Active Room" to send it directly.'
            : 'Direct file download is unavailable on this device.'
        );
        return;
      }

      triggerWebDownload(file);
      setNotice(`Saved ${file.name}.`);
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : 'Could not export merged image.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleUseInActiveRoom = async () => {
    const canvas = canvasRef.current;
    if (!canvas || images.length < 2 || !onSendToRoom || !canSendToRoom || isRoomSending || isExporting) {
      return;
    }

    setError(null);
    setNotice(null);
    setIsExporting(true);

    try {
      const file = await createMergedFile(canvas, format);
      await onSendToRoom(file);
      setNotice('Sent merged image to active room.');
    } catch (err: unknown) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not send merged image to the active room.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const hasEnoughImages = images.length >= 2;
  const busy = isExporting || isRoomSending;

  return (
    <div className="w-full max-w-5xl mx-auto p-4 sm:p-6 space-y-5 text-slate-900">
      {/* Studio Header */}
      <div
        data-tour="tour-tools-merger"
        className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F9C80E] text-[#0F172A] text-[10px] font-black uppercase tracking-wider select-none">
              Photo Studio
            </span>
            <span className="text-xs font-bold text-slate-500 select-none">
              Combine Front &amp; Back cleanly
            </span>
          </div>
          <h2 className="text-lg font-black text-[#0F172A] tracking-tight select-none">
            Image Merger
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={handleFilesSelected}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 rounded-xl bg-[#F9C80E] hover:bg-amber-400 active:scale-[0.99] text-[#0F172A] text-xs font-black cursor-pointer transition-all shadow-sm select-none"
          >
            + Add Photos
          </button>
          {images.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              disabled={busy}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 text-xs font-bold cursor-pointer transition-colors select-none"
            >
              Clear All
            </button>
          )}
        </div>
      </div>

      {/* Live Validation / Status Banner */}
      {error && (
        <div
          role="alert"
          className="px-4 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center justify-between gap-3"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-rose-700 hover:text-rose-950 font-black px-1.5 py-0.5 rounded cursor-pointer select-none"
            aria-label="Dismiss alert"
          >
            ×
          </button>
        </div>
      )}

      {notice && !error && (
        <div
          role="status"
          className="px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-between gap-3"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-700 hover:text-emerald-950 font-black px-1.5 py-0.5 rounded cursor-pointer select-none"
            aria-label="Dismiss status"
          >
            ×
          </button>
        </div>
      )}

      {/* Responsive 2-Pane Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Pane: Queue & Layout Controls */}
        <div className="lg:col-span-5 space-y-4">
          {/* Ordered Queue Card */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-[#0F172A] select-none">
                Photo Order ({images.length})
              </h3>
              <span className="text-[11px] font-semibold text-slate-500 select-none">
                #1 = Front, #2 = Back
              </span>
            </div>

            {images.length === 0 ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-7 px-4 rounded-xl border-2 border-dashed border-slate-300 hover:border-[#F9C80E] bg-slate-50 hover:bg-amber-50/40 text-center transition-colors cursor-pointer select-none"
              >
                <div className="text-xs font-black text-[#0F172A]">Tap to add Front &amp; Back photos</div>
                <div className="text-[11px] font-medium text-slate-500 mt-1">
                  Select 2 or more photos to merge them together
                </div>
              </button>
            ) : (
              <ul className="space-y-2">
                {images.map((item, idx) => (
                  <li
                    key={item.id}
                    draggable
                    onDragStart={(e) => {
                      setDraggedIndex(idx);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', String(idx));
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverIndex !== idx) {
                        setDragOverIndex(idx);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const fromIndex = draggedIndex;
                      setDraggedIndex(null);
                      setDragOverIndex(null);
                      if (fromIndex === null || fromIndex === idx) return;
                      setImages((prev) => {
                        const next = [...prev];
                        const [moved] = next.splice(fromIndex, 1);
                        if (!moved) return prev;
                        next.splice(idx, 0, moved);
                        return next;
                      });
                    }}
                    onDragEnd={() => {
                      setDraggedIndex(null);
                      setDragOverIndex(null);
                    }}
                    className={`flex items-center gap-2.5 p-2 rounded-xl border transition-colors cursor-grab active:cursor-grabbing ${
                      dragOverIndex === idx && draggedIndex !== idx
                        ? 'border-[#F9C80E] bg-amber-50/70'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <img
                      src={item.url}
                      alt={item.name}
                      className="w-11 h-11 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-[#F9C80E] text-[#0F172A] text-[10px] font-black select-none">
                          #{idx + 1}
                        </span>
                        <span className="text-xs font-bold text-[#0F172A] truncate">
                          {item.name}
                        </span>
                      </div>
                      <div className="text-[11px] font-medium text-slate-500 mt-0.5 select-none">
                        {item.width} × {item.height} px
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleMoveImage(idx, -1)}
                        disabled={idx === 0 || busy}
                        aria-label={`Move ${item.name} up`}
                        className="px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 text-xs font-black text-slate-700 cursor-pointer select-none"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveImage(idx, 1)}
                        disabled={idx === images.length - 1 || busy}
                        aria-label={`Move ${item.name} down`}
                        className="px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 text-xs font-black text-slate-700 cursor-pointer select-none"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(item.id)}
                        disabled={busy}
                        aria-label={`Remove ${item.name}`}
                        className="px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 disabled:opacity-40 text-xs font-black text-slate-500 cursor-pointer select-none"
                      >
                        ×
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Layout & Export Controls Card */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-[#0F172A] select-none">
              Layout &amp; Export
            </h3>

            {/* Orientation */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold text-slate-600 uppercase tracking-wider select-none">
                Orientation
              </div>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setOrientation('vertical')}
                  className={`py-2 px-3 rounded-lg text-xs font-black cursor-pointer transition-colors select-none ${
                    orientation === 'vertical'
                      ? 'bg-[#F9C80E] text-[#0F172A] shadow-sm'
                      : 'text-slate-700 hover:bg-white/70'
                  }`}
                >
                  Stack Vertical
                </button>
                <button
                  type="button"
                  onClick={() => setOrientation('horizontal')}
                  className={`py-2 px-3 rounded-lg text-xs font-black cursor-pointer transition-colors select-none ${
                    orientation === 'horizontal'
                      ? 'bg-[#F9C80E] text-[#0F172A] shadow-sm'
                      : 'text-slate-700 hover:bg-white/70'
                  }`}
                >
                  Side by Side
                </button>
              </div>
            </div>

            {/* Gap Presets */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold text-slate-600 uppercase tracking-wider select-none">
                Spacing Gap
              </div>
              <div className="grid grid-cols-3 gap-2">
                {GAP_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setGap(preset)}
                    className={`py-2 rounded-xl border text-xs font-black cursor-pointer transition-colors select-none ${
                      gap === preset
                        ? 'bg-[#F9C80E] border-amber-400 text-[#0F172A]'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {preset}px
                  </button>
                ))}
              </div>
            </div>

            {/* Background Presets */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold text-slate-600 uppercase tracking-wider select-none">
                Background
              </div>
              <div className="grid grid-cols-3 gap-2">
                {BACKGROUND_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setBgColor(preset.value)}
                    className={`px-2 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors select-none ${
                      bgColor === preset.value
                        ? 'bg-amber-50 border-[#F9C80E] ring-2 ring-[#F9C80E]/50 text-[#0F172A]'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className={`w-3.5 h-3.5 rounded-full border shrink-0 ${preset.swatchClass}`} />
                    <span className="text-left leading-tight">
                      <span className="block font-black">{preset.shortLabel}</span>
                      <span className="block text-[9px] font-semibold opacity-75">{preset.value}</span>
                    </span>
                  </button>
                ))}
              </div>
              <div className="text-[10px] font-semibold text-slate-500 select-none">
                Selected: {BACKGROUND_PRESETS.find((p) => p.value === bgColor)?.label}
              </div>
            </div>

            {/* Format Toggle */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold text-slate-600 uppercase tracking-wider select-none">
                Export Format
              </div>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setFormat('image/png')}
                  className={`py-2 rounded-lg text-xs font-black cursor-pointer transition-colors select-none ${
                    format === 'image/png'
                      ? 'bg-[#F9C80E] text-[#0F172A] shadow-sm'
                      : 'text-slate-700 hover:bg-white/70'
                  }`}
                >
                  PNG
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('image/jpeg')}
                  className={`py-2 rounded-lg text-xs font-black cursor-pointer transition-colors select-none ${
                    format === 'image/jpeg'
                      ? 'bg-[#F9C80E] text-[#0F172A] shadow-sm'
                      : 'text-slate-700 hover:bg-white/70'
                  }`}
                >
                  JPG
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Right Pane: Live Artboard Stage & Actions */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-[#0F172A] select-none">
              Live Preview
            </h3>
            {outputDimensions ? (
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-extrabold text-[#0F172A] select-none">
                {outputDimensions.width} × {outputDimensions.height} px
              </span>
            ) : (
              <span className="text-[11px] font-semibold text-slate-500 select-none">
                Waiting for 2+ photos
              </span>
            )}
          </div>

          {/* Crisp White Artboard */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 min-h-[260px] max-h-[440px] overflow-auto flex items-center justify-center shadow-inner">
            {hasEnoughImages ? (
              <canvas
                ref={canvasRef}
                className="max-w-full max-h-[380px] object-contain rounded-lg border border-slate-200 shadow-sm"
              />
            ) : (
              <div className="text-center space-y-2 py-8 px-4 select-none">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-lg font-black text-[#0F172A]">
                  +
                </div>
                <div className="text-sm font-black text-[#0F172A]">
                  {images.length === 1 ? 'Add 1 more photo to preview' : 'No photos merged yet'}
                </div>
                <p className="text-xs font-medium text-slate-500 max-w-xs mx-auto">
                  Add two or more photos in the queue to preview your merged document here.
                </p>
              </div>
            )}
          </div>

          {/* Primary & Room CTAs */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleSaveMergedImage}
              disabled={!hasEnoughImages || busy}
              className="flex-1 py-3 px-4 rounded-xl bg-[#F9C80E] hover:bg-amber-400 disabled:bg-slate-200 disabled:text-slate-500 text-[#0F172A] text-xs font-black cursor-pointer disabled:cursor-not-allowed transition-colors shadow-sm select-none"
            >
              {isExporting && !isRoomSending ? 'Preparing Image...' : 'Save Merged Image'}
            </button>

            {onSendToRoom && (
              <button
                type="button"
                onClick={handleUseInActiveRoom}
                disabled={!hasEnoughImages || !canSendToRoom || busy}
                className="flex-1 py-3 px-4 rounded-xl bg-[#0F172A] hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-black cursor-pointer disabled:cursor-not-allowed transition-colors shadow-sm select-none"
              >
                {isRoomSending ? 'Sending to Room...' : 'Use in Active Room'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
