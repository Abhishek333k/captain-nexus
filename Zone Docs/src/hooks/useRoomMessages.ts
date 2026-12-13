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
  const channelExpiresAt = channel?.expiresAt;

  const [liveDocs, setLiveDocs] = useState<QueryDocumentSnapshot<DocumentData>[]>([]);
  const [earlierDocs, setEarlierDocs] = useState<QueryDocumentSnapshot<DocumentData>[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [hasEarlier, setHasEarlier] = useState<boolean>(false);
  const [loadingEarlier, setLoadingEarlier] = useState<boolean>(false);
  const [refreshNonce, setRefreshNonce] = useState<number>(0);

  const activeChannelIdRef = useRef<string | null>(null);
  const loadingEarlierRef = useRef<boolean>(false);
  const exhaustedEarlierRef = useRef<boolean>(false);
  const liveDocsRef = useRef<QueryDocumentSnapshot<DocumentData>[]>([]);
  const earlierDocsRef = useRef<QueryDocumentSnapshot<DocumentData>[]>([]);

  liveDocsRef.current = liveDocs;
  earlierDocsRef.current = earlierDocs;

  // Reset pagination when switching rooms or clearing selection
  useEffect(() => {
    activeChannelIdRef.current = channelId;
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
      setLoading(false);
      return;
    }

    const now = Date.now();
    const isUnexpired = typeof channelExpiresAt !== 'number' || now < channelExpiresAt;
    const isLive = channelStatus === 'active' && isUnexpired;

    const messagesQuery = query(
      collection(db, 'doc_channels', channelId, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(pageSize)
    );

    let cancelled = false;
    let unsub: (() => void) | null = null;
    let expiryTimer: number | null = null;

    setLoading(true);
    setError(null);

    if (isLive) {
      unsub = onSnapshot(
        messagesQuery,
        (snap) => {
          if (cancelled || activeChannelIdRef.current !== channelId) return;
          setLiveDocs(snap.docs);
          if (!exhaustedEarlierRef.current && earlierDocsRef.current.length === 0) {
            setHasEarlier(snap.docs.length >= pageSize);
          }
          setLoading(false);
        },
        () => {
          if (cancelled || activeChannelIdRef.current !== channelId) return;
          setError('Unable to load room messages right now.');
          setLoading(false);
        }
      );

      if (typeof channelExpiresAt === 'number' && typeof window !== 'undefined') {
        const msUntilExpiry = Math.max(0, channelExpiresAt - now);
        expiryTimer = window.setTimeout(() => {
          if (unsub) {
            unsub();
            unsub = null;
          }
        }, msUntilExpiry);
      }
    } else {
      getDocs(messagesQuery)
        .then((snap) => {
          if (cancelled || activeChannelIdRef.current !== channelId) return;
          setLiveDocs(snap.docs);
          if (!exhaustedEarlierRef.current && earlierDocsRef.current.length === 0) {
            setHasEarlier(snap.docs.length >= pageSize);
          }
          setLoading(false);
        })
        .catch(() => {
          if (cancelled || activeChannelIdRef.current !== channelId) return;
          setError('Unable to load room messages right now.');
          setLoading(false);
        });
    }

    return () => {
      cancelled = true;
      if (unsub) unsub();
      if (expiryTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(expiryTimer);
      }
    };
  }, [channelId, channelStatus, channelExpiresAt, pageSize, refreshNonce]);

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
