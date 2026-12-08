import type {
  CategoryColorToken,
  CmsRole,
  EventSessionAccess,
  GuestOwnerGroup,
  GuestStatus,
  InvitationTier,
} from '@repo/types';
import {
  GUEST_STATUS_LABELS,
  OWNER_GROUP_LABELS,
  OWNER_GROUP_SHORT_LABELS,
  ROLE_LABELS,
  SESSION_ACCESS_LABELS,
  TIER_LABELS,
} from '@repo/utils';
import { Badge } from './ui/badge';

export function StatusBadge({ status }: { status: GuestStatus }) {
  switch (status) {
    case 'SENT_WA_ME':
      return <Badge variant="sage">{GUEST_STATUS_LABELS[status]}</Badge>;
    case 'SENT_SIMULATED':
      return <Badge variant="navy">{GUEST_STATUS_LABELS[status]}</Badge>;
    case 'READY':
      return <Badge variant="default">{GUEST_STATUS_LABELS[status]}</Badge>;
    case 'ARCHIVED':
      return <Badge variant="danger">{GUEST_STATUS_LABELS[status]}</Badge>;
    case 'DRAFT':
    default:
      return <Badge variant="neutral">{GUEST_STATUS_LABELS[status]}</Badge>;
  }
}

export function OwnerGroupBadge({
  group,
  short = false,
}: {
  group: GuestOwnerGroup;
  short?: boolean;
}) {
  const label = short ? OWNER_GROUP_SHORT_LABELS[group] : OWNER_GROUP_LABELS[group];
  switch (group) {
    case 'CPP':
      return <Badge variant="navy">{label}</Badge>;
    case 'CPW':
      return <Badge variant="plum">{label}</Badge>;
    case 'ORANG_TUA_CPP':
      return <Badge variant="sage">{label}</Badge>;
    case 'ORANG_TUA_CPW':
      return <Badge variant="default">{label}</Badge>;
  }
}

export function TierBadge({ tier }: { tier: InvitationTier }) {
  switch (tier) {
    case 'VVIP':
      return <Badge variant="default">VVIP</Badge>;
    case 'VIP':
      return <Badge variant="warning">VIP</Badge>;
    case 'FAMILY':
      return <Badge variant="sage">{TIER_LABELS[tier]}</Badge>;
    case 'REGULAR':
    default:
      return <Badge variant="outline">{TIER_LABELS[tier]}</Badge>;
  }
}

export function SessionBadge({ session }: { session: EventSessionAccess }) {
  return <Badge variant="neutral">{SESSION_ACCESS_LABELS[session]}</Badge>;
}

export function RoleBadge({ role }: { role: CmsRole }) {
  switch (role) {
    case 'SUPER_ADMIN':
      return <Badge variant="default">{ROLE_LABELS[role]}</Badge>;
    case 'GUEST_MANAGER':
      return <Badge variant="sage">{ROLE_LABELS[role]}</Badge>;
    case 'RECEPTIONIST':
    default:
      return <Badge variant="navy">{ROLE_LABELS[role]}</Badge>;
  }
}

const DOT_CLASS: Record<CategoryColorToken, string> = {
  gold: 'bg-[#B48D44]',
  sage: 'bg-[#4E6E5D]',
  navy: 'bg-[#3B5998]',
  rose: 'bg-[#B06C76]',
  amber: 'bg-[#C4823A]',
  slate: 'bg-[#64748B]',
  plum: 'bg-[#7A5980]',
  teal: 'bg-[#3D7A7E]',
};

export function CategoryPill({
  name,
  color,
}: {
  name: string | null | undefined;
  color: CategoryColorToken | null | undefined;
}) {
  if (!name) {
    return <span className="text-xs text-ink-muted">—</span>;
  }
  const dot = DOT_CLASS[color ?? 'slate'] ?? DOT_CLASS.slate;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-ink-secondary">
      <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden="true" />
      <span className="truncate max-w-[140px]">{name}</span>
    </span>
  );
}
