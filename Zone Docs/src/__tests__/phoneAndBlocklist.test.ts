import { beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeCaptainPhone, sanitizePhoneInput } from '../utils/phone';
import {
  CAPTAIN_BLOCKLIST_COLLECTION,
  blockCaptainPhone,
  isCaptainPhoneBlocked,
  subscribeCaptainBlocklist,
  unblockCaptainPhone
} from '../utils/blocklist';

const mockDoc = vi.fn((...args: unknown[]) => ({ path: args.slice(1).join('/') }));
const mockCollection = vi.fn((_db: unknown, name: string) => ({ name }));
const mockGetDoc = vi.fn();
const mockSetDoc = vi.fn();
const mockDeleteDoc = vi.fn();
const mockOnSnapshot = vi.fn();

vi.mock('../firebase', () => ({
  db: { __mock: true }
}));

vi.mock('firebase/firestore', () => ({
  collection: (db: unknown, name: string) => mockCollection(db, name),
  doc: (...args: unknown[]) => mockDoc(...args),
  getDoc: (ref: unknown) => mockGetDoc(ref),
  setDoc: (ref: unknown, data: unknown) => mockSetDoc(ref, data),
  deleteDoc: (ref: unknown) => mockDeleteDoc(ref),
  onSnapshot: (colRef: unknown, onNext: unknown, onErr: unknown) =>
    mockOnSnapshot(colRef, onNext, onErr)
}));

describe('normalizeCaptainPhone', () => {
  it('accepts standard 10-digit mobile numbers', () => {
    expect(normalizeCaptainPhone('9876543210')).toBe('9876543210');
    expect(normalizeCaptainPhone('98765 43210')).toBe('9876543210');
  });

  it('normalizes +91, 91, 091, 0091, and leading 0 formats', () => {
    expect(normalizeCaptainPhone('+91 98765 43210')).toBe('9876543210');
    expect(normalizeCaptainPhone('91-98765-43210')).toBe('9876543210');
    expect(normalizeCaptainPhone('091 9876543210')).toBe('9876543210');
    expect(normalizeCaptainPhone('00919347008871')).toBe('9347008871');
    expect(normalizeCaptainPhone('0091 93470-08871')).toBe('9347008871');
    expect(normalizeCaptainPhone('09876543210')).toBe('9876543210');
  });

  it('rejects incomplete and arbitrary over-length numbers', () => {
    expect(normalizeCaptainPhone('')).toBeNull();
    expect(normalizeCaptainPhone('98765')).toBeNull();
    expect(normalizeCaptainPhone('91987654321099')).toBeNull();
    expect(normalizeCaptainPhone('0091934700887')).toBeNull();
    expect(normalizeCaptainPhone('009193470088712')).toBeNull();
    expect(normalizeCaptainPhone('00929347008871')).toBeNull();
    expect(normalizeCaptainPhone('19876543210')).toBeNull();
    expect(normalizeCaptainPhone('129876543210')).toBeNull();
    expect(normalizeCaptainPhone('not-a-phone')).toBeNull();
  });
});

describe('sanitizePhoneInput', () => {
  it('preserves partial typing while stripping non-digits', () => {
    expect(sanitizePhoneInput('98765')).toBe('98765');
    expect(sanitizePhoneInput('91-98')).toBe('9198');
    expect(sanitizePhoneInput('0987')).toBe('0987');
    expect(sanitizePhoneInput('00919347')).toBe('00919347');
  });

  it('auto-normalizes completed +91, 91, 091, 0091, and 0 inputs without truncating invalid lengths', () => {
    expect(sanitizePhoneInput('+91 98765 43210')).toBe('9876543210');
    expect(sanitizePhoneInput('91-98765-43210')).toBe('9876543210');
    expect(sanitizePhoneInput('0919876543210')).toBe('9876543210');
    expect(sanitizePhoneInput('00919347008871')).toBe('9347008871');
    expect(sanitizePhoneInput('0091 93470-08871')).toBe('9347008871');
    expect(sanitizePhoneInput('09876543210')).toBe('9876543210');
    expect(sanitizePhoneInput('91987654321099')).toBe('91987654321099');
    expect(sanitizePhoneInput('009193470088719')).toBe('009193470088719');
    expect(sanitizePhoneInput('00929347008871')).toBe('00929347008871');
  });
});

