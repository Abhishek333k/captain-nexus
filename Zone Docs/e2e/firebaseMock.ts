// In-memory Firebase/Firestore/Auth/Storage mock for Playwright E2E tour verification

type RecordMap = Map<string, Record<string, unknown>>;

const now = Date.now();
const MIN = 60 * 1000;

const TINY_SVG_SCREENSHOT =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="120"><rect width="320" height="120" fill="#f8fafc"/><rect x="8" y="8" width="304" height="28" rx="6" fill="#F9C80E"/><text x="18" y="27" font-family="sans-serif" font-size="12" font-weight="bold" fill="#0F172A">Zone Docs Sample Screenshot</text><text x="18" y="64" font-family="sans-serif" font-size="11" fill="#334155">Verified mock preview for BugReportsModal</text></svg>'
  );

const collections = new Map<string, RecordMap>([
  [
    'doc_channels',
    new Map([
      [
        '9876500001__asha_ally_rapido_bike',
        {
          captainPhone: '9876500001',
          captainName: 'Ramesh K',
          agentEmail: 'asha@ally.rapido.bike',
          agentName: 'Asha Support',
          status: 'active',
          disposition: 'Document Rejected (Blur / Glare / Cropped)',
          dispositionNote: 'RC back side glare',
          captainLanguage: 'en',
          lastMessage: 'Uploaded RC front photo',
          lastUpdatedAt: now - 2 * MIN,
          createdAt: now - 10 * MIN,
          expiresAt: now + 20 * MIN
        }
      ],
      [
        '9876500002__asha_ally_rapido_bike',
        {
          captainPhone: '9876500002',
          captainName: 'Suresh P',
          agentEmail: 'asha@ally.rapido.bike',
          agentName: 'Asha Support',
          status: 'active',
          disposition: 'Commercial Permit / Fitness / Road Tax Update',
          dispositionNote: '',
          captainLanguage: 'te',
          lastMessage: 'Sending fitness copy',
          lastUpdatedAt: now - 4 * MIN,
          createdAt: now - 27 * MIN,
          expiresAt: now + 3 * MIN
        }
      ],
      [
        '9876500003__rohit_ally_rapido_bike',
        {
          captainPhone: '9876500003',
          captainName: 'Mahesh V',
          agentEmail: 'rohit@ally.rapido.bike',
          agentName: 'Rohit Desk',
          status: 'active',
          disposition: 'Name / DOB / RC Ownership Mismatch',
          dispositionNote: '',
          captainLanguage: 'hi',
          lastMessage: 'Please share clear PAN photo',
          lastUpdatedAt: now - 1 * MIN,
          createdAt: now - 6 * MIN,
          expiresAt: now + 24 * MIN
        }
      ],
      [
        '9876500004__rohit_ally_rapido_bike',
        {
          captainPhone: '9876500004',
          captainName: 'Kiran T',
          agentEmail: 'rohit@ally.rapido.bike',
          agentName: 'Rohit Desk',
          status: 'frozen',
          disposition: '24hr Verification Freeze / Stuck Pending',
          flaggedReason: 'Frozen by Admin review',
          lastMessage: 'Paused for review',
          lastUpdatedAt: now - 40 * MIN,
          createdAt: now - 60 * MIN,
          expiresAt: now - 30 * MIN
        }
      ],
      [
        '9876500005__asha_ally_rapido_bike',
        {
          captainPhone: '9876500005',
          captainName: 'Vikram S',
          agentEmail: 'asha@ally.rapido.bike',
          agentName: 'Asha Support',
          status: 'closed',
          disposition: 'Unable to Upload / Submit Selected Photos',
          lastMessage: 'Documents verified',
          lastUpdatedAt: now - 90 * MIN,
          createdAt: now - 120 * MIN,
          expiresAt: now - 90 * MIN,
          closedAt: now - 90 * MIN,
          closedBy: 'asha@ally.rapido.bike'
        }
      ]
    ])
  ],
  [
    'doc_captain_blocklist',
    new Map([
      [
        '9876543210',
        {
          phone: '9876543210',
          reason: 'Repeated blur uploads',
          blockedBy: 'asha@ally.rapido.bike',
          blockedByRole: 'agent',
          blockedAt: now - 120 * MIN,
          active: true
        }
      ],
      [
        '9123456789',
        {
          phone: '9123456789',
          reason: 'Tampered document copy',
          blockedBy: 'ops@silenvault.com',
          blockedByRole: 'admin',
          blockedAt: now - 300 * MIN,
          active: true
        }
      ]
    ])
  ],
  [
    'doc_agent_allowlist',
    new Map([
      [
        'asha@ally.rapido.bike',
        { active: true, note: 'Primary Desk', addedAt: now - 500 * MIN }
      ],
      [
        'rohit@ally.rapido.bike',
        { active: true, note: 'Evening Shift', addedAt: now - 400 * MIN }
      ]
    ])
  ],
  [
    'doc_agent_blocklist',
    new Map([
      [
        'suspended.exec@ally.rapido.bike',
        { active: true, note: 'Inactive access', addedAt: now - 250 * MIN }
      ]
    ])
  ],
  [
    'doc_bug_reports',
    new Map([
      [
        'bug_1',
        {
          reporterEmail: 'asha@ally.rapido.bike',
          reporterName: 'Asha Support',
          role: 'agent',
          category: 'Document Upload',
          notes: 'Preview thumbnail took extra time on slow connection.',
          screenshotUrl: TINY_SVG_SCREENSHOT,
          screenshotName: 'preview-lag.svg',
          status: 'open',
          createdAt: now - 15 * MIN
        }
      ],
      [
        'bug_2',
        {
          reporterEmail: 'rohit@ally.rapido.bike',
          reporterName: 'Rohit Desk',
          role: 'agent',
          category: 'Tools / Bookmarklets',
          notes: 'Bookmarklet copy confirmation verified on desktop browser.',
          screenshotUrl: null,
          screenshotName: null,
          status: 'resolved',
          createdAt: now - 180 * MIN,
          resolvedAt: now - 60 * MIN
        }
      ]
    ])
  ]
]);

