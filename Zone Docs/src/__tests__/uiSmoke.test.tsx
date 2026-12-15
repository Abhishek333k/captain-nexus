import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CaptainBlockEntry, ChannelMessage, DocsSessionUser } from '../types';

const mockGetDocs = vi.fn();
const mockGetDoc = vi.fn();
const mockSetDoc = vi.fn();
const mockUpdateDoc = vi.fn();
const mockOnSnapshot = vi.fn();
const mockDoc = vi.fn((...args: unknown[]) => ({ path: args.slice(1).join('/') }));
const mockCollection = vi.fn((_db: unknown, name: string) => ({ name }));
const mockQuery = vi.fn((...args: unknown[]) => ({ args }));
const mockWhere = vi.fn((...args: unknown[]) => ({ where: args }));
const mockOrderBy = vi.fn((...args: unknown[]) => ({ orderBy: args }));
const mockLimit = vi.fn((n: number) => ({ limit: n }));
const mockSignInAnonymously = vi.fn();

const mockAuthState = vi.hoisted(() => ({
  __mockAuth: true,
  currentUser: null as { uid: string; isAnonymous: boolean } | null
}));

const mockIsCaptainPhoneBlocked = vi.fn();
const mockBlockCaptainPhone = vi.fn();
const mockUnblockCaptainPhone = vi.fn();
const mockSubscribeCaptainBlocklist = vi.fn();

const mockExtractDocumentInfoFromImage = vi.fn();
const mockTerminateOcrWorker = vi.fn();
const mockCopyTextToClipboard = vi.fn();
const mockTesseractCreateWorker = vi.fn();

const mockIsNativePlatform = vi.fn(() => false);
const mockCameraCheckPermissions = vi.fn();
const mockCameraRequestPermissions = vi.fn();
const mockCameraGetPhoto = vi.fn();

const mockUseRoomMessages = vi.fn();
const mockPrepareAttachmentUpload = vi.fn();
const mockSendChannelMessage = vi.fn();

vi.mock('tesseract.js', () => ({
  createWorker: (...args: unknown[]) => mockTesseractCreateWorker(...args)
}));

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: () => mockIsNativePlatform()
  }
}));

vi.mock('@capacitor/camera', () => ({
  Camera: {
    checkPermissions: (...args: unknown[]) => mockCameraCheckPermissions(...args),
    requestPermissions: (...args: unknown[]) => mockCameraRequestPermissions(...args),
    getPhoto: (...args: unknown[]) => mockCameraGetPhoto(...args)
  },
  CameraResultType: {
    DataUrl: 'dataUrl'
  },
  CameraSource: {
    Camera: 'CAMERA',
    Photos: 'PHOTOS'
  }
}));

vi.mock('../firebase', () => ({
  auth: mockAuthState,
  db: { __mockDb: true },
  storage: { __mockStorage: true }
}));

vi.mock('firebase/auth', () => ({
  GoogleAuthProvider: vi.fn(() => ({ setCustomParameters: vi.fn() })),
  signInWithPopup: vi.fn(),
  signInWithRedirect: vi.fn(),
  signInAnonymously: (...args: unknown[]) => mockSignInAnonymously(...args),
  onAuthStateChanged: vi.fn(() => vi.fn()),
  signOut: vi.fn().mockResolvedValue(undefined)
}));

vi.mock('firebase/firestore', () => ({
  collection: (db: unknown, name: string) => mockCollection(db, name),
  doc: (...args: unknown[]) => mockDoc(...args),
  getDoc: (ref: unknown) => mockGetDoc(ref),
  getDocs: (q: unknown) => mockGetDocs(q),
  setDoc: (ref: unknown, data: unknown, opts?: unknown) => mockSetDoc(ref, data, opts),
  updateDoc: (ref: unknown, data: unknown) => mockUpdateDoc(ref, data),
  onSnapshot: (target: unknown, onNext: unknown, onErr?: unknown) =>
    mockOnSnapshot(target, onNext, onErr),
  query: (...args: unknown[]) => mockQuery(...args),
  where: (...args: unknown[]) => mockWhere(...args),
  orderBy: (...args: unknown[]) => mockOrderBy(...args),
  limit: (n: number) => mockLimit(n)
}));

vi.mock('../utils/blocklist', () => ({
  CAPTAIN_BLOCKLIST_COLLECTION: 'doc_captain_blocklist',
  isCaptainPhoneBlocked: (phone: string) => mockIsCaptainPhoneBlocked(phone),
  blockCaptainPhone: (params: unknown) => mockBlockCaptainPhone(params),
  unblockCaptainPhone: (phone: string) => mockUnblockCaptainPhone(phone),
  subscribeCaptainBlocklist: (
    onData: (entries: CaptainBlockEntry[]) => void,
    onError?: (err: unknown) => void
  ) => mockSubscribeCaptainBlocklist(onData, onError)
}));

vi.mock('../utils/ocrEngine', () => ({
  extractDocumentInfoFromImage: (imageUrl: string, options?: unknown) =>
    mockExtractDocumentInfoFromImage(imageUrl, options),
  terminateOcrWorker: () => mockTerminateOcrWorker()
}));

vi.mock('../utils/clipboard', () => ({
  copyTextToClipboard: (text: string) => mockCopyTextToClipboard(text)
}));

vi.mock('../utils/compression', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../utils/compression')>();
  return {
    ...actual,
    prepareAttachmentUpload: (...args: Parameters<typeof actual.prepareAttachmentUpload>) =>
      mockPrepareAttachmentUpload(...args),
    sendChannelMessage: (...args: Parameters<typeof actual.sendChannelMessage>) =>
      mockSendChannelMessage(...args)
  };
});

vi.mock('../hooks/useRoomMessages', () => ({
  useRoomMessages: (...args: unknown[]) => mockUseRoomMessages(...args)
}));

import { resolveSiteRole } from '../App';
import { BetaOcrPanel } from '../components/BetaOcrPanel';
import { CaptainBlocklistModal } from '../components/CaptainBlocklistModal';
import { CaptainPortal } from '../components/CaptainPortal';
import { CaptainUploadControls } from '../components/CaptainUploadControls';
import { ExecutiveCreateRoomForm } from '../components/ExecutiveCreateRoomForm';
import { ExecutivePortal } from '../components/ExecutivePortal';
import { ImageMergerWorkspace } from '../components/ImageMergerWorkspace';
import { LoginGate } from '../components/LoginGate';
import { RoomMessagesThread } from '../components/RoomMessagesThread';
import type { DocChannel } from '../types';

const SAMPLE_BLOCK_ENTRIES: CaptainBlockEntry[] = [
  {
    phone: '9876543210',
    reason: 'Repeated blur uploads',
    blockedBy: 'exec@ally.rapido.bike',
    blockedByRole: 'agent',
    blockedAt: 1700000000000,
    active: true
  },
  {
    phone: '9123456789',
    reason: 'Tampered document',
    blockedBy: 'admin@silenvault.com',
    blockedByRole: 'admin',
    blockedAt: 1700000100000,
    active: true
  }
];

const AGENT_USER: DocsSessionUser = {
  uid: 'agent_1',
  role: 'agent',
  displayName: 'Asha Support',
  email: 'asha@ally.rapido.bike'
};

const CAPTAIN_USER: DocsSessionUser = {
  uid: 'captain_9347008871',
  role: 'captain',
  displayName: 'Captain 8871',
  phone: '9347008871',
  sessionToken: 'tok_1'
};

function makeChannelDoc(id: string, data: Omit<DocChannel, 'id'>) {
  return {
    id,
    data: () => data
  };
}

