import { useSyncExternalStore } from 'react';

type ClockListener = () => void;

const listeners = new Set<ClockListener>();
let intervalId: number | null = null;
let currentNow = Date.now();

function startIntervalIfNeeded(): void {
  if (intervalId !== null || typeof window === 'undefined') return;
  currentNow = Date.now();
  intervalId = window.setInterval(() => {
    currentNow = Date.now();
    listeners.forEach((listener) => {
      listener();
    });
  }, 1000);
}

function stopIntervalIfIdle(): void {
  if (listeners.size === 0 && intervalId !== null && typeof window !== 'undefined') {
    window.clearInterval(intervalId);
    intervalId = null;
  }
}

export function subscribeClock(listener: ClockListener): () => void {
  const wasIdle = listeners.size === 0;
  listeners.add(listener);
  if (wasIdle) {
    startIntervalIfNeeded();
    listener();
  }
  return () => {
    listeners.delete(listener);
    stopIntervalIfIdle();
  };
}

export function getClockSnapshot(): number {
  return currentNow;
}

export function useClockNow(): number {
  return useSyncExternalStore(subscribeClock, getClockSnapshot, getClockSnapshot);
}

export function formatCountdown(msRemaining: number): string {
  if (!Number.isFinite(msRemaining) || msRemaining <= 0) return '00:00';
  const totalSec = Math.floor(msRemaining / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function parseExpiresAt(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : null;
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const asNumber = Number(trimmed);
    if (Number.isFinite(asNumber)) {
      return asNumber > 0 ? asNumber : null;
    }
    const parsedDate = Date.parse(trimmed);
    return Number.isFinite(parsedDate) && parsedDate > 0 ? parsedDate : null;
  }

  if (typeof value === 'object' && value !== null) {
    if ('toMillis' in value && typeof (value as { toMillis?: unknown }).toMillis === 'function') {
      try {
        const ms = (value as { toMillis: () => unknown }).toMillis();
        return typeof ms === 'number' && Number.isFinite(ms) && ms > 0 ? ms : null;
      } catch {
        return null;
      }
    }
    if (value instanceof Date) {
      const ms = value.getTime();
      return Number.isFinite(ms) && ms > 0 ? ms : null;
    }
  }

  return null;
}
