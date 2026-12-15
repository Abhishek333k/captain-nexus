import '@testing-library/jest-dom/vitest';
import React, { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CaptainBlockEntry, DocsSessionUser } from '../types';
import {
  ADMIN_TOUR_REGISTRY,
  AGENT_TOUR_REGISTRY,
  PORTAL_UPDATE_VERSION,
  type TourStepConfig
} from '../utils/tourRegistry';

const mockGetDocs = vi.fn();
const mockGetDoc = vi.fn();
const mockSetDoc = vi.fn();
const mockUpdateDoc = vi.fn();
const mockDeleteDoc = vi.fn();
const mockAddDoc = vi.fn();
const mockOnSnapshot = vi.fn();
const mockGetCountFromServer = vi.fn();
const mockDoc = vi.fn((...args: unknown[]) => ({ path: args.slice(1).join('/') }));
const mockCollection = vi.fn((_db: unknown, name: string) => ({ name }));
const mockQuery = vi.fn((...args: unknown[]) => ({ args }));
const mockWhere = vi.fn((...args: unknown[]) => ({ where: args }));
const mockOrderBy = vi.fn((...args: unknown[]) => ({ orderBy: args }));
const mockLimit = vi.fn((n: number) => ({ limit: n }));
const mockStartAfter = vi.fn((cursor: unknown) => ({ startAfter: cursor }));

const mockSubscribeCaptainBlocklist = vi.fn();
const mockIsCaptainPhoneBlocked = vi.fn();
const mockBlockCaptainPhone = vi.fn();
const mockUnblockCaptainPhone = vi.fn();
const mockUseRoomMessages = vi.fn();
const mockCopyTextToClipboard = vi.fn();

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: () => false
  }
}));

vi.mock('../firebase', () => ({
  auth: { __mockAuth: true, currentUser: null },
  db: { __mockDb: true },
  storage: { __mockStorage: true }
}));

vi.mock('firebase/auth', () => ({
  GoogleAuthProvider: vi.fn(() => ({ setCustomParameters: vi.fn() })),
  signInWithPopup: vi.fn(),
  signInWithRedirect: vi.fn(),
  signInAnonymously: vi.fn(),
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
  deleteDoc: (ref: unknown) => mockDeleteDoc(ref),
  addDoc: (col: unknown, data: unknown) => mockAddDoc(col, data),
  writeBatch: vi.fn(() => ({ set: vi.fn(), update: vi.fn(), commit: vi.fn().mockResolvedValue(undefined) })),
  getCountFromServer: (q: unknown) => mockGetCountFromServer(q),
  onSnapshot: (target: unknown, onNext: unknown, onErr?: unknown) =>
    mockOnSnapshot(target, onNext, onErr),
  query: (...args: unknown[]) => mockQuery(...args),
  where: (...args: unknown[]) => mockWhere(...args),
  orderBy: (...args: unknown[]) => mockOrderBy(...args),
  limit: (n: number) => mockLimit(n),
  startAfter: (cursor: unknown) => mockStartAfter(cursor)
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

vi.mock('../utils/clipboard', () => ({
  copyTextToClipboard: (text: string) => mockCopyTextToClipboard(text)
}));

vi.mock('../hooks/useRoomMessages', () => ({
  useRoomMessages: (...args: unknown[]) => mockUseRoomMessages(...args)
}));

import { PortalHelpModal } from '../components/PortalHelpModal';
import { ToolsWorkspace } from '../components/ToolsWorkspace';
import { ExecutiveCreateRoomForm } from '../components/ExecutiveCreateRoomForm';
import { ExecutivePortal } from '../components/ExecutivePortal';
import { AdminDashboard } from '../components/admin/AdminDashboard';

const AGENT_USER: DocsSessionUser = {
  uid: 'agent_tour_1',
  role: 'agent',
  displayName: 'Asha Support',
  email: 'asha@ally.rapido.bike'
};

const ADMIN_USER: DocsSessionUser = {
  uid: 'admin_tour_1',
  role: 'admin',
  displayName: 'Ops Lead',
  email: 'ops@silenvault.com'
};

const MOCK_RECT: DOMRect = {
  x: 40,
  y: 40,
  left: 40,
  top: 40,
  right: 200,
  bottom: 80,
  width: 160,
  height: 40,
  toJSON: () => ({})
};

let originalGetBoundingClientRect: typeof HTMLElement.prototype.getBoundingClientRect;
let originalGetClientRects: typeof HTMLElement.prototype.getClientRects;
let originalScrollIntoView: typeof Element.prototype.scrollIntoView;
let originalOffsetWidthDesc: PropertyDescriptor | undefined;
let originalOffsetHeightDesc: PropertyDescriptor | undefined;
let originalMatchMedia: typeof window.matchMedia | undefined;
let originalResizeObserver: typeof globalThis.ResizeObserver | undefined;

class MockResizeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

function installJsdomLayoutStubs(): void {
  originalGetBoundingClientRect = HTMLElement.prototype.getBoundingClientRect;
  originalGetClientRects = HTMLElement.prototype.getClientRects;
  originalScrollIntoView = Element.prototype.scrollIntoView;
  originalOffsetWidthDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
  originalOffsetHeightDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');
  originalMatchMedia = window.matchMedia;
  originalResizeObserver = globalThis.ResizeObserver;

  globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;
  window.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;

  HTMLElement.prototype.getBoundingClientRect = () => MOCK_RECT;
  HTMLElement.prototype.getClientRects = () =>
    ({
      0: MOCK_RECT,
      length: 1,
      item: (i: number) => (i === 0 ? MOCK_RECT : null),
      [Symbol.iterator]: function* () {
        yield MOCK_RECT;
      }
    }) as unknown as DOMRectList;

  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
    configurable: true,
    get: () => 160
  });
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get: () => 40
  });

  Element.prototype.scrollIntoView = vi.fn();

  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn()
  }));
}

