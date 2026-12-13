import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  type Unsubscribe
} from 'firebase/firestore';
import { db } from '../firebase';
import type { CaptainBlockEntry } from '../types';
import { normalizeCaptainPhone } from './phone';

export const CAPTAIN_BLOCKLIST_COLLECTION = 'doc_captain_blocklist';

export interface CaptainBlockCheckResult {
  blocked: boolean;
  phone: string | null;
  reason?: string;
}

export interface BlockCaptainParams {
  phone: string;
  reason?: string;
  actorEmail: string;
  actorRole: 'admin' | 'agent';
}

export async function isCaptainPhoneBlocked(rawPhone: string): Promise<CaptainBlockCheckResult> {
  const normalized = normalizeCaptainPhone(rawPhone);
  if (!normalized) {
    return { blocked: false, phone: null };
  }

  const snap = await getDoc(doc(db, CAPTAIN_BLOCKLIST_COLLECTION, normalized));
  if (!snap.exists()) {
    return { blocked: false, phone: normalized };
  }

  const data = snap.data() as Partial<CaptainBlockEntry> | undefined;
  if (data?.active === false) {
    return { blocked: false, phone: normalized };
  }

  const reason =
    typeof data?.reason === 'string' && data.reason.trim().length > 0
      ? data.reason.trim()
      : undefined;

  return reason
    ? { blocked: true, phone: normalized, reason }
    : { blocked: true, phone: normalized };
}

export async function blockCaptainPhone(params: BlockCaptainParams): Promise<CaptainBlockEntry> {
  const normalized = normalizeCaptainPhone(params.phone);
  if (!normalized) {
    throw new Error('Please enter a valid 10-digit Captain mobile number.');
  }

  const ref = doc(db, CAPTAIN_BLOCKLIST_COLLECTION, normalized);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    const existingData = existing.data() as Partial<CaptainBlockEntry> | undefined;
    if (existingData?.active !== false) {
      throw new Error('This mobile number is already blocked.');
    }
  }

  const entry: CaptainBlockEntry = {
    phone: normalized,
    reason: (params.reason ?? '').trim().slice(0, 500),
    blockedBy: (params.actorEmail ?? '').trim().toLowerCase(),
    blockedByRole: params.actorRole,
    blockedAt: Date.now(),
    active: true
  };

  try {
    await setDoc(ref, entry);
    return entry;
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';
    if (
      (code === 'permission-denied' || code.endsWith('/permission-denied')) &&
      params.actorRole === 'agent'
    ) {
      throw new Error('This mobile number is already blocked.');
    }
    throw err;
  }
}

export async function unblockCaptainPhone(phone: string): Promise<void> {
  const normalized = normalizeCaptainPhone(phone);
  if (!normalized) {
    throw new Error('Please enter a valid 10-digit Captain mobile number.');
  }

  await deleteDoc(doc(db, CAPTAIN_BLOCKLIST_COLLECTION, normalized));
}

export function subscribeCaptainBlocklist(
  onData: (entries: CaptainBlockEntry[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, CAPTAIN_BLOCKLIST_COLLECTION),
    (snap) => {
      const entries: CaptainBlockEntry[] = [];
      snap.forEach((d) => {
        const data = d.data() as Partial<CaptainBlockEntry>;
        if (data.active === false) return;
        entries.push({
          phone: typeof data.phone === 'string' && data.phone ? data.phone : d.id,
          reason: typeof data.reason === 'string' ? data.reason : '',
          blockedBy: typeof data.blockedBy === 'string' ? data.blockedBy : '',
          blockedByRole: data.blockedByRole === 'admin' ? 'admin' : 'agent',
          blockedAt: typeof data.blockedAt === 'number' ? data.blockedAt : 0,
          active: true
        });
      });
      entries.sort((a, b) => b.blockedAt - a.blockedAt);
      onData(entries);
    },
    (err) => {
      onError?.(err);
    }
  );
}
