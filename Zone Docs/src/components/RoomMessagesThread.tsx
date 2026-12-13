import React, { useEffect, useRef } from 'react';
import { ChannelAttachment, RoomMessagesThreadProps } from '../types';
import { formatBytes } from '../utils/compression';

interface ExtendedRoomMessagesThreadProps extends RoomMessagesThreadProps {
  onExtractOcr?: (attachment: ChannelAttachment, docCategory?: string) => void;
}

export const RoomMessagesThread: React.FC<ExtendedRoomMessagesThreadProps> = ({
  messages,
  viewerRole,
  theme,
  onPreviewAttachment,
  onExtractOcr,
  hasEarlier = false,
  loadingEarlier = false,
  onLoadEarlier,
  loading = false,
  emptyLabel = 'No messages yet.'
}) => {
  const endRef = useRef<HTMLDivElement>(null);
  const lastNewestIdRef = useRef<string | null>(null);

  useEffect(() => {
    const newestId = messages.length > 0 ? messages[messages.length - 1]?.id ?? null : null;
    if (newestId && newestId !== lastNewestIdRef.current) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
    lastNewestIdRef.current = newestId;
  }, [messages]);

  const isLight = theme === 'light';

  if (loading && messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-xs text-slate-400 select-none">
        Loading messages...
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3">
      {hasEarlier && onLoadEarlier && (
        <div className="flex justify-center">
          <button
            type="button"
            disabled={loadingEarlier}
            onClick={onLoadEarlier}
            className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer disabled:opacity-50 select-none ${
              isLight
                ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
            }`}
          >
            {loadingEarlier ? 'Loading earlier...' : 'Load earlier messages'}
          </button>
        </div>
      )}

      {messages.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400 select-none">{emptyLabel}</div>
      ) : (
        messages.map((msg) => {
          const isMine = msg.senderRole === viewerRole;
          const bubbleCls = isLight
            ? msg.senderRole === 'admin'
              ? 'bg-amber-50 border-amber-300 text-slate-900'
              : isMine
              ? 'bg-[#FFF8D6] border-amber-300 text-slate-900'
              : 'bg-white border-slate-200 text-slate-900'
            : msg.senderRole === 'admin'
            ? 'bg-purple-950/60 border-purple-500/40 text-purple-100'
            : isMine
            ? 'bg-emerald-950/70 border-emerald-500/30 text-slate-100'
            : 'bg-slate-900 border-slate-800 text-slate-100';

          const senderLabel =
            viewerRole === 'captain' && isMine
              ? 'You'
              : viewerRole === 'captain'
              ? msg.senderLabel
              : `${msg.senderLabel ?? 'User'} (${msg.senderRole})`;

          return (
            <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
              <div className={`max-w-[86%] sm:max-w-[72%] rounded-2xl p-3 border text-xs shadow-sm ${bubbleCls}`}>
                <div className={`text-[10px] font-bold mb-1 select-none ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  {senderLabel}
                </div>

                {msg.attachment && (
                  <div className="mb-2">
                    <button
                      type="button"
                      onClick={() => onPreviewAttachment(msg.attachment!)}
                      className={`w-full text-left cursor-pointer rounded-xl overflow-hidden border transition-colors select-none block ${
                        isLight
                          ? 'border-slate-200 bg-slate-50 hover:border-amber-400'
                          : 'border-slate-700/80 bg-slate-950/70 hover:border-amber-400'
                      }`}
                    >
                      {msg.attachment.docCategory && (
                        <div
                          className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider border-b ${
                            isLight
                              ? 'bg-amber-100/70 text-amber-900 border-amber-200'
                              : 'bg-amber-400/15 text-amber-300 border-slate-800'
                          }`}
                        >
                          {msg.attachment.docCategory}
                        </div>
                      )}
                      {msg.attachment.mimeType?.startsWith('image/') ? (
                        <img
                          src={msg.attachment.url}
                          alt={msg.attachment.name}
                          loading="lazy"
                          decoding="async"
                          className="max-h-56 w-full object-cover"
                        />
                      ) : (
                        <div className="p-3 flex items-center gap-2">
                          <span className="text-lg">📄</span>
                          <div className="min-w-0">
                            <div className={`font-bold text-xs truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
                              {msg.attachment.name}
                            </div>
                            <div className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                              PDF • {formatBytes(msg.attachment.compressedBytes ?? 0)}
                            </div>
                          </div>
                        </div>
                      )}
                    </button>

                    {(viewerRole === 'agent' || viewerRole === 'admin') &&
                      msg.attachment.mimeType?.startsWith('image/') && (
                        <div className="mt-1.5 flex justify-end">
                          <button
                            type="button"
                            onClick={() => onExtractOcr?.(msg.attachment!, msg.attachment!.docCategory)}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors select-none ${
                              isLight
                                ? 'bg-amber-50 hover:bg-[#F9C80E] border-amber-300 text-slate-950'
                                : 'bg-slate-800 hover:bg-[#F9C80E] hover:text-slate-950 border-slate-700 text-amber-300'
                            }`}
                          >
                            <span>Extract Info</span>
                            <span className="px-1.5 py-0.5 rounded bg-slate-950 text-[#F9C80E] text-[9px] font-black uppercase tracking-wider">
                              BETA
                            </span>
                          </button>
                        </div>
                      )}
                  </div>
                )}

                {msg.text && <p className="whitespace-pre-wrap leading-relaxed text-[13px] select-text">{msg.text}</p>}

                <div className={`text-[9px] mt-1 text-right select-none ${isLight ? 'text-slate-400' : 'text-slate-500'}`}>
                  {new Date(msg.createdAt ?? Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            </div>
          );
        })
      )}
      <div ref={endRef} />
    </div>
  );
};

export default RoomMessagesThread;
