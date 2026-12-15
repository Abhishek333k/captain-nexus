import React, { useCallback, useMemo, useState } from 'react';
import { AdminDashboardProps, ChannelAttachment, DocChannel } from '../../types';
import { useAdminLiveOps } from '../../hooks/useAdminLiveOps';
import { AgentAllowlistModal } from '../AgentAllowlistModal';
import { CaptainBlocklistModal } from '../CaptainBlocklistModal';
import { BugReportModal } from '../BugReportModal';
import { MediaPreviewModal } from '../MediaPreviewModal';
import { BugReportsModal } from './BugReportsModal';
import AdminKpiStrip from './AdminKpiStrip';
import AgentLoadOverview from './AgentLoadOverview';
import AdminRoomsTable from './AdminRoomsTable';
import HardRefreshFab from '../HardRefreshFab';
import PortalHelpModal, { PORTAL_UPDATE_VERSION } from '../PortalHelpModal';
import TranscriptInspectorDrawer from './TranscriptInspectorDrawer';
import type { TourStepConfig } from '../../utils/tourRegistry';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ user, onSignOut }) => {
  const adminLabel = user?.email ?? user?.displayName ?? 'Admin';
  const ops = useAdminLiveOps(adminLabel);

  const [inspectedBase, setInspectedBase] = useState<DocChannel | null>(null);
  const [isAllowlistOpen, setIsAllowlistOpen] = useState(false);
  const [isCaptainBlocklistOpen, setIsCaptainBlocklistOpen] = useState(false);
  const [isBugReportsOpen, setIsBugReportsOpen] = useState(false);
  const [isReportBugOpen, setIsReportBugOpen] = useState(false);
  const [previewState, setPreviewState] = useState<{
    attachment: ChannelAttachment;
    autoExtractOcr: boolean;
    docCategoryHint?: string;
  } | null>(null);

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

  const inspectedChannel = useMemo(() => {
    if (!inspectedBase) return null;
    return ops.channels.find((c) => c.id === inspectedBase.id) ?? inspectedBase;
  }, [inspectedBase, ops.channels]);

  const handleCloseChannel = useCallback(
    async (ch: DocChannel) => {
      const ok = await ops.closeChannel(ch);
      if (!ok) return;
      setInspectedBase((prev) =>
        prev && prev.id === ch.id
          ? { ...prev, status: 'closed', closedAt: Date.now(), closedBy: adminLabel }
          : prev
      );
    },
    [ops, adminLabel]
  );

  const handleToggleFreeze = useCallback(
    async (ch: DocChannel) => {
      const ok = await ops.toggleFreezeChannel(ch);
      if (!ok) return;
      const now = Date.now();
      setInspectedBase((prev) => {
        if (!prev || prev.id !== ch.id) return prev;
        if (ch.status === 'frozen') {
          const isExpired = typeof ch.expiresAt === 'number' && now >= ch.expiresAt;
          return isExpired
            ? { ...prev, status: 'closed', closedAt: now, closedBy: adminLabel, flaggedReason: '' }
            : { ...prev, status: 'active', flaggedReason: '' };
        }
        return { ...prev, status: 'frozen', flaggedReason: 'Frozen by Admin review' };
      });
    },
    [ops, adminLabel]
  );

  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [tourAllowlistTab, setTourAllowlistTab] = useState<'allowlist' | 'blocklist'>('allowlist');
  const [hasUnseenUpdate, setHasUnseenUpdate] = useState(() => {
    try {
      return localStorage.getItem('allydocs_seen_update_admin') !== PORTAL_UPDATE_VERSION;
    } catch {
      return false;
    }
  });

  const handleTourSyncStep = useCallback((step: TourStepConfig) => {
    const modal = step.adminModal ?? 'none';
    setInspectedBase(null);
    setIsCaptainBlocklistOpen(modal === 'captain-blocklist');
    setIsAllowlistOpen(modal === 'access-control');
    setIsBugReportsOpen(modal === 'bug-reports');
    setIsReportBugOpen(modal === 'report-bug');
    if (modal === 'access-control' && step.adminAllowlistTab) {
      setTourAllowlistTab(step.adminAllowlistTab);
    }
  }, []);

  const handleTourTeardown = useCallback(() => {
    setIsCaptainBlocklistOpen(false);
    setIsAllowlistOpen(false);
    setIsBugReportsOpen(false);
    setIsReportBugOpen(false);
    setInspectedBase(null);
    setTourAllowlistTab('allowlist');
  }, []);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isHelpOpen) { setIsHelpOpen(false); return; }
      if (isReportBugOpen) { setIsReportBugOpen(false); return; }
      if (isBugReportsOpen) { setIsBugReportsOpen(false); return; }
      if (isCaptainBlocklistOpen) { setIsCaptainBlocklistOpen(false); return; }
      if (isAllowlistOpen) { setIsAllowlistOpen(false); return; }
      if (previewState) { setPreviewState(null); return; }
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isHelpOpen, isReportBugOpen, isBugReportsOpen, isCaptainBlocklistOpen, isAllowlistOpen, previewState]);

  const handleExportCsv = () => {
    const escapeCsv = (val: unknown) => {
      const str = String(val ?? '');
      return `"${str.replace(/"/g, '""')}"`;
    };
    const fmtTs = (ts: unknown) => {
      const n = Number(ts);
      return Number.isFinite(n) && n > 0 ? new Date(n).toISOString() : '';
    };
    const headers = ['Room ID', 'Captain Mobile', 'Agent Email', 'Status', 'Created At', 'Expires At'];
    const rows = (ops.visibleChannels ?? []).map((ch) => [
      escapeCsv(ch?.id),
      escapeCsv(ch?.captainPhone),
      escapeCsv(ch?.agentEmail),
      escapeCsv(ch?.status),
      escapeCsv(fmtTs(ch?.createdAt)),
      escapeCsv(fmtTs(ch?.expiresAt))
    ].join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `allydocs-rooms-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="bg-[#F9C80E] border-b border-amber-400 text-slate-950 pt-[env(safe-area-inset-top)] shrink-0 select-none">
        <div className="min-h-14 py-1.5 px-3 sm:px-4 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="px-2.5 py-1 rounded-lg bg-slate-950 text-[#F9C80E] text-xs font-black tracking-tight shrink-0">
              Admin
            </span>
            <div className="min-w-0">
              <div className="text-sm font-black text-slate-950 truncate leading-tight">
                Zone Docs Live Ops
              </div>
              <div className="text-[11px] font-semibold text-slate-900/80 truncate select-text">
                {user?.displayName || 'Operator'} • {user?.email ?? ''}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setIsBugReportsOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer transition-colors select-none"
            >
              Bug Reports
            </button>
            <button
              type="button"
              onClick={() => { setIsHelpOpen(true); setHasUnseenUpdate(false); }}
              title="Admin Guide & Shortcuts (?)"
              aria-label="Admin Guide"
              className="relative w-8 h-8 rounded-xl bg-white hover:bg-amber-50 border border-amber-400 text-slate-950 text-xs font-black cursor-pointer transition-colors select-none flex items-center justify-center"
            >
              ?
              {hasUnseenUpdate && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-rose-500 border-2 border-white" />
              )}
            </button>
            <button
              type="button"
              data-tour="tour-export"
              onClick={handleExportCsv}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer transition-colors select-none"
            >
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => setIsReportBugOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer transition-colors select-none"
            >
              Report Bug
            </button>
            <button
              type="button"
              data-tour="tour-blocklist"
              onClick={() => setIsCaptainBlocklistOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer transition-colors select-none"
            >
              Captain Blocklist
            </button>
            <button
              type="button"
              data-tour="tour-access"
              onClick={() => setIsAllowlistOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer transition-colors select-none"
            >
              Access Control
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="px-3 py-1.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer transition-colors select-none"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 min-h-0 flex flex-col gap-3 p-3 sm:p-4 overflow-y-auto lg:overflow-hidden">
        {ops.error && (
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold flex items-center justify-between gap-3 select-none">
            <span>{ops.error}</span>
            <button
              type="button"
              onClick={ops.clearError}
              className="px-2 py-0.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-900 text-[11px] font-black cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <div data-tour="tour-kpis">
          <AdminKpiStrip
            counts={ops.kpiCounts}
            activeAgentsCount={ops.agentLoads.length}
            statusFilter={ops.statusFilter}
            loading={ops.loadingKpis}
            onSelectFilter={ops.setStatusFilter}
            onRefresh={ops.refresh}
          />
        </div>

        <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3">
          <AgentLoadOverview
            agentLoads={ops.agentLoads}
            loading={ops.loadingLoads}
            isLoadTruncated={ops.isLoadTruncated}
            selectedAgentEmail={ops.agentFilter}
            onSelectAgent={ops.setAgentFilter}
          />

          <AdminRoomsTable
            channels={ops.visibleChannels}
            loading={ops.loadingRooms}
            statusFilter={ops.statusFilter}
            agentFilter={ops.agentFilter}
            searchTerm={ops.searchTerm}
            pageSize={ops.pageSize}
            pageIndex={ops.pageIndex}
            hasNextPage={ops.hasNextPage}
            isExactPhoneSearch={ops.isExactPhoneSearch}
            inspectedChannelId={inspectedChannel?.id ?? null}
            mutatingId={ops.mutatingId}
            onStatusFilterChange={ops.setStatusFilter}
            onClearAgentFilter={() => ops.setAgentFilter('all')}
            onSearchChange={ops.setSearchTerm}
            onPageSizeChange={ops.setPageSize}
            onPrevPage={ops.goToPrevPage}
            onNextPage={ops.goToNextPage}
            onInspect={setInspectedBase}
            onCloseChannel={handleCloseChannel}
            onToggleFreeze={handleToggleFreeze}
          />

          {inspectedChannel !== null && (
            <TranscriptInspectorDrawer
              channel={inspectedChannel}
              adminLabel={adminLabel}
              mutating={ops.mutatingId === inspectedChannel.id}
              onCloseDrawer={() => setInspectedBase(null)}
              onCloseChannel={handleCloseChannel}
              onToggleFreeze={handleToggleFreeze}
              onPreviewAttachment={handlePreviewAttachment}
              onExtractOcr={handleExtractOcr}
            />
          )}
        </div>
      </main>

      {isAllowlistOpen && (
        <AgentAllowlistModal
          isOpen={true}
          onClose={() => setIsAllowlistOpen(false)}
          activeTab={isHelpOpen ? tourAllowlistTab : undefined}
          onTabChange={isHelpOpen ? setTourAllowlistTab : undefined}
        />
      )}
      {isCaptainBlocklistOpen && (
        <CaptainBlocklistModal
          isOpen={true}
          mode="admin"
          actorEmail={user?.email ?? adminLabel}
          onClose={() => setIsCaptainBlocklistOpen(false)}
        />
      )}
      <MediaPreviewModal
        attachment={previewState?.attachment ?? null}
        allowOcr={true}
        autoExtractOcr={previewState?.autoExtractOcr ?? false}
        docCategoryHint={previewState?.docCategoryHint}
        onClose={() => setPreviewState(null)}
      />
      {isBugReportsOpen && <BugReportsModal onClose={() => setIsBugReportsOpen(false)} />}
      {isReportBugOpen && user && (
        <BugReportModal user={user} onClose={() => setIsReportBugOpen(false)} />
      )}
      <PortalHelpModal
        role="admin"
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
        onSyncStep={handleTourSyncStep}
        onTeardown={handleTourTeardown}
      />
      <HardRefreshFab />
    </div>
  );
};

export default AdminDashboard;
