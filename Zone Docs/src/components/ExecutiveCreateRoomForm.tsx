import React, { useMemo, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { DISPOSITION_OPTIONS, DocsSessionUser } from '../types';
import { isCaptainPhoneBlocked } from '../utils/blocklist';
import { normalizeCaptainPhone, sanitizePhoneInput } from '../utils/phone';

interface ExecutiveCreateRoomFormProps {
  user: DocsSessionUser;
  onCreated: (channelId: string) => void;
  onError: (message: string | null) => void;
  hasSelectedRoom?: boolean;
  forceExpanded?: boolean;
}

const SESSION_DURATION_MS = 30 * 60 * 1000;

function formatCreateRoomError(err: unknown, digits: string): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  if (code === 'permission-denied' || code.endsWith('/permission-denied')) {
    return `Mobile ${digits} is blocked and cannot open an upload room.`;
  }
  if (err instanceof Error && err.message) {
    const lower = err.message.toLowerCase();
    if (lower.includes('permission') || lower.includes('firestore') || lower.includes('firebase')) {
      return 'Could not open upload room right now. Please try again.';
    }
    return err.message;
  }
  return 'Could not open upload room right now.';
}

export const ExecutiveCreateRoomForm: React.FC<ExecutiveCreateRoomFormProps> = ({
  user,
  onCreated,
  onError,
  hasSelectedRoom = false,
  forceExpanded = false
}) => {
  const [isExpanded, setIsExpanded] = useState(!hasSelectedRoom);
  const expanded = Boolean(forceExpanded) || isExpanded;
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [disposition, setDisposition] = useState<string>(DISPOSITION_OPTIONS[0]);
  const [dispositionNote, setDispositionNote] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const normalizedPhone = useMemo(() => normalizeCaptainPhone(phone), [phone]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = normalizeCaptainPhone(phone);
    const cleanEmail = (user.email ?? '').toLowerCase().trim();
    if (!digits || !cleanEmail) {
      onError('Enter a valid 10-digit Captain mobile number.');
      return;
    }
    if (disposition === 'Other' && !dispositionNote.trim()) {
      onError('Please enter the reason under "Other".');
      return;
    }

    setIsCreating(true);
    onError(null);
    try {
      const blockStatus = await isCaptainPhoneBlocked(digits);
      if (blockStatus.blocked) {
        onError(`Mobile ${digits} is blocked and cannot open an upload room.`);
        return;
      }

      const agentKey = cleanEmail.replace(/[^a-z0-9]/g, '_');
      const channelId = `${digits}__${agentKey}`;
      const channelRef = doc(db, 'doc_channels', channelId);
      const existing = await getDoc(channelRef);
      if (existing.exists() && existing.data()?.status === 'frozen') {
        onError('This room is frozen by Admin and cannot be reopened.');
        return;
      }

      const now = Date.now();
      await setDoc(
        channelRef,
        {
          captainPhone: digits,
          captainName: name.trim() || `Captain ${digits.slice(-4)}`,
          agentEmail: cleanEmail,
          agentName: user.displayName,
          status: 'active',
          disposition,
          dispositionNote: dispositionNote.trim() || '',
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

      setPhone('');
      setName('');
      setDispositionNote('');
      onCreated(channelId);
    } catch (err: unknown) {
      onError(formatCreateRoomError(err, digits));
    } finally {
      setIsCreating(false);
    }
  };

  if (!expanded) {
    return (
      <div data-tour="tour-create-room" className="p-3 border-b border-slate-200 bg-slate-50 select-none">
        <button
          type="button"
          onClick={() => setIsExpanded(true)}
          className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-[#F9C80E] hover:bg-amber-400 text-slate-950 text-xs font-black shadow-sm flex items-center justify-center gap-1.5 cursor-pointer transition-colors select-none"
        >
          <span>+ New Room</span>
        </button>
      </div>
    );
  }

  return (
    <div data-tour="tour-create-room" className="p-3 border-b border-slate-200 bg-slate-50 select-none">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-amber-200 rounded-2xl p-3.5 shadow-sm space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2 select-none">
          <div className="text-[11px] font-black uppercase tracking-wider text-slate-900">
            + Open 30-Min Document Room
          </div>
          <button
            type="button"
            onClick={() => setIsExpanded(false)}
            className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer select-none"
          >
            Collapse
          </button>
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-bold text-slate-700 select-none">
            Captain Mobile
          </label>
          <input
            type="tel"
            inputMode="numeric"
            required
            maxLength={18}
            placeholder="10-digit mobile or +91..."
            value={phone}
            onChange={(e) => setPhone(sanitizePhoneInput(e.target.value))}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:border-[#F9C80E] focus:bg-white focus:outline-none select-text"
          />
          {phone.trim().length > 0 && (
            <div className="text-[11px] px-0.5 select-none">
              {normalizedPhone ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                  10-digit mobile: <span className="select-text tabular-nums">{normalizedPhone}</span>
                </span>
              ) : (
                <span className="text-amber-700 font-medium">
                  Enter a valid 10-digit mobile (supports +91 or leading 0).
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="flex-1 min-w-0 space-y-1">
            <label className="block text-[11px] font-bold text-slate-700 select-none">
              Captain Name (Optional)
            </label>
            <input
              type="text"
              placeholder="Captain Name (Optional)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#F9C80E] focus:bg-white focus:outline-none select-text"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-bold text-slate-700 select-none">
            Issue / Reason
          </label>
          <select
            value={disposition}
            onChange={(e) => setDisposition(e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:border-[#F9C80E] focus:bg-white focus:outline-none cursor-pointer"
          >
            {DISPOSITION_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        {disposition === 'Other' && (
          <input
            type="text"
            required
            placeholder="Specify reason..."
            value={dispositionNote}
            onChange={(e) => setDispositionNote(e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#F9C80E] focus:bg-white focus:outline-none select-text"
          />
        )}

        <button
          type="submit"
          disabled={isCreating}
          className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#F9C80E] hover:bg-amber-400 text-slate-950 text-xs font-black shadow-sm cursor-pointer disabled:opacity-50 transition-colors select-none"
        >
          {isCreating ? 'Opening Room...' : 'Start 30-Min Room'}
        </button>
      </form>
    </div>
  );
};
