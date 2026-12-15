import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DocChannel } from '../types';

const mockCollection = vi.fn((_db: unknown, ...segments: string[]) => ({
  path: segments.join('/')
}));
const mockDoc = vi.fn((...args: unknown[]) => {
  if (args.length === 1 && typeof args[0] === 'object' && args[0] !== null) {
    return { path: `${(args[0] as { path?: string }).path ?? 'col'}/auto_msg_1` };
  }
  return { path: args.slice(1).join('/') };
});
const mockBatchSet = vi.fn();
const mockBatchUpdate = vi.fn();
const mockBatchCommit = vi.fn();
const mockWriteBatch = vi.fn(() => ({
  set: mockBatchSet,
  update: mockBatchUpdate,
  commit: mockBatchCommit
}));
const mockGetDocs = vi.fn();
const mockOnSnapshot = vi.fn();
const mockQuery = vi.fn((...args: unknown[]) => ({ args }));
const mockOrderBy = vi.fn((...args: unknown[]) => ({ orderBy: args }));
const mockLimit = vi.fn((n: number) => ({ limit: n }));
const mockStartAfter = vi.fn((docSnap: unknown) => ({ startAfter: docSnap }));

vi.mock('../firebase', () => ({
  db: { __mockDb: true }
}));

vi.mock('firebase/firestore', () => ({
  collection: (db: unknown, ...segments: string[]) => mockCollection(db, ...segments),
  doc: (...args: unknown[]) => mockDoc(...args),
  writeBatch: () => mockWriteBatch(),
  getDocs: (q: unknown) => mockGetDocs(q),
  onSnapshot: (q: unknown, onNext: unknown, onErr?: unknown) => mockOnSnapshot(q, onNext, onErr),
  query: (...args: unknown[]) => mockQuery(...args),
  orderBy: (...args: unknown[]) => mockOrderBy(...args),
  limit: (n: number) => mockLimit(n),
  startAfter: (docSnap: unknown) => mockStartAfter(docSnap)
}));

import { parseExpiresAt } from '../utils/clock';
import {
  MAX_STORED_BYTES,
  compressDocumentFile,
  prepareAttachmentUpload,
  sendChannelMessage
} from '../utils/compression';
import { useRoomMessages } from '../hooks/useRoomMessages';

function makeDocSnap(id: string, data: Record<string, unknown>) {
  return {
    id,
    data: () => data
  };
}

function makeChannel(overrides: Partial<DocChannel> = {}): DocChannel {
  const now = Date.now();
  return {
    id: '9347008871__asha_ally_rapido_bike',
    captainPhone: '9347008871',
    captainName: 'Captain 8871',
    agentEmail: 'asha@ally.rapido.bike',
    agentName: 'Asha Support',
    status: 'active',
    disposition: 'Camera / Hardware Error in App',
    lastUpdatedAt: now - 10_000,
    createdAt: now - 60_000,
    expiresAt: now + 600_000,
    ...overrides
  };
}

describe('parseExpiresAt (R3 #5)', () => {
  it.each([
    { label: 'finite positive number', input: 1797239937239, expected: 1797239937239 },
    { label: 'numeric string', input: '1797239937239', expected: 1797239937239 },
    { label: 'padded numeric string', input: '  1797239937239  ', expected: 1797239937239 },
    {
      label: 'ISO date string',
      input: '2026-12-14T15:00:00.000Z',
      expected: Date.parse('2026-12-14T15:00:00.000Z')
    },
    {
      label: 'Firestore Timestamp-like { toMillis() }',
      input: { toMillis: () => 1797239937239 },
      expected: 1797239937239
    },
    {
      label: 'Date instance',
      input: new Date('2026-12-14T15:00:00.000Z'),
      expected: Date.parse('2026-12-14T15:00:00.000Z')
    }
  ])('parses $label', ({ input, expected }) => {
    expect(parseExpiresAt(input)).toBe(expected);
  });

  it.each([
    { label: 'null', input: null },
    { label: 'undefined', input: undefined },
    { label: 'zero', input: 0 },
    { label: 'negative number', input: -1000 },
    { label: 'NaN', input: Number.NaN },
    { label: 'Infinity', input: Number.POSITIVE_INFINITY },
    { label: 'empty string', input: '   ' },
    { label: 'zero string', input: '0' },
    { label: 'negative string', input: '-500' },
    { label: 'invalid date string', input: 'not-a-valid-date' },
    { label: 'invalid Date object', input: new Date('invalid') },
    { label: 'Timestamp returning NaN', input: { toMillis: () => Number.NaN } },
    { label: 'Timestamp throwing error', input: { toMillis: () => { throw new Error('bad'); } } },
    { label: 'plain object without toMillis', input: { seconds: 123 } }
  ])('returns null for $label', ({ input }) => {
    expect(parseExpiresAt(input)).toBeNull();
  });
});

