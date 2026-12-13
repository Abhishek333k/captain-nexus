import React from 'react';
import { AdminKpiCounts, AdminRoomStatusFilter } from '../../types';

interface AdminKpiStripProps {
  counts: AdminKpiCounts;
  activeAgentsCount: number;
  statusFilter: AdminRoomStatusFilter;
  loading: boolean;
  onSelectFilter: (filter: AdminRoomStatusFilter) => void;
  onRefresh: () => void;
}

const CARD_DEFS: {
  id: keyof AdminKpiCounts | 'agents';
  label: string;
  target: AdminRoomStatusFilter;
  dot: string;
  badge: string;
  ring: string;
}[] = [
  { id: 'live', label: 'Live', target: 'live', dot: 'bg-emerald-500', badge: 'text-emerald-800 bg-emerald-50 border-emerald-200', ring: 'border-emerald-500 ring-2 ring-emerald-200' },
  { id: 'expiring', label: 'Expiring <5m', target: 'expiring', dot: 'bg-amber-500', badge: 'text-amber-950 bg-amber-100 border-amber-300', ring: 'border-amber-500 ring-2 ring-amber-200' },
  { id: 'expired', label: 'Expired', target: 'expired', dot: 'bg-orange-500', badge: 'text-orange-800 bg-orange-50 border-orange-200', ring: 'border-orange-500 ring-2 ring-orange-200' },
  { id: 'frozen', label: 'Frozen', target: 'frozen', dot: 'bg-rose-600', badge: 'text-rose-800 bg-rose-50 border-rose-200', ring: 'border-rose-500 ring-2 ring-rose-200' },
  { id: 'closed', label: 'Closed', target: 'closed', dot: 'bg-slate-400', badge: 'text-slate-700 bg-slate-100 border-slate-200', ring: 'border-slate-500 ring-2 ring-slate-200' },
  { id: 'agents', label: 'Active Executives', target: 'live', dot: 'bg-[#F9C80E]', badge: 'text-slate-950 bg-amber-50 border-amber-300', ring: 'border-slate-300' }
];

export const AdminKpiStrip: React.FC<AdminKpiStripProps> = ({
  counts, activeAgentsCount, statusFilter, loading, onSelectFilter, onRefresh
}) => {
  const safe = counts ?? { live: 0, expiring: 0, expired: 0, frozen: 0, closed: 0 };

  return (
    <section className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 select-none">
      <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {CARD_DEFS.map((card) => {
          const isAgents = card.id === 'agents';
          const isSelected = !isAgents && statusFilter === card.target;
          const value = isAgents ? (activeAgentsCount ?? 0) : (safe[card.id as keyof AdminKpiCounts] ?? 0);
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => onSelectFilter(card.target)}
              className={`text-left bg-white rounded-xl border px-3 py-2.5 transition-all cursor-pointer shadow-sm hover:border-slate-400 ${
                isSelected ? card.ring : 'border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-600 truncate">{card.label}</span>
                <span className={`w-2 h-2 rounded-full shrink-0 ${card.dot}`} />
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span className="text-xl font-black text-slate-950 tabular-nums">
                  {loading ? '—' : value}
                </span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${card.badge}`}>
                  {isAgents ? 'Online' : isSelected ? 'Viewing' : 'Filter'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        className="px-4 py-2.5 sm:self-stretch rounded-xl bg-white hover:bg-amber-50 border border-slate-300 hover:border-amber-400 text-slate-900 text-xs font-black transition-colors cursor-pointer disabled:opacity-50 shrink-0 flex items-center justify-center gap-1.5"
      >
        <span className={loading ? 'animate-spin inline-block' : ''}>↻</span>
        <span>{loading ? 'Syncing' : 'Refresh'}</span>
      </button>
    </section>
  );
};

export default AdminKpiStrip;
