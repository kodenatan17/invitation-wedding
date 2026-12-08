export type CmsRole = 'SUPER_ADMIN' | 'GUEST_MANAGER' | 'RECEPTIONIST';

export type GuestOwnerGroup = 'CPP' | 'CPW' | 'ORANG_TUA_CPP' | 'ORANG_TUA_CPW';

export type GuestStatus = 'DRAFT' | 'READY' | 'SENT_WA_ME' | 'SENT_SIMULATED' | 'ARCHIVED';

export type EventSessionAccess = 'AKAD' | 'RESEPSI' | 'BOTH';

export type InvitationTier = 'REGULAR' | 'VIP' | 'VVIP' | 'FAMILY';

export type DistributionStatus =
  | 'SIMULATED_QUEUED'
  | 'SIMULATED_SENT'
  | 'SIMULATED_FAILED'
  | 'COPIED'
  | 'WA_ME_OPENED'
  | 'WA_ME_CONFIRMED';

export type DistributionChannel =
  | 'whatsapp_simulation'
  | 'copy_message'
  | 'copy_link'
  | 'wa_me_opened'
  | 'wa_me_manual';

export type WhatsappTone = 'formal' | 'semi_formal' | 'akrab' | 'islami';

export type DuplicateStrategy = 'skip' | 'update' | 'keep_name_dup';

export type CategoryColorToken =
  | 'gold'
  | 'sage'
  | 'navy'
  | 'rose'
  | 'amber'
  | 'slate'
  | 'plum'
  | 'teal';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  role: CmsRole;
  isActive: boolean;
  assignedOwnerGroups: GuestOwnerGroup[];
  createdAt: string;
  updatedAt: string;
}