describe('Iterative WebP step-down compression (R3 #7)', () => {
  const originalCreateImageBitmap = globalThis.createImageBitmap;
  const originalGetContext = HTMLCanvasElement.prototype.getContext;
  const originalToBlob = HTMLCanvasElement.prototype.toBlob;

  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.createImageBitmap = vi.fn().mockResolvedValue({
      width: 1200,
      height: 900,
      close: vi.fn()
    }) as unknown as typeof createImageBitmap;

    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
      fillStyle: '#ffffff',
      fillRect: vi.fn(),
      drawImage: vi.fn()
    })) as unknown as typeof HTMLCanvasElement.prototype.getContext;
  });

  afterEach(() => {
    globalThis.createImageBitmap = originalCreateImageBitmap;
    HTMLCanvasElement.prototype.getContext = originalGetContext;
    HTMLCanvasElement.prototype.toBlob = originalToBlob;
  });

  it('steps down quality 0.82 -> 0.65 -> 0.50 until size <= 650 KB and returns immediately on pass 3', async () => {
    const qualitiesTried: Array<number | undefined> = [];
    const blobSizesByQuality = new Map<number, number>([
      [0.82, 720 * 1024],
      [0.65, 675 * 1024],
      [0.5, 410 * 1024]
    ]);

    HTMLCanvasElement.prototype.toBlob = vi.fn(
      (callback: BlobCallback, mimeType?: string, quality?: number) => {
        qualitiesTried.push(quality);
        const targetBytes = blobSizesByQuality.get(quality ?? 0) ?? 500 * 1024;
        callback(new Blob([new Uint8Array(targetBytes)], { type: mimeType ?? 'image/webp' }));
      }
    ) as unknown as typeof HTMLCanvasElement.prototype.toBlob;

    const rawFile = new File([new Uint8Array(950 * 1024)], 'noisy_rc.jpg', { type: 'image/jpeg' });
    const result = await compressDocumentFile(rawFile);

    expect(qualitiesTried).toEqual([0.82, 0.65, 0.5]);
    expect(result.mimeType).toBe('image/webp');
    expect(result.fileName).toBe('noisy_rc.webp');
    expect(result.compressedBytes).toBe(410 * 1024);
    expect(result.compressedBytes).toBeLessThanOrEqual(MAX_STORED_BYTES);
  });

  it('stops at 0.82 when the first pass is already under 650 KB and smaller than original', async () => {
    const qualitiesTried: Array<number | undefined> = [];
    HTMLCanvasElement.prototype.toBlob = vi.fn(
      (callback: BlobCallback, mimeType?: string, quality?: number) => {
        qualitiesTried.push(quality);
        callback(new Blob([new Uint8Array(280 * 1024)], { type: mimeType ?? 'image/webp' }));
      }
    ) as unknown as typeof HTMLCanvasElement.prototype.toBlob;

    const rawFile = new File([new Uint8Array(900 * 1024)], 'clean_dl.jpg', { type: 'image/jpeg' });
    const result = await compressDocumentFile(rawFile);

    expect(qualitiesTried).toEqual([0.82]);
    expect(result.compressedBytes).toBe(280 * 1024);
  });

  it('tries all 3 passes before failing cleanly with user-friendly limit error when all exceed 650 KB', async () => {
    const qualitiesTried: Array<number | undefined> = [];
    const blobSizesByQuality = new Map<number, number>([
      [0.82, 810 * 1024],
      [0.65, 740 * 1024],
      [0.5, 690 * 1024]
    ]);

    HTMLCanvasElement.prototype.toBlob = vi.fn(
      (callback: BlobCallback, mimeType?: string, quality?: number) => {
        qualitiesTried.push(quality);
        const targetBytes = blobSizesByQuality.get(quality ?? 0) ?? 700 * 1024;
        callback(new Blob([new Uint8Array(targetBytes)], { type: mimeType ?? 'image/webp' }));
      }
    ) as unknown as typeof HTMLCanvasElement.prototype.toBlob;

    const rawFile = new File([new Uint8Array(1200 * 1024)], 'oversized_pan.jpg', {
      type: 'image/jpeg'
    });

    await expect(prepareAttachmentUpload(rawFile, 'PAN Card')).rejects.toThrow(
      'Selected file exceeds the 650 KB limit. Please choose a smaller photo or PDF.'
    );
    expect(qualitiesTried).toEqual([0.82, 0.65, 0.5]);
  });
});

