import React, { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

interface AccessEntry {
  email: string;
  addedAt: number;
  note?: string;
}

interface AgentAllowlistModalProps {
  isOpen?: boolean;
  onClose: () => void;
  activeTab?: 'allowlist' | 'blocklist';
  onTabChange?: (tab: 'allowlist' | 'blocklist') => void;
}

export const AgentAllowlistModal: React.FC<AgentAllowlistModalProps> = ({
  isOpen = true,
  onClose,
  activeTab: controlledTab,
  onTabChange
}) => {
  const [internalTab, setInternalTab] = useState<'allowlist' | 'blocklist'>('allowlist');
  const tab = controlledTab ?? internalTab;
  const handleTabSelect = (next: 'allowlist' | 'blocklist') => {
    if (controlledTab === undefined) {
      setInternalTab(next);
    }
    onTabChange?.(next);
    setError(null);
  };
  const [allowlist, setAllowlist] = useState<AccessEntry[]>([]);
  const [blocklist, setBlocklist] = useState<AccessEntry[]>([]);
  const [emailInput, setEmailInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    const unsubAllow = onSnapshot(
      collection(db, 'doc_agent_allowlist'),
      (snap) => {
        const list: AccessEntry[] = [];
        snap.forEach((d) => list.push({ email: d.id, ...(d.data() as Omit<AccessEntry, 'email'>) }));
        list.sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0));
        setAllowlist(list);
      },
      () => setError('Unable to load allowlist right now.')
    );
    const unsubBlock = onSnapshot(
      collection(db, 'doc_agent_blocklist'),
      (snap) => {
        const list: AccessEntry[] = [];
        snap.forEach((d) => list.push({ email: d.id, ...(d.data() as Omit<AccessEntry, 'email'>) }));
        list.sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0));
        setBlocklist(list);
      },
      () => setError('Unable to load blocklist right now.')
    );
    return () => {
      unsubAllow();
      unsubBlock();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const colName = tab === 'allowlist' ? 'doc_agent_allowlist' : 'doc_agent_blocklist';
  const entries = tab === 'allowlist' ? allowlist : blocklist;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = emailInput.toLowerCase().trim();
    if (!clean || !clean.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await setDoc(doc(db, colName, clean), { active: true, note: noteInput.trim() || '', addedAt: Date.now() });
      setEmailInput('');
      setNoteInput('');
    } catch (err: any) {
      setError(err?.message ?? 'Unable to save entry.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (email: string) => {
    setError(null);
    try {
      await deleteDoc(doc(db, colName, email));
    } catch (err: any) {
      setError(err?.message ?? 'Unable to remove entry.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 select-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white text-slate-900 rounded-3xl border border-amber-300 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-[#F9C80E] border-b border-amber-400 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-black text-slate-950">Executive Access Control</h2>
            <p className="text-[11px] text-slate-900/80 font-medium">Manage allowlisted &amp; blocked Executive emails</p>
          </div>
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-xl bg-slate-950 text-white text-xs font-bold cursor-pointer select-none">✕</button>
        </div>

        <div data-tour="tour-access-tabs" className="grid grid-cols-2 gap-1 p-2 bg-slate-100 border-b border-slate-200">
          <button
            type="button"
            onClick={() => handleTabSelect('allowlist')}
            className={`py-2 rounded-xl text-xs font-bold cursor-pointer select-none ${tab === 'allowlist' ? 'bg-emerald-600 text-white shadow' : 'text-slate-600 hover:text-slate-900'}`}
          >
            Allowlist ({allowlist.length})
          </button>
          <button
            type="button"
            onClick={() => handleTabSelect('blocklist')}
            className={`py-2 rounded-xl text-xs font-bold cursor-pointer select-none ${tab === 'blocklist' ? 'bg-rose-600 text-white shadow' : 'text-slate-600 hover:text-slate-900'}`}
          >
            Blocklist ({blocklist.length})
          </button>
        </div>

        {error && (
          <div className="px-4 py-2 bg-rose-50 border-b border-rose-200 text-rose-800 text-xs font-medium">{error}</div>
        )}

        <form data-tour="tour-access-form" onSubmit={handleAdd} className="p-4 border-b border-slate-200 bg-slate-50 space-y-2">
          <div className="flex gap-2">
            <input
              type="email" required placeholder="executive@ally.rapido.bike" value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              className="flex-1 min-w-0 bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:border-[#F9C80E] focus:outline-none"
            />
            <input
              type="text" placeholder="Note (optional)" value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              className="w-32 bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:border-[#F9C80E] focus:outline-none"
            />
          </div>
          <button
            type="submit" disabled={busy}
            className={`w-full py-2 rounded-xl text-xs font-black text-white cursor-pointer disabled:opacity-50 select-none ${
              tab === 'allowlist' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'
            }`}
          >
            {busy ? 'Saving...' : tab === 'allowlist' ? '+ Add to Allowlist' : '+ Block Email'}
          </button>
        </form>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-200 p-2">
          {entries.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">No entries in {tab}.</div>
          ) : (
            entries.map((entry) => (
              <div key={entry.email} className="p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate select-text">{entry.email}</div>
                  {entry.note && <div className="text-[10px] text-slate-500 truncate">{entry.note}</div>}
                </div>
                <button
                  type="button" onClick={() => handleRemove(entry.email)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer shrink-0 select-none"
                >
                  Remove
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default AgentAllowlistModal;
