import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  DocumentData,
  getCountFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  QueryConstraint,
  QueryDocumentSnapshot,
  startAfter,
  updateDoc,
  where
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  AdminKpiCounts,
  AdminRoomStatusFilter,
  AgentLoadSummary,
  DocChannel
} from '../types';
import { normalizeCaptainPhone } from '../utils/phone';

export type AdminPageSize = 25 | 50;

const FIVE_MINUTES_MS = 5 * 60 * 1000;
const AGENT_LOAD_LIMIT = 350;
const PHONE_LOOKUP_LIMIT = 25;

const EMPTY_KPIS: AdminKpiCounts = {
  live: 0,
  expiring: 0,
  expired: 0,
  frozen: 0,
  closed: 0
};

function matchesStatusAtTime(
  channel: DocChannel,
  filter: AdminRoomStatusFilter,
  now: number
): boolean {
  if (filter === 'all') return true;
  if (filter === 'frozen') return channel.status === 'frozen';
  if (filter === 'closed') return channel.status === 'closed';
  if (channel.status !== 'active') return false;

  const expiresAt = typeof channel.expiresAt === 'number' ? channel.expiresAt : Number.MAX_SAFE_INTEGER;
  if (filter === 'expired') return expiresAt <= now;
  if (filter === 'expiring') return expiresAt > now && expiresAt <= now + FIVE_MINUTES_MS;
  return expiresAt > now;
}

function matchesTextFilter(channel: DocChannel, term: string): boolean {
  const needle = term.trim().toLowerCase();
  if (!needle) return true;
  const fields = [
    channel.captainPhone,
    channel.captainName,
    channel.agentName,
    channel.agentEmail,
    channel.disposition,
    channel.dispositionNote,
    channel.flaggedReason,
    channel.lastMessage,
    channel.id
  ];
  return fields.some((val) => (val ?? '').toLowerCase().includes(needle));
}

function buildAgentLoadSnapshot(
  docs: QueryDocumentSnapshot<DocumentData>[],
  now: number
): { loads: AgentLoadSummary[]; fingerprint: string } {
  const byAgent = new Map<string, AgentLoadSummary>();
  const activeIds: string[] = [];

  for (const snapDoc of docs) {
    const data = snapDoc.data() as Omit<DocChannel, 'id'>;
    if (data.status !== 'active') continue;
    const expiresAt = typeof data.expiresAt === 'number' ? data.expiresAt : Number.MAX_SAFE_INTEGER;
    if (expiresAt <= now) continue;

    activeIds.push(snapDoc.id);
    const email = (data.agentEmail ?? 'unassigned').toLowerCase();
    const isExpiring = expiresAt - now <= FIVE_MINUTES_MS;
    const existing = byAgent.get(email);

    if (!existing) {
      byAgent.set(email, {
        agentEmail: email,
        agentName: data.agentName || email.split('@')[0] || 'Executive',
        activeCount: 1,
        expiringCount: isExpiring ? 1 : 0,
        soonestExpiresAt: expiresAt,
        latestUpdatedAt: data.lastUpdatedAt ?? 0
      });
    } else {
      existing.activeCount += 1;
      if (isExpiring) existing.expiringCount += 1;
      if (expiresAt < existing.soonestExpiresAt) existing.soonestExpiresAt = expiresAt;
      if ((data.lastUpdatedAt ?? 0) > existing.latestUpdatedAt) {
        existing.latestUpdatedAt = data.lastUpdatedAt ?? 0;
      }
    }
  }

  const loads = Array.from(byAgent.values()).sort((a, b) => {
    if (b.activeCount !== a.activeCount) return b.activeCount - a.activeCount;
    return a.soonestExpiresAt - b.soonestExpiresAt;
  });

  const summarySig = loads
    .map(
      (item) =>
        `${item.agentEmail}:${item.agentName}:${item.activeCount}:${item.expiringCount}:${item.soonestExpiresAt}`
    )
    .join('|');
  const fingerprint = `${activeIds.join(',')}::${summarySig}`;

  return { loads, fingerprint };
}