function restoreJsdomLayoutStubs(): void {
  HTMLElement.prototype.getBoundingClientRect = originalGetBoundingClientRect;
  HTMLElement.prototype.getClientRects = originalGetClientRects;
  Element.prototype.scrollIntoView = originalScrollIntoView;

  if (originalOffsetWidthDesc) {
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', originalOffsetWidthDesc);
  }
  if (originalOffsetHeightDesc) {
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', originalOffsetHeightDesc);
  }
  if (originalMatchMedia) {
    window.matchMedia = originalMatchMedia;
  }
  if (originalResizeObserver) {
    globalThis.ResizeObserver = originalResizeObserver;
    window.ResizeObserver = originalResizeObserver;
  } else {
    delete (globalThis as { ResizeObserver?: unknown }).ResizeObserver;
    delete (window as { ResizeObserver?: unknown }).ResizeObserver;
  }
}

interface ControlledHarnessProps {
  role: 'agent' | 'admin';
  initialOpen?: boolean;
  asyncMountDelayMs?: number;
  onSyncStepSpy?: (step: TourStepConfig) => void;
  onTeardownSpy?: () => void;
  onCloseSpy?: () => void;
}

const ControlledTourHarness: React.FC<ControlledHarnessProps> = ({
  role,
  initialOpen = true,
  asyncMountDelayMs = 0,
  onSyncStepSpy,
  onTeardownSpy,
  onCloseSpy
}) => {
  const [isOpen, setIsOpen] = useState(initialOpen);
  const [mountedTarget, setMountedTarget] = useState<string | null>(null);

  const handleSyncStep = async (step: TourStepConfig) => {
    onSyncStepSpy?.(step);
    if (asyncMountDelayMs > 0) {
      setMountedTarget(null);
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, asyncMountDelayMs);
      });
    }
    setMountedTarget(step.target);
  };

  const handleTeardown = () => {
    setMountedTarget(null);
    onTeardownSpy?.();
  };

  const handleClose = () => {
    setIsOpen(false);
    onCloseSpy?.();
  };

  return (
    <div>
      <button type="button" onClick={() => setIsOpen(true)}>
        Open Tour
      </button>
      <button type="button" onClick={() => setIsOpen(false)}>
        External Close
      </button>
      {mountedTarget && (
        <div data-tour={mountedTarget} data-testid={`target-${mountedTarget}`}>
          Active Target: {mountedTarget}
        </div>
      )}
      <PortalHelpModal
        role={role}
        isOpen={isOpen}
        onClose={handleClose}
        onSyncStep={handleSyncStep}
        onTeardown={handleTeardown}
      />
    </div>
  );
};

