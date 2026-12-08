import ExcelJS from 'exceljs';
import type {
  EventSessionAccess,
  GuestCategory,
  GuestOwnerGroup,
  GuestStatus,
  ImportPreviewDuplicate,
  ImportPreviewResult,
  ImportPreviewRowError,
  InvitationTier,
  UserProfile,
} from '@repo/types';
import {
  maskIndonesianPhone,
  normalizeIndonesianPhone,
  parseCsvText,
  sanitizeSpreadsheetCell,
} from '@repo/utils';
import {
  parseGuestStatusSynonym,
  parseOwnerGroupSynonym,
  parseSessionSynonym,
  parseTierSynonym,
} from '@repo/validation';
import type { SupabaseClient } from '@supabase/supabase-js';
import { canAccessOwnerGroup } from './auth';

export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMPORT_ROWS = 5500;

type CanonicalColumn =
  | 'salutation'
  | 'name'
  | 'displayName'
  | 'ownerGroup'
  | 'category'
  | 'maxGuests'
  | 'phone'
  | 'city'
  | 'companionLabel'
  | 'sessionAccess'
  | 'tier'
  | 'status'
  | 'groupLabel'
  | 'tags'
  | 'seatTableLabel'
  | 'privateNotes';

const HEADER_ALIASES: Record<string, CanonicalColumn> = {
  sapaan: 'salutation',
  salutation: 'salutation',
  gelar: 'salutation',
  panggilan: 'salutation',

  nama: 'name',
  nama_tamu: 'name',
  nama_lengkap: 'name',
  name: 'name',
  full_name: 'name',

  nama_tampil: 'displayName',
  nama_undangan: 'displayName',
  nama_di_undangan: 'displayName',
  display_name: 'displayName',

  pemilik: 'ownerGroup',
  grup_pemilik: 'ownerGroup',
  pihak: 'ownerGroup',
  owner_group: 'ownerGroup',
  owner: 'ownerGroup',

  kategori: 'category',
  kategori_hubungan: 'category',
  hubungan: 'category',
  relasi: 'category',
  category: 'category',
  category_code: 'category',

  kuota_pax: 'maxGuests',
  pax: 'maxGuests',
  jumlah_pax: 'maxGuests',
  jumlah_tamu: 'maxGuests',
  kuota: 'maxGuests',
  max_guests: 'maxGuests',

  no_hp: 'phone',
  no_wa: 'phone',
  nomor_wa: 'phone',
  nomor_hp: 'phone',
  whatsapp: 'phone',
  phone: 'phone',
  telepon: 'phone',
  hp: 'phone',

  kota: 'city',
  city: 'city',
  asal: 'city',
  domisili: 'city',

  pendamping: 'companionLabel',
  companion: 'companionLabel',
  companion_label: 'companionLabel',

  sesi: 'sessionAccess',
  sesi_acara: 'sessionAccess',
  session: 'sessionAccess',
  session_access: 'sessionAccess',
  acara: 'sessionAccess',

  tier: 'tier',
  level: 'tier',
  prioritas: 'tier',
  kelas: 'tier',

  status: 'status',

  label_grup: 'groupLabel',
  grup: 'groupLabel',
  group_label: 'groupLabel',
  instansi: 'groupLabel',

  tag: 'tags',
  tags: 'tags',

  meja: 'seatTableLabel',
  no_meja: 'seatTableLabel',
  seat_table_label: 'seatTableLabel',

  catatan_privat: 'privateNotes',
  catatan: 'privateNotes',
  notes: 'privateNotes',
  private_notes: 'privateNotes',
};

function normalizeHeader(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function cellValueToString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'object') {
    if ('text' in val && typeof val.text === 'string') return val.text.trim();
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((r) => r.text).join('').trim();
    }
    if ('result' in val && val.result !== undefined && val.result !== null) {
      return String(val.result).trim();
    }
  }
  return '';
}

