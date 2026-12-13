import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { collection, doc, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useRoomMessages } from '../hooks/useRoomMessages';
import { ChannelAttachment, DocChannel, DocsSessionUser } from '../types';
import { CAPTAIN_BLOCKLIST_COLLECTION } from '../utils/blocklist';
import { prepareAttachmentUpload, sendChannelMessage } from '../utils/compression';
import { normalizeCaptainPhone } from '../utils/phone';
import { CaptainExpiryWatcher } from './CaptainExpiryWatcher';
import { CaptainUploadControls } from './CaptainUploadControls';
import { CountdownBadge } from './CountdownBadge';
import { MediaPreviewModal } from './MediaPreviewModal';
import { RoomMessagesThread } from './RoomMessagesThread';

interface CaptainPortalProps {
  user: DocsSessionUser;
  onSignOut: () => void;
}

function formatCaptainActionError(err: unknown, fallback: string): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  if (code === 'permission-denied' || code.endsWith('/permission-denied')) {
    return 'This mobile number is blocked or this upload room is no longer active. Please contact support.';
  }
  if (err instanceof Error && err.message) {
    const lower = err.message.toLowerCase();
    if (lower.includes('permission') || lower.includes('firestore') || lower.includes('firebase')) {
      return fallback;
    }
    return err.message;
  }
  return fallback;
}

export const CaptainPortal: React.FC<CaptainPortalProps> = ({ user, onSignOut }) => {
  const [channels, setChannels] = useState<DocChannel[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<ChannelAttachment | null>(null);

  const sendingRef = useRef(false);
  const onSignOutRef = useRef(onSignOut);
  onSignOutRef.current = onSignOut;

  useEffect(() => {
    const digits = normalizeCaptainPhone(user.phone ?? '');
    if (!digits) {
      onSignOutRef.current();
      return;
    }

    const q = query(collection(db, 'doc_channels'), where('captainPhone', '==', digits), orderBy('lastUpdatedAt', 'desc'), limit(10));

    const unsubChannels = onSnapshot(
      q,
      (snap) => {
        const now = Date.now();
        const activeList: DocChannel[] = [];
        snap.forEach((d) => {
          const item = { id: d.id, ...(d.data() as Omit<DocChannel, 'id'>) };
          if (item.status === 'active' && (!item.expiresAt || now < item.expiresAt)) activeList.push(item);
        });

        const displaced = Boolean(user.sessionToken) && activeList.some((c) => Boolean(c.activeSessionToken) && c.activeSessionToken !== user.sessionToken);
        if (displaced || activeList.length === 0) { onSignOutRef.current(); return; }

        setChannels(activeList);
        setActiveChannelId((prev) => (prev && activeList.some((c) => c.id === prev) ? prev : activeList[0]?.id ?? null));
      },
      () => setStatusNote('Connection interrupted. Please check your network.')
    );

    const unsubBlocklist = onSnapshot(
      doc(db, CAPTAIN_BLOCKLIST_COLLECTION, digits),
      (snap) => {
        if (snap.exists() && snap.data()?.active !== false) {
          onSignOutRef.current();
        }
      },
      () => {
        // Non-fatal: server rules also enforce blocklist on writes
      }
    );

    return () => {
      unsubChannels();
      unsubBlocklist();
    };
  }, [user.phone, user.sessionToken]);

  const activeChannel = useMemo(() => channels.find((c) => c.id === activeChannelId) ?? channels[0] ?? null, [channels, activeChannelId]);
  const { messages, loading, error, hasEarlier, loadingEarlier, loadEarlier } = useRoomMessages(activeChannel, { pageSize: 100 });
  const isWritable = activeChannel !== null && activeChannel.status === 'active' && (!activeChannel.expiresAt || Date.now() < activeChannel.expiresAt);

  const handleSendText = useCallback(async () => {
    if (!activeChannel || !isWritable || sendingRef.current || isUploading) return;
    const text = draftText.trim();
    if (!text) return;
    sendingRef.current = true;
    setIsSending(true);
    setStatusNote(null);
    try {
      await sendChannelMessage(activeChannel.id, { senderRole: 'captain', senderLabel: user.displayName, text });
      setDraftText('');
    } catch (err: unknown) {
      setStatusNote(formatCaptainActionError(err, 'Could not send message.'));
    } finally {
      sendingRef.current = false;
      setIsSending(false);
    }
  }, [activeChannel, isWritable, isUploading, draftText, user.displayName]);

  const handleSelectFile = useCallback(
    async (file: File) => {
      if (!activeChannel || !isWritable) return;
      setIsUploading(true);
      setStatusNote(null);
      try {
        const attachment = await prepareAttachmentUpload(file);
        await sendChannelMessage(activeChannel.id, {
          senderRole: 'captain',
          senderLabel: user.displayName,
          text: draftText.trim(),
          attachment
        });
        setDraftText('');
      } catch (err: unknown) {
        setStatusNote(formatCaptainActionError(err, 'Document upload failed.'));
      } finally {
        setIsUploading(false);
      }
    },
    [activeChannel, isWritable, user.displayName, draftText]
  );

  return (
    <div className="flex flex-col h-screen h-[100dvh] bg-slate-50 text-slate-900 select-none overflow-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <CaptainExpiryWatcher expiresAt={activeChannel?.expiresAt} status={activeChannel?.status} onExpire={onSignOut} />

      <header className="px-4 py-3 bg-[#F9C80E] border-b border-amber-400 flex items-center justify-between gap-2 shrink-0 shadow-sm">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full bg-slate-950 text-[#F9C80E] text-[10px] font-black uppercase tracking-wider">
              Rapido Captain
            </span>
            {activeChannel && (
              <CountdownBadge expiresAt={activeChannel.expiresAt} status={activeChannel.status} compact variant="light" />
            )}
          </div>
          <div className="text-sm font-black text-slate-950 truncate mt-1">
            {activeChannel ? `Chat with ${activeChannel.agentName ?? 'Support'}` : `${user.displayName} (${user.phone ?? ''})`}
          </div>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="px-3 py-1.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer shrink-0 select-none"
        >
          Exit
        </button>
      </header>

      {(statusNote || error) && (
        <div className="px-4 py-2 bg-rose-50 border-b border-rose-200 text-rose-700 text-xs font-medium">
          {statusNote ?? error}
        </div>
      )}

      {!activeChannel ? (
        <div className="flex-1 flex items-center justify-center text-xs text-slate-500">Connecting to your room...</div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0 bg-slate-50">
          <div className="px-3 pt-3 shrink-0">
            <div className="mx-auto max-w-md text-center bg-amber-50 border border-amber-200 rounded-2xl px-3.5 py-2 text-[11px] text-amber-900 font-medium">
              Tap the attachment button below to upload from Camera or Gallery / Files.
            </div>
          </div>

          <RoomMessagesThread
            messages={messages}
            viewerRole="captain"
            theme="light"
            onPreviewAttachment={setPreviewAttachment}
            hasEarlier={hasEarlier}
            loadingEarlier={loadingEarlier}
            onLoadEarlier={loadEarlier}
            loading={loading}
            emptyLabel="Upload your documents or send a message below."
          />
        </div>
      )}

      <CaptainUploadControls
        disabled={!isWritable}
        isUploading={isUploading}
        isSending={isSending}
        draftText={draftText}
        onDraftChange={setDraftText}
        onSendText={handleSendText}
        onSelectFile={handleSelectFile}
      />

      <MediaPreviewModal attachment={previewAttachment} onClose={() => setPreviewAttachment(null)} />
    </div>
  );
};
