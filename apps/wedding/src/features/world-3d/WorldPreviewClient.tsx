'use client';

import {
  Component,
  type ErrorInfo,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import type { WeddingContent } from '@repo/types';
import { useWeddingTheme } from '@/features/theme/ThemeProvider';
import {
  loadCompanionOutfitPreference,
  loadOutfitPreference,
  loadQualityPreference,
  resetWorldRuntime,
  useWorldStore,
  worldRuntime,
} from './store';
import { WorldHUD } from './WorldHUD';
import { detectSafari } from './browser';
import { PhotoBoothModal } from './photo-booth/PhotoBoothModal';
import { PhotoAlbumModal } from './photo-booth/PhotoAlbumModal';
import { FishingPanel } from './fishing/FishingPanel';
import { FishingBook } from './fishing/FishingBook';
import { MultiplayerSync } from './components/MultiplayerSync';
import {
  loadGuestConfirmationLocal,
  recordFirstOpenedLocal,
  resolveGuestInvite,
} from './guest-invite';
import { WORLD_ROOMS, type WorldRoomId, type WorldTheme } from './palette';

const WorldScene = dynamic(() => import('./WorldScene').then((m) => m.WorldScene), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-center">
      <p className="font-serif text-2xl font-semibold">Ferry &amp; Nurul</p>
      <p className="text-xs tracking-[0.2em] uppercase opacity-70">
        Menyiapkan Diorama Pelataran Pambagya...
      </p>
    </div>
  ),
});

// The 2D invitation is only downloaded when the guest switches to it
const Experience2D = dynamic(() => import('@/features/invitation-2d/Experience2D'), {
  ssr: false,
  loading: () => null,
});

type PreviewView = '3d' | '2d';

/** Reads `?view=2d` (also accepts `?mode=2d`) so a shared link can open the 2D version directly */
function initialViewFromUrl(): PreviewView {
  if (typeof window === 'undefined') return '3d';
  const p = new URLSearchParams(window.location.search);
  return (p.get('view') ?? p.get('mode'))?.toLowerCase() === '2d' ? '2d' : '3d';
}

interface BoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[WorldPreview WebGL error]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-[100svh] w-full flex-col items-center justify-center gap-3 bg-[#F5E7D3] px-6 text-center text-[#3E281C]">
          <h1 className="font-serif text-3xl font-semibold">Pratinjau 3D Tidak Tersedia</h1>
          <p className="max-w-sm text-xs leading-relaxed opacity-80">
            Perangkat atau browser Anda tidak mendukung akselerasi WebGL yang dibutuhkan untuk merender
            diorama interaktif Pelataran Pambagya.
          </p>
          <Link
            href="/?view=2d"
            className="mt-2 rounded-full bg-[#7E573B] px-5 py-2 text-xs font-semibold text-[#FAF2E6]"
          >
            Buka Undangan 2D
          </Link>
        </div>
      );
    }
    return this.props.children;
  }
}