function getCollectionMap(path: string): RecordMap {
  let map = collections.get(path);
  if (!map) {
    map = new Map();
    collections.set(path, map);
  }
  return map;
}

type WhereConstraint = { __type: 'where'; field: string; op: string; value: unknown };
type OrderByConstraint = { __type: 'orderBy'; field: string; dir?: 'asc' | 'desc' };
type LimitConstraint = { __type: 'limit'; n: number };
type StartAfterConstraint = { __type: 'startAfter'; cursor: { id: string } };
type QueryConstraint = WhereConstraint | OrderByConstraint | LimitConstraint | StartAfterConstraint;

interface CollectionRef {
  __type: 'collection';
  path: string;
}

interface DocRef {
  __type: 'doc';
  id: string;
  collectionPath: string;
  path: string;
}

interface QueryRef {
  __type: 'query';
  path: string;
  constraints: QueryConstraint[];
}

const listeners = new Set<{
  target: CollectionRef | DocRef | QueryRef;
  onNext: (snap: unknown) => void;
}>();

function makeDocSnapshot(id: string, data: Record<string, unknown> | undefined) {
  return {
    id,
    exists: () => data !== undefined,
    data: () => (data ? { ...data } : undefined),
    metadata: { fromCache: false }
  };
}

function makeQuerySnapshot(items: Array<{ id: string; data: Record<string, unknown> }>) {
  const docs = items.map((item) => makeDocSnapshot(item.id, item.data));
  return {
    docs,
    size: docs.length,
    empty: docs.length === 0,
    metadata: { fromCache: false },
    forEach: (cb: (docSnap: ReturnType<typeof makeDocSnapshot>) => void) => {
      for (const d of docs) cb(d);
    }
  };
}