export interface UseAdminLiveOpsResult {
  channels: DocChannel[];
  visibleChannels: DocChannel[];
  statusFilter: AdminRoomStatusFilter;
  agentFilter: string;
  pageSize: AdminPageSize;
  pageIndex: number;
  hasNextPage: boolean;
  searchTerm: string;
  isExactPhoneSearch: boolean;
  loadingRooms: boolean;
  kpiCounts: AdminKpiCounts;
  loadingKpis: boolean;
  agentLoads: AgentLoadSummary[];
  loadingLoads: boolean;
  isLoadTruncated: boolean;
  error: string | null;
  mutatingId: string | null;
  setStatusFilter: (next: AdminRoomStatusFilter) => void;
  setAgentFilter: (email: string) => void;
  setPageSize: (size: AdminPageSize) => void;
  setSearchTerm: (value: string) => void;
  goToNextPage: () => void;
  goToPrevPage: () => void;
  refresh: () => void;
  clearError: () => void;
  closeChannel: (channel: DocChannel) => Promise<boolean>;
  toggleFreezeChannel: (channel: DocChannel) => Promise<boolean>;
}

export function useAdminLiveOps(adminLabel: string): UseAdminLiveOpsResult {
  const [statusFilter, setStatusFilterState] = useState<AdminRoomStatusFilter>('live');
  const [agentFilter, setAgentFilterState] = useState<string>('all');
  const [pageSize, setPageSizeState] = useState<AdminPageSize>(25);
  const [pageIndex, setPageIndex] = useState<number>(0);
  const [cursors, setCursors] = useState<QueryDocumentSnapshot<DocumentData>[]>([]);
  const [nextCursor, setNextCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasNextPage, setHasNextPage] = useState<boolean>(false);

  const [searchTerm, setSearchTermState] = useState<string>('');
  const [anchorTs, setAnchorTs] = useState<number>(() => Date.now());
  const [loadAnchorTs, setLoadAnchorTs] = useState<number>(() => Date.now());

  const [channels, setChannels] = useState<DocChannel[]>([]);
  const [loadingRooms, setLoadingRooms] = useState<boolean>(true);
  const [kpiCounts, setKpiCounts] = useState<AdminKpiCounts>(EMPTY_KPIS);
  const [loadingKpis, setLoadingKpis] = useState<boolean>(true);

  const [agentLoads, setAgentLoads] = useState<AgentLoadSummary[]>([]);
  const [loadingLoads, setLoadingLoads] = useState<boolean>(true);
  const [isLoadTruncated, setIsLoadTruncated] = useState<boolean>(false);

  const [error, setError] = useState<string | null>(null);
  const [mutatingId, setMutatingId] = useState<string | null>(null);

  const mountedRef = useRef<boolean>(true);
  const lastLoadFingerprintRef = useRef<string>('');
  const wasExactPhoneRef = useRef<boolean>(false);
  const lastExactDigitsRef = useRef<string>('');

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const normalizedDigits = useMemo(() => normalizeCaptainPhone(searchTerm) ?? '', [searchTerm]);
  const isExactPhoneSearch = useMemo(() => /^\d{10}$/.test(normalizedDigits), [normalizedDigits]);

  const resetPagination = useCallback((reAnchor: boolean) => {
    setPageIndex(0);
    setCursors([]);
    setNextCursor(null);
    setHasNextPage(false);
    if (reAnchor) {
      const now = Date.now();
      setAnchorTs(now);
    }
  }, []);

  const setStatusFilter = useCallback(
    (next: AdminRoomStatusFilter) => {
      setStatusFilterState(next);
      resetPagination(true);
    },
    [resetPagination]
  );

  const setAgentFilter = useCallback(
    (email: string) => {
      setAgentFilterState(email || 'all');
      resetPagination(true);
    },
    [resetPagination]
  );

  const setPageSize = useCallback(
    (size: AdminPageSize) => {
      setPageSizeState(size);
      resetPagination(true);
    },
    [resetPagination]
  );

  const setSearchTerm = useCallback(
    (value: string) => {
      setSearchTermState(value);
      const digits = normalizeCaptainPhone(value) ?? '';
      const isPhone = /^\d{10}$/.test(digits);
      if (isPhone !== wasExactPhoneRef.current || (isPhone && digits !== lastExactDigitsRef.current)) {
        wasExactPhoneRef.current = isPhone;
        lastExactDigitsRef.current = isPhone ? digits : '';
        resetPagination(false);
      }
    },
    [resetPagination]
  );

  const fetchKpis = useCallback(async (kpiAnchor: number) => {
    setLoadingKpis(true);
    try {
      const col = collection(db, 'doc_channels');
      const [liveSnap, expiringSnap, expiredSnap, frozenSnap, closedSnap] = await Promise.all([
        getCountFromServer(
          query(col, where('status', '==', 'active'), where('expiresAt', '>', kpiAnchor))
        ),
        getCountFromServer(
          query(
            col,
            where('status', '==', 'active'),
            where('expiresAt', '>', kpiAnchor),
            where('expiresAt', '<=', kpiAnchor + FIVE_MINUTES_MS)
          )
        ),
        getCountFromServer(
          query(col, where('status', '==', 'active'), where('expiresAt', '<=', kpiAnchor))
        ),
        getCountFromServer(query(col, where('status', '==', 'frozen'))),
        getCountFromServer(query(col, where('status', '==', 'closed')))
      ]);

      if (!mountedRef.current) return;
      setKpiCounts({
        live: liveSnap.data().count,
        expiring: expiringSnap.data().count,
        expired: expiredSnap.data().count,
        frozen: frozenSnap.data().count,
        closed: closedSnap.data().count
      });
    } catch {
      if (!mountedRef.current) return;
      setError('Unable to refresh summary counts right now.');
    } finally {
      if (mountedRef.current) {
        setLoadingKpis(false);
      }
    }
  }, []);

  useEffect(() => {
    void fetchKpis(anchorTs);
  }, [fetchKpis, anchorTs]);

  const refresh = useCallback(() => {
    const now = Date.now();
    setPageIndex(0);
    setCursors([]);
    setNextCursor(null);
    setHasNextPage(false);
    setAnchorTs(now);
    setLoadAnchorTs(now);
    setError(null);
  }, []);

  // Bounded / Paginated Server-Filtered Rooms Subscription
  useEffect(() => {
    setLoadingRooms(true);
    const col = collection(db, 'doc_channels');
    const constraints: QueryConstraint[] = [];

    if (isExactPhoneSearch) {
      constraints.push(
        where('captainPhone', '==', normalizedDigits),
        orderBy('lastUpdatedAt', 'desc'),
        limit(PHONE_LOOKUP_LIMIT)
      );
    } else {
      const hasAgent = agentFilter !== 'all';
      if (hasAgent) {
        constraints.push(where('agentEmail', '==', agentFilter.toLowerCase()));
      }

      if (statusFilter === 'live') {
        constraints.push(
          where('status', '==', 'active'),
          where('expiresAt', '>', anchorTs),
          orderBy('expiresAt', 'asc')
        );
      } else if (statusFilter === 'expiring') {
        constraints.push(
          where('status', '==', 'active'),
          where('expiresAt', '>', anchorTs),
          where('expiresAt', '<=', anchorTs + FIVE_MINUTES_MS),
          orderBy('expiresAt', 'asc')
        );
      } else if (statusFilter === 'expired') {
        constraints.push(
          where('status', '==', 'active'),
          where('expiresAt', '<=', anchorTs),
          orderBy('expiresAt', 'desc')
        );
      } else if (statusFilter === 'frozen') {
        constraints.push(where('status', '==', 'frozen'), orderBy('lastUpdatedAt', 'desc'));
      } else if (statusFilter === 'closed') {
        constraints.push(where('status', '==', 'closed'), orderBy('lastUpdatedAt', 'desc'));
      } else {
        constraints.push(orderBy('lastUpdatedAt', 'desc'));
      }

      const activeCursor = pageIndex > 0 ? cursors[pageIndex - 1] : undefined;
      if (activeCursor) {
        constraints.push(startAfter(activeCursor));
      }
      constraints.push(limit(pageSize + 1));
    }

    const roomsQuery = query(col, ...constraints);
    let cancelled = false;

    const unsub = onSnapshot(
      roomsQuery,
      (snap) => {
        if (cancelled) return;
        if (isExactPhoneSearch) {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<DocChannel, 'id'>)
          }));
          setChannels(list);
          setHasNextPage(false);
          setNextCursor(null);
          setLoadingRooms(false);
          return;
        }

        const moreAvailable = snap.docs.length > pageSize;
        const pageDocs = moreAvailable ? snap.docs.slice(0, pageSize) : snap.docs;
        const list = pageDocs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DocChannel, 'id'>)
        }));

        setChannels(list);
        setHasNextPage(moreAvailable);
        setNextCursor(moreAvailable ? pageDocs[pageDocs.length - 1] : null);
        setLoadingRooms(false);
      },
      () => {
        if (cancelled) return;
        setError('Unable to load rooms list. Please check your connection and try again.');
        setLoadingRooms(false);
      }
    );

    return () => {
      cancelled = true;
      unsub();
    };
  }, [
    statusFilter,
    agentFilter,
    pageSize,
    pageIndex,
    cursors,
    anchorTs,
    isExactPhoneSearch,
    normalizedDigits
  ]);

  // Bounded Active-Only Agent Load Subscription (70+ Simultaneous Agents)
  useEffect(() => {
    setLoadingLoads(true);
    lastLoadFingerprintRef.current = '';

    const loadQuery = query(
      collection(db, 'doc_channels'),
      where('status', '==', 'active'),
      where('expiresAt', '>', loadAnchorTs),
      orderBy('expiresAt', 'asc'),
      limit(AGENT_LOAD_LIMIT)
    );

    let cancelled = false;
    const unsub = onSnapshot(
      loadQuery,
      (snap) => {
        if (cancelled) return;
        setIsLoadTruncated(snap.size >= AGENT_LOAD_LIMIT);
        const { loads, fingerprint } = buildAgentLoadSnapshot(snap.docs, Date.now());
        if (fingerprint !== lastLoadFingerprintRef.current) {
          lastLoadFingerprintRef.current = fingerprint;
          setAgentLoads(loads);
        }
        setLoadingLoads(false);
      },
      () => {
        if (cancelled) return;
        setError('Unable to load active executive overview.');
        setLoadingLoads(false);
      }
    );

    return () => {
      cancelled = true;
      unsub();
    };
  }, [loadAnchorTs]);

  const visibleChannels = useMemo(() => {
    const now = Date.now();
    if (isExactPhoneSearch) {
      return channels.filter((ch) => {
        if (agentFilter !== 'all' && (ch.agentEmail ?? '').toLowerCase() !== agentFilter.toLowerCase()) {
          return false;
        }
        return matchesStatusAtTime(ch, statusFilter, now);
      });
    }

    return channels.filter((ch) => {
      if ((statusFilter === 'live' || statusFilter === 'expiring') && !matchesStatusAtTime(ch, statusFilter, now)) {
        return false;
      }
      return matchesTextFilter(ch, searchTerm);
    });
  }, [channels, isExactPhoneSearch, agentFilter, statusFilter, searchTerm]);

  // Auto-advance stale anchorTs if all fetched Page 0 rows locally expired while idle
  useEffect(() => {
    if (
      !loadingRooms &&
      !isExactPhoneSearch &&
      !searchTerm.trim() &&
      pageIndex === 0 &&
      (statusFilter === 'live' || statusFilter === 'expiring') &&
      channels.length > 0 &&
      visibleChannels.length === 0
    ) {
      const now = Date.now();
      if (now > anchorTs) {
        setAnchorTs(now);
      }
    }
  }, [
    loadingRooms,
    isExactPhoneSearch,
    searchTerm,
    pageIndex,
    statusFilter,
    channels.length,
    visibleChannels.length,
    anchorTs
  ]);

  const goToNextPage = useCallback(() => {
    if (!hasNextPage || !nextCursor || isExactPhoneSearch) return;
    const cursorToPush = nextCursor;
    setCursors((prev) => {
      const next = prev.slice(0, pageIndex);
      next[pageIndex] = cursorToPush;
      return next;
    });
    setPageIndex((p) => p + 1);
  }, [hasNextPage, nextCursor, isExactPhoneSearch, pageIndex]);

  const goToPrevPage = useCallback(() => {
    if (pageIndex <= 0 || isExactPhoneSearch) return;
    setPageIndex((p) => Math.max(0, p - 1));
  }, [pageIndex, isExactPhoneSearch]);

  const clearError = useCallback(() => setError(null), []);

  const closeChannel = useCallback(
    async (channel: DocChannel): Promise<boolean> => {
      setMutatingId(channel.id);
      setError(null);
      try {
        const now = Date.now();
        await updateDoc(doc(db, 'doc_channels', channel.id), {
          status: 'closed',
          closedAt: now,
          closedBy: adminLabel || 'Admin',
          lastUpdatedAt: now
        });
        await fetchKpis(anchorTs);
        return true;
      } catch {
        if (mountedRef.current) {
          setError('Unable to close this room. Please try again.');
        }
        return false;
      } finally {
        if (mountedRef.current) {
          setMutatingId(null);
        }
      }
    },
    [adminLabel, anchorTs, fetchKpis]
  );

  const toggleFreezeChannel = useCallback(
    async (channel: DocChannel): Promise<boolean> => {
      setMutatingId(channel.id);
      setError(null);
      try {
        const now = Date.now();
        if (channel.status === 'frozen') {
          const isExpired = typeof channel.expiresAt === 'number' && now >= channel.expiresAt;
          if (isExpired) {
            await updateDoc(doc(db, 'doc_channels', channel.id), {
              status: 'closed',
              closedAt: now,
              closedBy: adminLabel || 'Admin',
              flaggedReason: '',
              lastUpdatedAt: now
            });
          } else {
            await updateDoc(doc(db, 'doc_channels', channel.id), {
              status: 'active',
              flaggedReason: '',
              lastUpdatedAt: now
            });
          }
        } else {
          await updateDoc(doc(db, 'doc_channels', channel.id), {
            status: 'frozen',
            flaggedReason: 'Frozen by Admin review',
            lastUpdatedAt: now
          });
        }
        await fetchKpis(anchorTs);
        return true;
      } catch {
        if (mountedRef.current) {
          setError('Unable to update room status. Please try again.');
        }
        return false;
      } finally {
        if (mountedRef.current) {
          setMutatingId(null);
        }
      }
    },
    [adminLabel, anchorTs, fetchKpis]
  );

  return {
    channels,
    visibleChannels,
    statusFilter,
    agentFilter,
    pageSize,
    pageIndex,
    hasNextPage,
    searchTerm,
    isExactPhoneSearch,
    loadingRooms,
    kpiCounts,
    loadingKpis,
    agentLoads,
    loadingLoads,
    isLoadTruncated,
    error,
    mutatingId,
    setStatusFilter,
    setAgentFilter,
    setPageSize,
    setSearchTerm,
    goToNextPage,
    goToPrevPage,
    refresh,
    clearError,
    closeChannel,
    toggleFreezeChannel
  };
}