async function assertTooltipMatchesStep(step: TourStepConfig, index: number, total: number) {
  const tooltip = await screen.findByTestId('portal-tour-tooltip');
  expect(tooltip).toBeInTheDocument();
  expect(tooltip).toHaveClass('bg-white', 'border-[#F9C80E]', 'text-[#0F172A]', 'select-none');
  expect(tooltip).toHaveTextContent(`Step ${index + 1} of ${total}`);
  expect(tooltip).toHaveTextContent(step.title);
  expect(tooltip).toHaveTextContent(step.description);

  const expectedWidth = `${Math.min(100, Math.max(0, ((index + 1) / total) * 100))}%`;
  const progressBar = tooltip.querySelector('.bg-\\[\\#F9C80E\\].h-full') as HTMLElement | null;
  expect(progressBar).not.toBeNull();
  expect(progressBar?.style.width).toBe(expectedWidth);

  if (step.isNew) {
    expect(screen.getByText('New')).toBeInTheDocument();
  } else {
    expect(screen.queryByText('New')).toBeNull();
  }

  expect(screen.getByRole('button', { name: 'Skip' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();

  if (index > 0) {
    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument();
  } else {
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  }

  const primaryLabel = index === total - 1 ? 'Done' : 'Next →';
  expect(screen.getByRole('button', { name: primaryLabel })).toBeInTheDocument();
  expect(screen.getByTestId(`target-${step.target}`)).toBeInTheDocument();
}

describe('PortalHelpModal controlled react-joyride tour', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    installJsdomLayoutStubs();

    mockUseRoomMessages.mockReturnValue({
      messages: [],
      loading: false,
      error: null,
      hasEarlier: false,
      loadingEarlier: false,
      loadEarlier: vi.fn(),
      refresh: vi.fn()
    });
    mockCopyTextToClipboard.mockResolvedValue(true);
    mockIsCaptainPhoneBlocked.mockResolvedValue({ blocked: false, phone: null });
    mockGetCountFromServer.mockResolvedValue({ data: () => ({ count: 2 }) });
    mockGetDocs.mockResolvedValue({ docs: [], empty: true, forEach: () => {} });
    mockGetDoc.mockResolvedValue({ exists: () => false, data: () => undefined });
    mockSubscribeCaptainBlocklist.mockImplementation((onData: (entries: CaptainBlockEntry[]) => void) => {
      onData([
        {
          phone: '9876543210',
          reason: 'Blurred uploads',
          blockedBy: 'admin@silenvault.com',
          blockedByRole: 'admin',
          blockedAt: 1700000000000,
          active: true
        }
      ]);
      return vi.fn();
    });
    mockOnSnapshot.mockImplementation(
      (
        _target: unknown,
        onNext: (snap: {
          docs: unknown[];
          size: number;
          empty: boolean;
          forEach: (cb: () => void) => void;
          exists: () => boolean;
        }) => void
      ) => {
        onNext({
          docs: [],
          size: 0,
          empty: true,
          forEach: () => {},
          exists: () => false
        });
        return vi.fn();
      }
    );
  });

  afterEach(() => {
    cleanup();
    restoreJsdomLayoutStubs();
    vi.restoreAllMocks();
  });

  it('progresses forward and backward through all 10 agent steps, syncing exact configs and waiting for targets', async () => {
    const syncSpy = vi.fn();
    const teardownSpy = vi.fn();
    const closeSpy = vi.fn();

    render(
      <ControlledTourHarness
        role="agent"
        asyncMountDelayMs={15}
        onSyncStepSpy={syncSpy}
        onTeardownSpy={teardownSpy}
        onCloseSpy={closeSpy}
      />
    );

    expect(localStorage.getItem('allydocs_seen_update_agent')).toBe(PORTAL_UPDATE_VERSION);

    for (let i = 0; i < AGENT_TOUR_REGISTRY.length; i += 1) {
      const step = AGENT_TOUR_REGISTRY[i];
      await waitFor(() => {
        expect(syncSpy).toHaveBeenCalledWith(expect.objectContaining({ id: step.id, target: step.target }));
      });
      await assertTooltipMatchesStep(step, i, AGENT_TOUR_REGISTRY.length);

      if (i < AGENT_TOUR_REGISTRY.length - 1) {
        fireEvent.click(screen.getByRole('button', { name: 'Next →' }));
      }
    }

    expect(syncSpy.mock.calls.map(([s]) => s)).toEqual(AGENT_TOUR_REGISTRY);

    // Step backward across modal and tab boundaries (10 -> 9 -> 8 -> 7)
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    await assertTooltipMatchesStep(AGENT_TOUR_REGISTRY[8], 8, AGENT_TOUR_REGISTRY.length);

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    await assertTooltipMatchesStep(AGENT_TOUR_REGISTRY[7], 7, AGENT_TOUR_REGISTRY.length);

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    await assertTooltipMatchesStep(AGENT_TOUR_REGISTRY[6], 6, AGENT_TOUR_REGISTRY.length);

    // Advance back to final step and click Done
    for (let i = 6; i < AGENT_TOUR_REGISTRY.length - 1; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Next →' }));
      await assertTooltipMatchesStep(AGENT_TOUR_REGISTRY[i + 1], i + 1, AGENT_TOUR_REGISTRY.length);
    }

    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    await waitFor(() => {
      expect(screen.queryByTestId('portal-tour-tooltip')).toBeNull();
    });
    expect(teardownSpy).toHaveBeenCalledTimes(1);
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });

  it('progresses forward and backward through all 9 admin steps with exact sync metadata', async () => {
    const syncSpy = vi.fn();
    const teardownSpy = vi.fn();
    const closeSpy = vi.fn();

    render(
      <ControlledTourHarness
        role="admin"
        onSyncStepSpy={syncSpy}
        onTeardownSpy={teardownSpy}
        onCloseSpy={closeSpy}
      />
    );

    expect(localStorage.getItem('allydocs_seen_update_admin')).toBe(PORTAL_UPDATE_VERSION);

    for (let i = 0; i < ADMIN_TOUR_REGISTRY.length; i += 1) {
      const step = ADMIN_TOUR_REGISTRY[i];
      await assertTooltipMatchesStep(step, i, ADMIN_TOUR_REGISTRY.length);
      if (i < ADMIN_TOUR_REGISTRY.length - 1) {
        fireEvent.click(screen.getByRole('button', { name: 'Next →' }));
      }
    }

    expect(syncSpy.mock.calls.map(([s]) => s)).toEqual(ADMIN_TOUR_REGISTRY);

    // Step backward from report-bug (index 8) -> bug-reports (7) -> access-form (6) -> access-tabs (5)
    for (let i = 7; i >= 5; i -= 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Back' }));
      await assertTooltipMatchesStep(ADMIN_TOUR_REGISTRY[i], i, ADMIN_TOUR_REGISTRY.length);
    }

    // Complete via Skip
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    await waitFor(() => {
      expect(screen.queryByTestId('portal-tour-tooltip')).toBeNull();
    });
    expect(teardownSpy).toHaveBeenCalledTimes(1);
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });

  it('invokes onTeardown exactly once on Skip, Close (✕), Escape, external isOpen=false, and reopening resets to Step 1', async () => {
    const teardownSpy = vi.fn();
    const closeSpy = vi.fn();

    render(
      <ControlledTourHarness
        role="agent"
        initialOpen={true}
        onTeardownSpy={teardownSpy}
        onCloseSpy={closeSpy}
      />
    );

    // 1. Close via ✕ button on Step 2
    await assertTooltipMatchesStep(AGENT_TOUR_REGISTRY[0], 0, 10);
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }));
    await assertTooltipMatchesStep(AGENT_TOUR_REGISTRY[1], 1, 10);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    await waitFor(() => expect(screen.queryByTestId('portal-tour-tooltip')).toBeNull());
    expect(teardownSpy).toHaveBeenCalledTimes(1);
    expect(closeSpy).toHaveBeenCalledTimes(1);

    // 2. Reopen -> resets to Step 1, then close via Escape key
    fireEvent.click(screen.getByRole('button', { name: 'Open Tour' }));
    await assertTooltipMatchesStep(AGENT_TOUR_REGISTRY[0], 0, 10);
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }));
    await assertTooltipMatchesStep(AGENT_TOUR_REGISTRY[1], 1, 10);

    await act(async () => {
      fireEvent.keyDown(document.body, { key: 'Escape', code: 'Escape' });
    });

    await waitFor(() => expect(screen.queryByTestId('portal-tour-tooltip')).toBeNull());
    expect(teardownSpy).toHaveBeenCalledTimes(2);
    expect(closeSpy).toHaveBeenCalledTimes(2);

    // 3. Reopen -> advance to Step 3 -> external isOpen true -> false flip
    fireEvent.click(screen.getByRole('button', { name: 'Open Tour' }));
    await assertTooltipMatchesStep(AGENT_TOUR_REGISTRY[0], 0, 10);
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }));
    await assertTooltipMatchesStep(AGENT_TOUR_REGISTRY[1], 1, 10);

    fireEvent.click(screen.getByRole('button', { name: 'External Close' }));
    await waitFor(() => expect(screen.queryByTestId('portal-tour-tooltip')).toBeNull());
    expect(teardownSpy).toHaveBeenCalledTimes(3);
  });

  it('preserves ToolsWorkspace uncontrolled fallback and ExecutiveCreateRoomForm forceExpanded behavior', () => {
    const { unmount } = render(<ToolsWorkspace role="agent" />);
    expect(screen.getAllByText('Quick Links & Scripts').length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: 'Quick Links & Scripts' }));
    expect(screen.getByText('RC Omni v7 (Recommended)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'All Tools' }));
    expect(screen.getByText('Combine Front + Back document photos into one clear file.')).toBeInTheDocument();
    unmount();

    const { rerender } = render(
      <ExecutiveCreateRoomForm
        user={AGENT_USER}
        onCreated={vi.fn()}
        onError={vi.fn()}
        hasSelectedRoom={true}
        forceExpanded={false}
      />
    );
    expect(screen.getByRole('button', { name: '+ New Room' })).toBeInTheDocument();
    expect(screen.queryByPlaceholderText('10-digit mobile or +91...')).toBeNull();

    rerender(
      <ExecutiveCreateRoomForm
        user={AGENT_USER}
        onCreated={vi.fn()}
        onError={vi.fn()}
        hasSelectedRoom={true}
        forceExpanded={true}
      />
    );
    expect(screen.getByPlaceholderText('10-digit mobile or +91...')).toBeInTheDocument();
  });

  it('integrates end-to-end inside ExecutivePortal (tabs, BugReportModal, CaptainBlocklistModal, clean Escape teardown)', async () => {
    render(<ExecutivePortal user={AGENT_USER} onSignOut={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Portal Guide' }));

    for (let i = 0; i < AGENT_TOUR_REGISTRY.length; i += 1) {
      const step = AGENT_TOUR_REGISTRY[i];
      const tooltip = await screen.findByTestId('portal-tour-tooltip');
      expect(tooltip).toHaveTextContent(`Step ${i + 1} of 10`);
      expect(tooltip).toHaveTextContent(step.title);

      if (step.id === 'agent-tools-merger') {
        expect(screen.getByText('Photo Studio')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '+ Add Photos' })).toBeInTheDocument();
      } else if (step.id === 'agent-tools-scripts') {
        expect(screen.getByText('RC Omni v7 (Recommended)')).toBeInTheDocument();
      } else if (step.id === 'agent-guide-mindmap') {
        expect(screen.getByText('Driving Licence (DL) Lifecycle in India')).toBeInTheDocument();
      } else if (step.id === 'agent-bug-modal-category') {
        expect(screen.getByRole('dialog', { name: 'Report a Bug' })).toBeInTheDocument();
      } else if (step.id === 'agent-blocklist-modal') {
        expect(screen.getByRole('dialog', { name: 'Captain Blocklist' })).toBeInTheDocument();
      }

      if (i < AGENT_TOUR_REGISTRY.length - 1) {
        fireEvent.click(screen.getByRole('button', { name: 'Next →' }));
      }
    }

    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => {
      expect(screen.queryByTestId('portal-tour-tooltip')).toBeNull();
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(screen.getByRole('tab', { name: 'Rooms' })).toHaveAttribute('aria-selected', 'true');
  });

  it('integrates end-to-end inside AdminDashboard (modals, Allowlist/Blocklist tabs, clean teardown)', async () => {
    render(<AdminDashboard user={ADMIN_USER} onSignOut={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Admin Guide' }));

    for (let i = 0; i < ADMIN_TOUR_REGISTRY.length; i += 1) {
      const step = ADMIN_TOUR_REGISTRY[i];
      const tooltip = await screen.findByTestId('portal-tour-tooltip');
      expect(tooltip).toHaveTextContent(`Step ${i + 1} of 9`);
      expect(tooltip).toHaveTextContent(step.title);

      if (step.id === 'admin-blocklist-modal') {
        expect(screen.getByRole('dialog', { name: 'Captain Blocklist' })).toBeInTheDocument();
      } else if (step.id === 'admin-access-form') {
        expect(screen.getByRole('button', { name: '+ Block Email' })).toBeInTheDocument();
      } else if (step.id === 'admin-bug-reports-modal') {
        expect(screen.getByRole('dialog', { name: 'Bug Reports' })).toBeInTheDocument();
      } else if (step.id === 'admin-report-bug-modal') {
        expect(screen.getByRole('dialog', { name: 'Report a Bug' })).toBeInTheDocument();
      }

      if (i < ADMIN_TOUR_REGISTRY.length - 1) {
        fireEvent.click(screen.getByRole('button', { name: 'Next →' }));
      }
    }

    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    await waitFor(() => {
      expect(screen.queryByTestId('portal-tour-tooltip')).toBeNull();
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it('does not deadlock when Next is clicked rapidly during scroll / TOOLTIP_BEFORE transition', async () => {
    const origScrollHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight');
    const origClientHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight');

    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, get: () => 1600 });
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 800 });

    try {
      render(<ControlledTourHarness role="agent" />);

      const tooltip = await screen.findByTestId('portal-tour-tooltip');
      expect(tooltip).toHaveTextContent('Step 1 of 10');

      // Click Next immediately while react-joyride is in LIFECYCLE.TOOLTIP_BEFORE (scrolling)
      fireEvent.click(screen.getByRole('button', { name: 'Next →' }));

      // Allow scroll/animation frames to settle
      await act(async () => {
        await new Promise((r) => window.setTimeout(r, 450));
      });

      // Tour must not deadlock (tooltip disappeared with overlay still mounted)
      const activeTooltip = screen.queryByTestId('portal-tour-tooltip');
      expect(activeTooltip).not.toBeNull();

      if (activeTooltip?.textContent?.includes('Step 1 of 10')) {
        fireEvent.click(screen.getByRole('button', { name: 'Next →' }));
        await assertTooltipMatchesStep(AGENT_TOUR_REGISTRY[1], 1, AGENT_TOUR_REGISTRY.length);
      } else {
        await assertTooltipMatchesStep(AGENT_TOUR_REGISTRY[1], 1, AGENT_TOUR_REGISTRY.length);
      }
    } finally {
      if (origScrollHeight) Object.defineProperty(HTMLElement.prototype, 'scrollHeight', origScrollHeight);
      else delete (HTMLElement.prototype as { scrollHeight?: unknown }).scrollHeight;
      if (origClientHeight) Object.defineProperty(HTMLElement.prototype, 'clientHeight', origClientHeight);
      else delete (HTMLElement.prototype as { clientHeight?: unknown }).clientHeight;
    }
  });
});