async function withMockImageAndCanvas(fn: () => Promise<void>): Promise<void> {
  const originalImage = globalThis.Image;
  const originalGetContext = HTMLCanvasElement.prototype.getContext;
  const originalToBlob = HTMLCanvasElement.prototype.toBlob;
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  let urlCounter = 0;
  URL.createObjectURL = vi.fn(() => `blob:mock-${++urlCounter}`);
  URL.revokeObjectURL = vi.fn();

  class MockImage {
    naturalWidth = 400;
    naturalHeight = 300;
    width = 400;
    height = 300;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;

    set src(_value: string) {
      queueMicrotask(() => {
        this.onload?.();
      });
    }
  }

  globalThis.Image = MockImage as unknown as typeof Image;
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
    fillStyle: '#ffffff',
    fillRect: vi.fn(),
    drawImage: vi.fn()
  })) as unknown as typeof HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.toBlob = vi.fn((cb: BlobCallback, mimeType?: string) => {
    cb(new Blob(['merged-img-bytes'], { type: mimeType ?? 'image/png' }));
  }) as unknown as typeof HTMLCanvasElement.prototype.toBlob;

  try {
    await fn();
  } finally {
    cleanup();
    globalThis.Image = originalImage;
    HTMLCanvasElement.prototype.getContext = originalGetContext;
    HTMLCanvasElement.prototype.toBlob = originalToBlob;
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  }
}

