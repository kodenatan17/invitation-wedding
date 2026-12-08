import type {
  ActivityLog,
  CategoryColorToken,
  CmsGuest,
  CmsRole,
  DashboardSummary,
  DistributionChannel,
  DistributionLog,
  DistributionStatus,
  DuplicateStrategy,
  EventSessionAccess,
  GuestCategory,
  GuestInvitation,
  GuestOwnerGroup,
  GuestStatus,
  ImportBatch,
  InvitationTier,
  WaMeDailyProgress,
  WhatsappTemplate,
  WhatsappTone,
} from '@repo/types';
import { createSupabaseServer } from './supabase/server';
import { getWeddingSlug } from './utils';

/**
 * Strips characters that could break or inject PostgREST `.or()` filter syntax.
 */
export function sanitizePostgrestTerm(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .replace(/[\u0000-\u001F\u007F,()'"\\%_*]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

interface RawCategory {
  id: string;
  wedding_slug: string;
  code: string;
  name: string;
  description: string | null;
  color_token: CategoryColorToken;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface RawInvitation {
  id: string;
  guest_id: string;
  token: string;
  token_version: number;
  generated_at: string;
  rotated_at: string | null;
  revoked_at: string | null;
}

interface RawGuestRow {
  id: string;
  wedding_slug: string;
  name: string;
  salutation: string | null;
  display_name: string;
  slug: string;
  group_label: string | null;
  owner_group: GuestOwnerGroup;
  category_id: string | null;
  tier: InvitationTier;
  session_access: EventSessionAccess;
  max_guests: number;
  phone: string | null;
  phone_normalized: string | null;
  phone_masked: string | null;
  city: string | null;
  companion_label: string | null;
  tags: string[] | null;
  status: GuestStatus;
  private_notes: string | null;
  seat_table_label: string | null;
  souvenir_quota: number;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  category?:
    | { id: string; name: string; color_token: CategoryColorToken }
    | Array<{ id: string; name: string; color_token: CategoryColorToken }>
    | null;
  invitation?: RawInvitation | RawInvitation[] | null;
}

export function mapRawGuest(row: RawGuestRow): CmsGuest {
  const cat = Array.isArray(row.category) ? (row.category[0] ?? null) : (row.category ?? null);
  const invRaw = Array.isArray(row.invitation)
    ? (row.invitation[0] ?? null)
    : (row.invitation ?? null);
  const invitation: GuestInvitation | null = invRaw
    ? {
        id: invRaw.id,
        guestId: invRaw.guest_id,
        token: invRaw.token,
        tokenVersion: invRaw.token_version,
        generatedAt: invRaw.generated_at,
        rotatedAt: invRaw.rotated_at,
        revokedAt: invRaw.revoked_at,
      }
    : null;

  return {
    id: row.id,
    weddingSlug: row.wedding_slug,
    name: row.name,
    salutation: row.salutation,
    displayName: row.display_name,
    slug: row.slug,
    groupLabel: row.group_label,
    ownerGroup: row.owner_group,
    categoryId: row.category_id,
    categoryName: cat?.name ?? null,
    categoryColor: cat?.color_token ?? null,
    tier: row.tier,
    sessionAccess: row.session_access,
    maxGuests: row.max_guests,
    phone: row.phone,
    phoneNormalized: row.phone_normalized,
    phoneMasked: row.phone_masked,
    city: row.city,
    companionLabel: row.companion_label,
    tags: row.tags ?? [],
    status: row.status,
    privateNotes: row.private_notes,
    seatTableLabel: row.seat_table_label,
    souvenirQuota: row.souvenir_quota,
    archivedAt: row.archived_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    invitation,
  };
}

export async function fetchDashboardSummary(): Promise<DashboardSummary> {
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc('get_dashboard_summary', {
    p_wedding_slug: getWeddingSlug(),
  });
  if (error || !data) {
    throw new Error(`Gagal memuat ringkasan dashboard: ${error?.message ?? 'Data kosong'}`);
  }
  return data as DashboardSummary;
}

export async function fetchGuestCategories(includeInactive = false): Promise<GuestCategory[]> {
  const supabase = await createSupabaseServer();
  let q = supabase
    .from('guest_categories')
    .select('*')
    .eq('wedding_slug', getWeddingSlug())
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });

  if (!includeInactive) {
    q = q.eq('is_active', true);
  }

  const { data, error } = await q.returns<RawCategory[]>();
  if (error) {
    throw new Error(`Gagal memuat kategori tamu: ${error.message}`);
  }
  return (data ?? []).map((r) => ({
    id: r.id,
    weddingSlug: r.wedding_slug,
    code: r.code,
    name: r.name,
    description: r.description,
    colorToken: r.color_token,
    sortOrder: r.sort_order,
    isActive: r.is_active,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export interface GuestListParams {
  search?: string;
  ownerGroup?: GuestOwnerGroup | '';
  categoryId?: string;
  status?: GuestStatus | '';
  tier?: InvitationTier | '';
  session?: EventSessionAccess | '';
  archived?: boolean;
  hasToken?: 'yes' | 'no' | '';
  unsentOnly?: boolean;
  hasPhoneOnly?: boolean;
  sortBy?: 'created_at' | 'display_name' | 'max_guests' | 'owner_group' | 'status' | 'tier';
  sortDir?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface GuestListResponse {
  items: CmsGuest[];
  totalInvitations: number;
  totalPax: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

const ALLOWED_SORT_COLS = new Set([
  'created_at',
  'display_name',
  'max_guests',
  'owner_group',
  'status',
  'tier',
]);

export async function fetchGuestsPage(params: GuestListParams): Promise<GuestListResponse> {
  const supabase = await createSupabaseServer();
  const weddingSlug = getWeddingSlug();
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.max(10, Math.min(100, Math.floor(params.pageSize ?? 25)));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const cleanSearch = sanitizePostgrestTerm(params.search);
  const digits = (params.search ?? '').replace(/[^0-9]/g, '');
  const sortBy = params.sortBy && ALLOWED_SORT_COLS.has(params.sortBy) ? params.sortBy : 'created_at';
  const ascending = params.sortDir === 'asc';
  const archived = Boolean(params.archived);
  const hasToken = params.hasToken === 'yes' || params.hasToken === 'no' ? params.hasToken : null;

  const invJoin =
    hasToken === 'yes'
      ? 'invitation:guest_invitations!inner(id, guest_id, token, token_version, generated_at, rotated_at, revoked_at)'
      : 'invitation:guest_invitations(id, guest_id, token, token_version, generated_at, rotated_at, revoked_at)';

  const useExactCount = Boolean(params.unsentOnly || params.hasPhoneOnly);

  let query = supabase
    .from('guests')
    .select(
      `id, wedding_slug, name, salutation, display_name, slug, group_label, owner_group, category_id, tier, session_access, max_guests, phone, phone_normalized, phone_masked, city, companion_label, tags, status, private_notes, seat_table_label, souvenir_quota, archived_at, created_at, updated_at, category:guest_categories(id, name, color_token), ${invJoin}`,
      useExactCount ? { count: 'exact' } : undefined,
    )
    .eq('wedding_slug', weddingSlug);

  if (archived) {
    query = query.not('archived_at', 'is', null);
  } else {
    query = query.is('archived_at', null);
  }

  if (params.ownerGroup) query = query.eq('owner_group', params.ownerGroup);
  if (params.categoryId) query = query.eq('category_id', params.categoryId);
  if (params.unsentOnly && !archived) {
    query = query.in('status', ['DRAFT', 'READY']);
  } else if (params.status && !archived) {
    query = query.eq('status', params.status);
  }
  if (params.hasPhoneOnly) query = query.not('phone_normalized', 'is', null);
  if (params.tier) query = query.eq('tier', params.tier);
  if (params.session) query = query.eq('session_access', params.session);

  if (hasToken === 'yes') {
    query = query.is('invitation.revoked_at', null);
  } else if (hasToken === 'no') {
    query = query.is('invitation', null);
  }

  if (cleanSearch) {
    const clauses = [
      `display_name.ilike.%${cleanSearch}%`,
      `name.ilike.%${cleanSearch}%`,
      `city.ilike.%${cleanSearch}%`,
      `group_label.ilike.%${cleanSearch}%`,
    ];
    if (digits.length >= 4) {
      clauses.push(`phone_normalized.ilike.%${digits}%`);
    }
    query = query.or(clauses.join(','));
  }

  query = query.order(sortBy, { ascending }).order('id', { ascending: true }).range(from, to);

  const totalsPromise = supabase.rpc('get_filtered_guest_totals', {
    p_wedding_slug: weddingSlug,
    p_search: cleanSearch || null,
    p_owner_group: params.ownerGroup || null,
    p_category_id: params.categoryId || null,
    p_status: params.status && !archived ? params.status : null,
    p_tier: params.tier || null,
    p_session: params.session || null,
    p_archived: archived,
    p_has_token: hasToken,
  });

  const [listRes, totalsRes] = await Promise.all([query, totalsPromise]);

  if (listRes.error) {
    throw new Error(`Gagal memuat daftar tamu: ${listRes.error.message}`);
  }

  const totalsRow = Array.isArray(totalsRes.data)
    ? (totalsRes.data[0] as { total_invitations: number; total_pax: number } | undefined)
    : undefined;

  const items = ((listRes.data ?? []) as unknown as RawGuestRow[]).map(mapRawGuest);
  const totalInvitations = useExactCount
    ? Number(listRes.count ?? items.length)
    : Number(totalsRow?.total_invitations ?? 0);
  const totalPax = useExactCount
    ? items.reduce((sum, item) => sum + item.maxGuests, 0)
    : Number(totalsRow?.total_pax ?? 0);
  const totalPages = Math.max(1, Math.ceil(totalInvitations / pageSize));

  return {
    items,
    totalInvitations,
    totalPax,
    page,
    pageSize,
    totalPages,
  };
}

export async function fetchWhatsappTemplates(): Promise<WhatsappTemplate[]> {
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase
    .from('whatsapp_templates')
    .select('*')
    .eq('wedding_slug', getWeddingSlug())
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Gagal memuat template WhatsApp: ${error.message}`);
  }

  return (data ?? []).map((r) => ({
    id: r.id as string,
    weddingSlug: r.wedding_slug as string,
    name: r.name as string,
    ownerGroup: (r.owner_group as GuestOwnerGroup | null) ?? null,
    categoryId: (r.category_id as string | null) ?? null,
    tone: r.tone as WhatsappTone,
    body: r.body as string,
    isDefault: Boolean(r.is_default),
    isActive: Boolean(r.is_active),
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string,
  }));
}

export async function fetchDistributionLogs(limit = 50, page = 1): Promise<{
  items: DistributionLog[];
  total: number;
}> {
  const supabase = await createSupabaseServer();
  const from = (Math.max(1, page) - 1) * limit;
  const to = from + limit - 1;

  const { data, count, error } = await supabase
    .from('distribution_logs')
    .select(
      'id, wedding_slug, guest_id, owner_group, template_id, template_name, channel, status, recipient_phone_masked, rendered_message_preview, sender_label, is_simulated, batch_id, actor_id, created_at, guest:guests(display_name)',
      { count: 'exact' },
    )
    .eq('wedding_slug', getWeddingSlug())
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) {
    throw new Error(`Gagal memuat riwayat distribusi: ${error.message}`);
  }

  const items: DistributionLog[] = (data ?? []).map((r) => {
    const guestObj = Array.isArray(r.guest) ? r.guest[0] : r.guest;
    return {
      id: r.id as string,
      weddingSlug: r.wedding_slug as string,
      guestId: r.guest_id as string,
      guestDisplayName: (guestObj as { display_name?: string } | null)?.display_name ?? null,
      ownerGroup: r.owner_group as GuestOwnerGroup,
      templateId: (r.template_id as string | null) ?? null,
      templateName: (r.template_name as string | null) ?? null,
      channel: r.channel as DistributionChannel,
      status: r.status as DistributionStatus,
      recipientPhoneMasked: (r.recipient_phone_masked as string | null) ?? null,
      renderedMessagePreview: r.rendered_message_preview as string,
      senderLabel: (r.sender_label as string | null) ?? null,
      isSimulated: Boolean(r.is_simulated),
      batchId: (r.batch_id as string | null) ?? null,
      actorId: (r.actor_id as string | null) ?? null,
      createdAt: r.created_at as string,
    };
  });

  return { items, total: count ?? 0 };
}

export async function fetchWaMeDailyProgress(): Promise<WaMeDailyProgress> {
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc('get_wa_me_daily_progress', {
    p_wedding_slug: getWeddingSlug(),
  });
  if (error || !data) {
    return {
      sent_today_total: 0,
      sent_today_mine: 0,
      opened_today_mine: 0,
      remaining_with_phone: 0,
      remaining_pax: 0,
      by_owner_group: [],
    };
  }
  return data as WaMeDailyProgress;
}

export async function fetchImportBatches(limit = 20): Promise<ImportBatch[]> {
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase
    .from('import_batches')
    .select('*')
    .eq('wedding_slug', getWeddingSlug())
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Gagal memuat riwayat impor: ${error.message}`);
  }

  return (data ?? []).map((r) => ({
    id: r.id as string,
    weddingSlug: r.wedding_slug as string,
    fileName: r.file_name as string,
    fileType: r.file_type as 'csv' | 'xlsx',
    duplicateStrategy: r.duplicate_strategy as DuplicateStrategy,
    totalRows: Number(r.total_rows ?? 0),
    insertedRows: Number(r.inserted_rows ?? 0),
    updatedRows: Number(r.updated_rows ?? 0),
    skippedDuplicateRows: Number(r.skipped_duplicate_rows ?? 0),
    errorRows: Number(r.error_rows ?? 0),
    summary: (r.summary as Record<string, unknown>) ?? {},
    actorId: (r.actor_id as string | null) ?? null,
    createdAt: r.created_at as string,
  }));
}

export async function fetchActivityLogs(params: {
  action?: string;
  ownerGroup?: GuestOwnerGroup | '';
  page?: number;
  pageSize?: number;
}): Promise<{ items: ActivityLog[]; total: number }> {
  const supabase = await createSupabaseServer();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.max(10, Math.min(100, params.pageSize ?? 25));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let q = supabase
    .from('activity_logs')
    .select('*', { count: 'exact' })
    .eq('wedding_slug', getWeddingSlug())
    .order('created_at', { ascending: false });

  if (params.action) {
    q = q.ilike('action', `${sanitizePostgrestTerm(params.action)}%`);
  }
  if (params.ownerGroup) {
    q = q.eq('owner_group', params.ownerGroup);
  }

  const { data, count, error } = await q.range(from, to);
  if (error) {
    throw new Error(`Gagal memuat log aktivitas: ${error.message}`);
  }

  const items: ActivityLog[] = (data ?? []).map((r) => ({
    id: r.id as string,
    weddingSlug: r.wedding_slug as string,
    actorId: (r.actor_id as string | null) ?? null,
    actorEmail: (r.actor_email as string | null) ?? null,
    actorRole: (r.actor_role as CmsRole | null) ?? null,
    action: r.action as string,
    entityType: r.entity_type as string,
    entityId: (r.entity_id as string | null) ?? null,
    ownerGroup: (r.owner_group as GuestOwnerGroup | null) ?? null,
    summary: r.summary as string,
    metadata: (r.metadata as Record<string, unknown>) ?? {},
    createdAt: r.created_at as string,
  }));

  return { items, total: count ?? 0 };
}
