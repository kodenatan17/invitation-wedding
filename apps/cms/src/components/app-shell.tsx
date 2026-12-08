'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileSpreadsheet,
  FolderHeart,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  MessageSquareText,
  Shield,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import type { UserProfile } from '@repo/types';
import { OWNER_GROUP_SHORT_LABELS, ROLE_LABELS } from '@repo/utils';
import { signOutAction } from '@/actions/auth';
import { cn } from '@/lib/utils';
import { ThemeToggle } from './theme-toggle';
import { RoleBadge } from './cms-badges';
import { Button } from './ui/button';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  superAdminOnly?: boolean;
}

const PRIMARY_NAV: NavItem[] = [
  { href: '/', label: 'Ringkasan', icon: LayoutDashboard },
  { href: '/guests', label: 'Daftar Tamu', icon: Users },
  { href: '/import-export', label: 'Impor & Ekspor', icon: FileSpreadsheet },
  { href: '/invitations', label: 'Tautan Undangan', icon: Link2 },
  { href: '/whatsapp', label: 'WhatsApp (wa.me)', icon: MessageSquareText },
];

const SECONDARY_NAV: NavItem[] = [
  { href: '/categories', label: 'Kategori Hubungan', icon: FolderHeart },
  { href: '/activity', label: 'Log Aktivitas', icon: Activity },
  { href: '/users', label: 'Pengguna & Peran', icon: Shield, superAdminOnly: true },
  { href: '/receptionist', label: 'Mode Resepsionis', icon: Smartphone },
];

const UPCOMING_ITEMS = [
  'Pelacakan Buka Undangan',
  'RSVP & Ucapan Tamu',
  'QR Guest Pass & Scanner',
  'Kehadiran Realtime',
  'Pelacakan Suvenir',
  'Analitik 3D World',
];

export function AppShell({
  profile,
  weddingAppUrl,
  children,
}: {
  profile: UserProfile;
  weddingAppUrl: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/' || pathname === '';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const handleSignOut = () => {
    startTransition(async () => {
      await signOutAction();
    });
  };

  const renderNavSection = (items: NavItem[], title: string, isMobile = false) => {
    const visible = items.filter((item) => !item.superAdminOnly || profile.role === 'SUPER_ADMIN');
    return (
      <div className="space-y-1">
        {!collapsed || isMobile ? (
          <p className="px-3 pb-1 text-[10px] font-semibold tracking-[0.14em] text-ink-muted uppercase">
            {title}
          </p>
        ) : (
          <div className="mx-3 my-2 h-px bg-line" />
        )}
        {visible.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => isMobile && setMobileOpen(false)}
              title={collapsed && !isMobile ? item.label : undefined}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors',
                active
                  ? 'bg-gold-soft text-gold shadow-2xs ring-1 ring-inset ring-gold/25'
                  : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink',
                collapsed && !isMobile && 'justify-center px-0',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed || isMobile ? <span className="truncate">{item.label}</span> : null}
            </Link>
          );
        })}
      </div>
    );
  };

  const scopeSummary =
    profile.role === 'SUPER_ADMIN'
      ? 'Semua Grup'
      : profile.assignedOwnerGroups.map((g) => OWNER_GROUP_SHORT_LABELS[g]).join(', ') ||
        'Belum ditugaskan';

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-200 lg:flex',
          collapsed ? 'w-[72px]' : 'w-[258px]',
        )}
      >
        <div
          className={cn(
            'flex h-16 items-center border-b border-line px-4',
            collapsed ? 'justify-center' : 'justify-between',
          )}
        >
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-gold/40 bg-gold-soft font-serif text-base font-bold text-gold">
              FN
            </div>
            {!collapsed ? (
              <div className="min-w-0">
                <p className="truncate font-serif text-lg leading-tight font-semibold text-ink">
                  Ferry &amp; Nurul
                </p>
                <p className="truncate text-[10px] tracking-[0.16em] text-ink-muted uppercase">
                  Wedding CMS
                </p>
              </div>
            ) : null}
          </Link>
          {!collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-subtle hover:text-ink cursor-pointer"
              aria-label="Ciutkan sidebar"
              title="Ciutkan sidebar"
              data-testid="sidebar-collapse-btn"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4" aria-label="Navigasi CMS">
          {renderNavSection(PRIMARY_NAV, 'Utama')}
          {renderNavSection(SECONDARY_NAV, 'Administrasi')}

          {!collapsed ? (
            <div className="rounded-xl border border-dashed border-line-strong bg-surface-subtle/45 p-3">
              <p className="text-[10px] font-semibold tracking-[0.14em] text-ink-muted uppercase">
                Tahap Berikutnya
              </p>
              <ul className="mt-2 space-y-1">
                {UPCOMING_ITEMS.map((label) => (
                  <li key={label} className="flex items-center gap-1.5 text-[11px] text-ink-muted">
                    <span className="h-1 w-1 rounded-full bg-border-strong" />
                    <span className="truncate">{label}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </nav>

        <div className="border-t border-line p-3 space-y-2">
          {collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="flex w-full items-center justify-center rounded-lg p-2 text-ink-muted hover:bg-surface-subtle hover:text-ink cursor-pointer"
              aria-label="Lebarkan sidebar"
              title="Lebarkan sidebar"
              data-testid="sidebar-expand-btn"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <div className="rounded-xl bg-surface-subtle/70 p-2.5">
              <p className="truncate text-xs font-semibold text-ink">{profile.fullName}</p>
              <p className="truncate text-[11px] text-ink-muted">{profile.email}</p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <RoleBadge role={profile.role} />
              </div>
              <p className="mt-1.5 truncate text-[10px] text-ink-muted">Cakupan: {scopeSummary}</p>
            </div>
          )}

          <Button
            variant="ghost"
            size={collapsed ? 'icon' : 'sm'}
            className={cn('w-full text-ink-secondary hover:text-danger', !collapsed && 'justify-start')}
            onClick={handleSignOut}
            disabled={isPending}
            title="Keluar"
          >
            <LogOut className="h-4 w-4" />
            {!collapsed ? <span>{isPending ? 'Keluar…' : 'Keluar'}</span> : null}
          </Button>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-line bg-surface shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-line px-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-gold/40 bg-gold-soft font-serif text-sm font-bold text-gold">
                  FN
                </div>
                <div>
                  <p className="font-serif text-base font-semibold text-ink">Ferry &amp; Nurul</p>
                  <p className="text-[10px] tracking-widest text-ink-muted uppercase">
                    {ROLE_LABELS[profile.role]}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-subtle cursor-pointer"
                aria-label="Tutup menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
              {renderNavSection(PRIMARY_NAV, 'Utama', true)}
              {renderNavSection(SECONDARY_NAV, 'Administrasi', true)}
            </nav>
            <div className="border-t border-line p-3">
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start text-danger"
                onClick={handleSignOut}
                disabled={isPending}
              >
                <LogOut className="h-4 w-4" />
                Keluar ({profile.email})
              </Button>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-ink-secondary hover:bg-surface-subtle lg:hidden cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden items-center gap-2 sm:flex">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-sage-border bg-sage-soft px-2.5 py-0.5 text-[11px] font-medium text-sage">
                <span className="h-1.5 w-1.5 rounded-full bg-sage" />
                Pengembangan Lokal
              </span>
              <span className="text-xs text-ink-muted truncate max-w-[260px]">
                Cakupan: <strong className="font-medium text-ink">{scopeSummary}</strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={weddingAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1.5 rounded-lg border border-line bg-surface-subtle/70 px-3 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:border-gold hover:text-ink sm:inline-flex"
            >
              Lihat Undangan
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1440px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
