import React, { useMemo, useState } from 'react';
import { AgentLoadSummary } from '../../types';
import { CountdownBadge } from '../CountdownBadge';

interface AgentLoadOverviewProps {
  agentLoads: AgentLoadSummary[];
  loading: boolean;
  isLoadTruncated: boolean;
  selectedAgentEmail: string;
  onSelectAgent: (email: string) => void;
}

function getLoadTier(activeCount: number): { label: string; cls: string } {
  if (activeCount >= 5) return { label: 'Peak', cls: 'bg-rose-50 text-rose-800 border-rose-300' };
  if (activeCount >= 3) return { label: 'Busy', cls: 'bg-amber-100 text-amber-950 border-amber-400' };
  return { label: 'Normal', cls: 'bg-emerald-50 text-emerald-800 border-emerald-300' };
}

export const AgentLoadOverview: React.FC<AgentLoadOverviewProps> = ({
  agentLoads, loading, isLoadTruncated, selectedAgentEmail, onSelectAgent
}) => {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'load' | 'soonest'>('load');
  const safeLoads = agentLoads ?? [];

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? safeLoads.filter(
          (item) =>
            (item.agentName ?? '').toLowerCase().includes(q) ||
            (item.agentEmail ?? '').toLowerCase().includes(q)
        )
      : safeLoads;

    return [...list].sort((a, b) => {
      if (sortBy === 'soonest' && a.soonestExpiresAt !== b.soonestExpiresAt) {
        return a.soonestExpiresAt - b.soonestExpiresAt;
      }
      if (b.activeCount !== a.activeCount) return b.activeCount - a.activeCount;
      return a.soonestExpiresAt - b.soonestExpiresAt;
    });
  }, [safeLoads, search, sortBy]);

  return (
    <aside
      data-tour="tour-agent-load"
      className="w-full lg:w-80 xl:w-96 shrink-0 bg-white border border-slate-200 rounded-2xl shadow-sm flex flex-col overflow-hidden max-h-[380px] lg:max-h-full"
    >
      <div className="px-3.5 py-3 border-b border-slate-200 bg-slate-50/80 space-y-2 select-none">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-900 truncate">
              Active Executive Load
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-[#F9C80E] text-slate-950 text-[10px] font-black tabular-nums">
              {safeLoads.length}
            </span>
          </div>
          <div className="flex items-center rounded-lg border border-slate-300 bg-white p-0.5 text-[10px] font-bold">
            <button
              type="button"
              onClick={() => setSortBy('load')}
              className={`px-2 py-0.5 rounded-md cursor-pointer ${sortBy === 'load' ? 'bg-slate-950 text-white' : 'text-slate-600'}`}
            >
              Load
            </button>
            <button
              type="button"
              onClick={() => setSortBy('soonest')}
              className={`px-2 py-0.5 rounded-md cursor-pointer ${sortBy === 'soonest' ? 'bg-slate-950 text-white' : 'text-slate-600'}`}
            >
              Soonest
            </button>
          </div>
        </div>

        {isLoadTruncated && (
          <div className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 text-[10px] font-bold">
            Showing top 350 active rooms
          </div>
        )}

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter active executives..."
          className="w-full bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#F9C80E] focus:outline-none"
        />
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {loading && safeLoads.length === 0 ? (
          <div className="p-3.5 space-y-2">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredAndSorted.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            {search.trim() ? 'No matching active executives.' : 'No active executive rooms right now.'}
          </div>
        ) : (
          filteredAndSorted.map((agent) => {
            const isSelected = selectedAgentEmail.toLowerCase() === (agent.agentEmail ?? '').toLowerCase();
            const tier = getLoadTier(agent.activeCount ?? 0);
            return (
              <button
                key={agent.agentEmail}
                type="button"
                onClick={() => onSelectAgent(isSelected ? 'all' : agent.agentEmail)}
                className={`w-full text-left px-3.5 py-2.5 transition-colors cursor-pointer select-none flex items-center justify-between gap-2 ${
                  isSelected ? 'bg-amber-50 border-l-4 border-l-[#F9C80E]' : 'hover:bg-slate-50 border-l-4 border-l-transparent'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-extrabold text-slate-950 truncate">{agent.agentName || 'Executive'}</span>
                    <span className={`px-1.5 py-0.5 rounded-full border text-[10px] font-bold shrink-0 ${tier.cls}`}>
                      {tier.label}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 truncate select-text">{agent.agentEmail}</div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-black text-slate-900 tabular-nums">
                    <span>{agent.activeCount ?? 0} live</span>
                    {(agent.expiringCount ?? 0) > 0 && (
                      <span className="text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded text-[10px]">
                        {agent.expiringCount} &lt;5m
                      </span>
                    )}
                  </div>
                  <CountdownBadge expiresAt={agent.soonestExpiresAt} status="active" compact variant="light" />
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
};

export default AgentLoadOverview;
