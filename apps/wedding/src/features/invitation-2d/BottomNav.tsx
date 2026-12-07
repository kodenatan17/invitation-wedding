'use client';

import {
  BookHeart,
  CalendarHeart,
  Gift,
  Heart,
  Home,
  Images,
  MapPin,
  MessageSquareHeart,
  Sparkles,
  Users,
} from 'lucide-react';
import { SCENES_2D, type Scene2DId } from './scenes/registry';

interface BottomNavProps {
  activeIndex: number;
  onSelect: (index: number) => void;
}

const NAV_ITEMS: Array<{
  sceneId: Scene2DId;
  targetIndex: number;
  matchIndices: number[];
  label: string;
  Icon: typeof Home;
}> = [
  { sceneId: 'cover', targetIndex: 0, matchIndices: [0], label: 'Cover', Icon: Home },
  { sceneId: 'quote', targetIndex: 1, matchIndices: [1], label: 'Doa', Icon: Sparkles },
  { sceneId: 'bride', targetIndex: 2, matchIndices: [2, 3], label: 'Mempelai', Icon: Users },
  { sceneId: 'story', targetIndex: 4, matchIndices: [4], label: 'Kisah', Icon: BookHeart },
  { sceneId: 'event', targetIndex: 5, matchIndices: [5], label: 'Acara', Icon: CalendarHeart },
  { sceneId: 'location', targetIndex: 6, matchIndices: [6], label: 'Lokasi', Icon: MapPin },
  { sceneId: 'gallery', targetIndex: 7, matchIndices: [7], label: 'Galeri', Icon: Images },
  { sceneId: 'rsvp', targetIndex: 8, matchIndices: [8], label: 'RSVP', Icon: MessageSquareHeart },
  { sceneId: 'gift', targetIndex: 9, matchIndices: [9], label: 'Hadiah', Icon: Gift },
  { sceneId: 'closing', targetIndex: 10, matchIndices: [10], label: 'Penutup', Icon: Heart },
];

export function BottomNav({ activeIndex, onSelect }: BottomNavProps) {
  const pct = (activeIndex / (SCENES_2D.length - 1)) * 100;

  return (
    <nav
      aria-label="Navigasi halaman undangan"
      className="pointer-events-auto absolute inset-x-0 bottom-0 z-30 flex flex-col items-center px-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))]"
    >
      <div className="wedding-glass relative flex w-full max-w-[404px] items-center justify-between gap-0.5 overflow-x-auto rounded-full px-1.5 py-1.5 shadow-xl no-scrollbar">
        {/* Progress hairline */}
        <div
          className="pointer-events-none absolute bottom-0 left-3 right-3 h-[2px] overflow-hidden rounded-full opacity-35"
          style={{ background: 'var(--border-ornament)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${pct}%`, background: 'var(--accent)' }}
          />
        </div>

        {NAV_ITEMS.map(({ sceneId, targetIndex, matchIndices, label, Icon }) => {
          const isActive = matchIndices.includes(activeIndex);
          return (
            <button
              key={sceneId}
              type="button"
              onClick={() => onSelect(targetIndex)}
              aria-label={`Pindah ke ${label}`}
              aria-current={isActive ? 'step' : undefined}
              className="flex min-w-[33px] flex-1 flex-col items-center justify-center rounded-full py-1 transition-all duration-200 active:scale-90"
              style={{
                background: isActive ? 'var(--accent)' : 'transparent',
                color: isActive ? 'var(--accent-contrast)' : 'var(--text-secondary)',
              }}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="mt-0.5 text-[8px] font-medium leading-none tracking-tight">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