function evaluateQuery(target: CollectionRef | QueryRef) {
  const path = target.path;
  const constraints = target.__type === 'query' ? target.constraints : [];
  const map = getCollectionMap(path);
  let rows = Array.from(map.entries()).map(([id, data]) => ({ id, data }));

  for (const c of constraints) {
    if (c.__type === 'where') {
      rows = rows.filter(({ data }) => {
        const val = data[c.field];
        if (c.op === '==') return val === c.value;
        if (c.op === '>') return typeof val === 'number' && typeof c.value === 'number' && val > c.value;
        if (c.op === '>=') return typeof val === 'number' && typeof c.value === 'number' && val >= c.value;
        if (c.op === '<') return typeof val === 'number' && typeof c.value === 'number' && val < c.value;
        if (c.op === '<=') return typeof val === 'number' && typeof c.value === 'number' && val <= c.value;
        return true;
      });
    }
  }

  for (const c of constraints) {
    if (c.__type === 'orderBy') {
      const dir = c.dir === 'desc' ? -1 : 1;
      rows.sort((a, b) => {
        const av = a.data[c.field];
        const bv = b.data[c.field];
        if (av === bv) return 0;
        if (av === undefined || av === null) return 1;
        if (bv === undefined || bv === null) return -1;
        return av < bv ? -dir : dir;
      });
    }
  }

  for (const c of constraints) {
    if (c.__type === 'startAfter' && c.cursor?.id) {
      const idx = rows.findIndex((r) => r.id === c.cursor.id);
      if (idx >= 0) {
        rows = rows.slice(idx + 1);
      }
    }
  }

  for (const c of constraints) {
    if (c.__type === 'limit') {
      rows = rows.slice(0, c.n);
    }
  }

  return rows;
}

function emitSnapshot(target: CollectionRef | DocRef | QueryRef, onNext: (snap: unknown) => void) {
  if (target.__type === 'doc') {
    const map = getCollectionMap(target.collectionPath);
    onNext(makeDocSnapshot(target.id, map.get(target.id)));
    return;
  }
  const rows = evaluateQuery(target);
  onNext(makeQuerySnapshot(rows));
}

function notifyCollectionListeners(collectionPath: string) {
  for (const entry of listeners) {
    const targetPath =
      entry.target.__type === 'doc' ? entry.target.collectionPath : entry.target.path;
    if (targetPath === collectionPath) {
      emitSnapshot(entry.target, entry.onNext);
    }
  }
}

// firebase/app
export function initializeApp() {
  return { __mockApp: true };
}

// firebase/auth
export function getAuth() {
  return { __mockAuth: true, currentUser: null };
}

export class GoogleAuthProvider {
  setCustomParameters() {}
}

export async function signInAnonymously() {
  return { user: { uid: 'mock_anon', isAnonymous: true } };
}

export async function signInWithPopup() {
  return { user: { uid: 'mock_user' } };
}

export async function signInWithRedirect() {
  return undefined;
}

export function onAuthStateChanged(_auth: unknown, cb: (user: null) => void) {
  queueMicrotask(() => cb(null));
  return () => {};
}

export async function signOut() {
  return undefined;
}

// firebase/storage
export function getStorage() {
  return { __mockStorage: true };
}

// firebase/firestore
export function getFirestore() {
  return { __mockDb: true };
}

export function collection(_dbOrRef: unknown, ...segments: string[]): CollectionRef {
  return { __type: 'collection', path: segments.join('/') };
}

export function doc(dbOrCol: unknown, ...segments: string[]): DocRef {
  const allSegments: string[] = [];
  if (
    typeof dbOrCol === 'object' &&
    dbOrCol !== null &&
    '__type' in dbOrCol &&
    (dbOrCol as { __type?: string }).__type === 'collection'
  ) {
    allSegments.push((dbOrCol as CollectionRef).path);
  }
  allSegments.push(...segments);

  const flat = allSegments.join('/').split('/').filter(Boolean);
  const id = flat[flat.length - 1] ?? `auto_${Date.now()}`;
  const collectionPath = flat.slice(0, -1).join('/');
  return {
    __type: 'doc',
    id,
    collectionPath,
    path: flat.join('/')
  };
}