describe('Atomic writeBatch in sendChannelMessage (R3 #9)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetDocs.mockReset();
    mockOnSnapshot.mockReset();
  });

  it('commits message creation and room lastUpdatedAt/lastMessage atomically in a single batch', async () => {
    mockBatchCommit.mockResolvedValueOnce(undefined);

    await sendChannelMessage('9347008871__asha_ally_rapido_bike', {
      senderRole: 'captain',
      senderLabel: 'Captain 8871',
      text: 'Front side uploaded',
      attachment: {
        name: 'IMG_20261213_071737_944.webp',
        docCategory: 'Driving Licence (DL)',
        mimeType: 'image/webp',
        url: 'data:image/webp;base64,AAAA',
        originalBytes: 180000,
        compressedBytes: 95000
      }
    });

    expect(mockWriteBatch).toHaveBeenCalledTimes(1);
    expect(mockBatchSet).toHaveBeenCalledTimes(1);
    expect(mockBatchUpdate).toHaveBeenCalledTimes(1);
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);

    const [msgRef, msgPayload] = mockBatchSet.mock.calls[0];
    expect(msgRef.path).toContain('doc_channels/9347008871__asha_ally_rapido_bike/messages/');
    expect(msgPayload).toEqual(
      expect.objectContaining({
        senderRole: 'captain',
        senderLabel: 'Captain 8871',
        text: 'Front side uploaded',
        attachment: expect.objectContaining({
          name: 'IMG_20261213_071737_944.webp',
          mimeType: 'image/webp',
          url: 'data:image/webp;base64,AAAA'
        }),
        createdAt: expect.any(Number)
      })
    );

    const [channelRef, channelUpdate] = mockBatchUpdate.mock.calls[0];
    expect(channelRef.path).toBe('doc_channels/9347008871__asha_ally_rapido_bike');
    expect(channelUpdate).toEqual({
      lastMessage: '📎 [Driving Licence (DL)] IMG_20261213_071737_944.webp',
      lastUpdatedAt: msgPayload.createdAt
    });
  });

  it('propagates failure with zero partial fallback writes if batch.commit rejects', async () => {
    mockBatchCommit.mockRejectedValueOnce(new Error('network-error'));

    await expect(
      sendChannelMessage('9347008871__asha_ally_rapido_bike', {
        senderRole: 'captain',
        senderLabel: 'Captain 8871',
        text: 'Hello'
      })
    ).rejects.toThrow('network-error');

    expect(mockWriteBatch).toHaveBeenCalledTimes(1);
    expect(mockBatchSet).toHaveBeenCalledTimes(1);
    expect(mockBatchUpdate).toHaveBeenCalledTimes(1);
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });
});

