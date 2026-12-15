import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  DocumentData,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  QueryDocumentSnapshot,
  startAfter
} from 'firebase/firestore';
import { db } from '../firebase';
import { ChannelMessage, DocChannel } from '../types';
import { parseExpiresAt } from '../utils/clock';

export interface UseRoomMessagesOptions {
  pageSize?: number;
}

export interface UseRoomMessagesResult {
  messages: ChannelMessage[];
  loading: boolean;
  error: string | null;
  hasEarlier: boolean;
  loadingEarlier: boolean;
  loadEarlier: () => Promise<void>;
  refresh: () => Promise<void>;
}

const DEFAULT_PAGE_SIZE = 50;

export function useRoomMessages(
  channel: DocChannel | null,
  options?: UseRoomMessagesOptions
): UseRoomMessagesResult {
  const pageSize = options?.pageSize ?? DEFAULT_PAGE_SIZE;
  const channelId = channel?.id ?? null;
  const channelStatus = channel?.status ?? null;
  const parsedExpiresAt = parseExpiresAt(channel?.expiresAt);
  const channelLastUpdatedAt = channel?.lastUpdatedAt ?? 0;
  const isLive =
    Boolean(channelId && channelStatus === 'active') &&
    parsedExpiresAt !== null &&
    Date.now() < parsedExpiresAt;

  const [liveDocs, setLiveDocs] = useState<QueryDocumentSnapshot<DocumentData>[]>([]);
  const [earlierDocs, setEarlierDocs] = useState<QueryDocumentSnapshot<DocumentData>[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [hasEarlier, setHasEarlier] = useState<boolean>(false);
  const [loadingEarlier, setLoadingEarlier] = useState<boolean>(false);
  const [refreshNonce, setRefreshNonce] = useState<number>(0);

  const activeChannelIdRef = useRef<string | null>(null);
  const syncSeqRef = useRef<number>(0);
  const isListenerStoppedRef = useRef<boolean>(false);
  const lastObservedUpdatedAtRef = useRef<{ channelId: string | null; updatedAt: number }>({
    channelId: null,
    updatedAt: 0
  });
  const loadingEarlierRef = useRef<boolean>(false);
  const exhaustedEarlierRef = useRef<boolean>(false);
  const liveDocsRef = useRef<QueryDocumentSnapshot<DocumentData>[]>([]);
  const earlierDocsRef = useRef<QueryDocumentSnapshot<DocumentData>[]>([]);

  liveDocsRef.current = liveDocs;
  earlierDocsRef.current = earlierDocs;

  const syncMessagesOnce = useCallback(
    async (targetChannelId: string, isCancelled: () => boolean) => {
      const seq = ++syncSeqRef.current;
      const messagesQuery = query(
        collection(db, 'doc_channels', targetChannelId, 'messages'),
        orderBy('createdAt', 'desc'),
        limit(pageSize)
      );

      try {
        const snap = await getDocs(messagesQuery);
        if (
          isCancelled() ||
          activeChannelIdRef.current !== targetChannelId ||
          syncSeqRef.current !== seq
        ) {
          return;
        }
        setLiveDocs(snap.docs);
        if (!exhaustedEarlierRef.current && earlierDocsRef.current.length === 0) {
          setHasEarlier(snap.docs.length >= pageSize);
        }
        setError(null);
      } catch {
        if (
          isCancelled() ||
          activeChannelIdRef.current !== targetChannelId ||
          syncSeqRef.current !== seq
        ) {
          return;
        }
        setError('Unable to load room messages right now.');
      } finally {
        if (
          !isCancelled() &&
          activeChannelIdRef.current === targetChannelId &&
          syncSeqRef.current === seq
        ) {
          setLoading(false);
        }
      }
    },
    [pageSize]
  );

  // Reset pagination when switching rooms or clearing selection
  useEffect(() => {
    activeChannelIdRef.current = channelId;
    syncSeqRef.current += 1;
    isListenerStoppedRef.current = false;
    exhaustedEarlierRef.current = false;
    loadingEarlierRef.current = false;
    setEarlierDocs([]);
    setLiveDocs([]);
    setHasEarlier(false);
    setLoadingEarlier(false);
    setError(null);
  }, [channelId]);

  useEffect(() => {
    if (!channelId || !channelStatus) {
      isListenerStoppedRef.current = true;
      setLoading(false);
      return;
    }

    const now = Date.now();
    const isUnexpired = parsedExpiresAt !== null && now < parsedExpiresAt;
    const liveNow = channelStatus === 'active' && isUnexpired;

    const messagesQuery = query(
      collection(db, 'doc_channels', channelId, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(pageSize)
    );

    let cancelled = false;
    const isCancelled = () => cancelled;
    let unsub: (() => void) | null = null;
    let expiryTimer: number | null = null;

    setLoading(true);
    setError(null);

    if (liveNow && parsedExpiresAt !== null) {
      isListenerStoppedRef.current = false;
      unsub = onSnapshot(
        messagesQuery,
        (snap) => {
          if (cancelled || activeChannelIdRef.current !== channelId) return;
          syncSeqRef.current += 1;
          setLiveDocs(snap.docs);
          if (!exhaustedEarlierRef.current && earlierDocsRef.current.length === 0) {
            setHasEarlier(snap.docs.length >= pageSize);
          }
          setLoading(false);
        },
        () => {
          if (cancelled || activeChannelIdRef.current !== channelId) return;
          syncSeqRef.current += 1;
          isListenerStoppedRef.current = true;
          setError('Unable to load room messages right now.');
          setLoading(false);
        }
      );

      if (typeof window !== 'undefined') {
        const msUntilExpiry = Math.max(0, parsedExpiresAt - now);
        expiryTimer = window.setTimeout(() => {
          if (unsub) {
            unsub();
            unsub = null;
          }
          isListenerStoppedRef.current = true;
          void syncMessagesOnce(channelId, isCancelled);
        }, msUntilExpiry);
      }
    } else {
      isListenerStoppedRef.current = true;
      void syncMessagesOnce(channelId, isCancelled);
    }

    return () => {
      cancelled = true;
      syncSeqRef.current += 1;
      if (unsub) unsub();
      if (expiryTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(expiryTimer);
      }
    };
  }, [channelId, channelStatus, parsedExpiresAt, pageSize, refreshNonce, syncMessagesOnce]);

  useEffect(() => {
    if (!channelId) {
      lastObservedUpdatedAtRef.current = { channelId: null, updatedAt: 0 };
      return;
    }

    const prev = lastObservedUpdatedAtRef.current;
    if (prev.channelId !== channelId) {
      lastObservedUpdatedAtRef.current = { channelId, updatedAt: channelLastUpdatedAt };
      return;
    }

    const hasAdvanced = channelLastUpdatedAt > prev.updatedAt;
    lastObservedUpdatedAtRef.current = { channelId, updatedAt: channelLastUpdatedAt };

    if (!hasAdvanced) return;
    if (isLive && !isListenerStoppedRef.current) return;

    let cancelled = false;
    void syncMessagesOnce(channelId, () => cancelled);

    return () => {
      cancelled = true;
    };
  }, [channelId, isLive, channelLastUpdatedAt, pageSize, syncMessagesOnce]);

  const loadEarlier = useCallback(async () => {
    if (!channelId || loadingEarlierRef.current || exhaustedEarlierRef.current) return;

    const currentEarlier = earlierDocsRef.current;
    const currentLive = liveDocsRef.current;
    const oldestDoc =
      currentEarlier[currentEarlier.length - 1] ?? currentLive[currentLive.length - 1];

    if (!oldestDoc) {
      exhaustedEarlierRef.current = true;
      setHasEarlier(false);
      return;
    }

    loadingEarlierRef.current = true;
    setLoadingEarlier(true);
    setError(null);

    try {
      const earlierQuery = query(
        collection(db, 'doc_channels', channelId, 'messages'),
        orderBy('createdAt', 'desc'),
        startAfter(oldestDoc),
        limit(pageSize)
      );
      const snap = await getDocs(earlierQuery);
      if (activeChannelIdRef.current !== channelId) return;

      if (snap.docs.length > 0) {
        setEarlierDocs((prev) => [...prev, ...snap.docs]);
      }
      if (snap.docs.length < pageSize) {
        exhaustedEarlierRef.current = true;
        setHasEarlier(false);
      }
    } catch {
      if (activeChannelIdRef.current === channelId) {
        setError('Unable to load earlier messages right now.');
      }
    } finally {
      loadingEarlierRef.current = false;
      if (activeChannelIdRef.current === channelId) {
        setLoadingEarlier(false);
      }
    }
  }, [channelId, pageSize]);

  const refresh = useCallback(async () => {
    if (!channelId) return;
    exhaustedEarlierRef.current = false;
    setEarlierDocs([]);
    setRefreshNonce((n) => n + 1);
  }, [channelId]);

  const messages = useMemo<ChannelMessage[]>(() => {
    const merged = new Map<string, ChannelMessage>();
    for (const d of earlierDocs) {
      merged.set(d.id, { id: d.id, ...(d.data() as Omit<ChannelMessage, 'id'>) });
    }
    for (const d of liveDocs) {
      merged.set(d.id, { id: d.id, ...(d.data() as Omit<ChannelMessage, 'id'>) });
    }
    return Array.from(merged.values()).sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0));
  }, [earlierDocs, liveDocs]);

  return {
    messages,
    loading,
    error,
    hasEarlier,
    loadingEarlier,
    loadEarlier,
    refresh
  };
}
