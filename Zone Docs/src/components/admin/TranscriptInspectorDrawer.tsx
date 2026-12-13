import React, { useEffect, useRef, useState } from 'react';
import { ChannelAttachment, DOC_CATEGORY_OPTIONS, DocChannel } from '../../types';
import { useRoomMessages } from '../../hooks/useRoomMessages';
import { prepareAttachmentUpload, sendChannelMessage } from '../../utils/compression';
import { blockCaptainPhone, isCaptainPhoneBlocked, unblockCaptainPhone } from '../../utils/blocklist';
import { CountdownBadge } from '../CountdownBadge';
import { RoomMessagesThread } from '../RoomMessagesThread';

interface TranscriptInspectorDrawerProps {
  channel: DocChannel;
  adminLabel: string;
  mutating: boolean;
  onCloseDrawer: () => void;
  onCloseChannel: (channel: DocChannel) => void;
  onToggleFreeze: (channel: DocChannel) => void;
  onPreviewAttachment: (attachment: ChannelAttachment) => void;
  onExtractOcr?: (attachment: ChannelAttachment, docCategory?: string) => void;
}

export const TranscriptInspectorDrawer: React.FC<TranscriptInspectorDrawerProps> = ({
  channel, adminLabel, mutating, onCloseDrawer, onCloseChannel, onToggleFreeze, onPreviewAttachment, onExtractOcr
}) => {
  const { messages, loading, error: messagesError, hasEarlier, loadingEarlier, loadEarlier } =
    useRoomMessages(channel, { pageSize: 50 });

  const [docCategory, setDocCategory] = useState<string>(DOC_CATEGORY_OPTIONS[2]);
  const [draftText, setDraftText] = useState('');
  const [sending, setSending] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [isCaptainBlocked, setIsCaptainBlocked] = useState(false);
  const [blockBusy, setBlockBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setComposerError(null);
    setDraftText('');
  }, [channel.id]);

  useEffect(() => {
    let cancelled = false;
    setIsCaptainBlocked(false);
    if (!channel.captainPhone) return;
    isCaptainPhoneBlocked(channel.captainPhone)
      .then((res) => {
        if (!cancelled) setIsCaptainBlocked(res.blocked);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [channel.captainPhone]);

  const handleToggleCaptainBlock = async () => {
    if (!channel.captainPhone || blockBusy) return;
    setBlockBusy(true);
    setComposerError(null);
    try {
      if (isCaptainBlocked) {
        await unblockCaptainPhone(channel.captainPhone);
        setIsCaptainBlocked(false);
      } else {
        await blockCaptainPhone({
          phone: channel.captainPhone,
          reason: 'Blocked from session inspector',
          actorEmail: adminLabel || 'Admin',
          actorRole: 'admin'
        });
        setIsCaptainBlocked(true);
      }
    } catch (err) {
      setComposerError(err instanceof Error ? err.message : 'Unable to update blocklist.');
    } finally {
      setBlockBusy(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCloseDrawer]);

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftText.trim() || sending) return;
    setSending(true);
    setComposerError(null);
    try {
      await sendChannelMessage(channel.id, { senderRole: 'admin', senderLabel: adminLabel || 'Admin', text: draftText });
      setDraftText('');
    } catch (err) {
      setComposerError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSending(true);
    setComposerError(null);
    try {
      const attachment = await prepareAttachmentUpload(file, docCategory);
      await sendChannelMessage(channel.id, {
        senderRole: 'admin',
        senderLabel: adminLabel || 'Admin',
        text: draftText.trim() || `Shared ${docCategory}: ${attachment.name}`,
        attachment
      });
      setDraftText('');
    } catch (err) {
      setComposerError(err instanceof Error ? err.message : 'Unable to upload document.');
    } finally {
      setSending(false);
    }
  };

  const activeError = composerError ?? messagesError;

  return (
    <div className="fixed inset-0 z-40 lg:static lg:inset-auto lg:z-auto flex justify-end bg-slate-950/40 lg:bg-transparent" onClick={onCloseDrawer}>
      <aside className="w-full max-w-md lg:w-[400px] xl:w-[440px] h-full bg-white border-l lg:border border-slate-200 lg:rounded-2xl shadow-xl flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="px-4 py-3 bg-[#F9C80E] border-b border-amber-400 text-slate-950 flex items-start justify-between gap-2 select-none">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-black select-text tabular-nums">{channel.captainPhone ?? 'Unknown'}</span>
              <CountdownBadge expiresAt={channel.expiresAt} status={channel.status} compact variant="light" />
            </div>
            <div className="text-[11px] font-semibold text-slate-900/80 truncate mt-0.5">
              {channel.captainName || 'Captain'} • Exec: <span className="select-text">{channel.agentEmail ?? '—'}</span>
            </div>
            <div className="text-[10px] font-bold text-slate-900/75 truncate mt-0.5">
              {channel.disposition || 'Verification Session'} • ID: <span className="select-text font-mono">{channel.id}</span>
            </div>
          </div>
          <button type="button" onClick={onCloseDrawer} aria-label="Close inspector" className="w-8 h-8 rounded-xl bg-slate-950 text-white text-xs font-black flex items-center justify-center cursor-pointer shrink-0">
            ✕
          </button>
        </div>

        <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 select-none">
          <span className="text-[11px] font-bold text-slate-600 truncate">
            {channel.status === 'frozen' && channel.flaggedReason ? channel.flaggedReason : channel.dispositionNote || 'Session Transcript'}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            {channel.captainPhone && (
              <button
                type="button"
                disabled={mutating || blockBusy}
                onClick={handleToggleCaptainBlock}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                  isCaptainBlocked
                    ? 'border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800'
                    : 'border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900'
                }`}
              >
                {blockBusy ? '...' : isCaptainBlocked ? 'Unblock' : 'Block'}
              </button>
            )}
            <button type="button" disabled={mutating} onClick={() => onToggleFreeze(channel)} className="px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-[11px] font-bold cursor-pointer disabled:opacity-50">
              {channel.status === 'frozen' ? 'Unfreeze' : 'Freeze'}
            </button>
            {channel.status !== 'closed' && (
              <button type="button" disabled={mutating} onClick={() => onCloseChannel(channel)} className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-900 text-[11px] font-bold cursor-pointer disabled:opacity-50">
                Close Session
              </button>
            )}
          </div>
        </div>

        {activeError && (
          <div className="mx-3 mt-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
            {activeError}
          </div>
        )}

        <div className="flex-1 min-h-0 flex flex-col bg-slate-50/40">
          <RoomMessagesThread
            messages={messages}
            viewerRole="admin"
            theme="light"
            onPreviewAttachment={onPreviewAttachment}
            onExtractOcr={onExtractOcr}
            hasEarlier={hasEarlier}
            loadingEarlier={loadingEarlier}
            onLoadEarlier={loadEarlier}
            loading={loading}
            emptyLabel="No messages in this room yet."
          />
        </div>

        <form onSubmit={handleSendText} className="p-3 border-t border-slate-200 bg-white space-y-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-2 select-none">
            <select
              value={docCategory}
              onChange={(e) => setDocCategory(e.target.value)}
              className="flex-1 bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-[#F9C80E] focus:outline-none cursor-pointer"
            >
              {DOC_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            <input ref={fileInputRef} type="file" accept="image/*,application/pdf" onChange={handleFileChange} className="hidden" />
            <button type="button" disabled={sending} onClick={() => fileInputRef.current?.click()} className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-900 text-xs font-bold cursor-pointer disabled:opacity-50">
              {sending ? 'Uploading...' : 'Attach'}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder="Write an Admin review note..."
              className="flex-1 min-w-0 bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#F9C80E] focus:outline-none"
            />
            <button type="submit" disabled={sending || !draftText.trim()} className="px-4 py-2 rounded-xl bg-[#F9C80E] hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer disabled:opacity-40 select-none shrink-0">
              Send
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
};

export default TranscriptInspectorDrawer;