describe('Zone Docs UI Smoke & Acceptance Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState.currentUser = null;
    mockIsNativePlatform.mockReturnValue(false);
    mockSignInAnonymously.mockResolvedValue({ user: { uid: 'anon_1', isAnonymous: true } });
    mockUseRoomMessages.mockReturnValue({
      messages: [],
      loading: false,
      error: null,
      hasEarlier: false,
      loadingEarlier: false,
      loadEarlier: vi.fn(),
      refresh: vi.fn()
    });
    Element.prototype.scrollIntoView = vi.fn();
    mockTerminateOcrWorker.mockResolvedValue(undefined);
    mockCopyTextToClipboard.mockResolvedValue(true);
    mockSubscribeCaptainBlocklist.mockImplementation(
      (onData: (entries: CaptainBlockEntry[]) => void) => {
        onData(SAMPLE_BLOCK_ENTRIES);
        return vi.fn();
      }
    );
    mockOnSnapshot.mockImplementation(
      (
        _target: unknown,
        onNext: (snap: {
          metadata?: { fromCache: boolean };
          empty?: boolean;
          forEach: (cb: () => void) => void;
          exists: () => boolean;
        }) => void
      ) => {
        onNext({
          metadata: { fromCache: false },
          empty: true,
          forEach: () => {},
          exists: () => false
        });
        return vi.fn();
      }
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
  });

  describe('V3: CaptainBlocklistModal role separation', () => {
    it('renders Unblock buttons in admin mode and invokes unblockCaptainPhone', async () => {
      mockUnblockCaptainPhone.mockResolvedValueOnce(undefined);

      render(
        <CaptainBlocklistModal
          isOpen={true}
          mode="admin"
          actorEmail="admin@silenvault.com"
          onClose={vi.fn()}
        />
      );

      expect(screen.getByText('Captain Mobile Blocklist')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Block Mobile Number' })).toBeInTheDocument();
      expect(screen.getByText('9876543210')).toBeInTheDocument();
      expect(screen.getByText('9123456789')).toBeInTheDocument();

      const unblockButtons = screen.getAllByRole('button', { name: 'Unblock' });
      expect(unblockButtons).toHaveLength(2);

      fireEvent.click(unblockButtons[0]);
      await waitFor(() => {
        expect(mockUnblockCaptainPhone).toHaveBeenCalledWith('9876543210');
      });
    });

    it('renders add form and blocked list with zero Unblock or Remove buttons in agent mode', () => {
      render(
        <CaptainBlocklistModal
          isOpen={true}
          mode="agent"
          actorEmail="exec@ally.rapido.bike"
          onClose={vi.fn()}
        />
      );

      expect(screen.getByText('Captain Mobile Blocklist')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Block Mobile Number' })).toBeInTheDocument();
      expect(screen.getByText('9876543210')).toBeInTheDocument();
      expect(screen.getByText('Repeated blur uploads')).toBeInTheDocument();

      expect(screen.queryByRole('button', { name: /unblock|remove/i })).toBeNull();
    });
  });

  describe('V4: Blocklist enforcement at LoginGate and ExecutiveCreateRoomForm', () => {
    it('rejects a blocked Captain mobile number at LoginGate before querying rooms', async () => {
      mockIsCaptainPhoneBlocked.mockResolvedValueOnce({
        blocked: true,
        phone: '9876543210',
        reason: 'Blocked'
      });
      const onAuthenticated = vi.fn();

      render(<LoginGate lockedRole="captain" onAuthenticated={onAuthenticated} />);

      const phoneInput = screen.getByPlaceholderText('Enter 10-digit mobile number');
      fireEvent.change(phoneInput, { target: { value: '+91 98765 43210' } });
      fireEvent.click(screen.getByRole('button', { name: /Open Upload Room/i }));

      await waitFor(() => {
        expect(mockIsCaptainPhoneBlocked).toHaveBeenCalledWith('9876543210');
        expect(
          screen.getByText(
            'This mobile number is blocked from accessing Document Upload. Please contact support.'
          )
        ).toBeInTheDocument();
      });

      expect(mockGetDocs).not.toHaveBeenCalled();
      expect(onAuthenticated).not.toHaveBeenCalled();
    });

    it('rejects a blocked Captain mobile number in ExecutiveCreateRoomForm with clear feedback', async () => {
      mockIsCaptainPhoneBlocked.mockResolvedValueOnce({
        blocked: true,
        phone: '9876543210',
        reason: 'Blocked'
      });
      const onCreated = vi.fn();
      const onError = vi.fn();

      render(
        <ExecutiveCreateRoomForm user={AGENT_USER} onCreated={onCreated} onError={onError} />
      );

      const phoneInput = screen.getByPlaceholderText('10-digit mobile or +91...');
      fireEvent.change(phoneInput, { target: { value: '9876543210' } });
      fireEvent.click(screen.getByRole('button', { name: 'Start 30-Min Room' }));

      await waitFor(() => {
        expect(mockIsCaptainPhoneBlocked).toHaveBeenCalledWith('9876543210');
        expect(onError).toHaveBeenCalledWith(
          'Mobile 9876543210 is blocked and cannot open an upload room.'
        );
      });

      expect(mockSetDoc).not.toHaveBeenCalled();
      expect(onCreated).not.toHaveBeenCalled();
    });

    it('renders visible role="alert" banner in ExecutivePortal when creating a room for a blocked Captain with no room selected', async () => {
      mockIsCaptainPhoneBlocked.mockResolvedValueOnce({
        blocked: true,
        phone: '9876543210',
        reason: 'Blocked'
      });

      render(<ExecutivePortal user={AGENT_USER} onSignOut={vi.fn()} />);

      const phoneInput = screen.getByPlaceholderText('10-digit mobile or +91...');
      fireEvent.change(phoneInput, { target: { value: '+91 98765 43210' } });
      fireEvent.click(screen.getByRole('button', { name: 'Start 30-Min Room' }));

      const alertBanner = await screen.findByRole('alert');
      expect(alertBanner).toBeVisible();
      expect(alertBanner).toHaveTextContent(
        'Mobile 9876543210 is blocked and cannot open an upload room.'
      );
      expect(mockSetDoc).not.toHaveBeenCalled();
    });
  });

  describe('V7: Beta OCR controls, role gating, structured fields, and raw fallback', () => {
    const sampleMessages: ChannelMessage[] = [
      {
        id: 'msg_img',
        senderRole: 'captain',
        senderLabel: 'Captain 3210',
        text: 'Front side photo',
        createdAt: 1700000000000,
        attachment: {
          name: 'pan_front.webp',
          docCategory: 'PAN Card',
          mimeType: 'image/webp',
          url: 'data:image/webp;base64,AAAA',
          originalBytes: 24000,
          compressedBytes: 12000
        }
      },
      {
        id: 'msg_pdf',
        senderRole: 'captain',
        senderLabel: 'Captain 3210',
        text: 'Insurance PDF',
        createdAt: 1700000005000,
        attachment: {
          name: 'policy.pdf',
          docCategory: 'Insurance',
          mimeType: 'application/pdf',
          url: 'data:application/pdf;base64,BBBB',
          originalBytes: 42000,
          compressedBytes: 42000
        }
      }
    ];

    it('renders Extract Info + BETA on image attachments only for agent/admin, and zero OCR controls for captain', () => {
      const onExtractOcr = vi.fn();
      const { rerender } = render(
        <RoomMessagesThread
          messages={sampleMessages}
          viewerRole="agent"
          theme="light"
          onPreviewAttachment={vi.fn()}
          onExtractOcr={onExtractOcr}
        />
      );

      const extractButtons = screen.getAllByRole('button', { name: /Extract Info/i });
      expect(extractButtons).toHaveLength(1);
      expect(screen.getByText('BETA')).toBeInTheDocument();

      fireEvent.click(extractButtons[0]);
      expect(onExtractOcr).toHaveBeenCalledWith(sampleMessages[0].attachment, 'PAN Card');

      rerender(
        <RoomMessagesThread
          messages={sampleMessages}
          viewerRole="captain"
          theme="light"
          onPreviewAttachment={vi.fn()}
        />
      );

      expect(screen.queryByRole('button', { name: /Extract Info/i })).toBeNull();
      expect(screen.queryByText('BETA')).toBeNull();
    });

    it('renders structured copyable fields, Copy All, and Raw Text fallback in BetaOcrPanel', async () => {
      mockExtractDocumentInfoFromImage.mockResolvedValueOnce({
        documentType: 'PAN Card',
        confidence: 94,
        fields: [
          { key: 'panNumber', label: 'PAN Number', value: 'ABCDE1234F' },
          { key: 'holderName', label: 'Holder Name', value: 'ARJUN VERMA' }
        ],
        rawText: 'INCOME TAX DEPARTMENT\nABCDE1234F\nARJUN VERMA',
        extractedAt: 1700000010000
      });

      render(
        <BetaOcrPanel
          imageUrl="data:image/webp;base64,AAAA"
          docCategoryHint="PAN Card"
          autoStart={true}
        />
      );

      await waitFor(() => {
        expect(screen.getByText('PAN Card')).toBeInTheDocument();
        expect(screen.getByText('ABCDE1234F')).toBeInTheDocument();
        expect(screen.getByText('ARJUN VERMA')).toBeInTheDocument();
      });

      expect(screen.getByText('BETA')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Copy All' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Copy Raw Text' })).toBeInTheDocument();

      const copyButtons = screen.getAllByRole('button', { name: 'Copy' });
      expect(copyButtons).toHaveLength(2);
      fireEvent.click(copyButtons[0]);

      await waitFor(() => {
        expect(mockCopyTextToClipboard).toHaveBeenCalledWith('ABCDE1234F');
      });

      const rawToggleButton = screen.getByText('Raw Text').closest('button');
      expect(rawToggleButton).not.toBeNull();
      fireEvent.click(rawToggleButton!);
      expect(screen.getByText(/INCOME TAX DEPARTMENT/)).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Copy All' }));
      await waitFor(() => {
        expect(mockCopyTextToClipboard).toHaveBeenCalledWith(
          'Document Type: PAN Card\nPAN Number: ABCDE1234F\nHolder Name: ARJUN VERMA'
        );
      });

      fireEvent.click(screen.getByRole('button', { name: 'Copy Raw Text' }));
      await waitFor(() => {
        expect(mockCopyTextToClipboard).toHaveBeenCalledWith(
          'INCOME TAX DEPARTMENT\nABCDE1234F\nARJUN VERMA'
        );
      });
    });

    it('auto-expands Raw Text fallback in BetaOcrPanel when no structured fields are detected', async () => {
      mockExtractDocumentInfoFromImage.mockResolvedValueOnce({
        documentType: 'Other Document',
        confidence: 42,
        fields: [],
        rawText: 'Unstructured stamp line\nRef 9988',
        extractedAt: 1700000020000
      });

      render(<BetaOcrPanel imageUrl="data:image/webp;base64,CCCC" autoStart={true} />);

      await waitFor(() => {
        expect(screen.getByText('No structured fields detected — see Raw Text below')).toBeInTheDocument();
        expect(screen.getByText(/Unstructured stamp line/)).toBeInTheDocument();
      });

      expect(screen.queryByRole('button', { name: 'Copy All' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Copy Raw Text' })).toBeEnabled();
    });
  });

  describe('V8: Rapido Yellow & White refresh + mobile compliance', () => {
    it('renders ExecutivePortal and ExecutiveCreateRoomForm with Rapido Yellow & White theme, select-none, and safe-area insets', () => {
      const { container } = render(<ExecutivePortal user={AGENT_USER} onSignOut={vi.fn()} />);

      const rootShell = container.firstElementChild as HTMLElement;
      expect(rootShell.className).toContain('bg-slate-50');
      expect(rootShell.className).toContain('select-none');
      expect(rootShell.className).toContain('pt-[env(safe-area-inset-top)]');
      expect(rootShell.className).toContain('pb-[env(safe-area-inset-bottom)]');

      const header = container.querySelector('header');
      expect(header?.className).toContain('bg-[#F9C80E]');

      const blockedBtn = screen.getByRole('button', { name: 'Blocked Captains' });
      expect(blockedBtn.className).toContain('bg-white');
      expect(blockedBtn.className).toContain('select-none');

      const startBtn = screen.getByRole('button', { name: 'Start 30-Min Room' });
      expect(startBtn.className).toContain('bg-[#F9C80E]');
      expect(startBtn.className).toContain('select-none');

      const phoneInput = screen.getByPlaceholderText('10-digit mobile or +91...');
      expect(phoneInput).toHaveAttribute('maxLength', '18');
    });
  });

  describe('OCR worker cancellation & queue recovery regression', () => {
    it('terminateOcrWorker cancels an in-flight extraction without wedging jobQueue for subsequent runs', async () => {
      const realEngine = await vi.importActual<typeof import('../utils/ocrEngine')>(
        '../utils/ocrEngine'
      );

      const originalImage = globalThis.Image;
      const originalGetContext = HTMLCanvasElement.prototype.getContext;

      class MockImage {
        naturalWidth = 1200;
        naturalHeight = 800;
        width = 1200;
        height = 800;
        crossOrigin: string | null = null;
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;

        set src(_value: string) {
          queueMicrotask(() => {
            this.onload?.();
          });
        }
      }

      globalThis.Image = MockImage as unknown as typeof Image;
      HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
        fillStyle: '#ffffff',
        imageSmoothingEnabled: true,
        imageSmoothingQuality: 'high',
        fillRect: vi.fn(),
        drawImage: vi.fn(),
        getImageData: () => ({
          data: new Uint8ClampedArray(1200 * 800 * 4).fill(180)
        }),
        putImageData: vi.fn()
      })) as unknown as typeof HTMLCanvasElement.prototype.getContext;

      const hungRecognizeHolder: {
        resolve?: (val: { data: { text: string; confidence: number } }) => void;
      } = {};
      const worker1Terminate = vi.fn().mockResolvedValue(undefined);
      const worker1Recognize = vi.fn(
        () =>
          new Promise<{ data: { text: string; confidence: number } }>((resolve) => {
            hungRecognizeHolder.resolve = resolve;
          })
      );

      const worker2Terminate = vi.fn().mockResolvedValue(undefined);
      const worker2Recognize = vi.fn().mockResolvedValue({
        data: {
          text: 'INCOME TAX DEPARTMENT\nABCDE1234F\nName: ARJUN VERMA',
          confidence: 91
        }
      });

      mockTesseractCreateWorker
        .mockResolvedValueOnce({
          recognize: worker1Recognize,
          terminate: worker1Terminate
        })
        .mockResolvedValueOnce({
          recognize: worker2Recognize,
          terminate: worker2Terminate
        });

      try {
        const firstPromise = realEngine.extractDocumentInfoFromImage(
          'data:image/png;base64,FIRST',
          { docCategoryHint: 'PAN Card' }
        );

        await waitFor(() => {
          expect(worker1Recognize).toHaveBeenCalledTimes(1);
        });

        await realEngine.terminateOcrWorker();

        await expect(firstPromise).rejects.toThrow('Text extraction was cancelled.');
        expect(worker1Terminate).toHaveBeenCalledTimes(1);

        // Unblock orphaned worker1 promise after cancellation to ensure no stray state leak
        hungRecognizeHolder.resolve?.({ data: { text: 'STALE', confidence: 10 } });

        const secondResult = await realEngine.extractDocumentInfoFromImage(
          'data:image/png;base64,SECOND',
          { docCategoryHint: 'PAN Card' }
        );

        expect(secondResult.documentType).toBe('PAN Card');
        expect(secondResult.fields.some((f) => f.key === 'panNumber' && f.value === 'ABCDE1234F')).toBe(
          true
        );
        expect(worker2Recognize).toHaveBeenCalledTimes(1);
      } finally {
        await realEngine.terminateOcrWorker();
        globalThis.Image = originalImage;
        HTMLCanvasElement.prototype.getContext = originalGetContext;
      }
    });
  });

  describe('V11: Isolated per-site login & hostname role resolution', () => {
    it('renders zero role-switching tabs and isolates LoginGate by role prop', () => {
      const { rerender } = render(<LoginGate onAuthenticated={vi.fn()} />);

      expect(screen.queryByRole('button', { name: 'Captain' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Executive' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Admin' })).toBeNull();
      expect(screen.getByText('Upload Your Documents')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Enter 10-digit mobile number')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Continue with Google' })).toBeNull();

      rerender(<LoginGate role="agent" onAuthenticated={vi.fn()} />);
      expect(screen.queryByRole('button', { name: 'Captain' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Executive' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Admin' })).toBeNull();
      expect(screen.getByText('Executive Sign In')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeInTheDocument();
      expect(screen.queryByPlaceholderText('Enter 10-digit mobile number')).toBeNull();

      rerender(<LoginGate role="admin" onAuthenticated={vi.fn()} />);
      expect(screen.queryByRole('button', { name: 'Captain' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Executive' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Admin' })).toBeNull();
      expect(screen.getByText('Admin Sign In')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeInTheDocument();
      expect(screen.queryByPlaceholderText('Enter 10-digit mobile number')).toBeNull();
    });

    it('resolves strict per-site roles from hostname and restricts path fallback to localhost', () => {
      expect(resolveSiteRole('silenvault-docs-captain.web.app', '/admin')).toBe('captain');
      expect(resolveSiteRole('silenvault-docs-captain.web.app', '/exec')).toBe('captain');
      expect(resolveSiteRole('silenvault-docs-agent.web.app', '/admin')).toBe('agent');
      expect(resolveSiteRole('silenvault-docs-admin.web.app', '/exec')).toBe('admin');
      expect(resolveSiteRole('unknown-host.web.app', '/admin')).toBe('captain');
      expect(resolveSiteRole('127.0.0.1', '/admin')).toBe('admin');
      expect(resolveSiteRole('localhost', '/exec')).toBe('agent');
      expect(resolveSiteRole('127.0.0.1', '/')).toBe('captain');
    });
  });

  describe('R1: CaptainUploadControls single attachment button & menu', () => {
    it('renders a single attachment button next to the message input with menu initially closed and zero vanity/dev jargon', () => {
      const { container } = render(
        <CaptainUploadControls
          disabled={false}
          isUploading={false}
          draftText=""
          onDraftChange={vi.fn()}
          onSendText={vi.fn()}
          onSelectFile={vi.fn()}
        />
      );

      const attachBtn = screen.getByRole('button', { name: 'Attach document' });
      expect(attachBtn).toBeInTheDocument();
      expect(attachBtn).toHaveAttribute('aria-haspopup', 'menu');
      expect(attachBtn).toHaveAttribute('aria-expanded', 'false');
      expect(attachBtn.className).toContain('select-none');

      const input = screen.getByPlaceholderText('Type a message...');
      expect(input).toBeInTheDocument();

      const sendBtn = screen.getByRole('button', { name: 'Send' });
      expect(sendBtn).toBeInTheDocument();
      expect(sendBtn.className).toContain('bg-[#F9C80E]');

      // Menu is initially closed; no separate Camera / Gallery buttons visible
      expect(screen.queryByRole('menu')).toBeNull();
      expect(screen.queryByRole('menuitem', { name: 'Camera' })).toBeNull();
      expect(screen.queryByRole('menuitem', { name: 'Gallery / Files' })).toBeNull();

      // Zero vanity labels or developer jargon in rendered text
      const visibleText = container.textContent ?? '';
      expect(visibleText).not.toMatch(/\b(v\d+\s*(?:premium|pro)|next-?gen|magic|firestore|tesseract|wasm|webp|regex|api)\b/i);
    });

    it('opens Camera / Gallery & Files menu, triggers corresponding inputs, and closes on selection', () => {
      const onSelectFile = vi.fn();
      render(
        <CaptainUploadControls
          disabled={false}
          isUploading={false}
          draftText=""
          onDraftChange={vi.fn()}
          onSendText={vi.fn()}
          onSelectFile={onSelectFile}
        />
      );

      const attachBtn = screen.getByRole('button', { name: 'Attach document' });
      const cameraInput = screen.getByTestId('captain-camera-input') as HTMLInputElement;
      const galleryInput = screen.getByTestId('captain-gallery-input') as HTMLInputElement;
      const cameraClickSpy = vi.spyOn(cameraInput, 'click').mockImplementation(() => {});
      const galleryClickSpy = vi.spyOn(galleryInput, 'click').mockImplementation(() => {});

      fireEvent.click(attachBtn);
      expect(attachBtn).toHaveAttribute('aria-expanded', 'true');
      const menu = screen.getByRole('menu');
      expect(menu).toBeInTheDocument();

      const cameraItem = screen.getByRole('menuitem', { name: 'Camera' });
      const galleryItem = screen.getByRole('menuitem', { name: 'Gallery / Files' });
      expect(cameraItem).toBeInTheDocument();
      expect(galleryItem).toBeInTheDocument();

      fireEvent.click(cameraItem);
      expect(cameraClickSpy).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('menu')).toBeNull();

      // Re-open and pick Gallery / Files
      fireEvent.click(attachBtn);
      fireEvent.click(screen.getByRole('menuitem', { name: 'Gallery / Files' }));
      expect(galleryClickSpy).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('menu')).toBeNull();

      // Selecting a file delegates to onSelectFile
      const sampleFile = new File(['abc'], 'dl.jpg', { type: 'image/jpeg' });
      fireEvent.change(cameraInput, { target: { files: [sampleFile] } });
      expect(onSelectFile).toHaveBeenCalledWith(sampleFile);
    });

    it('dismisses the attachment menu on Escape or outside click, and disables controls cleanly when disabled or uploading', () => {
      const { rerender } = render(
        <div>
          <div data-testid="outside-area">Outside</div>
          <CaptainUploadControls
            disabled={false}
            isUploading={false}
            draftText=""
            onDraftChange={vi.fn()}
            onSendText={vi.fn()}
            onSelectFile={vi.fn()}
          />
        </div>
      );

      const attachBtn = screen.getByRole('button', { name: 'Attach document' });
      fireEvent.click(attachBtn);
      expect(screen.getByRole('menu')).toBeInTheDocument();

      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.queryByRole('menu')).toBeNull();

      fireEvent.click(attachBtn);
      expect(screen.getByRole('menu')).toBeInTheDocument();
      fireEvent.mouseDown(screen.getByTestId('outside-area'));
      expect(screen.queryByRole('menu')).toBeNull();

      // Uploading state disables attachment & send buttons and sets aria-busy
      rerender(
        <div>
          <div data-testid="outside-area">Outside</div>
          <CaptainUploadControls
            disabled={false}
            isUploading={true}
            draftText="hello"
            onDraftChange={vi.fn()}
            onSendText={vi.fn()}
            onSelectFile={vi.fn()}
          />
        </div>
      );

      const uploadingAttach = screen.getByRole('button', { name: 'Attach document' });
      expect(uploadingAttach).toBeDisabled();
      expect(uploadingAttach).toHaveAttribute('aria-busy', 'true');
      expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();

      // Disabled session state disables input as well
      rerender(
        <div>
          <div data-testid="outside-area">Outside</div>
          <CaptainUploadControls
            disabled={true}
            isUploading={false}
            draftText=""
            onDraftChange={vi.fn()}
            onSendText={vi.fn()}
            onSelectFile={vi.fn()}
          />
        </div>
      );

      expect(screen.getByRole('button', { name: 'Attach document' })).toBeDisabled();
      expect(screen.getByPlaceholderText('Session closed')).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    });
  });

  describe('R3: BetaOcrPanel standardized table & region metadata display', () => {
    it.each([
      {
        docType: 'Driving Licence' as const,
        imageUrl: 'data:image/webp;base64,R3_DL_1',
        fields: [
          { key: 'dlNumber', label: 'DL Number', value: 'KA01 20190012345' },
          { key: 'holderName', label: 'Holder Name', value: 'RAKESH SHARMA' }
        ],
        regionInfo: {
          country: 'India',
          region: 'Karnataka (KA)',
          era: 'Modern (Sarathi / Smart Card)',
          formatVariant: 'India — Modern Sarathi DL'
        },
        expectedSchemaLabels: ['DL Number', 'State / Region', 'Holder Name', 'Valid Till (NT)', 'Issuing Authority']
      },
      {
        docType: 'Registration Certificate (RC)' as const,
        imageUrl: 'data:image/webp;base64,R3_RC_1',
        fields: [
          { key: 'registrationNumber', label: 'Registration Number', value: '22 BH 1234 AA' },
          { key: 'ownerName', label: 'Owner Name', value: 'ANANYA RAO' },
          { key: 'chassisNumber', label: 'Chassis Number', value: 'MAT62712345678901' }
        ],
        regionInfo: {
          country: 'India',
          region: 'Bharat Series (BH)',
          era: 'Bharat Series (2021+)',
          formatVariant: 'India — Bharat Series (BH) RC'
        },
        expectedSchemaLabels: ['Registration Number', 'Owner Name', 'Chassis Number', 'Engine Number', 'Fuel Type']
      },
      {
        docType: 'Fitness Certificate' as const,
        imageUrl: 'data:image/webp;base64,R3_FIT_1',
        fields: [
          { key: 'referenceNumber', label: 'Certificate Number', value: 'FC/KA01/2024/8899' },
          { key: 'fitnessStatus', label: 'Fitness Status', value: 'PASS' }
        ],
        regionInfo: {
          country: 'India',
          region: 'Karnataka (KA)',
          era: 'Form 38 (RTO)',
          formatVariant: 'India — Form 38 Fitness Certificate'
        },
        expectedSchemaLabels: ['Certificate Number', 'Vehicle Number', 'Next Inspection / Valid Upto', 'Fitness Status']
      },
      {
        docType: 'Insurance' as const,
        imageUrl: 'data:image/webp;base64,R3_INS_1',
        fields: [
          { key: 'referenceNumber', label: 'Policy Number', value: 'POL/2024/99887766' },
          { key: 'insurer', label: 'Insurer', value: 'UNITED MOTOR ASSURANCE' }
        ],
        regionInfo: {
          country: 'India',
          region: 'Telangana (TS)',
          era: 'Motor Insurance Policy',
          formatVariant: 'India — Motor Insurance Certificate'
        },
        expectedSchemaLabels: ['Policy Number', 'Insurer', 'Coverage Type', 'Chassis / VIN', 'Policy Expiry Date']
      },
      {
        docType: 'Road Tax' as const,
        imageUrl: 'data:image/webp;base64,R3_TAX_1',
        fields: [
          { key: 'referenceNumber', label: 'Receipt Number', value: 'TAX2024KA001122' },
          { key: 'taxMode', label: 'Tax Mode / Period', value: 'QUARTERLY TAX' }
        ],
        regionInfo: {
          country: 'India',
          region: 'Karnataka (KA)',
          era: 'VAHAN Online Receipt',
          formatVariant: 'India — VAHAN Road Tax Receipt'
        },
        expectedSchemaLabels: ['Receipt Number', 'Vehicle Number', 'Tax Mode / Period', 'Tax Valid Upto']
      }
    ])(
      'renders standardized read-only table, missing placeholders (—), region strip, and Copy All for $docType',
      async ({ docType, imageUrl, fields, regionInfo, expectedSchemaLabels }) => {
        mockExtractDocumentInfoFromImage.mockResolvedValueOnce({
          documentType: docType,
          confidence: 91,
          fields,
          rawText: `${docType}\nRAW`,
          extractedAt: 1700000030000,
          regionInfo
        });

        render(<BetaOcrPanel imageUrl={imageUrl} docCategoryHint={docType} autoStart={true} />);

        await waitFor(() => {
          expect(screen.getByRole('table')).toBeInTheDocument();
        });

        expect(screen.getByText('Region / Format')).toBeInTheDocument();
        expect(screen.getByText(regionInfo.formatVariant)).toBeInTheDocument();
        expect(screen.getByText(regionInfo.country)).toBeInTheDocument();
        expect(screen.getByText(regionInfo.region)).toBeInTheDocument();
        expect(screen.getByText(regionInfo.era)).toBeInTheDocument();

        for (const label of expectedSchemaLabels) {
          expect(screen.getByRole('rowheader', { name: label })).toBeInTheDocument();
        }

        // Unpopulated schema rows render '—', and Copy buttons only render for populated rows
        expect(screen.getAllByText('—').length).toBeGreaterThan(0);
        const copyButtons = screen.getAllByRole('button', { name: 'Copy' });
        expect(copyButtons).toHaveLength(fields.length);

        fireEvent.click(copyButtons[0]);
        await waitFor(() => {
          expect(mockCopyTextToClipboard).toHaveBeenCalledWith(fields[0].value);
        });

        fireEvent.click(screen.getByRole('button', { name: 'Copy All' }));
        await waitFor(() => {
          const expectedSummary = [
            `Document Type: ${docType}`,
            `Format / Region: ${regionInfo.formatVariant}`,
            ...fields.map((f) => `${f.label}: ${f.value}`)
          ].join('\n');
          expect(mockCopyTextToClipboard).toHaveBeenCalledWith(expectedSummary);
        });
      }
    );

    it('renders no table and no Copy All when fields are empty, auto-expanding Raw Text', async () => {
      mockExtractDocumentInfoFromImage.mockResolvedValueOnce({
        documentType: 'Other Document',
        confidence: 35,
        fields: [],
        rawText: 'Faint illegible note',
        extractedAt: 1700000040000,
        regionInfo: {
          country: 'Unknown',
          formatVariant: 'Unstructured / Generic'
        }
      });

      render(<BetaOcrPanel imageUrl="data:image/webp;base64,R3_EMPTY_1" autoStart={true} />);

      await waitFor(() => {
        expect(
          screen.getByText('No structured fields detected — see Raw Text below')
        ).toBeInTheDocument();
      });

      expect(screen.queryByRole('table')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Copy All' })).toBeNull();
      expect(screen.getByText('Faint illegible note')).toBeInTheDocument();
    });
  });

  describe('M5 R1: Dedicated Tools Workspace & Standalone Image Merger', () => {
    it('renders standalone ImageMergerWorkspace with queue reordering, layout/bg/format options, theme, and Use in Active Room', async () => {
      const onSendToRoom = vi.fn().mockResolvedValue(undefined);

      await withMockImageAndCanvas(async () => {
        const { container } = render(
          <ImageMergerWorkspace onSendToRoom={onSendToRoom} canSendToRoom={true} />
        );

        expect(screen.getByRole('heading', { name: 'Image Merger' })).toBeInTheDocument();
        const addBtn = screen.getByRole('button', { name: '+ Add Photos' });
        expect(addBtn.className).toContain('bg-[#F9C80E]');
        expect(addBtn.className).toContain('select-none');

        const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
        expect(fileInput).toHaveAttribute('accept', 'image/jpeg,image/png,image/webp');

        const front = new File(['front'], 'front.jpg', { type: 'image/jpeg' });
        const back = new File(['back'], 'back.png', { type: 'image/png' });
        fireEvent.change(fileInput, { target: { files: [front, back] } });

        await waitFor(() => {
          expect(screen.getByText('Photo Order (2)')).toBeInTheDocument();
          expect(screen.getByText('400 × 612 px')).toBeInTheDocument();
        });

        // Reorder Back above Front
        const moveBackUp = screen.getByRole('button', { name: 'Move back.png up' });
        expect(moveBackUp).toBeEnabled();
        expect(screen.getByRole('button', { name: 'Move front.jpg up' })).toBeDisabled();
        fireEvent.click(moveBackUp);

        const listItems = container.querySelectorAll('li');
        expect(listItems[0].textContent).toContain('#1');
        expect(listItems[0].textContent).toContain('back.png');
        expect(listItems[1].textContent).toContain('#2');
        expect(listItems[1].textContent).toContain('front.jpg');

        // Layout, gap, background, format controls
        fireEvent.click(screen.getByRole('button', { name: 'Side by Side' }));
        fireEvent.click(screen.getByRole('button', { name: '24px' }));
        await waitFor(() => {
          expect(screen.getByText('824 × 300 px')).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole('button', { name: /Soft Gray/i }));
        expect(screen.getByText('Selected: Soft Gray (#F1F5F9)')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'JPG' }));

        const useBtn = screen.getByRole('button', { name: 'Use in Active Room' });
        expect(useBtn).toBeEnabled();
        expect(useBtn.className).toContain('select-none');
        fireEvent.click(useBtn);

        await waitFor(() => {
          expect(onSendToRoom).toHaveBeenCalledTimes(1);
        });
        const sentFile = onSendToRoom.mock.calls[0][0] as File;
        expect(sentFile.name).toBe('merged-document.jpg');
        expect(sentFile.type).toBe('image/jpeg');
      });
    });

    it('renders CaptainPortal segmented Upload Room | Tools switcher, multi-tab ToolsWorkspace, and Use in Active Room flow', async () => {
      const now = Date.now();
      const channelDoc = makeChannelDoc('9347008871__asha_ally_rapido_bike', {
        captainPhone: '9347008871',
        captainName: 'Captain 8871',
        agentEmail: 'asha@ally.rapido.bike',
        agentName: 'Asha Support',
        status: 'active',
        disposition: 'Camera / Hardware Error in App',
        activeSessionToken: 'tok_1',
        lastUpdatedAt: now,
        createdAt: now - 60_000,
        expiresAt: now + 600_000
      });

      mockOnSnapshot.mockImplementation((target: { args?: Array<{ name?: string }> }, onNext: (s: unknown) => void) => {
        if (target?.args?.[0]?.name === 'doc_channels') {
          onNext({
            metadata: { fromCache: false },
            empty: false,
            forEach: (cb: (d: unknown) => void) => cb(channelDoc),
            exists: () => false
          });
        } else {
          onNext({ exists: () => false, data: () => ({}), forEach: () => {} });
        }
        return vi.fn();
      });

      mockPrepareAttachmentUpload.mockResolvedValueOnce({
        name: 'merged-document.png',
        mimeType: 'image/png',
        url: 'data:image/png;base64,MERGED',
        originalBytes: 12000,
        compressedBytes: 8000
      });
      mockSendChannelMessage.mockResolvedValueOnce(undefined);

      await withMockImageAndCanvas(async () => {
        const { container } = render(<CaptainPortal user={CAPTAIN_USER} onSignOut={vi.fn()} />);

        const roomTab = screen.getByRole('tab', { name: 'Upload Room' });
        const toolsTab = screen.getByRole('tab', { name: 'Tools' });
        expect(roomTab).toHaveAttribute('aria-selected', 'true');
        expect(toolsTab).toHaveAttribute('aria-selected', 'false');

        // Type draft before switching to verify Upload Room stays mounted while hidden
        const draftInput = screen.getByPlaceholderText('Type a message...') as HTMLInputElement;
        fireEvent.change(draftInput, { target: { value: 'Front and back combined' } });

        fireEvent.click(toolsTab);
        expect(toolsTab).toHaveAttribute('aria-selected', 'true');
        expect(screen.getByRole('button', { name: 'All Tools' })).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /Image Merger/i }).length).toBeGreaterThan(0);
        expect(screen.getAllByRole('button', { name: /Photo Guide/i }).length).toBeGreaterThan(0);
        expect(screen.getAllByRole('button', { name: /Support & Info/i }).length).toBeGreaterThan(0);

        // Open Photo Guide from Tools Hub, then return via All Tools
        fireEvent.click(screen.getAllByRole('button', { name: /Photo Guide/i })[0]);
        expect(screen.getByText('How to Capture Sharp Document Photos')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'All Tools' }));

        fireEvent.click(screen.getAllByRole('button', { name: /Support & Info/i })[0]);
        expect(screen.getByText('support@silenvault.com')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
        expect(screen.getByRole('link', { name: 'Terms of Service' })).toHaveAttribute('href', '/terms');

        // Return to Tools Hub, open Image Merger and send merged image into the active room
        fireEvent.click(screen.getByRole('button', { name: 'All Tools' }));
        fireEvent.click(screen.getAllByRole('button', { name: /Image Merger/i })[0]);
        const mergerInput = container.querySelector('input[type="file"]:not([data-testid])') as HTMLInputElement;
        fireEvent.change(mergerInput, {
          target: {
            files: [
              new File(['a'], 'dl_front.jpg', { type: 'image/jpeg' }),
              new File(['b'], 'dl_back.jpg', { type: 'image/jpeg' })
            ]
          }
        });

        await waitFor(() => {
          expect(screen.getByRole('button', { name: 'Use in Active Room' })).toBeEnabled();
        });

        fireEvent.click(screen.getByRole('button', { name: 'Use in Active Room' }));

        await waitFor(() => {
          expect(mockPrepareAttachmentUpload).toHaveBeenCalledTimes(1);
          expect(mockSendChannelMessage).toHaveBeenCalledWith(
            '9347008871__asha_ally_rapido_bike',
            expect.objectContaining({
              senderRole: 'captain',
              text: 'Front and back combined'
            })
          );
          expect(screen.getByRole('tab', { name: 'Upload Room' })).toHaveAttribute(
            'aria-selected',
            'true'
          );
        });
      });
    });

    it('renders ExecutivePortal segmented Rooms | Tools switcher with inline ToolsWorkspace and zero modal popup', () => {
      render(<ExecutivePortal user={AGENT_USER} onSignOut={vi.fn()} />);

      const roomsTab = screen.getByRole('tab', { name: 'Rooms' });
      const toolsTab = screen.getByRole('tab', { name: 'Tools' });
      expect(roomsTab).toHaveAttribute('aria-selected', 'true');

      fireEvent.click(toolsTab);
      expect(toolsTab).toHaveAttribute('aria-selected', 'true');
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(screen.getByRole('button', { name: 'All Tools' })).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /Image Merger/i }).length).toBeGreaterThan(0);
      expect(screen.getAllByRole('button', { name: /Quick Links & Scripts/i }).length).toBeGreaterThan(0);
      expect(screen.queryByRole('heading', { name: 'Image Merger' })).toBeNull();
      expect(screen.queryByText('RC Omni Tool')).toBeNull();

      fireEvent.click(screen.getAllByRole('button', { name: /Image Merger/i })[0]);
      expect(screen.getByRole('heading', { name: 'Image Merger' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'All Tools' }));

      fireEvent.click(screen.getAllByRole('button', { name: /Quick Links & Scripts/i })[0]);
      expect(screen.getByText('RC Omni v7 (Recommended)')).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Image Merger' })).toBeNull();
    });
  });

  describe('M5 R2: Agent Zone Image Visibility & Multi-Room Switching', () => {
    it('renders Captain 9347008871 WebP image in ExecutivePortal with loading=eager, pageSize=50, and min-h-0 flex containers', () => {
      const now = Date.now();
      const channelDoc = makeChannelDoc('9347008871__asha_ally_rapido_bike', {
        captainPhone: '9347008871',
        captainName: 'Captain 8871',
        agentEmail: 'asha@ally.rapido.bike',
        agentName: 'Asha Support',
        status: 'active',
        disposition: 'Camera / Hardware Error in App',
        lastUpdatedAt: now,
        createdAt: now - 60_000,
        expiresAt: now + 600_000
      });

      mockOnSnapshot.mockImplementation((target: { args?: Array<{ name?: string }> }, onNext: (s: unknown) => void) => {
        if (target?.args?.[0]?.name === 'doc_channels') {
          onNext({
            forEach: (cb: (d: unknown) => void) => cb(channelDoc),
            exists: () => false
          });
        } else {
          onNext({ exists: () => false, data: () => ({}), forEach: () => {} });
        }
        return vi.fn();
      });

      mockUseRoomMessages.mockReturnValue({
        messages: [
          {
            id: 'eZfj3ti1SRn5DwWs5biT',
            senderRole: 'captain',
            senderLabel: 'Captain 8871',
            text: '',
            createdAt: now - 5_000,
            attachment: {
              name: 'IMG_20261213_071737_944.webp',
              mimeType: 'image/webp',
              url: 'data:image/webp;base64,UklGRkYAAABXRUJQVlA4',
              originalBytes: 220000,
              compressedBytes: 104000
            }
          }
        ],
        loading: false,
        error: null,
        hasEarlier: false,
        loadingEarlier: false,
        loadEarlier: vi.fn(),
        refresh: vi.fn()
      });

      const { container } = render(<ExecutivePortal user={AGENT_USER} onSignOut={vi.fn()} />);

      fireEvent.click(screen.getByText(/Captain 8871 • 9347008871/));

      expect(mockUseRoomMessages).toHaveBeenCalledWith(
        expect.objectContaining({ id: '9347008871__asha_ally_rapido_bike' }),
        { pageSize: 50 }
      );

      const img = screen.getByAltText('IMG_20261213_071737_944.webp') as HTMLImageElement;
      expect(img).toHaveAttribute('src', 'data:image/webp;base64,UklGRkYAAABXRUJQVlA4');
      expect(img).toHaveAttribute('loading', 'eager');

      const mainEl = container.querySelector('main');
      expect(mainEl?.className).toContain('min-h-0');
      expect(mainEl?.className).toContain('overflow-hidden');
      const flexContainer = mainEl?.parentElement;
      expect(flexContainer?.className).toContain('min-h-0');
      expect(flexContainer?.className).toContain('overflow-hidden');
    });

    it('renders executive room selector in CaptainPortal when multiple active rooms exist for the same Captain', () => {
      const now = Date.now();
      const doc1 = makeChannelDoc('9347008871__asha_ally_rapido_bike', {
        captainPhone: '9347008871',
        captainName: 'Captain 8871',
        agentEmail: 'asha@ally.rapido.bike',
        agentName: 'Asha Support',
        status: 'active',
        disposition: 'Camera / Hardware Error in App',
        activeSessionToken: 'tok_1',
        lastUpdatedAt: now,
        createdAt: now - 60_000,
        expiresAt: now + 600_000
      });
      const doc2 = makeChannelDoc('9347008871__ravi_ally_rapido_bike', {
        captainPhone: '9347008871',
        captainName: 'Captain 8871',
        agentEmail: 'ravi@ally.rapido.bike',
        agentName: 'Ravi Support',
        status: 'active',
        disposition: 'Other',
        activeSessionToken: 'tok_1',
        lastUpdatedAt: now - 5_000,
        createdAt: now - 70_000,
        expiresAt: now + 500_000
      });

      mockOnSnapshot.mockImplementation((target: { args?: Array<{ name?: string }> }, onNext: (s: unknown) => void) => {
        if (target?.args?.[0]?.name === 'doc_channels') {
          onNext({
            metadata: { fromCache: false },
            empty: false,
            forEach: (cb: (d: unknown) => void) => {
              cb(doc1);
              cb(doc2);
            },
            exists: () => false
          });
        } else {
          onNext({ exists: () => false, data: () => ({}), forEach: () => {} });
        }
        return vi.fn();
      });

      const { container } = render(<CaptainPortal user={CAPTAIN_USER} onSignOut={vi.fn()} />);

      const selector = screen.getByLabelText('Select executive room') as HTMLSelectElement;
      expect(selector).toBeInTheDocument();
      expect(selector.options).toHaveLength(2);

      fireEvent.change(selector, { target: { value: '9347008871__ravi_ally_rapido_bike' } });
      expect(container.querySelector('header')).toHaveTextContent('Chat with Ravi Support');
    });
  });

  describe('M5 R3: Edge-Case Hardening Acceptance Tests', () => {
    it('R3 #1: LoginGate signs in anonymously before querying doc_channels when no anonymous auth user exists', async () => {
      mockIsCaptainPhoneBlocked.mockResolvedValueOnce({ blocked: false, phone: '9347008871' });
      const future = Date.now() + 600_000;
      const roomDoc = makeChannelDoc('9347008871__asha_ally_rapido_bike', {
        captainPhone: '9347008871',
        captainName: 'Captain 8871',
        agentEmail: 'asha@ally.rapido.bike',
        agentName: 'Asha Support',
        status: 'active',
        disposition: 'Other',
        lastUpdatedAt: Date.now(),
        createdAt: Date.now() - 10_000,
        expiresAt: future
      });
      mockGetDocs.mockResolvedValueOnce({ empty: false, docs: [roomDoc] });
      mockUpdateDoc.mockResolvedValueOnce(undefined);

      const onAuthenticated = vi.fn();
      render(<LoginGate lockedRole="captain" onAuthenticated={onAuthenticated} />);

      fireEvent.change(screen.getByPlaceholderText('Enter 10-digit mobile number'), {
        target: { value: '0091 9347008871' }
      });
      fireEvent.click(screen.getByRole('button', { name: /Open Upload Room/i }));

      await waitFor(() => {
        expect(onAuthenticated).toHaveBeenCalledTimes(1);
      });

      expect(mockSignInAnonymously).toHaveBeenCalledTimes(1);
      const signInOrder = mockSignInAnonymously.mock.invocationCallOrder[0];
      const getDocsOrder = mockGetDocs.mock.invocationCallOrder[0];
      expect(signInOrder).toBeLessThan(getDocsOrder);

      // Already anonymous -> does not call signInAnonymously again
      mockAuthState.currentUser = { uid: 'anon_1', isAnonymous: true };
      mockIsCaptainPhoneBlocked.mockResolvedValueOnce({ blocked: false, phone: '9347008871' });
      mockGetDocs.mockResolvedValueOnce({ empty: false, docs: [roomDoc] });
      mockUpdateDoc.mockResolvedValueOnce(undefined);

      fireEvent.click(screen.getByRole('button', { name: /Open Upload Room/i }));
      await waitFor(() => {
        expect(onAuthenticated).toHaveBeenCalledTimes(2);
      });
      expect(mockSignInAnonymously).toHaveBeenCalledTimes(1);
    });

    it('R3 #2 & #8: CaptainPortal aborts mid-upload if room expires while prepareAttachmentUpload is in flight and guards concurrent uploads', async () => {
      let nowMs = 1_797_200_000_000;
      vi.spyOn(Date, 'now').mockImplementation(() => nowMs);

      const channelDoc = makeChannelDoc('9347008871__asha_ally_rapido_bike', {
        captainPhone: '9347008871',
        captainName: 'Captain 8871',
        agentEmail: 'asha@ally.rapido.bike',
        agentName: 'Asha Support',
        status: 'active',
        disposition: 'Other',
        activeSessionToken: 'tok_1',
        lastUpdatedAt: nowMs,
        createdAt: nowMs - 10_000,
        expiresAt: nowMs + 10_000
      });

      mockOnSnapshot.mockImplementation((target: { args?: Array<{ name?: string }> }, onNext: (s: unknown) => void) => {
        if (target?.args?.[0]?.name === 'doc_channels') {
          onNext({
            metadata: { fromCache: false },
            empty: false,
            forEach: (cb: (d: unknown) => void) => cb(channelDoc),
            exists: () => false
          });
        } else {
          onNext({ exists: () => false, data: () => ({}), forEach: () => {} });
        }
        return vi.fn();
      });

      let resolveUpload!: (att: {
        name: string;
        mimeType: string;
        url: string;
        originalBytes: number;
        compressedBytes: number;
      }) => void;
      mockPrepareAttachmentUpload.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveUpload = resolve;
          })
      );

      render(<CaptainPortal user={CAPTAIN_USER} onSignOut={vi.fn()} />);

      const cameraInput = screen.getByTestId('captain-camera-input') as HTMLInputElement;
      const firstFile = new File(['file1'], 'dl1.jpg', { type: 'image/jpeg' });
      const secondFile = new File(['file2'], 'dl2.jpg', { type: 'image/jpeg' });

      fireEvent.change(cameraInput, { target: { files: [firstFile] } });
      expect(mockPrepareAttachmentUpload).toHaveBeenCalledTimes(1);

      // R3 #8: Overlapping file select or text send while upload is in flight is blocked
      fireEvent.change(cameraInput, { target: { files: [secondFile] } });
      fireEvent.click(screen.getByRole('button', { name: 'Send' }));
      expect(mockPrepareAttachmentUpload).toHaveBeenCalledTimes(1);
      expect(mockSendChannelMessage).not.toHaveBeenCalled();

      // R3 #2: Session expires while prepareAttachmentUpload is resolving
      nowMs += 20_000;
      resolveUpload({
        name: 'dl1.webp',
        mimeType: 'image/webp',
        url: 'data:image/webp;base64,AAAA',
        originalBytes: 10000,
        compressedBytes: 5000
      });

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(
        'Your upload session expired or closed while preparing this document. Please ask support to reopen your room.'
      );
      expect(mockSendChannelMessage).not.toHaveBeenCalled();
    });

    it('R3 #3: CaptainUploadControls restricts file accept attributes and handles native @capacitor/camera permission denial and DataUrl capture', async () => {
      const onSelectFile = vi.fn();
      const onPermissionError = vi.fn();

      render(
        <CaptainUploadControls
          disabled={false}
          isUploading={false}
          draftText=""
          onDraftChange={vi.fn()}
          onSendText={vi.fn()}
          onSelectFile={onSelectFile}
          onPermissionError={onPermissionError}
        />
      );

      expect(screen.getByTestId('captain-camera-input')).toHaveAttribute(
        'accept',
        'image/jpeg,image/png,image/webp'
      );
      expect(screen.getByTestId('captain-gallery-input')).toHaveAttribute(
        'accept',
        'image/jpeg,image/png,image/webp,application/pdf'
      );

      // Native permission denied -> explicit guidance, no getPhoto call
      mockIsNativePlatform.mockReturnValue(true);
      mockCameraCheckPermissions.mockResolvedValueOnce({ camera: 'prompt', photos: 'prompt' });
      mockCameraRequestPermissions.mockResolvedValueOnce({ camera: 'denied', photos: 'prompt' });

      fireEvent.click(screen.getByRole('button', { name: 'Attach document' }));
      fireEvent.click(screen.getByRole('menuitem', { name: 'Camera' }));

      await waitFor(() => {
        expect(onPermissionError).toHaveBeenCalledWith(
          'Camera permission is denied. Please allow Camera access in your device settings to take a document photo.'
        );
      });
      expect(mockCameraGetPhoto).not.toHaveBeenCalled();
      expect(onSelectFile).not.toHaveBeenCalled();

      // Native permission granted -> decodes DataUrl to File and calls onSelectFile
      mockCameraCheckPermissions.mockResolvedValueOnce({ camera: 'granted', photos: 'granted' });
      mockCameraGetPhoto.mockResolvedValueOnce({
        dataUrl: 'data:image/jpeg;base64,/9j/4AAQ',
        format: 'jpeg'
      });

      fireEvent.click(screen.getByRole('button', { name: 'Attach document' }));
      fireEvent.click(screen.getByRole('menuitem', { name: 'Camera' }));

      await waitFor(() => {
        expect(onSelectFile).toHaveBeenCalledTimes(1);
      });
      expect(mockCameraGetPhoto).toHaveBeenCalledWith(
        expect.objectContaining({
          resultType: 'dataUrl',
          source: 'CAMERA'
        })
      );
      const capturedFile = onSelectFile.mock.calls[0][0] as File;
      expect(capturedFile.type).toBe('image/jpeg');
      expect(capturedFile.size).toBeGreaterThan(0);
    });

    it.each([
      {
        reason: 'displaced' as const,
        expectedTitle: 'Signed out on this device',
        expectedSnippet: 'another device'
      },
      {
        reason: 'expired' as const,
        expectedTitle: 'Upload session ended',
        expectedSnippet: 'support@silenvault.com'
      },
      {
        reason: 'blocked' as const,
        expectedTitle: 'Access restricted',
        expectedSnippet: 'support@silenvault.com'
      }
    ])(
      'R3 #6: LoginGate renders clear banner for signOutReason="$reason"',
      ({ reason, expectedTitle, expectedSnippet }) => {
        render(
          <LoginGate
            lockedRole="captain"
            signOutReason={reason}
            onClearSignOutReason={vi.fn()}
            onAuthenticated={vi.fn()}
          />
        );

        const banner = screen.getByRole('alert');
        expect(banner).toHaveTextContent(expectedTitle);
        expect(banner).toHaveTextContent(expectedSnippet);
      }
    );

    it('R3 #6: LoginGate renders no sign-out banner for manual or null signOutReason', () => {
      const { rerender } = render(
        <LoginGate lockedRole="captain" signOutReason="manual" onAuthenticated={vi.fn()} />
      );
      expect(screen.queryByRole('alert')).toBeNull();

      rerender(<LoginGate lockedRole="captain" signOutReason={null} onAuthenticated={vi.fn()} />);
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('R3 #10: ExecutivePortal hides Reopen 30m on frozen rooms and never calls updateDoc or setDoc', () => {
      const now = Date.now();
      const frozenDoc = makeChannelDoc('9347008871__asha_ally_rapido_bike', {
        captainPhone: '9347008871',
        captainName: 'Captain 8871',
        agentEmail: 'asha@ally.rapido.bike',
        agentName: 'Asha Support',
        status: 'frozen',
        disposition: 'Other',
        lastUpdatedAt: now - 10_000,
        createdAt: now - 60_000,
        expiresAt: now - 1_000
      });

      mockOnSnapshot.mockImplementation((target: { args?: Array<{ name?: string }> }, onNext: (s: unknown) => void) => {
        if (target?.args?.[0]?.name === 'doc_channels') {
          onNext({
            forEach: (cb: (d: unknown) => void) => cb(frozenDoc),
            exists: () => false
          });
        } else {
          onNext({ exists: () => false, data: () => ({}), forEach: () => {} });
        }
        return vi.fn();
      });

      render(<ExecutivePortal user={AGENT_USER} onSignOut={vi.fn()} />);

      fireEvent.click(screen.getByText(/Captain 8871 • 9347008871/));

      expect(
        screen.getByText('This room is frozen by Admin and cannot be modified or reopened.')
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Reopen 30m' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Close Session' })).toBeNull();
      expect(mockUpdateDoc).not.toHaveBeenCalled();
      expect(mockSetDoc).not.toHaveBeenCalled();
    });
  });
});
