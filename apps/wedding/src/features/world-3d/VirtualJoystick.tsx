'use client';

import { useCallback, useRef, useState } from 'react';
import { worldRuntime } from './store';

interface VirtualJoystickProps {
  isNight: boolean;
}

const OUTER_RADIUS = 50;
const MAX_TRAVEL = 32;

/**
 * Tactile multi-touch virtual joystick writing directly to `worldRuntime.joyX / joyY`
 * without triggering React re-renders on every physics step.
 */
export function VirtualJoystick({ isNight }: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const updateFromPointer = useCallback((clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_TRAVEL) {
      dx = (dx / dist) * MAX_TRAVEL;
      dy = (dy / dist) * MAX_TRAVEL;
    }
    setKnob({ x: dx, y: dy });
    worldRuntime.joyX = dx / MAX_TRAVEL;
    worldRuntime.joyY = -dy / MAX_TRAVEL; // Screen up = forward (+1)
  }, []);

  const reset = useCallback(() => {
    pointerIdRef.current = null;
    setActive(false);
    setKnob({ x: 0, y: 0 });
    worldRuntime.joyX = 0;
    worldRuntime.joyY = 0;
  }, []);

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="Joystick gerak tamu"
      onPointerDown={(e) => {
        e.stopPropagation();
        pointerIdRef.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        setActive(true);
        updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        reset();
      }}
      onPointerCancel={reset}
      className="pointer-events-auto relative flex touch-none select-none items-center justify-center rounded-full border backdrop-blur-md transition-opacity"
      style={{
        width: OUTER_RADIUS * 2,
        height: OUTER_RADIUS * 2,
        opacity: active ? 1 : 0.82,
        background: isNight ? 'rgba(13, 21, 41, 0.58)' : 'rgba(245, 231, 211, 0.65)',
        borderColor: isNight ? 'rgba(239, 199, 121, 0.42)' : 'rgba(146, 104, 75, 0.36)',
        boxShadow: isNight
          ? '0 8px 24px rgba(0, 0, 0, 0.45), inset 0 0 12px rgba(239, 199, 121, 0.08)'
          : '0 8px 20px rgba(74, 47, 32, 0.14), inset 0 0 10px rgba(255, 255, 255, 0.45)',
      }}
    >
      {/* Subtle compass ticks */}
      <span
        className="pointer-events-none absolute top-2 h-1.5 w-1.5 rounded-full opacity-45"
        style={{ background: isNight ? '#EFC779' : '#92684B' }}
      />
      <span
        className="pointer-events-none absolute bottom-2 h-1.5 w-1.5 rounded-full opacity-45"
        style={{ background: isNight ? '#EFC779' : '#92684B' }}
      />
      <span
        className="pointer-events-none absolute left-2 h-1.5 w-1.5 rounded-full opacity-45"
        style={{ background: isNight ? '#EFC779' : '#92684B' }}
      />
      <span
        className="pointer-events-none absolute right-2 h-1.5 w-1.5 rounded-full opacity-45"
        style={{ background: isNight ? '#EFC779' : '#92684B' }}
      />

      {/* Thumb knob */}
      <div
        className="pointer-events-none h-10 w-10 rounded-full border shadow-md"
        style={{
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          transition: active ? 'none' : 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
          background: isNight
            ? 'radial-gradient(circle at 35% 30%, #F7DB9C, #C69B4D)'
            : 'radial-gradient(circle at 35% 30%, #FFF9F0, #DFC5A6)',
          borderColor: isNight ? 'rgba(255, 236, 185, 0.7)' : 'rgba(146, 104, 75, 0.45)',
        }}
      />
    </div>
  );
}
