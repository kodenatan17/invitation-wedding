'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import type { WeddingContent } from '@repo/types';

const Experience2D = dynamic(() => import('@/features/invitation-2d/Experience2D'), {
  ssr: false,
  loading: () => null,
});

const Experience3D = dynamic(() => import('@/features/invitation-3d/Experience3D'), {
  ssr: false,
  loading: () => null,
});

type GateDecision = 'pending' | '2d-mobile' | '2d-framed' | '3d';

function detectWebGL2(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    return Boolean(gl);
  } catch {
    return false;
  }
}

interface DeviceGateProps {
  content: WeddingContent;
  guestName: string;
}

/**
 * Splits mobile (<768px -> 2D by default) from desktop/tablet (>=768px with WebGL2 -> 3D,
 * or 2D framed fallback without WebGL2).
 *
 * Mobile guests with WebGL2 may opt in to 3D (button in the 2D HUD or `?mode=3d`); Three.js is
 * only downloaded after that choice, so the default mobile visit stays light.
 * `?mode=2d` / `?mode=3d` override the default; never swaps automatically on resize/rotation.
 */
export function DeviceGate({ content, guestName }: DeviceGateProps) {
  const [decision, setDecision] = useState<GateDecision>('pending');
  const [hasWebGL2, setHasWebGL2] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const decidedRef = useRef(false);

  useEffect(() => {
    if (decidedRef.current) return;
    decidedRef.current = true;

    const params = new URLSearchParams(window.location.search);
    const forced = params.get('mode');
    const mobile = window.matchMedia('(max-width: 767px)').matches;
    const webgl2 = detectWebGL2();
    setHasWebGL2(webgl2);
    setIsMobile(mobile);

    if (forced === '3d' && webgl2) {
      setDecision('3d');
      return;
    }

    if (mobile) {
      setDecision('2d-mobile');
      return;
    }

    if (forced === '2d') {
      setDecision('2d-framed');
      return;
    }

    setDecision(webgl2 ? '3d' : '2d-framed');
  }, []);

  if (decision === 'pending') {
    const { groom, bride } = content.couple;
    const primaryEvent = content.events[0];
    return (
      <div
        className="flex min-h-[100svh] w-full flex-col items-center justify-center px-6 text-center"
        style={{ background: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
      >
        <p
          className="text-[11px] font-medium tracking-[0.22em] uppercase"
          style={{ color: 'var(--text-secondary)' }}
        >
          {content.openingSubtitle}
        </p>
        <h1 className="mt-2 font-serif text-5xl font-semibold">
          {groom.name} &amp; {bride.name}
        </h1>
        {primaryEvent ? (
          <p className="mt-2 text-xs tracking-[0.14em] uppercase" style={{ color: 'var(--text-muted)' }}>
            {primaryEvent.dateLabel}
          </p>
        ) : null}
        <p className="mt-6 text-xs" style={{ color: 'var(--text-secondary)' }}>
          Kepada Yth. <strong>{guestName}</strong>
        </p>
        <p className="mt-4 text-[11px] opacity-65" style={{ color: 'var(--text-muted)' }}>
          Menyiapkan undangan...
        </p>
      </div>
    );
  }

  if (decision === '2d-mobile') {
    return (
      <Experience2D
        content={content}
        guestName={guestName}
        onSwitchTo3D={hasWebGL2 ? () => setDecision('3d') : undefined}
        switchTo3DLabel="Lihat versi 3D"
      />
    );
  }

  if (decision === '2d-framed') {
    return (
      <Experience2D
        content={content}
        guestName={guestName}
        framed
        onSwitchTo3D={hasWebGL2 ? () => setDecision('3d') : undefined}
        switchTo3DLabel="Buka Mode 3D"
      />
    );
  }

  return (
    <Experience3D
      content={content}
      guestName={guestName}
      onSwitchTo2D={() => setDecision(isMobile ? '2d-mobile' : '2d-framed')}
    />
  );
}
