import React, { useCallback, useMemo, useState } from 'react';
import { AdminDashboardProps, ChannelAttachment, DocChannel } from '../../types';
import { useAdminLiveOps } from '../../hooks/useAdminLiveOps';
import { AgentAllowlistModal } from '../AgentAllowlistModal';
import { CaptainBlocklistModal } from '../CaptainBlocklistModal';
import { MediaPreviewModal } from '../MediaPreviewModal';
import AdminKpiStrip from './AdminKpiStrip';
import AgentLoadOverview from './AgentLoadOverview';
import AdminRoomsTable from './AdminRoomsTable';
import TranscriptInspectorDrawer from './TranscriptInspectorDrawer';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ user, onSignOut }) => {
  const adminLabel = user?.email ?? user?.displayName ?? 'Admin';
  const ops = useAdminLiveOps(adminLabel);

  const [inspectedBase, setInspectedBase] = useState<DocChannel | null>(null);
  const [isAllowlistOpen, setIsAllowlistOpen] = useState(false);
  const [isCaptainBlocklistOpen, setIsCaptainBlocklistOpen] = useState(false);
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

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="bg-[#F9C80E] border-b border-amber-400 text-slate-950 pt-[env(safe-area-inset-top)] shrink-0 select-none">
        <div className="h-14 px-4 flex items-center justify-between gap-3">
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

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsCaptainBlocklistOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer transition-colors select-none"
            >
              Captain Blocklist
            </button>
            <button
              type="button"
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

      <main className="flex-1 min-h-0 flex flex-col gap-3 p-3 sm:p-4 overflow-hidden">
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

        <AdminKpiStrip
          counts={ops.kpiCounts}
          activeAgentsCount={ops.agentLoads.length}
          statusFilter={ops.statusFilter}
          loading={ops.loadingKpis}
          onSelectFilter={ops.setStatusFilter}
          onRefresh={ops.refresh}
        />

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
        <AgentAllowlistModal isOpen={true} onClose={() => setIsAllowlistOpen(false)} />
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
    </div>
  );
};

export default AdminDashboard;
