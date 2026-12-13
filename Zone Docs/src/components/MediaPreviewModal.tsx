import React, { useEffect, useState } from 'react';
import { ChannelAttachment } from '../types';
import { formatBytes } from '../utils/compression';
import { BetaOcrPanel } from './BetaOcrPanel';

interface MediaPreviewModalProps {
  attachment: ChannelAttachment | null;
  onClose: () => void;
  allowOcr?: boolean;
  docCategoryHint?: string;
  autoExtractOcr?: boolean;
}

export const MediaPreviewModal: React.FC<MediaPreviewModalProps> = ({
  attachment,
  onClose,
  allowOcr = false,
  docCategoryHint,
  autoExtractOcr = false
}) => {
  const [isOcrOpen, setIsOcrOpen] = useState(false);

  useEffect(() => {
    if (!attachment) {
      setIsOcrOpen(false);
      return;
    }
    const isImage = attachment.mimeType?.startsWith('image/');
    setIsOcrOpen(Boolean(allowOcr && autoExtractOcr && isImage));
  }, [attachment, allowOcr, autoExtractOcr]);

  useEffect(() => {
    if (!attachment) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [attachment, onClose]);

  if (!attachment) return null;

  const isPdf = attachment.mimeType === 'application/pdf';
  const canShowOcr = Boolean(allowOcr && !isPdf && attachment.mimeType?.startsWith('image/'));
  const orig = attachment.originalBytes ?? 0;
  const stored = attachment.compressedBytes ?? 0;
  const savedPct = orig > 0 ? Math.max(0, Math.round((1 - stored / orig) * 100)) : 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex flex-col select-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      onClick={onClose}
    >
      <div
        className="h-14 px-4 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-900/90 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <div className="text-sm font-bold text-white truncate select-text">{attachment.name}</div>
          <div className="text-[11px] text-slate-400">
            {formatBytes(stored)}
            {savedPct > 0 && ` (${savedPct}% smaller)`}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canShowOcr && (
            <button
              type="button"
              onClick={() => setIsOcrOpen((prev) => !prev)}
              className={`px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors select-none ${
                isOcrOpen
                  ? 'bg-white text-slate-950 hover:bg-amber-50'
                  : 'bg-[#F9C80E] text-slate-950 hover:bg-amber-400'
              }`}
            >
              <span>{isOcrOpen ? 'Hide Info' : 'Extract Info'}</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-950 text-[#F9C80E] text-[9px] font-black uppercase tracking-wider">
                BETA
              </span>
            </button>
          )}
          <a
            href={attachment.url}
            download={attachment.name}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors select-none"
          >
            Download ⬇
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-sm flex items-center justify-center cursor-pointer select-none"
          >
            ✕
          </button>
        </div>
      </div>

      <div
        className={`flex-1 flex flex-col ${
          canShowOcr && isOcrOpen ? 'lg:flex-row lg:items-stretch' : 'items-center justify-center'
        } gap-4 p-4 overflow-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`flex items-center justify-center ${
            canShowOcr && isOcrOpen ? 'lg:flex-1 min-h-0' : 'w-full h-full'
          }`}
        >
          {isPdf ? (
            <iframe
              src={attachment.url}
              title={attachment.name}
              className="w-full max-w-4xl h-full min-h-[75vh] rounded-xl border border-slate-700 bg-white"
            />
          ) : (
            <img
              src={attachment.url}
              alt={attachment.name}
              className={`max-w-full ${
                canShowOcr && isOcrOpen ? 'max-h-[50vh] lg:max-h-[82vh]' : 'max-h-[85vh]'
              } rounded-xl shadow-2xl border border-slate-800 object-contain`}
            />
          )}
        </div>

        {canShowOcr && isOcrOpen && (
          <div className="w-full lg:w-[400px] xl:w-[440px] shrink-0 flex items-start justify-center">
            <BetaOcrPanel
              imageUrl={attachment.url}
              docCategoryHint={docCategoryHint ?? attachment.docCategory}
              autoStart={true}
              onClose={() => setIsOcrOpen(false)}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default MediaPreviewModal;
