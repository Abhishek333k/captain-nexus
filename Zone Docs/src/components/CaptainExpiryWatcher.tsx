import React, { useEffect, useRef } from 'react';
import { DocChannel } from '../types';

interface CaptainExpiryWatcherProps {
  expiresAt?: number;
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
    if (status !== 'active' || typeof expiresAt !== 'number' || typeof window === 'undefined') {
      return;
    }

    const msRemaining = Math.max(0, expiresAt - Date.now());
    const timer = window.setTimeout(() => {
      onExpireRef.current();
    }, msRemaining);

    return () => {
      window.clearTimeout(timer);
    };
  }, [expiresAt, status]);

  return null;
};