export function query(target: CollectionRef | QueryRef, ...constraints: QueryConstraint[]): QueryRef {
  const prev = target.__type === 'query' ? target.constraints : [];
  return {
    __type: 'query',
    path: target.path,
    constraints: [...prev, ...constraints]
  };
}

export function where(field: string, op: string, value: unknown): WhereConstraint {
  return { __type: 'where', field, op, value };
}

export function orderBy(field: string, dir?: 'asc' | 'desc'): OrderByConstraint {
  return { __type: 'orderBy', field, dir };
}

export function limit(n: number): LimitConstraint {
  return { __type: 'limit', n };
}

export function startAfter(cursor: { id: string }): StartAfterConstraint {
  return { __type: 'startAfter', cursor };
}

export async function getDoc(ref: DocRef) {
  const map = getCollectionMap(ref.collectionPath);
  return makeDocSnapshot(ref.id, map.get(ref.id));
}

export async function getDocs(target: CollectionRef | QueryRef) {
  return makeQuerySnapshot(evaluateQuery(target));
}

export async function getCountFromServer(target: CollectionRef | QueryRef) {
  const rows = evaluateQuery(target);
  return {
    data: () => ({ count: rows.length })
  };
}

export async function setDoc(ref: DocRef, data: Record<string, unknown>, opts?: { merge?: boolean }) {
  const map = getCollectionMap(ref.collectionPath);
  const existing = opts?.merge ? map.get(ref.id) ?? {} : {};
  map.set(ref.id, { ...existing, ...data });
  notifyCollectionListeners(ref.collectionPath);
}

export async function updateDoc(ref: DocRef, data: Record<string, unknown>) {
  const map = getCollectionMap(ref.collectionPath);
  const existing = map.get(ref.id) ?? {};
  map.set(ref.id, { ...existing, ...data });
  notifyCollectionListeners(ref.collectionPath);
}

export async function deleteDoc(ref: DocRef) {
  const map = getCollectionMap(ref.collectionPath);
  map.delete(ref.id);
  notifyCollectionListeners(ref.collectionPath);
}

export async function addDoc(col: CollectionRef, data: Record<string, unknown>) {
  const id = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const map = getCollectionMap(col.path);
  map.set(id, { ...data });
  notifyCollectionListeners(col.path);
  return { __type: 'doc', id, collectionPath: col.path, path: `${col.path}/${id}` };
}

export function writeBatch() {
  const ops: Array<() => void> = [];
  return {
    set(ref: DocRef, data: Record<string, unknown>, opts?: { merge?: boolean }) {
      ops.push(() => {
        const map = getCollectionMap(ref.collectionPath);
        const existing = opts?.merge ? map.get(ref.id) ?? {} : {};
        map.set(ref.id, { ...existing, ...data });
        notifyCollectionListeners(ref.collectionPath);
      });
    },
    update(ref: DocRef, data: Record<string, unknown>) {
      ops.push(() => {
        const map = getCollectionMap(ref.collectionPath);
        const existing = map.get(ref.id) ?? {};
        map.set(ref.id, { ...existing, ...data });
        notifyCollectionListeners(ref.collectionPath);
      });
    },
    delete(ref: DocRef) {
      ops.push(() => {
        const map = getCollectionMap(ref.collectionPath);
        map.delete(ref.id);
        notifyCollectionListeners(ref.collectionPath);
      });
    },
    async commit() {
      for (const op of ops) op();
    }
  };
}

export function onSnapshot(
  target: CollectionRef | DocRef | QueryRef,
  onNext: (snap: unknown) => void
) {
  const entry = { target, onNext };
  listeners.add(entry);
  queueMicrotask(() => {
    if (listeners.has(entry)) {
      emitSnapshot(target, onNext);
    }
  });
  return () => {
    listeners.delete(entry);
  };
}
