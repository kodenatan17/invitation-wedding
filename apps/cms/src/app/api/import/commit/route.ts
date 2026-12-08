import { NextResponse, type NextRequest } from 'next/server';
import { duplicateStrategySchema } from '@repo/validation';
import { slugifyGuestLabel } from '@repo/utils';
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
      return NextResponse.json({ error: 'Berkas impor tidak ditemukan.' }, { status: 400 });
    }

    const strategyRaw = String(formData.get('duplicateStrategy') ?? 'skip');
    const strategyParsed = duplicateStrategySchema.safeParse(strategyRaw);
    if (!strategyParsed.success) {
      return NextResponse.json({ error: 'Strategi duplikat tidak valid.' }, { status: 400 });
    }
    const strategy = strategyParsed.data;
    const autoGenerateTokens = formData.get('generateTokens') !== 'false';

    const parsed = await parseUploadedSpreadsheet(file);
    const categories = await fetchGuestCategories(true);
    const supabase = await createSupabaseServer();
    const weddingSlug = getWeddingSlug();

    const { preview, validRows } = await analyzeImportRows({
      fileName: parsed.fileName,
      fileType: parsed.fileType,
      headers: parsed.headers,
      rows: parsed.rows,
      categories,
      profile: auth.profile,
      supabase,
      weddingSlug,
    });

    const toInsert: typeof validRows = [];
    const toUpdate: typeof validRows = [];
    let skippedDuplicates = 0;

    for (const r of validRows) {
      if (r.duplicateStatus === 'in_file') {
        if (strategy === 'keep_name_dup' && r.duplicateMatchType === 'display_name') {
          toInsert.push(r);
        } else {
          skippedDuplicates++;
        }
        continue;
      }

      if (r.duplicateStatus === 'database') {
        if (strategy === 'update' && r.existingGuestId) {
          toUpdate.push(r);
        } else if (strategy === 'keep_name_dup' && r.duplicateMatchType === 'display_name') {
          toInsert.push(r);
        } else {
          skippedDuplicates++;
        }
        continue;
      }

      toInsert.push(r);
    }

    let insertedCount = 0;
    const insertedIds: string[] = [];
    const BATCH = 250;

    for (let i = 0; i < toInsert.length; i += BATCH) {
      const slice = toInsert.slice(i, i + BATCH).map((r) => {
        const suffix = crypto.randomUUID().replace(/-/g, '').slice(0, 8);
        return {
          wedding_slug: weddingSlug,
          salutation: r.salutation,
          name: r.name,
          display_name: r.displayName,
          slug: `${slugifyGuestLabel(r.displayName)}-${suffix}`,
          owner_group: r.ownerGroup,
          category_id: r.categoryId,
          group_label: r.groupLabel,
          tier: r.tier,
          session_access: r.sessionAccess,
          max_guests: r.maxGuests,
          phone: r.phone,
          city: r.city,
          companion_label: r.companionLabel,
          tags: r.tags,
          status: autoGenerateTokens && r.status === 'DRAFT' ? 'READY' : r.status,
          seat_table_label: r.seatTableLabel,
          private_notes: r.privateNotes,
        };
      });

      const { data: insData, error: insErr } = await supabase
        .from('guests')
        .insert(slice)
        .select('id');

      if (insErr) {
        return NextResponse.json(
          { error: `Gagal menyimpan batch impor: ${insErr.message}` },
          { status: 500 },
        );
      }
      insertedCount += insData?.length ?? 0;
      for (const row of insData ?? []) {
        insertedIds.push(row.id as string);
      }
    }

    let updatedCount = 0;
    for (const r of toUpdate) {
      if (!r.existingGuestId) continue;
      const { error: updErr } = await supabase
        .from('guests')
        .update({
          salutation: r.salutation,
          name: r.name,
          display_name: r.displayName,
          category_id: r.categoryId,
          group_label: r.groupLabel,
          tier: r.tier,
          session_access: r.sessionAccess,
          max_guests: r.maxGuests,
          phone: r.phone,
          city: r.city,
          companion_label: r.companionLabel,
          tags: r.tags,
          seat_table_label: r.seatTableLabel,
          private_notes: r.privateNotes,
        })
        .eq('id', r.existingGuestId)
        .eq('wedding_slug', weddingSlug);

      if (!updErr) updatedCount++;
    }

    let tokensCreated = 0;
    if (autoGenerateTokens && insertedIds.length > 0) {
      for (let i = 0; i < insertedIds.length; i += 500) {
        const chunk = insertedIds.slice(i, i + 500);
        const { data: tokRes } = await supabase.rpc('generate_or_rotate_invitation_tokens', {
          p_wedding_slug: weddingSlug,
          p_guest_ids: chunk,
          p_rotate: false,
        });
        tokensCreated += Array.isArray(tokRes) ? tokRes.length : 0;
      }
    }

    const { data: batchRow } = await supabase
      .from('import_batches')
      .insert({
        wedding_slug: weddingSlug,
        file_name: parsed.fileName,
        file_type: parsed.fileType,
        duplicate_strategy: strategy,
        total_rows: preview.totalRows,
        inserted_rows: insertedCount,
        updated_rows: updatedCount,
        skipped_duplicate_rows: skippedDuplicates,
        error_rows: preview.errorRows,
        summary: {
          tokens_created: tokensCreated,
          duplicate_in_file: preview.duplicateInFileCount,
          duplicate_in_db: preview.duplicateInDbCount,
          unauthorized_group_rows: preview.unauthorizedGroupRows,
        },
        actor_id: auth.profile.id,
      })
      .select('id')
      .single();

    await supabase.rpc('log_cms_activity', {
      p_wedding_slug: weddingSlug,
      p_action: 'guest.imported',
      p_entity_type: 'import_batch',
      p_entity_id: (batchRow?.id as string) ?? parsed.fileName,
      p_owner_group: null,
      p_summary: `Impor "${parsed.fileName}": ${insertedCount} baru, ${updatedCount} diperbarui, ${skippedDuplicates} duplikat dilewati, ${preview.errorRows} galat`,
      p_metadata: {
        file_type: parsed.fileType,
        duplicate_strategy: strategy,
        total_rows: preview.totalRows,
        inserted_rows: insertedCount,
        updated_rows: updatedCount,
        skipped_duplicate_rows: skippedDuplicates,
        error_rows: preview.errorRows,
        tokens_created: tokensCreated,
      },
    });

    return NextResponse.json({
      ok: true,
      batchId: batchRow?.id ?? null,
      fileName: parsed.fileName,
      totalRows: preview.totalRows,
      insertedRows: insertedCount,
      updatedRows: updatedCount,
      skippedDuplicateRows: skippedDuplicates,
      errorRows: preview.errorRows,
      tokensCreated,
      errors: preview.errors,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memproses impor.' },
      { status: 400 },
    );
  }
}
