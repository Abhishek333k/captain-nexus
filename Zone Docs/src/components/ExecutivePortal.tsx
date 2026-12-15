import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { collection, doc, limit, onSnapshot, orderBy, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useRoomMessages } from '../hooks/useRoomMessages';
import { ChannelAttachment, DocChannel, DocsSessionUser } from '../types';
import { CAPTAIN_BLOCKLIST_COLLECTION, isCaptainPhoneBlocked } from '../utils/blocklist';
import { parseExpiresAt } from '../utils/clock';
import { prepareAttachmentUpload, sendChannelMessage } from '../utils/compression';
import { getLanguageOption } from '../utils/i18n';
import { normalizeCaptainPhone } from '../utils/phone';
import { CaptainBlocklistModal } from './CaptainBlocklistModal';
import { BugReportModal } from './BugReportModal';
import { CaptainExpiryWatcher } from './CaptainExpiryWatcher';
import { CountdownBadge } from './CountdownBadge';
import { ExecutiveCreateRoomForm } from './ExecutiveCreateRoomForm';
import { MediaPreviewModal } from './MediaPreviewModal';
import { RoomMessagesThread } from './RoomMessagesThread';
import { ToolsTabId, ToolsWorkspace } from './ToolsWorkspace';
import { GuideWorkspace } from './GuideWorkspace';
import HardRefreshFab from './HardRefreshFab';
import PortalHelpModal, { PORTAL_UPDATE_VERSION } from './PortalHelpModal';
import type { TourStepConfig } from '../utils/tourRegistry';

interface ExecutivePortalProps {
  user: DocsSessionUser;
  onSignOut: () => void;
}

const SESSION_DURATION_MS = 30 * 60 * 1000;
const BLOCKED_CAPTAIN_MESSAGE =
  'This Captain mobile number is blocked and cannot receive messages or open a room.';

