import { NextResponse, type NextRequest } from 'next/server';
import { requireApiRole } from '@/lib/auth';
import { fetchGuestCategories } from '@/lib/queries';
import { analyzeImportRows, parseUploadedSpreadsheet } from '@/lib/spreadsheet';
import { createSupabaseServer } from '@/lib/supabase/server';
import { getWeddingSlug } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const auth = await requireApiRole(['SUPER_ADMIN', 'GUEST_MANAGER']);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Berkas Excel (.xlsx) atau CSV wajib diunggah.' }, { status: 400 });
    }

    const parsed = await parseUploadedSpreadsheet(file);
    const categories = await fetchGuestCategories(true);
    const supabase = await createSupabaseServer();

    const { preview } = await analyzeImportRows({
      fileName: parsed.fileName,
      fileType: parsed.fileType,
      headers: parsed.headers,
      rows: parsed.rows,
      categories,
      profile: auth.profile,
      supabase,
      weddingSlug: getWeddingSlug(),
    });

    return NextResponse.json(preview);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menganalisis berkas impor.' },
      { status: 400 },
    );
  }
}