export async function parseUploadedSpreadsheet(file: File): Promise<{
  fileType: 'csv' | 'xlsx';
  fileName: string;
  headers: string[];
  rows: string[][];
}> {
  if (!file || file.size === 0) {
    throw new Error('Berkas kosong atau tidak dipilih.');
  }
  if (file.size > MAX_IMPORT_FILE_BYTES) {
    throw new Error('Ukuran berkas melebihi batas maksimal 5 MB.');
  }

  const fileName = file.name.slice(0, 200);
  const lower = fileName.toLowerCase();

  if (lower.endsWith('.csv') || file.type === 'text/csv') {
    const text = await file.text();
    const { headers, rows } = parseCsvText(text);
    if (headers.length === 0) {
      throw new Error('Header CSV tidak ditemukan.');
    }
    if (rows.length > MAX_IMPORT_ROWS) {
      throw new Error(`Jumlah baris (${rows.length}) melebihi batas maksimal ${MAX_IMPORT_ROWS}.`);
    }
    return { fileType: 'csv', fileName, headers, rows };
  }

  if (
    lower.endsWith('.xlsx') ||
    file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ) {
    const buffer = await file.arrayBuffer();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const sheet = workbook.worksheets[0];
    if (!sheet) {
      throw new Error('Worksheet Excel tidak ditemukan.');
    }

    const headers: string[] = [];
    const rows: string[][] = [];

    sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      const values: string[] = [];
      const colCount = Math.max(row.cellCount, headers.length);
      for (let c = 1; c <= colCount; c++) {
        values.push(cellValueToString(row.getCell(c).value));
      }
      if (rowNumber === 1) {
        headers.push(...values);
      } else if (values.some((v) => v.length > 0)) {
        rows.push(values);
      }
    });

    if (headers.length === 0) {
      throw new Error('Header kolom Excel tidak ditemukan pada baris pertama.');
    }
    if (rows.length > MAX_IMPORT_ROWS) {
      throw new Error(`Jumlah baris (${rows.length}) melebihi batas maksimal ${MAX_IMPORT_ROWS}.`);
    }
    return { fileType: 'xlsx', fileName, headers, rows };
  }

  throw new Error('Format berkas tidak didukung. Gunakan berkas .xlsx atau .csv.');
}

export interface ParsedValidImportRow {
  rowNumber: number;
  salutation: string | null;
  name: string;
  displayName: string;
  ownerGroup: GuestOwnerGroup;
  categoryId: string | null;
  categoryName: string | null;
  maxGuests: number;
  phone: string | null;
  phoneNormalized: string | null;
  phoneMasked: string | null;
  city: string | null;
  companionLabel: string | null;
  sessionAccess: EventSessionAccess;
  tier: InvitationTier;
  status: Exclude<GuestStatus, 'ARCHIVED'>;
  groupLabel: string | null;
  tags: string[];
  seatTableLabel: string | null;
  privateNotes: string | null;
  duplicateStatus: 'unique' | 'in_file' | 'database';
  duplicateMatchType?: 'phone' | 'display_name' | 'both';
  existingGuestId?: string;
}