export interface GuestCategory {
  id: string;
  weddingSlug: string;
  code: string;
  name: string;
  description: string | null;
  colorToken: CategoryColorToken;
  sortOrder: number;
  isActive: boolean;
  guestCount?: number;
  paxCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface GuestInvitation {
  id: string;
  guestId: string;
  token: string;
  tokenVersion: number;
  generatedAt: string;
  rotatedAt: string | null;
  revokedAt: string | null;
}

export interface CmsGuest {
  id: string;
  weddingSlug: string;
  name: string;
  salutation: string | null;
  displayName: string;
  slug: string;
  groupLabel: string | null;
  ownerGroup: GuestOwnerGroup;
  categoryId: string | null;
  categoryName: string | null;
  categoryColor: CategoryColorToken | null;
  tier: InvitationTier;
  sessionAccess: EventSessionAccess;
  /** Invited pax quota for this invitation (1..10) */
  maxGuests: number;
  phone: string | null;
  phoneNormalized: string | null;
  phoneMasked: string | null;
  city: string | null;
  companionLabel: string | null;
  tags: string[];
  status: GuestStatus;
  privateNotes: string | null;
  seatTableLabel: string | null;
  souvenirQuota: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  invitation: GuestInvitation | null;
}

export interface ReceptionistGuestItem {
  id: string;
  salutation: string | null;
  displayName: string;
  companionLabel: string | null;
  ownerGroup: GuestOwnerGroup;
  categoryName: string | null;
  categoryColor: CategoryColorToken | null;
  tier: InvitationTier;
  sessionAccess: EventSessionAccess;
  maxGuests: number;
  city: string | null;
  status: GuestStatus;
  seatTableLabel: string | null;
}

export interface ResolvedInvitation {
  weddingSlug: string;
  slug: string;
  salutation: string | null;
  displayName: string;
  companionLabel: string | null;
  maxGuests: number;
  sessionAccess: EventSessionAccess;
  tier: InvitationTier;
}

export interface WhatsappTemplate {
  id: string;
  weddingSlug: string;
  name: string;
  ownerGroup: GuestOwnerGroup | null;
  categoryId: string | null;
  tone: WhatsappTone;
  body: string;
  isDefault: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DistributionLog {
  id: string;
  weddingSlug: string;
  guestId: string;
  guestDisplayName: string | null;
  ownerGroup: GuestOwnerGroup;
  templateId: string | null;
  templateName: string | null;
  channel: DistributionChannel;
  status: DistributionStatus;
  recipientPhoneMasked: string | null;
  renderedMessagePreview: string;
  senderLabel?: string | null;
  isSimulated: boolean;
  batchId: string | null;
  actorId: string | null;
  actorEmail?: string | null;
  createdAt: string;
}

export interface ImportBatch {
  id: string;
  weddingSlug: string;
  fileName: string;
  fileType: 'csv' | 'xlsx';
  duplicateStrategy: DuplicateStrategy;
  totalRows: number;
  insertedRows: number;
  updatedRows: number;
  skippedDuplicateRows: number;
  errorRows: number;
  summary: Record<string, unknown>;
  actorId: string | null;
  actorEmail?: string | null;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  weddingSlug: string;
  actorId: string | null;
  actorEmail: string | null;
  actorRole: CmsRole | null;
  action: string;
  entityType: string;
  entityId: string | null;
  ownerGroup: GuestOwnerGroup | null;
  summary: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface DashboardSummary {
  role: CmsRole;
  assigned_owner_groups: GuestOwnerGroup[];
  totals: {
    active_invitations: number;
    active_pax: number;
    avg_pax: number;
    archived_invitations: number | null;
    archived_pax: number | null;
    draft_invitations: number;
    draft_pax: number;
    ready_invitations: number;
    ready_pax: number;
    sent_simulated_invitations: number;
    sent_simulated_pax: number;
    sent_wa_me_invitations: number;
    sent_wa_me_pax: number;
    with_token_count: number | null;
    without_token_count: number | null;
    with_phone_count: number | null;
  };
  by_owner_group: Array<{
    owner_group: GuestOwnerGroup;
    invitations: number;
    pax: number;
    draft: number;
    ready: number;
    sent_simulated: number;
    sent_wa_me: number;
  }>;
  by_category: Array<{
    category_id: string | null;
    code: string;
    name: string;
    color_token: CategoryColorToken;
    invitations: number;
    pax: number;
  }>;
  by_status: Array<{
    status: GuestStatus;
    invitations: number;
    pax: number;
  }>;
  by_session: Array<{
    session_access: EventSessionAccess;
    invitations: number;
    pax: number;
  }>;
  by_tier: Array<{
    tier: InvitationTier;
    invitations: number;
    pax: number;
  }>;
  total_simulated_sends: number | null;
  total_wa_me_sends?: number | null;
  total_import_batches: number | null;
}

export interface WaMeDailyProgress {
  sent_today_total: number;
  sent_today_mine: number;
  opened_today_mine: number;
  remaining_with_phone: number;
  remaining_pax: number;
  by_owner_group: Array<{
    owner_group: GuestOwnerGroup;
    sent_today: number;
    remaining: number;
  }>;
}

export interface ImportPreviewRowError {
  rowNumber: number;
  field: string;
  message: string;
  rawDisplayName?: string;
  rawPhone?: string;
}

export interface ImportPreviewDuplicate {
  rowNumber: number;
  displayName: string;
  phoneMasked: string | null;
  matchSource: 'in_file' | 'database';
  matchType: 'phone' | 'display_name' | 'both';
  existingGuestId?: string;
  existingDisplayName?: string;
  firstRowNumber?: number;
}

export interface ImportPreviewResult {
  fileName: string;
  fileType: 'csv' | 'xlsx';
  totalRows: number;
  validRows: number;
  errorRows: number;
  duplicateInFileCount: number;
  duplicateInDbCount: number;
  totalPaxValid: number;
  unauthorizedGroupRows: number;
  sampleRows: Array<{
    rowNumber: number;
    salutation: string | null;
    name: string;
    displayName: string;
    ownerGroup: GuestOwnerGroup;
    categoryName: string | null;
    maxGuests: number;
    phoneMasked: string | null;
    sessionAccess: EventSessionAccess;
    tier: InvitationTier;
    city: string | null;
    duplicateStatus: 'unique' | 'in_file' | 'database';
  }>;
  errors: ImportPreviewRowError[];
  duplicates: ImportPreviewDuplicate[];
}