function formatAgentActionError(err: unknown, fallback: string): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  if (code === 'permission-denied' || code.endsWith('/permission-denied')) {
    return BLOCKED_CAPTAIN_MESSAGE;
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

export const ExecutivePortal: React.FC<ExecutivePortalProps> = ({ user, onSignOut }) => {
  const [channels, setChannels] = useState<DocChannel[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const docCategory = 'Document';
  const [draftText, setDraftText] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [isBlocklistOpen, setIsBlocklistOpen] = useState(false);
  const [activeView, setActiveView] = useState<'rooms' | 'tools' | 'guide'>('rooms');
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [tourToolsSubTab, setTourToolsSubTab] = useState<ToolsTabId | null>(null);
  const [activeTourStepId, setActiveTourStepId] = useState<string | null>(null);
  const tourSavedChannelRef = useRef<string | null>(null);
  const activeChannelIdRef = useRef<string | null>(null);
  activeChannelIdRef.current = activeChannelId;
  const [hasUnseenUpdate, setHasUnseenUpdate] = useState(() => {
    try {
      return localStorage.getItem('allydocs_seen_update_agent') !== PORTAL_UPDATE_VERSION;
    } catch {
      return false;
    }
  });

  const [isBugReportOpen, setIsBugReportOpen] = useState(false);
  const [isCaptainBlockedInRoom, setIsCaptainBlockedInRoom] = useState(false);
  const [previewState, setPreviewState] = useState<{
    attachment: ChannelAttachment;
    autoExtractOcr: boolean;
    docCategoryHint?: string;
  } | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isHelpOpen) { setIsHelpOpen(false); return; }
      if (isBugReportOpen) { setIsBugReportOpen(false); return; }
      if (isBlocklistOpen) { setIsBlocklistOpen(false); return; }
      if (previewState) { setPreviewState(null); return; }
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isHelpOpen, isBugReportOpen, isBlocklistOpen, previewState]);
  const [, setExpiryVersion] = useState(0);
  const sendingRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const cleanEmail = (user.email ?? '').toLowerCase().trim();
    if (!cleanEmail) return;
    const q = query(
      collection(db, 'doc_channels'),
      where('agentEmail', '==', cleanEmail),
      orderBy('lastUpdatedAt', 'desc'),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: DocChannel[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...(d.data() as Omit<DocChannel, 'id'>) }));
        setChannels(list);
      },
      () => setStatusNote('Unable to sync your rooms right now.')
    );
    return () => unsub();
  }, [user.email]);

  const activeChannel = useMemo(
    () => channels.find((c) => c.id === activeChannelId) ?? null,
    [channels, activeChannelId]
  );

  useEffect(() => {
    setStatusNote(null);
    const normalized = normalizeCaptainPhone(activeChannel?.captainPhone ?? '');
    if (!normalized) {
      setIsCaptainBlockedInRoom(false);
      return;
    }

    const unsub = onSnapshot(
      doc(db, CAPTAIN_BLOCKLIST_COLLECTION, normalized),
      (snap) => {
        setIsCaptainBlockedInRoom(snap.exists() && snap.data()?.active !== false);
      },
      () => {
        setIsCaptainBlockedInRoom(false);
      }
    );

    return () => unsub();
  }, [activeChannel?.id, activeChannel?.captainPhone]);

  const filteredChannels = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return channels;
    return channels.filter(
      (c) =>
        (c.captainPhone ?? '').includes(q) ||
        (c.captainName ?? '').toLowerCase().includes(q) ||
        (c.disposition ?? '').toLowerCase().includes(q)
    );
  }, [channels, searchTerm]);

  const { messages, loading, error, hasEarlier, loadingEarlier, loadEarlier } = useRoomMessages(
    activeChannel,
    { pageSize: 50 }
  );
  const parsedExpiresAt = parseExpiresAt(activeChannel?.expiresAt);
  const isExpiredNow =
    activeChannel?.status === 'active' &&
    (parsedExpiresAt === null || Date.now() >= parsedExpiresAt);
  const isWritable =
    activeChannel !== null &&
    activeChannel.status === 'active' &&
    !isExpiredNow &&
    !isCaptainBlockedInRoom;

  const handleCloseSession = async (ch: DocChannel) => {
    if (ch.status === 'frozen') {
      setStatusNote('This room is frozen by Admin and cannot be modified.');
      return;
    }
    const now = Date.now();
    try {
      await updateDoc(doc(db, 'doc_channels', ch.id), {
        status: 'closed',
        closedAt: now,
        closedBy: user.email ?? user.displayName,
        durationSeconds: Math.max(0, Math.round((now - (ch.createdAt ?? now)) / 1000)),
        lastUpdatedAt: now
      });
    } catch (err: unknown) {
      setStatusNote(formatAgentActionError(err, 'Could not close session.'));
    }
  };

  const handleReopenRoom = async (ch: DocChannel) => {
    if (ch.status === 'frozen') {
      setStatusNote('This room is frozen by Admin and cannot be reopened.');
      return;
    }
    setStatusNote(null);
    try {
      const blockStatus = await isCaptainPhoneBlocked(ch.captainPhone);
      if (blockStatus.blocked) {
        setStatusNote(BLOCKED_CAPTAIN_MESSAGE);
        return;
      }

      const now = Date.now();
      await setDoc(
        doc(db, 'doc_channels', ch.id),
        {
          status: 'active',
          createdAt: now,
          expiresAt: now + SESSION_DURATION_MS,
          lastUpdatedAt: now,
          closedAt: null,
          closedBy: null,
          durationSeconds: null,
          activeSessionToken: null,
          flaggedReason: ''
        },
        { merge: true }
      );
    } catch (err: unknown) {
      setStatusNote(formatAgentActionError(err, 'Could not reopen room.'));
    }
  };

  const handleSendText = async () => {
    if (!activeChannel || !isWritable || sendingRef.current || isUploading || !draftText.trim()) return;
    sendingRef.current = true;
    setIsSending(true);
    setStatusNote(null);
    try {
      await sendChannelMessage(activeChannel.id, {
        senderRole: 'agent',
        senderLabel: user.displayName,
        text: draftText.trim()
      });
      setDraftText('');
    } catch (err: unknown) {
      setStatusNote(formatAgentActionError(err, 'Could not send message.'));
    } finally {
      sendingRef.current = false;
      setIsSending(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!activeChannel || isUploading || sendingRef.current) return;
    if (!file || !isWritable) return;
    sendingRef.current = true;
    setIsUploading(true);
    setStatusNote(null);
    try {
      const attachment = await prepareAttachmentUpload(file, docCategory);
      await sendChannelMessage(activeChannel.id, {
        senderRole: 'agent',
        senderLabel: user.displayName,
        text: draftText.trim(),
        attachment
      });
      setDraftText('');
    } catch (err: unknown) {
      setStatusNote(formatAgentActionError(err, 'Document upload failed.'));
    } finally {
      sendingRef.current = false;
      setIsUploading(false);
    }
  };

  const handlePreviewAttachment = useCallback((attachment: ChannelAttachment) => {
    setPreviewState({
      attachment,
      autoExtractOcr: false,
      docCategoryHint: attachment.docCategory
    });
  }, []);

  const handleExtractOcr = useCallback((attachment: ChannelAttachment, docCategoryHint?: string) => {
    setPreviewState({
      attachment,
      autoExtractOcr: true,
      docCategoryHint: docCategoryHint ?? attachment.docCategory
    });
  }, []);

  const handleTourSyncStep = useCallback((step: TourStepConfig) => {
    setActiveTourStepId(step.id);
    if (step.tab) {
      setActiveView(step.tab);
    }
    if (step.tab === 'tools') {
      if (step.toolsSubTab === 'merger') {
        setTourToolsSubTab('merger');
      } else if (step.toolsSubTab === 'scripts') {
        setTourToolsSubTab('scripts');
      } else {
        setTourToolsSubTab(null);
      }
    }
    const modal = step.agentModal ?? 'none';
    setIsBugReportOpen(modal === 'bug-report');
    setIsBlocklistOpen(modal === 'blocklist');

    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    if (step.id === 'agent-create-room' && isMobile) {
      if (activeChannelIdRef.current !== null && tourSavedChannelRef.current === null) {
        tourSavedChannelRef.current = activeChannelIdRef.current;
        setActiveChannelId(null);
      }
    } else if (tourSavedChannelRef.current !== null) {
      const savedChannelId = tourSavedChannelRef.current;
      tourSavedChannelRef.current = null;
      setActiveChannelId(savedChannelId);
    }
  }, []);

  const handleTourTeardown = useCallback(() => {
    setActiveTourStepId(null);
    setIsBugReportOpen(false);
    setIsBlocklistOpen(false);
    setTourToolsSubTab(null);
    setActiveView('rooms');
    if (tourSavedChannelRef.current !== null) {
      const savedChannelId = tourSavedChannelRef.current;
      tourSavedChannelRef.current = null;
      setActiveChannelId(savedChannelId);
    }
  }, []);

  return (
    <div className="flex flex-col h-screen h-[100dvh] bg-slate-50 text-slate-900 select-none overflow-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <CaptainExpiryWatcher
        expiresAt={activeChannel?.expiresAt}
        status={activeChannel?.status}
        onExpire={() => setExpiryVersion((n) => n + 1)}
      />

      <header className="min-h-14 py-1.5 px-3 sm:px-4 border-b border-amber-400 bg-[#F9C80E] text-slate-950 flex flex-wrap items-center justify-between gap-2 shrink-0 shadow-sm select-none">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-950 text-[#F9C80E] shrink-0">
            Executive
          </span>
          <span className="text-sm font-black truncate text-slate-950 select-text">
            {user.displayName} {user.email ? `(${user.email})` : ''}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div
            role="tablist"
            aria-label="Portal View"
            className="flex items-center gap-0.5 rounded-xl bg-white border border-slate-300 p-0.5 select-none"
          >
            <button
              type="button"
              role="tab"
              data-tour="tour-rooms"
              aria-selected={activeView === 'rooms'}
              onClick={() => setActiveView('rooms')}
              className={`px-3 py-1 rounded-lg text-xs cursor-pointer transition-colors select-none ${
                activeView === 'rooms'
                  ? 'bg-[#F9C80E] text-slate-950 font-black shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100 font-extrabold'
              }`}
            >
              Rooms
            </button>
            <button
              type="button"
              role="tab"
              data-tour="tour-tools"
              aria-selected={activeView === 'tools'}
              onClick={() => setActiveView('tools')}
              className={`px-3 py-1 rounded-lg text-xs cursor-pointer transition-colors select-none ${
                activeView === 'tools'
                  ? 'bg-[#F9C80E] text-slate-950 font-black shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100 font-extrabold'
              }`}
            >
              Tools
            </button>
            <button
              type="button"
              role="tab"
              data-tour="tour-guide"
              aria-selected={activeView === 'guide'}
              onClick={() => setActiveView('guide')}
              className={`px-3 py-1 rounded-lg text-xs cursor-pointer transition-colors select-none ${
                activeView === 'guide'
                  ? 'bg-[#F9C80E] text-slate-950 font-black shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100 font-extrabold'
              }`}
            >
              Guide
            </button>
          </div>
          <button
            type="button"
            onClick={() => { setIsHelpOpen(true); setHasUnseenUpdate(false); }}
            title="Portal Guide & Shortcuts (?)"
            aria-label="Portal Guide"
            className="relative w-8 h-8 rounded-xl bg-white hover:bg-amber-50 border border-slate-300 text-slate-900 text-xs font-black cursor-pointer transition-colors select-none flex items-center justify-center"
          >
            ?
            {hasUnseenUpdate && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-rose-500 border-2 border-white" />
            )}
          </button>
          <button
            type="button"
            data-tour="tour-bug"
            onClick={() => setIsBugReportOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-slate-300 text-slate-900 text-xs font-extrabold cursor-pointer transition-colors select-none"
          >
            Report Bug
          </button>
          <button
            type="button"
            onClick={() => setIsBlocklistOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-slate-300 text-slate-900 text-xs font-extrabold cursor-pointer transition-colors select-none"
          >
            Blocked Captains
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="px-3 py-1.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer transition-colors select-none"
          >
            Sign Out
          </button>
        </div>
      </header>

      {statusNote && (
        <div
          role="alert"
          className="px-4 py-2.5 bg-rose-50 border-b border-rose-200 text-rose-800 text-xs font-bold flex items-center justify-between gap-3 shrink-0"
        >
          <span className="select-text">{statusNote}</span>
          <button
            type="button"
            onClick={() => setStatusNote(null)}
            className="px-2 py-0.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-900 text-[11px] font-black cursor-pointer shrink-0 select-none"
          >
            Dismiss
          </button>
        </div>
      )}

      <div
        className={`${
          activeView === 'rooms' ? 'flex' : 'hidden'
        } flex-1 min-h-0 overflow-hidden`}
      >
        <aside
          className={`${
            activeChannelId ? 'hidden md:flex' : 'flex'
          } w-full md:w-80 lg:w-96 min-h-0 border-r border-slate-200 bg-white flex-col shrink-0`}
        >
          <ExecutiveCreateRoomForm
            user={user}
            onCreated={setActiveChannelId}
            onError={setStatusNote}
            hasSelectedRoom={Boolean(activeChannelId)}
            forceExpanded={isHelpOpen && activeTourStepId === 'agent-create-room'}
          />

          <div className="p-3 border-b border-slate-200 bg-white">
            <input
              type="text"
              placeholder="Filter rooms..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#F9C80E] focus:bg-white focus:outline-none select-text"
            />
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
            {filteredChannels.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 select-none">
                No document rooms yet.
              </div>
            ) : (
              filteredChannels.map((ch) => (
                <div
                  key={ch.id}
                  onClick={() => setActiveChannelId(ch.id)}
                  className={`p-3.5 cursor-pointer transition-colors ${
                    activeChannelId === ch.id
                      ? 'bg-amber-50 border-l-4 border-l-[#F9C80E]'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs truncate text-slate-950 select-text">
                      {ch.captainName || 'Captain'} • {ch.captainPhone}
                    </span>
                    <CountdownBadge
                      expiresAt={ch.expiresAt}
                      status={ch.status}
                      compact
                      variant="light"
                    />
                  </div>
                  {ch.disposition && (
                    <div className="text-[10px] font-semibold truncate mt-0.5 text-amber-800">
                      Reason: {ch.disposition}
                      {ch.dispositionNote ? ` (${ch.dispositionNote})` : ''}
                    </div>
                  )}
                  {ch.lastMessage && (
                    <div className="text-[11px] text-slate-500 truncate mt-1">{ch.lastMessage}</div>
                  )}
                </div>
              ))
            )}
          </div>
        </aside>

        <main
          className={`${
            activeChannelId ? 'flex' : 'hidden md:flex'
          } flex-1 min-h-0 overflow-hidden flex-col bg-slate-50 min-w-0`}
        >
          {!activeChannel ? (
            <div className="flex-1 flex items-center justify-center p-6 text-center text-slate-500 text-xs select-none">
              Select a document room to view messages and uploaded documents.
            </div>
          ) : (
            <>
              <div className="px-4 py-2.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 shrink-0 select-none">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setActiveChannelId(null)}
                    className="md:hidden px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold cursor-pointer select-none"
                  >
                    ←
                  </button>
                  <div className="min-w-0">
                    <div className="text-xs font-black truncate text-slate-950 select-text">
                      {activeChannel.captainName ?? 'Captain'} ({activeChannel.captainPhone}) ↔{' '}
                      {activeChannel.agentName}
                    </div>
                    <div className="text-[10px] truncate text-slate-600">
                      Reason:{' '}
                      <span className="font-bold text-amber-800">{activeChannel.disposition}</span>
                      {activeChannel.dispositionNote ? ` — ${activeChannel.dispositionNote}` : ''}
                    </div>
                    {(() => {
                      const langOpt = getLanguageOption(activeChannel.captainLanguage);
                      if (!langOpt) return null;
                      const romanized: Record<string, { camera: string; gallery: string; send: string }> = {
                        en: { camera: 'Camera', gallery: 'Gallery / Files', send: 'Send' },
                        te: { camera: 'Kemera', gallery: 'Gallery / Files', send: 'Pampandi' },
                        hi: { camera: 'Camera', gallery: 'Gallery / Files', send: 'Bhejein' },
                        ta: { camera: 'Camera', gallery: 'Gallery / Files', send: 'Anuppunga' },
                        kn: { camera: 'Camera', gallery: 'Gallery / Files', send: 'Kaluhisi' },
                        ml: { camera: 'Camera', gallery: 'Gallery / Files', send: 'Ayakkuka' }
                      };
                      const r = romanized[langOpt.code] ?? romanized.en;
                      return (
                        <div className="mt-1 inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100/90 border border-slate-200/80 text-[10px] text-slate-500 font-medium select-text">
                          Captain UI: {langOpt.englishLabel} ({langOpt.code}) • Camera: &ldquo;{r.camera}&rdquo; • Gallery: &ldquo;{r.gallery}&rdquo; • Send: &ldquo;{r.send}&rdquo;
                        </div>
                      );
                    })()}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <CountdownBadge
                    expiresAt={activeChannel.expiresAt}
                    status={activeChannel.status}
                    variant="light"
                  />
                  {activeChannel.status === 'active' && !isExpiredNow && (
                    <button
                      type="button"
                      onClick={() => handleCloseSession(activeChannel)}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-amber-50 border border-slate-300 text-xs font-bold text-slate-900 cursor-pointer select-none"
                    >
                      Close Session
                    </button>
                  )}
                  {(activeChannel.status !== 'active' || isExpiredNow) &&
                    activeChannel.status !== 'frozen' && (
                      <button
                        type="button"
                        disabled={isCaptainBlockedInRoom}
                        onClick={() => handleReopenRoom(activeChannel)}
                        className="px-3 py-1.5 rounded-lg bg-[#F9C80E] hover:bg-amber-400 text-xs font-black text-slate-950 cursor-pointer disabled:opacity-50 select-none"
                      >
                        Reopen 30m
                      </button>
                    )}
                </div>
              </div>

              {isCaptainBlockedInRoom && (
                <div className="px-4 py-2 bg-rose-50 border-b border-rose-200 text-rose-800 text-xs font-bold select-none">
                  {BLOCKED_CAPTAIN_MESSAGE}
                </div>
              )}
              {error && (
                <div className="px-4 py-2 bg-rose-50 border-b border-rose-200 text-rose-800 text-xs font-semibold select-text">
                  {error}
                </div>
              )}
              {activeChannel.status === 'frozen' && (
                <div className="px-4 py-2 bg-rose-50 border-b border-rose-200 text-rose-800 text-xs font-medium select-none">
                  This room is frozen by Admin and cannot be modified or reopened.
                </div>
              )}

              <RoomMessagesThread
                messages={messages}
                viewerRole="agent"
                theme="light"
                onPreviewAttachment={handlePreviewAttachment}
                onExtractOcr={handleExtractOcr}
                hasEarlier={hasEarlier}
                loadingEarlier={loadingEarlier}
                onLoadEarlier={loadEarlier}
                loading={loading}
              />

              <div className="p-3 border-t border-slate-200 bg-white flex flex-wrap items-center gap-2 shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isUploading || isSending || !isWritable}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-2 rounded-xl bg-white hover:bg-amber-50 border border-slate-300 text-xs font-bold text-slate-900 cursor-pointer disabled:opacity-50 select-none"
                >
                  {isUploading ? 'Uploading...' : '📎 Upload'}
                </button>
                <input
                  type="text"
                  placeholder={
                    isCaptainBlockedInRoom
                      ? 'Captain mobile is blocked'
                      : isWritable
                      ? 'Type a note or instruction...'
                      : 'Session closed or expired'
                  }
                  disabled={!isWritable}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendText();
                    }
                  }}
                  className="flex-1 min-w-[140px] bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#F9C80E] focus:bg-white focus:outline-none disabled:opacity-50 select-text"
                />
                <button
                  type="button"
                  disabled={isUploading || isSending || !isWritable}
                  onClick={handleSendText}
                  className="px-4 py-2 rounded-xl bg-[#F9C80E] hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-50 select-none"
                >
                  Send
                </button>
              </div>
            </>
          )}
        </main>
      </div>

      {activeView === 'tools' && (
        <ToolsWorkspace
          role="agent"
          onBackToRoom={() => setActiveView('rooms')}
          activeTool={isHelpOpen ? tourToolsSubTab : undefined}
          onActiveToolChange={isHelpOpen ? setTourToolsSubTab : undefined}
        />
      )}
      {activeView === 'guide' && (
        <GuideWorkspace onBackToRooms={() => setActiveView('rooms')} />
      )}

      <CaptainBlocklistModal
        isOpen={isBlocklistOpen}
        mode="agent"
        actorEmail={user.email ?? ''}
        onClose={() => setIsBlocklistOpen(false)}
      />

      <MediaPreviewModal
        attachment={previewState?.attachment ?? null}
        allowOcr={true}
        autoExtractOcr={previewState?.autoExtractOcr ?? false}
        docCategoryHint={previewState?.docCategoryHint}
        onClose={() => setPreviewState(null)}
      />

      {isBugReportOpen && (
        <BugReportModal user={user} onClose={() => setIsBugReportOpen(false)} />
      )}
      <PortalHelpModal
        role="agent"
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
        onStepTarget={(target) => {
          if (target === 'tour-rooms') setActiveView('rooms');
          else if (target === 'tour-tools') setActiveView('tools');
          else if (target === 'tour-guide') setActiveView('guide');
        }}
        onSyncStep={handleTourSyncStep}
        onTeardown={handleTourTeardown}
      />
      <HardRefreshFab />
    </div>
  );
};
