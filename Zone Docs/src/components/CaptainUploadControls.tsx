import React, { useEffect, useRef, useState } from 'react';

export interface CaptainUploadControlsProps {
  disabled: boolean;
  isUploading: boolean;
  isSending?: boolean;
  draftText: string;
  onDraftChange: (value: string) => void;
  onSendText: () => void;
  onSelectFile: (file: File) => void;
}

export const CaptainUploadControls: React.FC<CaptainUploadControlsProps> = ({
  disabled,
  isUploading,
  isSending = false,
  draftText,
  onDraftChange,
  onSendText,
  onSelectFile
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const attachmentWrapperRef = useRef<HTMLDivElement>(null);

  const controlsDisabled = disabled || isUploading || isSending;

  useEffect(() => {
    if (controlsDisabled) {
      setMenuOpen(false);
    }
  }, [controlsDisabled]);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerOutside = (event: PointerEvent | MouseEvent) => {
      const target = event.target as Node | null;
      if (attachmentWrapperRef.current && target && !attachmentWrapperRef.current.contains(target)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerOutside);
    document.addEventListener('mousedown', handlePointerOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerOutside);
      document.removeEventListener('mousedown', handlePointerOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      onSelectFile(file);
    }
  };

  const handlePickCamera = () => {
    setMenuOpen(false);
    cameraInputRef.current?.click();
  };

  const handlePickGallery = () => {
    setMenuOpen(false);
    galleryInputRef.current?.click();
  };

  const isMenuVisible = menuOpen && !controlsDisabled;

  return (
    <div className="p-3 border-t border-slate-200 bg-white shrink-0 shadow-[0_-2px_10px_rgba(0,0,0,0.04)] select-none">
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
        data-testid="captain-camera-input"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*,application/pdf"
        onChange={handleFileChange}
        className="hidden"
        data-testid="captain-gallery-input"
      />

      <div className="flex items-center gap-2">
        <div ref={attachmentWrapperRef} className="relative shrink-0">
          {isMenuVisible && (
            <div
              role="menu"
              aria-label="Attachment options"
              className="absolute bottom-full left-0 mb-2 z-20 bg-white border border-amber-300 shadow-lg rounded-xl overflow-hidden min-w-[176px] divide-y divide-slate-100 select-none"
            >
              <button
                type="button"
                role="menuitem"
                onClick={handlePickCamera}
                className="min-h-[44px] w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left text-slate-950 font-bold text-xs hover:bg-[#F9C80E]/25 focus:bg-[#F9C80E]/25 focus:outline-none cursor-pointer select-none"
              >
                <svg
                  className="w-4 h-4 text-slate-900 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                  <circle cx="12" cy="13" r="3" />
                </svg>
                <span>Camera</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={handlePickGallery}
                className="min-h-[44px] w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left text-slate-950 font-bold text-xs hover:bg-[#F9C80E]/25 focus:bg-[#F9C80E]/25 focus:outline-none cursor-pointer select-none"
              >
                <svg
                  className="w-4 h-4 text-slate-900 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
                <span>Gallery / Files</span>
              </button>
            </div>
          )}

          <button
            type="button"
            disabled={controlsDisabled}
            aria-label="Attach document"
            aria-haspopup="menu"
            aria-expanded={isMenuVisible}
            aria-busy={isUploading || undefined}
            onClick={() => setMenuOpen((prev) => !prev)}
            className={`min-h-[44px] min-w-[44px] rounded-xl border inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed select-none ${
              isMenuVisible
                ? 'bg-[#F9C80E] border-amber-400 text-slate-950 shadow-xs'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-[#F9C80E]/20 hover:border-amber-300 hover:text-slate-950'
            }`}
          >
            {isUploading ? (
              <svg
                className="w-5 h-5 animate-spin text-slate-900"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z" />
              </svg>
            ) : (
              <svg
                className="w-5 h-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
              </svg>
            )}
          </button>
        </div>

        <input
          type="text"
          placeholder={disabled ? 'Session closed' : 'Type a message...'}
          disabled={disabled}
          value={draftText}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              onSendText();
            }
          }}
          className="flex-1 min-w-0 min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-[#F9C80E] focus:bg-white focus:outline-none disabled:opacity-50 select-text"
        />
        <button
          type="button"
          disabled={controlsDisabled}
          onClick={onSendText}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F9C80E] hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-50 shrink-0 shadow-sm select-none"
        >
          Send
        </button>
      </div>
    </div>
  );
};
