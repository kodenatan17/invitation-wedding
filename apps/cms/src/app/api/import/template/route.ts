import { NextResponse, type NextRequest } from 'next/server';
import { serializeCsvRow } from '@repo/utils';
import { requireApiRole } from '@/lib/auth';
import { buildStyledXlsxBuffer } from '@/lib/spreadsheet';

export const dynamic = 'force-dynamic';

const TEMPLATE_COLUMNS = [
  { header: 'sapaan', key: 'sapaan', width: 14 },
  { header: 'nama', key: 'nama', width: 26 },
  { header: 'nama_tampil', key: 'nama_tampil', width: 30 },
  { header: 'pemilik', key: 'pemilik', width: 18 },
  { header: 'kategori', key: 'kategori', width: 20 },
  { header: 'kuota_pax', key: 'kuota_pax', width: 12 },
  { header: 'no_wa', key: 'no_wa', width: 18 },
  { header: 'kota', key: 'kota', width: 16 },
  { header: 'pendamping', key: 'pendamping', width: 16 },
  { header: 'sesi', key: 'sesi', width: 14 },
  { header: 'tier', key: 'tier', width: 12 },
  { header: 'status', key: 'status', width: 14 },
  { header: 'label_grup', key: 'label_grup', width: 20 },
  { header: 'tags', key: 'tags', width: 20 },
  { header: 'catatan_privat', key: 'catatan_privat', width: 28 },
];

const SAMPLE_ROWS = [
  {
    sapaan: 'Bapak/Ibu',
    nama: 'Santoso Wijaya (Sintetis)',
    nama_tampil: 'Santoso Wijaya & Ibu',
    pemilik: 'CPP',
    kategori: 'rekan_kerja',
    kuota_pax: 2,
    no_wa: '081100099001',
    kota: 'Jakarta',
    pendamping: 'Istri',
    sesi: 'BOTH',
    tier: 'VIP',
    status: 'DRAFT',
    label_grup: 'Tim Produk',
    tags: 'kantor;jakarta',
    catatan_privat: 'Contoh data sintetis untuk uji impor',
  },
  {
    sapaan: 'Mbak',
    nama: 'Larasati Putri (Sintetis)',
    nama_tampil: 'Larasati Putri & Partner',
    pemilik: 'CPW',
    kategori: 'sahabat',
    kuota_pax: 2,
    no_wa: '081100099002',
    kota: 'Yogyakarta',
    pendamping: 'Pasangan',
    sesi: 'RESEPSI',
    tier: 'REGULAR',
    status: 'READY',
    label_grup: 'Alumni Kampus',
    tags: 'kuliah',
    catatan_privat: 'Contoh data sintetis',
  },
];

export async function GET(request: NextRequest) {
  const auth = await requireApiRole(['SUPER_ADMIN', 'GUEST_MANAGER']);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const format = request.nextUrl.searchParams.get('format') === 'csv' ? 'csv' : 'xlsx';
  const allowedOwner = auth.profile.assignedOwnerGroups[0] ?? 'CPP';
  const rows = SAMPLE_ROWS.map((r) => ({
    ...r,
    pemilik: auth.profile.role === 'SUPER_ADMIN' ? r.pemilik : allowedOwner,
  }));

  if (format === 'csv') {
    const lines = [
      serializeCsvRow(TEMPLATE_COLUMNS.map((c) => c.header)),
      ...rows.map((r) =>
        serializeCsvRow(TEMPLATE_COLUMNS.map((c) => r[c.key as keyof typeof r])),
      ),
    ];
    const body = `\uFEFF${lines.join('\r\n')}\r\n`;
    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="template-tamu-ferry-nurul.csv"',
        'Cache-Control': 'no-store',
      },
    });
  }

  const buffer = await buildStyledXlsxBuffer({
    sheetName: 'Template Tamu',
    columns: TEMPLATE_COLUMNS,
    rows,
  });

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="template-tamu-ferry-nurul.xlsx"',
      'Cache-Control': 'no-store',
    },
  });
}