describe('useRoomMessages R2 visibility & sync fixes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetDocs.mockReset();
    mockOnSnapshot.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('renders Captain 9347008871 WebP image message without tearing down onSnapshot when lastUpdatedAt advances while live', async () => {
    const mockUnsub = vi.fn();
    const imageMessageDoc = makeDocSnap('eZfj3ti1SRn5DwWs5biT', {
      senderRole: 'captain',
      senderLabel: 'Captain 8871',
      text: '',
      createdAt: 1_797_200_005_000,
      attachment: {
        name: 'IMG_20261213_071737_944.webp',
        mimeType: 'image/webp',
        url: 'data:image/webp;base64,UklGRkYAAABXRUJQVlA4',
        originalBytes: 220000,
        compressedBytes: 104000
      }
    });

    mockOnSnapshot.mockImplementationOnce(
      (_q: unknown, onNext: (snap: { docs: unknown[] }) => void) => {
        onNext({ docs: [imageMessageDoc] });
        return mockUnsub;
      }
    );

    const initialChannel = makeChannel();
    const { result, rerender } = renderHook(
      ({ ch }) => useRoomMessages(ch, { pageSize: 50 }),
      { initialProps: { ch: initialChannel } }
    );

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
      expect(result.current.messages).toHaveLength(1);
    });

    expect(result.current.messages[0].attachment?.url).toBe(
      'data:image/webp;base64,UklGRkYAAABXRUJQVlA4'
    );
    expect(mockOnSnapshot).toHaveBeenCalledTimes(1);
    expect(mockUnsub).not.toHaveBeenCalled();

    // Advance channel.lastUpdatedAt while room stays live
    rerender({
      ch: {
        ...initialChannel,
        lastUpdatedAt: initialChannel.lastUpdatedAt + 15_000,
        lastMessage: '📎 [Doc] IMG_20261213_071737_944.webp'
      }
    });

    expect(mockOnSnapshot).toHaveBeenCalledTimes(1);
    expect(mockUnsub).not.toHaveBeenCalled();
    expect(mockGetDocs).not.toHaveBeenCalled();
    expect(result.current.messages).toHaveLength(1);
  });

  it('runs guarded getDocs sync when expiryTimer fires at expiresAt', async () => {
    vi.useFakeTimers();
    const now = 1_797_200_000_000;
    vi.setSystemTime(now);

    const mockUnsub = vi.fn();
    mockOnSnapshot.mockImplementationOnce(
      (_q: unknown, onNext: (snap: { docs: unknown[] }) => void) => {
        onNext({ docs: [] });
        return mockUnsub;
      }
    );

    const nearExpiryDoc = makeDocSnap('eZfj3ti1SRn5DwWs5biT', {
      senderRole: 'captain',
      senderLabel: 'Captain 8871',
      text: 'Uploaded right before expiry',
      createdAt: now + 4_900,
      attachment: {
        name: 'IMG_20261213_071737_944.webp',
        mimeType: 'image/webp',
        url: 'data:image/webp;base64,EXPIRY_SYNC',
        originalBytes: 120000,
        compressedBytes: 64000
      }
    });
    mockGetDocs.mockResolvedValueOnce({ docs: [nearExpiryDoc] });

    const channel = makeChannel({ expiresAt: now + 5_000 });
    const { result } = renderHook(() => useRoomMessages(channel, { pageSize: 50 }));

    expect(mockOnSnapshot).toHaveBeenCalledTimes(1);
    expect(result.current.messages).toHaveLength(0);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });

    expect(mockUnsub).toHaveBeenCalledTimes(1);
    expect(mockGetDocs).toHaveBeenCalledTimes(1);
    expect(result.current.messages).toHaveLength(1);
    expect(result.current.messages[0].attachment?.url).toBe('data:image/webp;base64,EXPIRY_SYNC');
  });

  it('runs getDocs sync when room is inactive/expired (!isLive) and channel.lastUpdatedAt advances', async () => {
    const now = Date.now();
    const expiredChannel = makeChannel({
      status: 'active',
      expiresAt: now - 5_000,
      lastUpdatedAt: now - 10_000
    });

    const lateImageDoc = makeDocSnap('msg_late_img', {
      senderRole: 'captain',
      senderLabel: 'Captain 8871',
      text: '',
      createdAt: now - 2_000,
      attachment: {
        name: 'late_rc.webp',
        mimeType: 'image/webp',
        url: 'data:image/webp;base64,LATE_IMAGE',
        originalBytes: 150000,
        compressedBytes: 80000
      }
    });

    mockGetDocs
      .mockResolvedValueOnce({ docs: [] })
      .mockResolvedValueOnce({ docs: [lateImageDoc] });

    const { result, rerender } = renderHook(
      ({ ch }) => useRoomMessages(ch, { pageSize: 50 }),
      { initialProps: { ch: expiredChannel } }
    );

    await waitFor(() => {
      expect(mockGetDocs).toHaveBeenCalledTimes(1);
      expect(result.current.loading).toBe(false);
    });
    expect(mockOnSnapshot).not.toHaveBeenCalled();
    expect(result.current.messages).toHaveLength(0);

    rerender({
      ch: {
        ...expiredChannel,
        lastUpdatedAt: now - 1_000
      }
    });

    await waitFor(() => {
      expect(mockGetDocs).toHaveBeenCalledTimes(2);
      expect(result.current.messages).toHaveLength(1);
    });
    expect(result.current.messages[0].attachment?.url).toBe('data:image/webp;base64,LATE_IMAGE');
  });

  it('does not allow a slower stale getDocs sync to overwrite a newer lastUpdatedAt getDocs sync while !isLive', async () => {
    const now = Date.now();
    const expiredChannel = makeChannel({
      status: 'active',
      expiresAt: now - 5_000,
      lastUpdatedAt: now - 10_000
    });

    const olderDoc = makeDocSnap('msg_older', {
      senderRole: 'captain',
      senderLabel: 'Captain 8871',
      text: 'Initial message',
      createdAt: now - 12_000
    });
    const newerImageDoc = makeDocSnap('msg_newer_img', {
      senderRole: 'captain',
      senderLabel: 'Captain 8871',
      text: '',
      createdAt: now - 1_000,
      attachment: {
        name: 'late_rc.webp',
        mimeType: 'image/webp',
        url: 'data:image/webp;base64,NEWER_IMAGE',
        originalBytes: 150000,
        compressedBytes: 80000
      }
    });

    let resolveFirstGetDocs!: (val: { docs: unknown[] }) => void;
    let resolveSecondGetDocs!: (val: { docs: unknown[] }) => void;

    mockGetDocs
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirstGetDocs = resolve;
          })
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSecondGetDocs = resolve;
          })
      );

    const { result, rerender } = renderHook(
      ({ ch }) => useRoomMessages(ch, { pageSize: 50 }),
      { initialProps: { ch: expiredChannel } }
    );

    expect(mockGetDocs).toHaveBeenCalledTimes(1);

    // Channel lastUpdatedAt advances while initial getDocs is still in flight
    rerender({
      ch: {
        ...expiredChannel,
        lastUpdatedAt: now - 1_000
      }
    });

    expect(mockGetDocs).toHaveBeenCalledTimes(2);

    // Newer sync resolves first
    await act(async () => {
      resolveSecondGetDocs({ docs: [newerImageDoc, olderDoc] });
    });

    expect(result.current.messages).toHaveLength(2);
    expect(result.current.messages[1].attachment?.url).toBe('data:image/webp;base64,NEWER_IMAGE');

    // Slower initial sync resolves later with stale snapshot — must NOT overwrite newer messages
    await act(async () => {
      resolveFirstGetDocs({ docs: [olderDoc] });
    });

    expect(result.current.messages).toHaveLength(2);
    expect(result.current.messages[1].attachment?.url).toBe('data:image/webp;base64,NEWER_IMAGE');
  });
});