function hasWebGLSupport(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export interface WorldPreviewClientProps {
  guestName: string;
  guestCode?: string;
  maxParam?: string;
  /** Wedding content for the 2D invitation view */
  content: WeddingContent;
}

export function WorldPreviewClient({
  guestName,
  guestCode,
  maxParam,
  content,
}: WorldPreviewClientProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const theme = useWorldStore((s) => s.theme);
  const resolvedName = useWorldStore((s) => s.guestInvite?.displayName ?? guestName);
  const [webglOk, setWebglOk] = useState(true);
  const [view, setView] = useState<PreviewView>('3d');
  const [isMobile, setIsMobile] = useState(false);
  const { setTheme: setWeddingTheme, theme: weddingTheme } = useWeddingTheme();

  const switchView = useCallback(
    (next: PreviewView) => {
      // Carry the Siang/Malam mood across both versions
      if (next === '2d') {
        setWeddingTheme(useWorldStore.getState().theme === 'night' ? 'malam' : 'siang');
      } else {
        useWorldStore.getState().setTheme(weddingTheme === 'malam' ? 'night' : 'day');
      }
      setView(next);
      const url = new URL(window.location.href);
      url.searchParams.delete('mode');
      if (next === '2d') url.searchParams.set('view', '2d');
      else url.searchParams.delete('view');
      window.history.replaceState(null, '', url);
    },
    [setWeddingTheme, weddingTheme],
  );

  useEffect(() => {
    setIsMobile(window.matchMedia('(max-width: 767px)').matches);
    if (initialViewFromUrl() === '2d') switchView('2d');
    // Only on first mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setWebglOk(hasWebGLSupport());

    // Initial theme from query param (?theme=day|night|siang|malam) or device prefers-color-scheme
    const params = new URLSearchParams(window.location.search);
    const qTheme = params.get('theme')?.toLowerCase();
    let initial: WorldTheme;
    if (qTheme === 'night' || qTheme === 'malam') {
      initial = 'night';
    } else if (qTheme === 'day' || qTheme === 'siang') {
      initial = 'day';
    } else {
      initial = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day';
    }

    const isTouch =
      window.matchMedia('(pointer: coarse)').matches ||
      'ontouchstart' in window ||
      window.innerWidth < 768;

    const store = useWorldStore.getState();
    store.setTheme(initial);
    store.setIsTouchDevice(isTouch);
    // Restore the guest's own quality choice; otherwise adaptive default for small screens
    const savedOutfit = loadOutfitPreference();
    if (savedOutfit) store.setOutfit(savedOutfit);
    const savedCompanionOutfit = loadCompanionOutfitPreference();
    if (savedCompanionOutfit) store.setCompanionOutfit(savedCompanionOutfit);

    const savedQuality = loadQualityPreference();
    if (savedQuality) {
      store.setQuality(savedQuality, { manual: true });
    } else if (window.innerWidth < 640 || detectSafari()) {
      // Small screens and Safari (WebGL on Metal is much slower with heavy post-processing)
      // start on "Sedang"; the guest can still pick "Tinggi" in the quality menu.
      store.setQuality('medium');
    }

    // Resolve personalized guest invite (?g=raka-pasangan or ?to=Raka+%26+Pasangan&max=2)
    const invite = resolveGuestInvite({
      guestCode: params.get('g') ?? guestCode,
      toName: params.get('to') ?? guestName,
      maxParam: params.get('max') ?? maxParam,
    });
    store.setGuestInvite(invite);
    recordFirstOpenedLocal(invite.code);
    const savedConfirm = loadGuestConfirmationLocal(invite.code);
    store.setGuestConfirmation(savedConfirm);

    // Show welcome RSVP card once on personalized links when guest hasn't confirmed yet
    const hasPersonalParam = Boolean(params.get('g') || params.get('to'));
    if (hasPersonalParam && !savedConfirm) {
      window.setTimeout(() => {
        useWorldStore.getState().setConfirmModalOpen(true);
      }, 950);
    }

    // Optional preview helpers: ?simPlayers=15 (test full-server popup) & ?simLag=1 (test LagSuggestionCard)
    const simPlayersRaw = Number(params.get('simPlayers'));
    if (Number.isFinite(simPlayersRaw) && simPlayersRaw > 0) {
      store.setSimulatedPlayers(Math.min(30, Math.floor(simPlayersRaw)));
    }
    if (params.get('simLag') === '1') {
      window.setTimeout(() => {
        useWorldStore.getState().reportSevereLag(15);
      }, 700);
    }

    resetWorldRuntime(initial);

    // Optional direct deep-link query ?room=galeri-tresna | pendopo-agung | taman-rembug
    const qRoom = params.get('room') as WorldRoomId | null;
    const matchedRoom = WORLD_ROOMS.find((r) => r.id === qRoom);
    if (matchedRoom && matchedRoom.id !== 'pelataran-pambagya') {
      worldRuntime.playerX = matchedRoom.defaultSpawn.x;
      worldRuntime.playerZ = matchedRoom.defaultSpawn.z;
      worldRuntime.playerYaw = matchedRoom.defaultSpawn.yaw;
      worldRuntime.companionX = matchedRoom.defaultSpawn.x + 0.65;
      worldRuntime.companionZ = matchedRoom.defaultSpawn.z + 0.65;
      useWorldStore.setState({ currentRoom: matchedRoom.id });
      store.requestCameraReset();
    }

    const onResize = () => {
      const touchNow =
        window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
      useWorldStore.getState().setIsTouchDevice(touchNow);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [guestCode, guestName, maxParam]);

  if (view === '2d') {
    return (
      <Experience2D
        content={content}
        guestName={resolvedName}
        framed={!isMobile}
        onSwitchTo3D={webglOk ? () => switchView('3d') : undefined}
        switchTo3DLabel="Kembali ke Dunia 3D"
      />
    );
  }

  if (!webglOk) {
    return (
      <div className="flex h-[100svh] w-full flex-col items-center justify-center gap-3 bg-[#F5E7D3] px-6 text-center text-[#3E281C]">
        <h1 className="font-serif text-3xl font-semibold">WebGL Tidak Aktif</h1>
        <p className="max-w-sm text-xs leading-relaxed opacity-80">
          Aktifkan WebGL di browser Anda untuk menjelajahi dunia 3D Pelataran Pambagya.
        </p>
        <Link
          href="/?view=2d"
          className="mt-2 rounded-full bg-[#7E573B] px-5 py-2 text-xs font-semibold text-[#FAF2E6]"
        >
          Buka Undangan 2D
        </Link>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative h-[100svh] w-full overflow-hidden transition-colors duration-700"
      style={{
        background: theme === 'night' ? '#0D1529' : '#C8DFEC',
        color: theme === 'night' ? '#F6EAD5' : '#3E281C',
      }}
    >
      <MultiplayerSync />
      <WebGLErrorBoundary>
        <WorldScene />
      </WebGLErrorBoundary>
      <WorldHUD
        guestName={resolvedName}
        containerRef={containerRef}
        onSwitchTo2D={() => switchView('2d')}
      />
      <PhotoBoothModal content={content} guestName={resolvedName} />
      <PhotoAlbumModal />
      <FishingPanel guestName={resolvedName} />
      <FishingBook />
    </div>
  );
}
