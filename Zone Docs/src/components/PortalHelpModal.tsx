import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ACTIONS,
  BeaconRenderProps,
  EVENTS,
  EventData,
  FloatingOptions,
  Joyride,
  Locale,
  Options,
  STATUS,
  Step,
  TooltipRenderProps
} from 'react-joyride';
import {
  ADMIN_TOUR_REGISTRY,
  AGENT_TOUR_REGISTRY,
  PORTAL_UPDATE_VERSION,
  TourStepConfig
} from '../utils/tourRegistry';

export { PORTAL_UPDATE_VERSION };

export interface PortalHelpModalProps {
  role: 'agent' | 'admin';
  isOpen: boolean;
  onClose: () => void;
  onStepTarget?: (target: string) => void;
  onSyncStep?: (step: TourStepConfig) => void | Promise<void>;
  onTeardown?: () => void;
}

interface TourTooltipGuardContextValue {
  isTooltipReadyRef: React.MutableRefObject<boolean>;
  finishTour: () => void;
}

const TourTooltipGuardContext = createContext<TourTooltipGuardContextValue | null>(null);

const TOUR_FLOATING_OPTIONS: Partial<FloatingOptions> = {
  strategy: 'fixed',
  autoUpdate: {
    ancestorScroll: true,
    elementResize: true,
    animationFrame: true
  },
  flipOptions: {
    padding: 16,
    fallbackPlacements: ['bottom', 'top', 'left', 'right']
  },
  shiftOptions: {
    padding: 12
  }
};

const TOUR_LOCALE: Locale = {
  back: 'Back',
  close: 'Close',
  last: 'Done',
  next: 'Next →',
  nextWithProgress: 'Next →',
  skip: 'Skip'
};

const TOUR_OPTIONS: Partial<Options> = {
  arrowColor: '#FFFFFF',
  backgroundColor: '#FFFFFF',
  primaryColor: '#F9C80E',
  textColor: '#0F172A',
  overlayColor: 'rgba(15, 23, 42, 0.62)',
  zIndex: 10000,
  skipBeacon: true,
  showProgress: true,
  blockTargetInteraction: true,
  closeButtonAction: 'skip',
  dismissKeyAction: 'close',
  overlayClickAction: false,
  spotlightPadding: 8,
  spotlightRadius: 14,
  targetWaitTimeout: 2500,
  beforeTimeout: 5000,
  scrollOffset: 24
};

function isTargetVisible(selector: string): boolean {
  const el = document.querySelector(selector);
  if (!(el instanceof HTMLElement) || !el.isConnected) return false;
  let current: HTMLElement | null = el;
  while (current) {
    const style = window.getComputedStyle(current);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    if (current === document.body) break;
    current = current.parentElement;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 || rect.height > 0;
}

function waitForNextFrame(signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    let rafId: number | null = null;
    let timerId: number | null = null;

    const cleanup = () => {
      signal.removeEventListener('abort', onAbort);
      if (rafId !== null && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
    };

    const onAbort = () => {
      cleanup();
      resolve();
    };

    signal.addEventListener('abort', onAbort, { once: true });

    if (typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        cleanup();
        resolve();
      });
    } else {
      timerId = window.setTimeout(() => {
        timerId = null;
        cleanup();
        resolve();
      }, 16);
    }
  });
}

async function waitForVisibleTarget(
  selector: string,
  timeoutMs: number,
  signal: AbortSignal
): Promise<void> {
  if (signal.aborted) return;

  await waitForNextFrame(signal);
  if (signal.aborted || isTargetVisible(selector)) return;

  const startedAt = Date.now();
  await new Promise<void>((resolve) => {
    let intervalId: number | null = null;

    const finish = () => {
      signal.removeEventListener('abort', finish);
      if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
      resolve();
    };

    signal.addEventListener('abort', finish, { once: true });

    intervalId = window.setInterval(() => {
      if (signal.aborted || isTargetVisible(selector) || Date.now() - startedAt >= timeoutMs) {
        finish();
      }
    }, 25);
  });
}

export const RapidoTourBeacon: React.FC<BeaconRenderProps> = () => (
  <span
    aria-hidden="true"
    className="relative inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#F9C80E] ring-4 ring-[#F9C80E]/35 shadow-lg select-none"
  >
    <span className="h-2.5 w-2.5 rounded-full bg-[#0F172A]" />
  </span>
);