describe('blocklist helpers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('isCaptainPhoneBlocked returns unblocked without read for invalid phone', async () => {
    const res = await isCaptainPhoneBlocked('12345');
    expect(res).toEqual({ blocked: false, phone: null });
    expect(mockGetDoc).not.toHaveBeenCalled();
  });

  it('isCaptainPhoneBlocked detects active and inactive block records', async () => {
    mockGetDoc.mockResolvedValueOnce({ exists: () => false });
    await expect(isCaptainPhoneBlocked('+91 98765 43210')).resolves.toEqual({
      blocked: false,
      phone: '9876543210'
    });

    mockGetDoc.mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ active: true, reason: 'Repeated misuse' })
    });
    await expect(isCaptainPhoneBlocked('9876543210')).resolves.toEqual({
      blocked: true,
      phone: '9876543210',
      reason: 'Repeated misuse'
    });

    mockGetDoc.mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ active: false, reason: 'Cleared' })
    });
    await expect(isCaptainPhoneBlocked('09876543210')).resolves.toEqual({
      blocked: false,
      phone: '9876543210'
    });
  });

  it('blockCaptainPhone validates phone and prevents duplicate active blocks', async () => {
    await expect(
      blockCaptainPhone({
        phone: '98765',
        actorEmail: 'agent@ally.rapido.bike',
        actorRole: 'agent'
      })
    ).rejects.toThrow('Please enter a valid 10-digit Captain mobile number.');

    mockGetDoc.mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ active: true })
    });
    await expect(
      blockCaptainPhone({
        phone: '+91 98765 43210',
        actorEmail: 'agent@ally.rapido.bike',
        actorRole: 'agent'
      })
    ).rejects.toThrow('This mobile number is already blocked.');
    expect(mockSetDoc).not.toHaveBeenCalled();
  });

  it('blockCaptainPhone writes normalized entry and maps agent permission-denied race', async () => {
    mockGetDoc.mockResolvedValueOnce({ exists: () => false });
    mockSetDoc.mockResolvedValueOnce(undefined);

    const longReason = `  ${'x'.repeat(550)}  `;
    const entry = await blockCaptainPhone({
      phone: '+91 98765-43210',
      reason: longReason,
      actorEmail: 'Agent@Ally.Rapido.Bike',
      actorRole: 'agent'
    });

    expect(mockDoc).toHaveBeenCalledWith(
      { __mock: true },
      CAPTAIN_BLOCKLIST_COLLECTION,
      '9876543210'
    );
    expect(entry.phone).toBe('9876543210');
    expect(entry.reason).toHaveLength(500);
    expect(entry.blockedBy).toBe('agent@ally.rapido.bike');
    expect(entry.blockedByRole).toBe('agent');
    expect(entry.active).toBe(true);
    expect(mockSetDoc).toHaveBeenCalledTimes(1);

    mockGetDoc.mockResolvedValueOnce({ exists: () => false });
    mockSetDoc.mockRejectedValueOnce({ code: 'permission-denied' });

    await expect(
      blockCaptainPhone({
        phone: '9876543210',
        actorEmail: 'agent@ally.rapido.bike',
        actorRole: 'agent'
      })
    ).rejects.toThrow('This mobile number is already blocked.');
  });

  it('unblockCaptainPhone deletes normalized block document', async () => {
    mockDeleteDoc.mockResolvedValueOnce(undefined);
    await unblockCaptainPhone('09876543210');
    expect(mockDoc).toHaveBeenCalledWith(
      { __mock: true },
      CAPTAIN_BLOCKLIST_COLLECTION,
      '9876543210'
    );
    expect(mockDeleteDoc).toHaveBeenCalledTimes(1);
  });

  it('subscribeCaptainBlocklist filters inactive records and sorts newest first', () => {
    const mockUnsub = vi.fn();
    mockOnSnapshot.mockImplementationOnce(
      (
        _colRef: unknown,
        onNext: (snap: { forEach: (cb: (d: { id: string; data: () => unknown }) => void) => void }) => void
      ) => {
        const docs = [
          {
            id: '9000000001',
            data: () => ({
              phone: '9000000001',
              reason: 'Older',
              blockedBy: 'a@silenvault.com',
              blockedByRole: 'admin',
              blockedAt: 1000,
              active: true
            })
          },
          {
            id: '9000000002',
            data: () => ({
              phone: '9000000002',
              reason: 'Inactive',
              blockedBy: 'a@silenvault.com',
              blockedByRole: 'admin',
              blockedAt: 3000,
              active: false
            })
          },
          {
            id: '9000000003',
            data: () => ({
              phone: '9000000003',
              reason: 'Newer',
              blockedBy: 'b@ally.rapido.bike',
              blockedByRole: 'agent',
              blockedAt: 2000,
              active: true
            })
          }
        ];
        onNext({
          forEach: (cb) => docs.forEach(cb)
        });
        return mockUnsub;
      }
    );

    const onData = vi.fn();
    const unsub = subscribeCaptainBlocklist(onData);
    expect(onData).toHaveBeenCalledWith([
      {
        phone: '9000000003',
        reason: 'Newer',
        blockedBy: 'b@ally.rapido.bike',
        blockedByRole: 'agent',
        blockedAt: 2000,
        active: true
      },
      {
        phone: '9000000001',
        reason: 'Older',
        blockedBy: 'a@silenvault.com',
        blockedByRole: 'admin',
        blockedAt: 1000,
        active: true
      }
    ]);
    unsub();
    expect(mockUnsub).toHaveBeenCalledTimes(1);
  });
});
