import React from 'react';
import { AdminRoomStatusFilter, DocChannel } from '../../types';
import { AdminPageSize } from '../../hooks/useAdminLiveOps';
import { CountdownBadge } from '../CountdownBadge';

interface AdminRoomsTableProps {
  channels: DocChannel[];
  loading: boolean;
  statusFilter: AdminRoomStatusFilter;
  agentFilter: string;
  searchTerm: string;
  pageSize: AdminPageSize;
  pageIndex: number;
  hasNextPage: boolean;
  isExactPhoneSearch: boolean;
  inspectedChannelId: string | null;
  mutatingId: string | null;
  onStatusFilterChange: (next: AdminRoomStatusFilter) => void;
  onClearAgentFilter: () => void;
  onSearchChange: (value: string) => void;
  onPageSizeChange: (size: AdminPageSize) => void;
  onPrevPage: () => void;
  onNextPage: () => void;
  onInspect: (channel: DocChannel) => void;
  onCloseChannel: (channel: DocChannel) => void;
  onToggleFreeze: (channel: DocChannel) => void;
}

const STATUS_TABS: { id: AdminRoomStatusFilter; label: string }[] = [
  { id: 'live', label: 'Live' },
  { id: 'expiring', label: 'Expiring <5m' },
  { id: 'expired', label: 'Expired' },
  { id: 'frozen', label: 'Frozen' },
  { id: 'closed', label: 'Closed' },
  { id: 'all', label: 'All' }
];

export const AdminRoomsTable: React.FC<AdminRoomsTableProps> = ({
  channels, loading, statusFilter, agentFilter, searchTerm, pageSize, pageIndex,
  hasNextPage, isExactPhoneSearch, inspectedChannelId, mutatingId,
  onStatusFilterChange, onClearAgentFilter, onSearchChange, onPageSizeChange,
  onPrevPage, onNextPage, onInspect, onCloseChannel, onToggleFreeze
}) => {
  const safeChannels = channels ?? [];

  return (
    <section className="flex-1 min-w-0 bg-white border border-slate-200 rounded-2xl shadow-sm flex flex-col overflow-hidden">
      <div
        data-tour="tour-rooms-table"
        className="p-3 border-b border-slate-200 bg-slate-50/70 space-y-2.5 select-none"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onStatusFilterChange(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-[#F9C80E] text-slate-950 shadow-sm border border-amber-400'
                    : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[11px] font-bold text-slate-500">Rows</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value) === 50 ? 50 : 25)}
              className="bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold text-slate-800 focus:border-[#F9C80E] focus:outline-none cursor-pointer"
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="10-digit phone (global) or filter current page..."
              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#F9C80E] focus:outline-none"
            />
            {isExactPhoneSearch && (
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-950 text-[10px] font-bold">
                Global Phone Match
              </span>
            )}
          </div>
          {agentFilter !== 'all' && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-300 text-xs font-bold text-slate-900">
              <span className="text-[11px] text-slate-600">Executive:</span>
              <span className="select-text max-w-[180px] truncate">{agentFilter}</span>
              <button type="button" onClick={onClearAgentFilter} className="px-1.5 py-0.5 rounded bg-slate-950 text-white text-[10px] font-bold cursor-pointer">
                Clear
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        <table className="w-full text-left border-collapse min-w-[760px]">
          <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-600 select-none">
            <tr>
              <th className="py-2.5 px-3">Captain</th>
              <th className="py-2.5 px-3">Executive</th>
              <th className="py-2.5 px-3">Status &amp; Timer</th>
              <th className="py-2.5 px-3">Issue / Latest Activity</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {loading && safeChannels.length === 0 ? (
              [1, 2, 3, 4, 5, 6].map((idx) => (
                <tr key={idx}><td colSpan={5} className="p-3"><div className="h-8 rounded-lg bg-slate-100 animate-pulse" /></td></tr>
              ))
            ) : safeChannels.length === 0 ? (
              <tr><td colSpan={5} className="py-12 px-4 text-center text-xs text-slate-500">No rooms match the current filter.</td></tr>
            ) : (
              safeChannels.map((ch) => {
                const isInspected = inspectedChannelId === ch.id;
                const isBusy = mutatingId === ch.id;
                const updated = ch.lastUpdatedAt ? new Date(ch.lastUpdatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';
                return (
                  <tr key={ch.id} className={`select-none transition-colors ${isInspected ? 'bg-amber-50/90' : 'hover:bg-slate-50'}`}>
                    <td className="py-2.5 px-3 align-top">
                      <div className="font-black text-slate-950 select-text tabular-nums">{ch.captainPhone ?? 'Unknown'}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[140px]">{ch.captainName || 'Captain'}</div>
                    </td>
                    <td className="py-2.5 px-3 align-top">
                      <div className="font-bold text-slate-900 truncate max-w-[150px]">{ch.agentName || 'Executive'}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[170px] select-text">{ch.agentEmail ?? ''}</div>
                    </td>
                    <td className="py-2.5 px-3 align-top">
                      <CountdownBadge expiresAt={ch.expiresAt} status={ch.status} compact variant="light" />
                      <div className="mt-1 text-[10px] text-slate-400 tabular-nums">Updated {updated}</div>
                    </td>
                    <td className="py-2.5 px-3 align-top max-w-[240px]">
                      <div className="font-semibold text-slate-800 truncate">{ch.disposition || 'Verification Session'}</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {ch.status === 'frozen' && ch.flaggedReason ? ch.flaggedReason : ch.lastMessage || 'No messages yet'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button type="button" onClick={() => onInspect(ch)} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${isInspected ? 'bg-slate-950 text-[#F9C80E] border-slate-950' : 'bg-[#F9C80E] hover:bg-amber-400 text-slate-950 border-amber-400'}`}>
                          {isInspected ? 'Inspecting' : 'Inspect'}
                        </button>
                        <button type="button" disabled={isBusy} onClick={() => onToggleFreeze(ch)} className="px-2 py-1 rounded-lg text-[11px] font-bold border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 cursor-pointer disabled:opacity-50">
                          {ch.status === 'frozen' ? 'Unfreeze' : 'Freeze'}
                        </button>
                        {ch.status !== 'closed' && (
                          <button type="button" disabled={isBusy} onClick={() => onCloseChannel(ch)} className="px-2 py-1 rounded-lg text-[11px] font-bold border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 cursor-pointer disabled:opacity-50">
                            Close
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="px-3.5 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2 text-xs select-none">
        <span className="text-[11px] font-semibold text-slate-600 tabular-nums">
          {isExactPhoneSearch ? `Showing ${safeChannels.length} global phone matches` : `Showing ${safeChannels.length} rooms • Page ${pageIndex + 1}`}
        </span>
        <div className="flex items-center gap-2">
          <button type="button" disabled={isExactPhoneSearch || pageIndex === 0 || loading} onClick={onPrevPage} className="px-3 py-1 rounded-lg bg-white border border-slate-300 text-slate-800 font-bold disabled:opacity-40 cursor-pointer hover:bg-slate-100">
            Prev
          </button>
          <span className="font-black text-slate-900 tabular-nums px-1">Page {pageIndex + 1}</span>
          <button type="button" disabled={isExactPhoneSearch || !hasNextPage || loading} onClick={onNextPage} className="px-3 py-1 rounded-lg bg-white border border-slate-300 text-slate-800 font-bold disabled:opacity-40 cursor-pointer hover:bg-slate-100">
            Next
          </button>
        </div>
      </div>
    </section>
  );
};

export default AdminRoomsTable;
