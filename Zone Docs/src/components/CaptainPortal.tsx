import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { collection, doc, limit, onSnapshot, orderBy, query, updateDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useRoomMessages } from '../hooks/useRoomMessages';
import { CaptainSignOutReason, ChannelAttachment, DocChannel, DocsSessionUser } from '../types';
import { CAPTAIN_BLOCKLIST_COLLECTION } from '../utils/blocklist';
import { parseExpiresAt } from '../utils/clock';
import { prepareAttachmentUpload, sendChannelMessage } from '../utils/compression';
import {
  getCaptainTranslations,
  getSavedLanguage,
  isSupportedLanguage,
  LANGUAGE_OPTIONS,
  saveLanguage,
  SupportedLanguage
} from '../utils/i18n';
import { normalizeCaptainPhone } from '../utils/phone';
import { CaptainExpiryWatcher } from './CaptainExpiryWatcher';
import { CaptainUploadControls } from './CaptainUploadControls';
import { CountdownBadge } from './CountdownBadge';
import { MediaPreviewModal } from './MediaPreviewModal';
import { RoomMessagesThread } from './RoomMessagesThread';
import { ToolsWorkspace } from './ToolsWorkspace';

interface CaptainPortalProps {
  user: DocsSessionUser;
  onSignOut: (reason?: CaptainSignOutReason) => void;
}

function isChannelWritableNow(channel: DocChannel | null): boolean {
  if (!channel || channel.status !== 'active') return false;
  const expiresAt = parseExpiresAt(channel.expiresAt);
  return expiresAt !== null && Date.now() < expiresAt;
}

