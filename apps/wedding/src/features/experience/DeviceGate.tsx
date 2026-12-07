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

type GateDecision = 'pending' | '2d-mobile' | '2d-framed' | '3d-desktop';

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
 * Splits mobile (<768px -> 2D only, never downloads Three.js) from
 * desktop/tablet (>=768px with WebGL2 -> 3D, or 2D framed fallback without WebGL2).
 *
 * Also supports `?mode=2d` / `?mode=3d` query overrides and an explicit desktop
 * preview switch, while never swapping automatically mid-visit on resize/rotation.
 */
export function DeviceGate({ content, guestName }: DeviceGateProps) {
  const [decision, setDecision] = useState<GateDecision>('pending');
  const [hasWebGL2, setHasWebGL2] = useState(false);
  const decidedRef = useRef(false);

  useEffect(() => {
    if (decidedRef.current) return;
    decidedRef.current = true;

    const params = new URLSearchParams(window.location.search);
    const forced = params.get('mode');
    const isMobile = window.matchMedia('(max-width: 767px)').matches;
    const webgl2 = !isMobile && detectWebGL2();
    setHasWebGL2(webgl2);

    if (isMobile) {
      setDecision('2d-mobile');
      return;
    }

    if (forced === '2d') {
      setDecision('2d-framed');
      return;
    }

    if (forced === '3d' && webgl2) {
      setDecision('3d-desktop');
      return;
    }

    setDecision(webgl2 ? '3d-desktop' : '2d-framed');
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
    return <Experience2D content={content} guestName={guestName} />;
  }

  if (decision === '2d-framed') {
    return (
      <Experience2D
        content={content}
        guestName={guestName}
        framed
        onSwitchTo3D={hasWebGL2 ? () => setDecision('3d-desktop') : undefined}
      />
    );
  }

  return (
    <Experience3D
      content={content}
      guestName={guestName}
      onSwitchTo2D={() => setDecision('2d-framed')}
    />
  );
}
