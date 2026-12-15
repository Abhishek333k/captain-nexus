import React, { useEffect, useMemo, useState } from 'react';
import { CaptainBlockEntry } from '../types';
import {
  blockCaptainPhone,
  subscribeCaptainBlocklist,
  unblockCaptainPhone
} from '../utils/blocklist';
import { normalizeCaptainPhone, sanitizePhoneInput } from '../utils/phone';

export interface CaptainBlocklistModalProps {
  isOpen: boolean;
  mode: 'admin' | 'agent';
  actorEmail: string;
  onClose: () => void;
}

function formatBlockError(err: unknown, fallback: string): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  if (code === 'permission-denied' || code.endsWith('/permission-denied')) {
    return 'You do not have permission to perform this action.';
  }
  if (err instanceof Error && err.message) {
    const lower = err.message.toLowerCase();
    if (
      lower.includes('permission') ||
      lower.includes('firestore') ||
      lower.includes('firebase')
    ) {
      return fallback;
    }
    return err.message;
  }
  return fallback;
}

function formatBlockedTimestamp(ts: number): string {
  if (!ts || !Number.isFinite(ts)) return '';
  try {
    return new Date(ts).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short'
    });
  } catch {
    return '';
  }
}

export const CaptainBlocklistModal: React.FC<CaptainBlocklistModalProps> = ({
  isOpen,
  mode,
  actorEmail,
  onClose
}) => {
  const [entries, setEntries] = useState<CaptainBlockEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const [reasonInput, setReasonInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [busy, setBusy] = useState(false);
  const [unblockingPhone, setUnblockingPhone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setLoading(true);
    const unsubscribe = subscribeCaptainBlocklist(
      (list) => {
        setEntries(list);
        setLoading(false);
      },
      () => {
        setError('Unable to load blocked numbers right now.');
        setLoading(false);
      }
    );
    return () => {
      unsubscribe();
    };
  }, [isOpen]);

  const normalizedInput = useMemo(() => normalizeCaptainPhone(phoneInput), [phoneInput]);

  const filteredEntries = useMemo(() => {
    const needle = searchTerm.trim().toLowerCase();
    if (!needle) return entries;
    return entries.filter((entry) => {
      return (
        entry.phone.toLowerCase().includes(needle) ||
        (entry.reason ?? '').toLowerCase().includes(needle) ||
        (entry.blockedBy ?? '').toLowerCase().includes(needle)
      );
    });
  }, [entries, searchTerm]);

  if (!isOpen) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const validPhone = normalizeCaptainPhone(phoneInput);
    if (!validPhone) {
      setError('Please enter a valid 10-digit Captain mobile number.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await blockCaptainPhone({
        phone: validPhone,
        reason: reasonInput.trim().slice(0, 500),
        actorEmail,
        actorRole: mode
      });
      setPhoneInput('');
      setReasonInput('');
    } catch (err: unknown) {
      setError(formatBlockError(err, 'Unable to block this mobile number right now.'));
    } finally {
      setBusy(false);
    }
  };

  const handleUnblock = async (phone: string) => {
    if (mode !== 'admin') return;
    setUnblockingPhone(phone);
    setError(null);
    try {
      await unblockCaptainPhone(phone);
    } catch (err: unknown) {
      setError(formatBlockError(err, 'Unable to unblock this mobile number right now.'));
    } finally {
      setUnblockingPhone(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 select-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Captain Blocklist"
        className="w-full max-w-lg bg-white text-slate-900 rounded-3xl border border-amber-300 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-[#F9C80E] border-b border-amber-400 flex items-center justify-between select-none">
          <div>
            <h2 className="text-sm font-black text-slate-950">Captain Mobile Blocklist</h2>
            <p className="text-[11px] text-slate-900/80 font-medium">
              {mode === 'admin'
                ? 'Block or unblock Captain mobile numbers'
                : 'Block Captain mobile numbers from opening upload rooms'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer select-none"
          >
            ✕
          </button>
        </div>

        {error && (
          <div className="px-4 py-2 bg-rose-50 border-b border-rose-200 text-rose-800 text-xs font-medium select-none">
            {error}
          </div>
        )}

        <form data-tour="tour-blocklist-form" onSubmit={handleAdd} className="p-4 border-b border-slate-200 bg-slate-50 space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="flex-1 min-w-0">
              <input
                type="tel"
                inputMode="numeric"
                maxLength={18}
                required
                placeholder="Captain mobile (10 digits or +91)"
                value={phoneInput}
                onChange={(e) => setPhoneInput(sanitizePhoneInput(e.target.value))}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 placeholder-slate-400 focus:border-[#F9C80E] focus:outline-none select-text"
              />
            </div>
            <input
              type="text"
              maxLength={500}
              placeholder="Reason (optional)"
              value={reasonInput}
              onChange={(e) => setReasonInput(e.target.value)}
              className="sm:w-44 bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-[#F9C80E] focus:outline-none select-text"
            />
          </div>

          {phoneInput.trim().length > 0 && (
            <div className="flex items-center justify-between text-[11px] px-1 select-none">
              {normalizedInput ? (
                <span className="text-emerald-700 font-bold">
                  Normalized mobile: <span className="select-text">{normalizedInput}</span>
                </span>
              ) : (
                <span className="text-amber-700 font-medium">
                  Enter a valid 10-digit mobile number (supports +91 or leading 0).
                </span>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl bg-[#F9C80E] hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer disabled:opacity-50 transition-colors select-none shadow-sm"
          >
            {busy ? 'Blocking...' : 'Block Mobile Number'}
          </button>
        </form>

        <div className="px-4 py-2.5 border-b border-slate-200 bg-white flex items-center gap-2">
          <input
            type="search"
            placeholder="Search blocked numbers or reasons..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="flex-1 min-w-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:border-[#F9C80E] focus:bg-white focus:outline-none select-text"
          />
          <span className="text-[11px] font-bold text-slate-500 shrink-0 select-none">
            {filteredEntries.length} {filteredEntries.length === 1 ? 'number' : 'numbers'}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-200 p-2 bg-white">
          {loading ? (
            <div className="p-6 text-center text-xs text-slate-500 select-none">
              Loading blocked numbers...
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 select-none">
              {entries.length === 0
                ? 'No Captain mobile numbers are blocked.'
                : 'No matching blocked numbers found.'}
            </div>
          ) : (
            filteredEntries.map((entry) => {
              const timestampLabel = formatBlockedTimestamp(entry.blockedAt);
              const roleBadge = entry.blockedByRole === 'admin' ? 'Admin' : 'Executive';
              return (
                <div key={entry.phone} className="p-3 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black text-slate-950 tracking-wide select-text">
                        {entry.phone}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold select-none ${
                          entry.blockedByRole === 'admin'
                            ? 'bg-slate-950 text-[#F9C80E]'
                            : 'bg-amber-100 text-amber-900 border border-amber-300'
                        }`}
                      >
                        {roleBadge}
                      </span>
                    </div>
                    {entry.reason && (
                      <div className="text-xs text-slate-700 break-words select-text">
                        {entry.reason}
                      </div>
                    )}
                    <div className="text-[10px] text-slate-500 flex items-center gap-1.5 flex-wrap">
                      {entry.blockedBy && (
                        <span className="truncate select-text">Added by {entry.blockedBy}</span>
                      )}
                      {entry.blockedBy && timestampLabel && <span className="select-none">•</span>}
                      {timestampLabel && <span className="select-none">{timestampLabel}</span>}
                    </div>
                  </div>

                  {mode === 'admin' && (
                    <button
                      type="button"
                      disabled={unblockingPhone === entry.phone}
                      onClick={() => handleUnblock(entry.phone)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer shrink-0 disabled:opacity-50 select-none"
                    >
                      {unblockingPhone === entry.phone ? 'Unblocking...' : 'Unblock'}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default CaptainBlocklistModal;
