import { NextResponse, type NextRequest } from 'next/server';
import {
  buildPersonalizedInvitationUrl,
  GUEST_STATUS_LABELS,
  OWNER_GROUP_LABELS,
  serializeCsvRow,
  SESSION_ACCESS_LABELS,
  TIER_LABELS,
} from '@repo/utils';
import type {
  EventSessionAccess,
  GuestOwnerGroup,
  GuestStatus,
  InvitationTier,
} from '@repo/types';
import { requireApiRole } from '@/lib/auth';
import { sanitizePostgrestTerm } from '@/lib/queries';
import { buildStyledXlsxBuffer } from '@/lib/spreadsheet';
import { createSupabaseServer } from '@/lib/supabase/server';
import { getWeddingAppUrl, getWeddingSlug } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await requireApiRole(['SUPER_ADMIN', 'GUEST_MANAGER']);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const sp = request.nextUrl.searchParams;
  const format = sp.get('format') === 'csv' ? 'csv' : 'xlsx';
  const includePhone = sp.get('includePhone') === '1';
  const includeLinks = sp.get('includeLinks') === '1';
  const includeNotes = sp.get('includeNotes') === '1';
  const archived = sp.get('archived') === '1';
  const ownerGroup = sp.get('ownerGroup') ?? '';
  const categoryId = sp.get('categoryId') ?? '';
  const status = sp.get('status') ?? '';
  const tier = sp.get('tier') ?? '';
  const session = sp.get('session') ?? '';
  const cleanSearch = sanitizePostgrestTerm(sp.get('search'));

  const supabase = await createSupabaseServer();
  const weddingSlug = getWeddingSlug();
  const weddingAppUrl = getWeddingAppUrl();

  // Stream-paginate in chunks of 1,000 so exports support 5,000+ rows cleanly (PostgREST max_rows = 1000)
  const allRows: Array<Record<string, unknown>> = [];
  const PAGE_SIZE = 1000;
  for (let offset = 0; offset < 10000; offset += PAGE_SIZE) {
    let q = supabase
      .from('guests')
      .select(
        'salutation, name, display_name, owner_group, tier, session_access, max_guests, phone, phone_masked, city, companion_label, group_label, tags, status, private_notes, seat_table_label, archived_at, created_at, category:guest_categories(name), invitation:guest_invitations(token, revoked_at)',
      )
      .eq('wedding_slug', weddingSlug)
      .order('owner_group', { ascending: true })
      .order('display_name', { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);

    if (archived) {
      q = q.not('archived_at', 'is', null);
    } else {
      q = q.is('archived_at', null);
    }
    if (ownerGroup) q = q.eq('owner_group', ownerGroup);
    if (categoryId) q = q.eq('category_id', categoryId);
    if (status && !archived) q = q.eq('status', status);
    if (tier) q = q.eq('tier', tier);
    if (session) q = q.eq('session_access', session);
    if (cleanSearch) {
      q = q.or(
        `display_name.ilike.%${cleanSearch}%,name.ilike.%${cleanSearch}%,city.ilike.%${cleanSearch}%`,
      );
    }

    const { data, error } = await q;
    if (error) {
      return NextResponse.json({ error: `Gagal mengekspor data: ${error.message}` }, { status: 500 });
    }
    if (!data || data.length === 0) break;
    allRows.push(...(data as unknown as Array<Record<string, unknown>>));
    if (data.length < PAGE_SIZE) break;
  }

  const columns: Array<{ header: string; key: string; width: number }> = [
    { header: 'Sapaan', key: 'sapaan', width: 14 },
    { header: 'Nama', key: 'nama', width: 26 },
    { header: 'Nama Tampil Undangan', key: 'nama_tampil', width: 30 },
    { header: 'Pemilik Tamu', key: 'pemilik', width: 20 },
    { header: 'Kategori', key: 'kategori', width: 20 },
    { header: 'Kuota Pax', key: 'kuota_pax', width: 12 },
    { header: 'Sesi', key: 'sesi', width: 16 },
    { header: 'Tier', key: 'tier', width: 12 },
    { header: 'Status', key: 'status', width: 20 },
    { header: 'Kota', key: 'kota', width: 16 },
    { header: 'Pendamping', key: 'pendamping', width: 16 },
    { header: 'Label Grup', key: 'label_grup', width: 20 },
    { header: 'Tags', key: 'tags', width: 20 },
    { header: 'Meja', key: 'meja', width: 12 },
  ];

  if (includePhone) {
    columns.push({ header: 'No. WhatsApp (Sensitif)', key: 'no_wa', width: 20 });
  } else {
    columns.push({ header: 'No. WA (Tersamar)', key: 'no_wa_masked', width: 20 });
  }
  if (includeLinks) {
    columns.push({ header: 'Tautan Undangan Personal (Sensitif)', key: 'link_undangan', width: 52 });
  }
  if (includeNotes) {
    columns.push({ header: 'Catatan Privat', key: 'catatan_privat', width: 32 });
  }

  const exportRecords = allRows.map((r) => {
    const catRaw = Array.isArray(r.category) ? r.category[0] : r.category;
    const invRaw = Array.isArray(r.invitation) ? r.invitation[0] : r.invitation;
    const invObj = invRaw as { token?: string; revoked_at?: string | null } | null;
    const token = invObj && !invObj.revoked_at ? invObj.token : null;
    const og = r.owner_group as GuestOwnerGroup;
    const st = r.status as GuestStatus;
    const se = r.session_access as EventSessionAccess;
    const ti = r.tier as InvitationTier;

    return {
      sapaan: (r.salutation as string | null) ?? '',
      nama: (r.name as string) ?? '',
      nama_tampil: (r.display_name as string) ?? '',
      pemilik: OWNER_GROUP_LABELS[og] ?? og,
      kategori: (catRaw as { name?: string } | null)?.name ?? '',
      kuota_pax: Number(r.max_guests ?? 1),
      sesi: SESSION_ACCESS_LABELS[se] ?? se,
      tier: TIER_LABELS[ti] ?? ti,
      status: GUEST_STATUS_LABELS[st] ?? st,
      kota: (r.city as string | null) ?? '',
      pendamping: (r.companion_label as string | null) ?? '',
      label_grup: (r.group_label as string | null) ?? '',
      tags: Array.isArray(r.tags) ? (r.tags as string[]).join('; ') : '',
      meja: (r.seat_table_label as string | null) ?? '',
      no_wa: (r.phone as string | null) ?? '',
      no_wa_masked: (r.phone_masked as string | null) ?? '',
      link_undangan: token ? buildPersonalizedInvitationUrl(weddingAppUrl, token) : '',
      catatan_privat: (r.private_notes as string | null) ?? '',
    };
  });

  await supabase.rpc('log_cms_activity', {
    p_wedding_slug: weddingSlug,
    p_action: 'guest.exported',
    p_entity_type: 'export',
    p_entity_id: format,
    p_owner_group: (ownerGroup || null) as GuestOwnerGroup | null,
    p_summary: `Mengekspor ${exportRecords.length} undangan (${format.toUpperCase()})`,
    p_metadata: {
      format,
      row_count: exportRecords.length,
      include_phone: includePhone,
      include_links: includeLinks,
      include_notes: includeNotes,
      archived,
    },
  });

  const stamp = new Date().toISOString().slice(0, 10);
  if (format === 'csv') {
    const lines = [
      serializeCsvRow(columns.map((c) => c.header)),
      ...exportRecords.map((rec) =>
        serializeCsvRow(columns.map((c) => rec[c.key as keyof typeof rec])),
      ),
    ];
    return new NextResponse(`\uFEFF${lines.join('\r\n')}\r\n`, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="tamu-ferry-nurul-${stamp}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  }

  const buffer = await buildStyledXlsxBuffer({
    sheetName: 'Daftar Tamu',
    columns,
    rows: exportRecords,
  });

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="tamu-ferry-nurul-${stamp}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  });
}
