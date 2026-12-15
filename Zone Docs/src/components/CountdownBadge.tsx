import React from 'react';
import { DocChannel } from '../types';
import { formatCountdown, parseExpiresAt, useClockNow } from '../utils/clock';

interface CountdownBadgeProps {
  expiresAt?: unknown;
  status: DocChannel['status'];
  compact?: boolean;
  variant?: 'light' | 'dark';
}

const FIVE_MINUTES_MS = 5 * 60 * 1000;

const TONES = {
  expired: { light: 'bg-orange-50 text-orange-800 border-orange-300', dark: 'bg-orange-500/20 text-orange-300 border-orange-500/40', dot: 'bg-orange-500' },
  expiring: { light: 'bg-amber-100 text-amber-950 border-amber-400', dark: 'bg-amber-400/20 text-amber-200 border-amber-400/40', dot: 'bg-amber-500' },
  live: { light: 'bg-emerald-50 text-emerald-800 border-emerald-300', dark: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40', dot: 'bg-emerald-500' },
  frozen: { light: 'bg-rose-50 text-rose-800 border-rose-300', dark: 'bg-rose-500/20 text-rose-300 border-rose-500/40', dot: 'bg-rose-600' },
  closed: { light: 'bg-slate-100 text-slate-700 border-slate-300', dark: 'bg-slate-700/60 text-slate-300 border-slate-600', dot: 'bg-slate-400' }
} as const;

const BadgePill: React.FC<{
  tone: keyof typeof TONES;
  compact: boolean;
  variant: 'light' | 'dark';
  mono?: boolean;
  label: string;
}> = ({ tone, compact, variant, mono, label }) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full border font-bold select-none whitespace-nowrap ${
      mono ? 'font-mono tabular-nums ' : ''
    }${compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'} ${TONES[tone][variant]}`}
  >
    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${TONES[tone].dot}`} />
    {label}
  </span>
);

const ActiveTimerLabel: React.FC<{
  expiresAt: number;
  compact: boolean;
  variant: 'light' | 'dark';
}> = React.memo(({ expiresAt, compact, variant }) => {
  const remainingMs = expiresAt - useClockNow();
  const isExpired = remainingMs <= 0;
  const tone = isExpired ? 'expired' : remainingMs <= FIVE_MINUTES_MS ? 'expiring' : 'live';
  return (
    <BadgePill
      tone={tone}
      compact={compact}
      variant={variant}
      mono
      label={isExpired ? 'Expired' : formatCountdown(remainingMs)}
    />
  );
});

ActiveTimerLabel.displayName = 'ActiveTimerLabel';

export const CountdownBadge: React.FC<CountdownBadgeProps> = React.memo(
  ({ expiresAt, status, compact = false, variant = 'light' }) => {
    const parsedExpiresAt = parseExpiresAt(expiresAt);
    if (status === 'active' && parsedExpiresAt !== null) {
      return <ActiveTimerLabel expiresAt={parsedExpiresAt} compact={compact} variant={variant} />;
    }
    const tone = status === 'frozen' ? 'frozen' : status === 'active' ? 'live' : 'closed';
    const label = status === 'frozen' ? 'Frozen' : status === 'active' ? 'Live' : 'Closed';
    return <BadgePill tone={tone} compact={compact} variant={variant} label={label} />;
  }
);

CountdownBadge.displayName = 'CountdownBadge';