export const RapidoTourTooltip: React.FC<TooltipRenderProps> = ({
  backProps,
  closeProps,
  index,
  isLastStep,
  primaryProps,
  size,
  skipProps,
  step,
  tooltipProps
}) => {
  const guardContext = useContext(TourTooltipGuardContext);
  const stepData = (step.data ?? {}) as { isNew?: boolean };
  const isNew = Boolean(stepData.isNew);
  const progressPercent = size > 0 ? Math.min(100, Math.max(0, ((index + 1) / size) * 100)) : 0;

  const handleCloseClick: React.MouseEventHandler<HTMLButtonElement> = (event) => {
    if (guardContext && !guardContext.isTooltipReadyRef.current) {
      event.preventDefault();
      event.stopPropagation();
      guardContext.finishTour();
      return;
    }
    closeProps.onClick(event);
  };

  const handleSkipClick: React.MouseEventHandler<HTMLButtonElement> = (event) => {
    if (guardContext && !guardContext.isTooltipReadyRef.current) {
      event.preventDefault();
      event.stopPropagation();
      guardContext.finishTour();
      return;
    }
    skipProps.onClick(event);
  };

  const handleBackClick: React.MouseEventHandler<HTMLButtonElement> = (event) => {
    if (guardContext && !guardContext.isTooltipReadyRef.current) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    backProps.onClick(event);
  };

  const handlePrimaryClick: React.MouseEventHandler<HTMLButtonElement> = (event) => {
    if (guardContext && !guardContext.isTooltipReadyRef.current) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    primaryProps.onClick(event);
  };

  return (
    <div
      {...tooltipProps}
      data-testid="portal-tour-tooltip"
      className="bg-white text-[#0F172A] rounded-2xl border-2 border-[#F9C80E] shadow-2xl w-[min(360px,calc(100vw-24px))] overflow-hidden select-none"
    >
      <div className="bg-[#F9C80E] px-4 py-3 border-b border-amber-400 flex items-center justify-between gap-2 select-none">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center rounded-full bg-[#0F172A] text-[#F9C80E] px-2.5 py-0.5 text-[11px] font-black tracking-wide select-none">
            Step {index + 1} of {size}
          </span>
          {isNew ? (
            <span className="inline-flex items-center rounded-full bg-white text-[#0F172A] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider select-none">
              New
            </span>
          ) : null}
        </div>
        <button
          type="button"
          {...closeProps}
          onClick={handleCloseClick}
          aria-label="Close"
          className="w-7 h-7 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-black flex items-center justify-center cursor-pointer select-none"
        >
          ✕
        </button>
      </div>

      <div className="h-1 w-full bg-slate-100">
        <div
          className="bg-[#F9C80E] h-full transition-all duration-200"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="px-4 py-3.5 space-y-1.5 bg-white">
        {step.title ? (
          <h3 className="text-sm font-black text-[#0F172A] leading-snug">{step.title}</h3>
        ) : null}
        <div className="text-xs font-medium text-slate-600 leading-relaxed">{step.content}</div>
      </div>

      <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
        <button
          type="button"
          {...skipProps}
          onClick={handleSkipClick}
          className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:text-[#0F172A] hover:bg-slate-200/70 transition-colors cursor-pointer select-none"
        >
          Skip
        </button>
        <div className="flex items-center gap-2">
          {index > 0 ? (
            <button
              type="button"
              {...backProps}
              onClick={handleBackClick}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-[#0F172A] transition-colors cursor-pointer select-none"
            >
              Back
            </button>
          ) : null}
          <button
            type="button"
            {...primaryProps}
            onClick={handlePrimaryClick}
            className="px-3.5 py-1.5 rounded-lg bg-[#F9C80E] hover:bg-amber-400 text-[#0F172A] text-xs font-black shadow-sm transition-colors cursor-pointer select-none"
          >
            {isLastStep ? 'Done' : 'Next →'}
          </button>
        </div>
      </div>
    </div>
  );
};

export const PortalHelpModal: React.FC<PortalHelpModalProps> = ({
  role,
  isOpen,
  onClose,
  onStepTarget,
  onSyncStep,
  onTeardown
}) => {
  const [stepIndex, setStepIndex] = useState(0);

  const onCloseRef = useRef(onClose);
  const onStepTargetRef = useRef(onStepTarget);
  const onSyncStepRef = useRef(onSyncStep);
  const onTeardownRef = useRef(onTeardown);
  const isOpenRef = useRef(isOpen);
  const hasTornDownRef = useRef(false);
  const wasOpenRef = useRef(false);
  const isClosingRef = useRef(false);
  const isTooltipReadyRef = useRef(false);
  const waitAbortRef = useRef<AbortController | null>(null);

  onCloseRef.current = onClose;
  onStepTargetRef.current = onStepTarget;
  onSyncStepRef.current = onSyncStep;
  onTeardownRef.current = onTeardown;
  isOpenRef.current = isOpen;

  const cancelPendingWait = useCallback(() => {
    if (waitAbortRef.current) {
      waitAbortRef.current.abort();
      waitAbortRef.current = null;
    }
  }, []);

  const teardownOnce = useCallback(() => {
    if (hasTornDownRef.current) return;
    hasTornDownRef.current = true;
    onTeardownRef.current?.();
  }, []);

  const finishTour = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    isTooltipReadyRef.current = false;
    cancelPendingWait();
    teardownOnce();
    onCloseRef.current();
  }, [cancelPendingWait, teardownOnce]);

  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true;
      hasTornDownRef.current = false;
      isClosingRef.current = false;
      isTooltipReadyRef.current = false;
      setStepIndex(0);
      try {
        localStorage.setItem(`allydocs_seen_update_${role}`, PORTAL_UPDATE_VERSION);
      } catch {
        // ignore storage errors
      }
      return;
    }

    if (wasOpenRef.current) {
      isClosingRef.current = true;
      isTooltipReadyRef.current = false;
      cancelPendingWait();
      teardownOnce();
      wasOpenRef.current = false;
      isClosingRef.current = false;
      setStepIndex(0);
    }
  }, [isOpen, role, cancelPendingWait, teardownOnce]);

  useEffect(() => {
    return () => {
      cancelPendingWait();
      if (wasOpenRef.current) {
        isClosingRef.current = true;
        teardownOnce();
        wasOpenRef.current = false;
      }
    };
  }, [cancelPendingWait, teardownOnce]);

  const registry = role === 'admin' ? ADMIN_TOUR_REGISTRY : AGENT_TOUR_REGISTRY;

  const joyrideSteps: Step[] = useMemo(
    () =>
      registry.map((step) => ({
        id: step.id,
        target: `[data-tour="${step.target}"]`,
        title: step.title,
        content: step.description,
        placement: step.placement ?? 'bottom',
        data: {
          isNew: Boolean(step.isNew),
          stepConfig: step
        },
        before: async () => {
          isTooltipReadyRef.current = false;
          if (isClosingRef.current || !isOpenRef.current) return;
          cancelPendingWait();
          const controller = new AbortController();
          waitAbortRef.current = controller;

          try {
            await onSyncStepRef.current?.(step);
            if (controller.signal.aborted || isClosingRef.current || !isOpenRef.current) {
              return;
            }
            onStepTargetRef.current?.(step.tab ? `tour-${step.tab}` : step.target);
            await waitForVisibleTarget(`[data-tour="${step.target}"]`, 2500, controller.signal);
          } catch {
            // Keep tour lifecycle resilient if a transition callback throws
          } finally {
            if (waitAbortRef.current === controller) {
              waitAbortRef.current = null;
            }
          }
        }
      })),
    [registry, cancelPendingWait]
  );

  const handleJoyrideEvent = useCallback(
    (data: EventData) => {
      if (isClosingRef.current) return;

      if (
        data.type === EVENTS.STEP_BEFORE_HOOK ||
        data.type === EVENTS.STEP_BEFORE ||
        data.type === EVENTS.SCROLL_START
      ) {
        isTooltipReadyRef.current = false;
        return;
      }

      if (data.type === EVENTS.TOOLTIP) {
        isTooltipReadyRef.current = true;
        return;
      }

      if (
        data.type === EVENTS.TOUR_END ||
        data.status === STATUS.FINISHED ||
        data.status === STATUS.SKIPPED ||
        data.action === ACTIONS.CLOSE ||
        data.action === ACTIONS.SKIP
      ) {
        isTooltipReadyRef.current = false;
        finishTour();
        return;
      }

      if (data.type === EVENTS.STEP_AFTER) {
        isTooltipReadyRef.current = false;
        if (data.action === ACTIONS.NEXT) {
          if (data.index + 1 >= registry.length) {
            finishTour();
          } else {
            setStepIndex(data.index + 1);
          }
          return;
        }

        if (data.action === ACTIONS.PREV) {
          setStepIndex(Math.max(0, data.index - 1));
          return;
        }
      }

      if (data.type === EVENTS.TARGET_NOT_FOUND) {
        isTooltipReadyRef.current = false;
        if (data.action === ACTIONS.PREV) {
          if (data.index > 0) {
            setStepIndex(data.index - 1);
          } else {
            finishTour();
          }
        } else if (data.index + 1 < registry.length) {
          setStepIndex(data.index + 1);
        } else {
          finishTour();
        }
      }
    },
    [finishTour, registry.length]
  );

  const tooltipGuardValue = useMemo<TourTooltipGuardContextValue>(
    () => ({ isTooltipReadyRef, finishTour }),
    [finishTour]
  );

  if (!isOpen) return null;

  return (
    <TourTooltipGuardContext.Provider value={tooltipGuardValue}>
      <Joyride
        run={isOpen}
        stepIndex={stepIndex}
        continuous={true}
        scrollToFirstStep={true}
        steps={joyrideSteps}
        tooltipComponent={RapidoTourTooltip}
        beaconComponent={RapidoTourBeacon}
        floatingOptions={TOUR_FLOATING_OPTIONS}
        locale={TOUR_LOCALE}
        options={TOUR_OPTIONS}
        onEvent={handleJoyrideEvent}
      />
    </TourTooltipGuardContext.Provider>
  );
};

export default PortalHelpModal;
