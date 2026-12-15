import React, { useEffect, useRef } from 'react';
import { DocChannel } from '../types';
import { parseExpiresAt } from '../utils/clock';

interface CaptainExpiryWatcherProps {
  expiresAt?: unknown;
  status?: DocChannel['status'];
  onExpire: () => void;
}

export const CaptainExpiryWatcher: React.FC<CaptainExpiryWatcherProps> = ({
  expiresAt,
  status,
  onExpire
}) => {
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    const parsedExpiresAt = parseExpiresAt(expiresAt);
    if (status !== 'active' || parsedExpiresAt === null || typeof window === 'undefined') {
      return;
    }

    const msRemaining = Math.max(0, parsedExpiresAt - Date.now());
    const timer = window.setTimeout(() => {
      onExpireRef.current();
    }, msRemaining);

    return () => {
      window.clearTimeout(timer);
    };
  }, [expiresAt, status]);

  return null;
};