export async function analyzeImportRows(params: {
  fileName: string;
  fileType: 'csv' | 'xlsx';
  headers: string[];
  rows: string[][];
  categories: GuestCategory[];
  profile: UserProfile;
  supabase: SupabaseClient;
  weddingSlug: string;
}): Promise<{
  preview: ImportPreviewResult;
  validRows: ParsedValidImportRow[];
}> {
  const { fileName, fileType, headers, rows, categories, profile, supabase, weddingSlug } = params;

  const colMap = new Map<CanonicalColumn, number>();
  headers.forEach((h, idx) => {
    const key = HEADER_ALIASES[normalizeHeader(h)];
    if (key && !colMap.has(key)) {
      colMap.set(key, idx);
    }
  });

  if (!colMap.has('name') && !colMap.has('displayName')) {
    throw new Error(
      'Kolom wajib "nama" (atau "nama_tampil") tidak ditemukan. Unduh template untuk format yang benar.',
    );
  }

  const catByKey = new Map<string, GuestCategory>();
  for (const cat of categories) {
    catByKey.set(cat.code.toLowerCase(), cat);
    catByKey.set(cat.name.toLowerCase().trim(), cat);
  }

  const errors: ImportPreviewRowError[] = [];
  const validRows: ParsedValidImportRow[] = [];
  let unauthorizedGroupRows = 0;

  const getCell = (row: string[], col: CanonicalColumn): string => {
    const idx = colMap.get(col);
    if (idx === undefined) return '';
    return (row[idx] ?? '').replace(/[\u0000-\u001F\u007F]/g, '').trim();
  };

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    const rowNumber = i + 2; // 1-indexed including header row

    const rawName = getCell(row, 'name').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
    const rawDisplay = getCell(row, 'displayName')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    const name = rawName || rawDisplay;
    const displayName = rawDisplay || rawName;
    const rawPhone = getCell(row, 'phone');

    if (name.length < 2 || name.length > 120) {
      errors.push({
        rowNumber,
        field: 'nama',
        message: 'Nama tamu wajib 2–120 karakter.',
        rawDisplayName: displayName || undefined,
        rawPhone: rawPhone ? (maskIndonesianPhone(rawPhone) ?? '***') : undefined,
      });
      continue;
    }

    const rawOwner = getCell(row, 'ownerGroup');
    let ownerGroup: GuestOwnerGroup | null = parseOwnerGroupSynonym(rawOwner);
    if (!rawOwner) {
      ownerGroup =
        profile.role === 'GUEST_MANAGER' && profile.assignedOwnerGroups.length === 1
          ? (profile.assignedOwnerGroups[0] ?? null)
          : null;
    }
    if (!ownerGroup) {
      errors.push({
        rowNumber,
        field: 'pemilik',
        message: `Pemilik tidak valid ("${rawOwner || 'kosong'}"). Gunakan: CPP, CPW, ORANG_TUA_CPP, atau ORANG_TUA_CPW.`,
        rawDisplayName: displayName,
      });
      continue;
    }

    if (!canAccessOwnerGroup(profile, ownerGroup)) {
      unauthorizedGroupRows++;
      errors.push({
        rowNumber,
        field: 'pemilik',
        message: `Anda tidak memiliki izin mengimpor tamu untuk grup ${ownerGroup}.`,
        rawDisplayName: displayName,
      });
      continue;
    }

    const rawPax = getCell(row, 'maxGuests');
    const paxNum = rawPax === '' ? 2 : Number(rawPax);
    if (!Number.isInteger(paxNum) || paxNum < 1 || paxNum > 10) {
      errors.push({
        rowNumber,
        field: 'kuota_pax',
        message: `Kuota pax tidak valid ("${rawPax}"). Harus bilangan bulat 1–10.`,
        rawDisplayName: displayName,
      });
      continue;
    }

    let phone: string | null = null;
    let phoneNormalized: string | null = null;
    let phoneMasked: string | null = null;
    if (rawPhone) {
      const cleanedRaw = rawPhone.replace(/^'+/, '');
      const normalized = normalizeIndonesianPhone(cleanedRaw);
      if (!normalized) {
        errors.push({
          rowNumber,
          field: 'no_wa',
          message: 'Nomor HP/WhatsApp tidak valid (harus 9–16 digit).',
          rawDisplayName: displayName,
        });
        continue;
      }
      phone = cleanedRaw.slice(0, 32);
      phoneNormalized = normalized;
      phoneMasked = maskIndonesianPhone(normalized);
    }

    const rawSession = getCell(row, 'sessionAccess');
    const sessionAccess = parseSessionSynonym(rawSession);
    if (!sessionAccess) {
      errors.push({
        rowNumber,
        field: 'sesi',
        message: `Sesi tidak valid ("${rawSession}"). Gunakan: AKAD, RESEPSI, atau BOTH.`,
        rawDisplayName: displayName,
      });
      continue;
    }

    const rawTier = getCell(row, 'tier');
    const tier = parseTierSynonym(rawTier);
    if (!tier) {
      errors.push({
        rowNumber,
        field: 'tier',
        message: `Tier tidak valid ("${rawTier}"). Gunakan: REGULAR, FAMILY, VIP, atau VVIP.`,
        rawDisplayName: displayName,
      });
      continue;
    }

    const rawStatus = getCell(row, 'status');
    const status = parseGuestStatusSynonym(rawStatus);
    if (!status) {
      errors.push({
        rowNumber,
        field: 'status',
        message: `Status tidak valid ("${rawStatus}"). Gunakan: DRAFT, READY, atau SENT_SIMULATED.`,
        rawDisplayName: displayName,
      });
      continue;
    }

    const rawCat = getCell(row, 'category');
    const matchedCat = rawCat ? (catByKey.get(rawCat.toLowerCase()) ?? null) : null;
    if (rawCat && !matchedCat) {
      errors.push({
        rowNumber,
        field: 'kategori',
        message: `Kategori "${rawCat}" tidak terdaftar.`,
        rawDisplayName: displayName,
      });
      continue;
    }

    const rawTags = getCell(row, 'tags');
    const tags = rawTags
      ? rawTags
          .split(/[;,]/)
          .map((t) => t.replace(/[<>]/g, '').trim())
          .filter(Boolean)
          .slice(0, 12)
      : [];

    validRows.push({
      rowNumber,
      salutation: getCell(row, 'salutation').slice(0, 40) || null,
      name: name.slice(0, 120),
      displayName: displayName.slice(0, 120),
      ownerGroup,
      categoryId: matchedCat?.id ?? null,
      categoryName: matchedCat?.name ?? null,
      maxGuests: paxNum,
      phone,
      phoneNormalized,
      phoneMasked,
      city: getCell(row, 'city').slice(0, 80) || null,
      companionLabel: getCell(row, 'companionLabel').slice(0, 60) || null,
      sessionAccess,
      tier,
      status,
      groupLabel: getCell(row, 'groupLabel').slice(0, 80) || null,
      tags,
      seatTableLabel: getCell(row, 'seatTableLabel').slice(0, 40) || null,
      privateNotes: getCell(row, 'privateNotes').slice(0, 1000) || null,
      duplicateStatus: 'unique',
    });
  }

  // 1. In-file duplicate detection
  const seenPhone = new Map<string, number>();
  const seenName = new Map<string, number>();
  const duplicates: ImportPreviewDuplicate[] = [];
  let duplicateInFileCount = 0;

  for (const r of validRows) {
    const nameKey = r.displayName.toLowerCase().trim();
    const phoneFirst = r.phoneNormalized ? seenPhone.get(r.phoneNormalized) : undefined;
    const nameFirst = seenName.get(nameKey);

    if (phoneFirst !== undefined || nameFirst !== undefined) {
      r.duplicateStatus = 'in_file';
      r.duplicateMatchType =
        phoneFirst !== undefined && nameFirst !== undefined
          ? 'both'
          : phoneFirst !== undefined
            ? 'phone'
            : 'display_name';
      duplicateInFileCount++;
      if (duplicates.length < 200) {
        duplicates.push({
          rowNumber: r.rowNumber,
          displayName: r.displayName,
          phoneMasked: r.phoneMasked,
          matchSource: 'in_file',
          matchType: r.duplicateMatchType,
          firstRowNumber: phoneFirst ?? nameFirst,
        });
      }
    } else {
      if (r.phoneNormalized) seenPhone.set(r.phoneNormalized, r.rowNumber);
      seenName.set(nameKey, r.rowNumber);
    }
  }

  // 2. Database duplicate detection in chunks via indexed RPC (RLS-scoped)
  const uniquePhones = Array.from(seenPhone.keys());
  const uniqueNames = Array.from(seenName.keys());
  const dbByPhone = new Map<string, { id: string; displayName: string }>();
  const dbByName = new Map<string, { id: string; displayName: string }>();

  const CHUNK = 500;
  const maxChunks = Math.max(
    Math.ceil(uniquePhones.length / CHUNK),
    Math.ceil(uniqueNames.length / CHUNK),
  );

  for (let c = 0; c < maxChunks; c++) {
    const phoneSlice = uniquePhones.slice(c * CHUNK, (c + 1) * CHUNK);
    const nameSlice = uniqueNames.slice(c * CHUNK, (c + 1) * CHUNK);
    if (phoneSlice.length === 0 && nameSlice.length === 0) continue;

    const { data: matches, error: dupErr } = await supabase.rpc('check_guest_duplicates', {
      p_wedding_slug: weddingSlug,
      p_phones: phoneSlice,
      p_names: nameSlice,
    });

    if (dupErr) {
      throw new Error(`Gagal memeriksa duplikat database: ${dupErr.message}`);
    }

    for (const m of (matches ?? []) as Array<{
      id: string;
      display_name: string;
      phone_normalized: string | null;
    }>) {
      if (m.phone_normalized) {
        dbByPhone.set(m.phone_normalized, { id: m.id, displayName: m.display_name });
      }
      dbByName.set(m.display_name.toLowerCase().trim(), {
        id: m.id,
        displayName: m.display_name,
      });
    }
  }

  let duplicateInDbCount = 0;
  for (const r of validRows) {
    if (r.duplicateStatus === 'in_file') continue;
    const byPhone = r.phoneNormalized ? dbByPhone.get(r.phoneNormalized) : undefined;
    const byName = dbByName.get(r.displayName.toLowerCase().trim());

    if (byPhone || byName) {
      r.duplicateStatus = 'database';
      r.duplicateMatchType =
        byPhone && byName ? 'both' : byPhone ? 'phone' : 'display_name';
      r.existingGuestId = (byPhone ?? byName)?.id;
      duplicateInDbCount++;
      if (duplicates.length < 200) {
        duplicates.push({
          rowNumber: r.rowNumber,
          displayName: r.displayName,
          phoneMasked: r.phoneMasked,
          matchSource: 'database',
          matchType: r.duplicateMatchType,
          existingGuestId: (byPhone ?? byName)?.id,
          existingDisplayName: (byPhone ?? byName)?.displayName,
        });
      }
    }
  }

  const totalPaxValid = validRows.reduce((sum, r) => sum + r.maxGuests, 0);

  return {
    validRows,
    preview: {
      fileName,
      fileType,
      totalRows: rows.length,
      validRows: validRows.length,
      errorRows: errors.length,
      duplicateInFileCount,
      duplicateInDbCount,
      totalPaxValid,
      unauthorizedGroupRows,
      sampleRows: validRows.slice(0, 25).map((r) => ({
        rowNumber: r.rowNumber,
        salutation: r.salutation,
        name: r.name,
        displayName: r.displayName,
        ownerGroup: r.ownerGroup,
        categoryName: r.categoryName,
        maxGuests: r.maxGuests,
        phoneMasked: r.phoneMasked,
        sessionAccess: r.sessionAccess,
        tier: r.tier,
        city: r.city,
        duplicateStatus: r.duplicateStatus,
      })),
      errors: errors.slice(0, 200),
      duplicates,
    },
  };
}

export async function buildStyledXlsxBuffer(params: {
  sheetName: string;
  columns: Array<{ header: string; key: string; width: number }>;
  rows: Array<Record<string, string | number | boolean | null | undefined>>;
}): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Ferry & Nurul Wedding CMS';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(params.sheetName, {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  sheet.columns = params.columns;

  const headerRow = sheet.getRow(1);
  headerRow.height = 24;
  headerRow.font = { bold: true, color: { argb: 'FFFFFDF8' }, size: 11 };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF111B2E' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };

  for (const rawRow of params.rows) {
    const safeRow: Record<string, string | number> = {};
    for (const col of params.columns) {
      const val = rawRow[col.key];
      if (typeof val === 'number' && Number.isFinite(val)) {
        safeRow[col.key] = val;
      } else {
        safeRow[col.key] = sanitizeSpreadsheetCell(val);
      }
    }
    sheet.addRow(safeRow);
  }

  const out = await workbook.xlsx.writeBuffer();
  return Buffer.from(out);
}