function formatCaptainActionError(err: unknown, fallback: string): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  if (code === 'permission-denied' || code.endsWith('/permission-denied')) {
    return 'This mobile number is blocked or this upload room is no longer active. Please contact support@silenvault.com.';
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
  const [activeView, setActiveView] = useState<'room' | 'tools'>('room');
  const [draftText, setDraftText] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<ChannelAttachment | null>(null);
  const [lang, setLang] = useState<SupportedLanguage>(() => getSavedLanguage());
  const t = getCaptainTranslations(lang);

  const sendingRef = useRef(false);
  const onSignOutRef = useRef(onSignOut);
  onSignOutRef.current = onSignOut;

  useEffect(() => {
    const digits = normalizeCaptainPhone(user.phone ?? '');
    if (!digits) {
      onSignOutRef.current('manual');
      return;
    }

    const q = query(collection(db, 'doc_channels'), where('captainPhone', '==', digits), orderBy('lastUpdatedAt', 'desc'), limit(10));

    const unsubChannels = onSnapshot(
      q,
      (snap) => {
        if (snap.metadata.fromCache && snap.empty) return;
        const now = Date.now();
        const activeList: DocChannel[] = [];
        snap.forEach((d) => {
          const item = { id: d.id, ...(d.data() as Omit<DocChannel, 'id'>) };
          const exp = parseExpiresAt(item.expiresAt);
          if (item.status === 'active' && exp !== null && now < exp) {
            activeList.push({ ...item, expiresAt: exp });
          }
        });

        const displaced =
          Boolean(user.sessionToken) &&
          activeList.some(
            (c) => Boolean(c.activeSessionToken) && c.activeSessionToken !== user.sessionToken
          );
        if (displaced) {
          onSignOutRef.current('displaced');
          return;
        }
        if (activeList.length === 0) {
          onSignOutRef.current('expired');
          return;
        }

        setChannels(activeList);
        setActiveChannelId((prev) => (prev && activeList.some((c) => c.id === prev) ? prev : activeList[0]?.id ?? null));
      },
      () => setStatusNote('Connection interrupted. Please check your network.')
    );

    const unsubBlocklist = onSnapshot(
      doc(db, CAPTAIN_BLOCKLIST_COLLECTION, digits),
      (snap) => {
        if (snap.exists() && snap.data()?.active !== false) {
          onSignOutRef.current('blocked');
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

  const activeChannel = useMemo(
    () => channels.find((c) => c.id === activeChannelId) ?? channels[0] ?? null,
    [channels, activeChannelId]
  );
  const activeChannelRef = useRef<DocChannel | null>(activeChannel);
  activeChannelRef.current = activeChannel;

  const { messages, loading, error, hasEarlier, loadingEarlier, loadEarlier } = useRoomMessages(activeChannel, { pageSize: 50 });
  const isWritable = isChannelWritableNow(activeChannel);

  const handleSendText = useCallback(async () => {
    if (!activeChannel || !isWritable || sendingRef.current || isUploading) return;
    const text = draftText.trim();
    if (!text) return;
    sendingRef.current = true;
    setIsSending(true);
    setStatusNote(null);
    try {
      if (!isChannelWritableNow(activeChannelRef.current)) {
        setStatusNote('Your upload room has expired or closed. Please contact support@silenvault.com.');
        return;
      }
      await sendChannelMessage(activeChannel.id, { senderRole: 'captain', senderLabel: user.displayName, text });
      setDraftText('');
    } catch (err: unknown) {
      setStatusNote(formatCaptainActionError(err, 'Could not send message.'));
    } finally {
      sendingRef.current = false;
      setIsSending(false);
    }
  }, [activeChannel, isWritable, isUploading, draftText, user.displayName]);

  const uploadAndSendFile = useCallback(
    async (file: File): Promise<boolean> => {
      if (!activeChannel || !isWritable || isUploading || sendingRef.current) return false;
      const targetChannelId = activeChannel.id;
      sendingRef.current = true;
      setIsUploading(true);
      setStatusNote(null);
      try {
        const attachment = await prepareAttachmentUpload(file);
        const latestChannel = activeChannelRef.current;
        if (!latestChannel || latestChannel.id !== targetChannelId || !isChannelWritableNow(latestChannel)) {
          const expiredMsg = 'Your upload session expired or closed while preparing this document. Please ask support to reopen your room.';
          setStatusNote(expiredMsg);
          throw new Error(expiredMsg);
        }
        await sendChannelMessage(targetChannelId, {
          senderRole: 'captain',
          senderLabel: user.displayName,
          text: draftText.trim(),
          attachment
        });
        setDraftText('');
        return true;
      } catch (err: unknown) {
        const friendly = formatCaptainActionError(err, 'Document upload failed.');
        setStatusNote(friendly);
        throw new Error(friendly);
      } finally {
        sendingRef.current = false;
        setIsUploading(false);
      }
    },
    [activeChannel, isWritable, isUploading, user.displayName, draftText]
  );

  const handleSelectFile = useCallback(
    async (file: File) => {
      if (!activeChannel || !isWritable || isUploading || sendingRef.current) return;
      try {
        await uploadAndSendFile(file);
      } catch {
        // statusNote already populated by uploadAndSendFile
      }
    },
    [activeChannel, isWritable, isUploading, uploadAndSendFile]
  );

  const handleSendMergedFile = useCallback(
    async (file: File) => {
      if (!activeChannel || !isWritable || isUploading || sendingRef.current) return;
      const sent = await uploadAndSendFile(file);
      if (sent) {
        setActiveView('room');
      }
    },
    [activeChannel, isWritable, isUploading, uploadAndSendFile]
  );

  return (
    <div className="flex flex-col h-screen h-[100dvh] bg-slate-50 text-slate-900 select-none overflow-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <CaptainExpiryWatcher
        expiresAt={activeChannel?.expiresAt}
        status={activeChannel?.status}
        onExpire={() => onSignOutRef.current('expired')}
      />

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

        <div className="flex items-center gap-2 shrink-0">
          <select
            aria-label="Language"
            value={lang}
            onChange={(e) => {
              const next = e.target.value;
              if (!isSupportedLanguage(next)) return;
              setLang(next);
              saveLanguage(next);
              if (activeChannel && isWritable) {
                updateDoc(doc(db, 'doc_channels', activeChannel.id), { captainLanguage: next }).catch(() => {
                  // Non-fatal: local UI still updates immediately
                });
              }
            }}
            className="px-2.5 py-1.5 rounded-xl bg-white text-slate-950 border border-amber-500/50 text-xs font-bold cursor-pointer focus:outline-none select-none"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.nativeLabel}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onSignOut('manual')}
            className="px-3 py-1.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer shrink-0 select-none"
          >
            {t.signOut}
          </button>
        </div>
      </header>

      <div className="px-3 py-2 bg-white border-b border-slate-200 flex items-center justify-between gap-2 shrink-0 select-none">
        <div
          role="tablist"
          aria-label="Captain Workspace"
          className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'room'}
            onClick={() => setActiveView('room')}
            className={`px-3 py-1.5 rounded-lg text-xs cursor-pointer transition-colors whitespace-nowrap select-none ${
              activeView === 'room'
                ? 'bg-[#F9C80E] text-slate-950 font-black shadow-sm'
                : 'text-slate-700 font-bold hover:text-slate-950'
            }`}
          >
            {t.uploadRoom}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'tools'}
            onClick={() => setActiveView('tools')}
            className={`px-3 py-1.5 rounded-lg text-xs cursor-pointer transition-colors whitespace-nowrap select-none ${
              activeView === 'tools'
                ? 'bg-[#F9C80E] text-slate-950 font-black shadow-sm'
                : 'text-slate-700 font-bold hover:text-slate-950'
            }`}
          >
            {t.tools}
          </button>
        </div>

        {channels.length > 1 && (
          <select
            aria-label="Select executive room"
            value={activeChannel?.id ?? ''}
            onChange={(e) => setActiveChannelId(e.target.value)}
            className="min-w-0 flex-1 max-w-[180px] bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-[#F9C80E] focus:outline-none truncate select-none"
          >
            {channels.map((ch) => (
              <option key={ch.id} value={ch.id}>
                Chat with {ch.agentName || 'Support'}
              </option>
            ))}
          </select>
        )}
      </div>

      {(statusNote || error) && (
        <div role="alert" className="px-4 py-2 bg-rose-50 border-b border-rose-200 text-rose-700 text-xs font-medium shrink-0 select-text">
          {statusNote ?? error}
        </div>
      )}

      <div className={activeView === 'tools' ? 'hidden' : 'flex-1 flex flex-col min-h-0'}>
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
              emptyLabel={t.emptyThread}
            />
          </div>
        )}

        <CaptainUploadControls
          disabled={!isWritable}
          isUploading={isUploading}
          isSending={isSending}
          draftText={draftText}
          lang={lang}
          onDraftChange={setDraftText}
          onSendText={handleSendText}
          onSelectFile={handleSelectFile}
          onPermissionError={setStatusNote}
        />
      </div>

      {activeView === 'tools' && (
        <div className="flex-1 flex flex-col min-h-0">
          <ToolsWorkspace
            role="captain"
            onSendMergedToRoom={handleSendMergedFile}
            canSendToRoom={isWritable}
            isRoomSending={isUploading || isSending}
            onBackToRoom={() => setActiveView('room')}
          />
        </div>
      )}

      <MediaPreviewModal attachment={previewAttachment} onClose={() => setPreviewAttachment(null)} />
    </div>
  );
};
