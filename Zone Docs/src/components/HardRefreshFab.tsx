import React, { useRef, useState } from 'react';

export const HardRefreshFab: React.FC = () => {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const rect = btnRef.current?.getBoundingClientRect();
    if (!rect) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: rect.left,
      origY: rect.top,
      moved: false
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      drag.moved = true;
    }
    if (!drag.moved) return;

    const btnW = btnRef.current?.offsetWidth ?? 44;
    const btnH = btnRef.current?.offsetHeight ?? 44;
    const maxX = Math.max(8, window.innerWidth - btnW - 8);
    const maxY = Math.max(8, window.innerHeight - btnH - 8);
    const nextX = Math.min(maxX, Math.max(8, drag.origX + dx));
    const nextY = Math.min(maxY, Math.max(8, drag.origY + dy));
    setPos({ x: nextX, y: nextY });
  };

  const handlePointerUp = async (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (drag?.moved) return;

    setIsRefreshing(true);
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {
      // best-effort cache clear
    }
    const url = new URL(window.location.href);
    url.searchParams.set('_r', String(Date.now()));
    window.location.replace(url.toString());
  };

  const style: React.CSSProperties = pos
    ? { left: `${pos.x}px`, top: `${pos.y}px` }
    : { right: '20px', bottom: '20px' };

  return (
    <button
      ref={btnRef}
      type="button"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      style={style}
      title="Hard Refresh — clears cache & reloads latest code (drag to reposition)"
      aria-label="Hard Refresh"
      className="fixed z-50 w-11 h-11 flex items-center justify-center rounded-full bg-slate-950 hover:bg-slate-800 text-[#F9C80E] border-2 border-[#F9C80E] shadow-lg shadow-slate-950/25 text-lg font-black cursor-grab active:cursor-grabbing select-none touch-none transition-shadow"
    >
      <span className={isRefreshing ? 'animate-spin inline-block' : 'inline-block'}>↻</span>
    </button>
  );
};

export default HardRefreshFab;
