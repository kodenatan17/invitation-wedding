'use server';

import { revalidatePath } from 'next/cache';
import {
  waMeRecordSchema,
  whatsappSimulateSchema,
  whatsappTemplateSchema,
  type WaMeRecordInput,
  type WhatsappSimulateInput,
  type WhatsappTemplateInput,
} from '@repo/validation';
import {
  buildPersonalizedInvitationUrl,
  buildWaMeUrl,
  OWNER_GROUP_SENDER_HINTS,
  renderWhatsappTemplate,
} from '@repo/utils';
import type { EventSessionAccess, GuestOwnerGroup } from '@repo/types';
import { canAccessOwnerGroup, requireApiRole } from '@/lib/auth';
import { createSupabaseServer } from '@/lib/supabase/server';
import { getWeddingAppUrl, getWeddingSlug, isWhatsappSimulationOnly } from '@/lib/utils';
import type { ActionResult } from './guests';

export async function saveWhatsappTemplateAction(
  raw: WhatsappTemplateInput,
): Promise<ActionResult<{ id: string }>> {
  const auth = await requireApiRole(['SUPER_ADMIN', 'GUEST_MANAGER']);
  if ('error' in auth) return { ok: false, error: auth.error };

  const parsed = whatsappTemplateSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Template tidak valid.' };
  }

  const input = parsed.data;
  const ownerGroup = input.ownerGroup ?? null;

  if (auth.profile.role === 'GUEST_MANAGER') {
    if (!ownerGroup) {
      return {
        ok: false,
        error: 'Hanya Super Admin yang dapat membuat atau mengubah template global.',
      };
    }
    if (!canAccessOwnerGroup(auth.profile, ownerGroup)) {
      return { ok: false, error: 'Anda tidak memiliki akses pada grup kepemilikan tersebut.' };
    }
  }

  const supabase = await createSupabaseServer();
  const weddingSlug = getWeddingSlug();

  if (input.id) {
    const { data, error } = await supabase
      .from('whatsapp_templates')
      .update({
        name: input.name,
        owner_group: ownerGroup,
        category_id: input.categoryId ?? null,
        tone: input.tone,
        body: input.body,
        is_default: input.isDefault,
        is_active: input.isActive,
        updated_by: auth.profile.id,
      })
      .eq('id', input.id)
      .eq('wedding_slug', weddingSlug)
      .select('id, name, owner_group')
      .maybeSingle();

    if (error || !data) {
      return {
        ok: false,
        error: error?.message ?? 'Template tidak ditemukan atau tidak boleh diubah.',
      };
    }

    await supabase.rpc('log_cms_activity', {
      p_wedding_slug: weddingSlug,
      p_action: 'whatsapp.template_updated',
      p_entity_type: 'whatsapp_template',
      p_entity_id: data.id as string,
      p_owner_group: ownerGroup,
      p_summary: `Memperbarui template WhatsApp "${input.name}"`,
      p_metadata: { tone: input.tone, is_global: ownerGroup === null },
    });

    revalidatePath('/whatsapp');
    revalidatePath('/activity');
    return { ok: true, data: { id: data.id as string } };
  }

  const { data, error } = await supabase
    .from('whatsapp_templates')
    .insert({
      wedding_slug: weddingSlug,
      name: input.name,
      owner_group: ownerGroup,
      category_id: input.categoryId ?? null,
      tone: input.tone,
      body: input.body,
      is_default: input.isDefault,
      is_active: input.isActive,
      created_by: auth.profile.id,
      updated_by: auth.profile.id,
    })
    .select('id')
    .single();

  if (error || !data) {
    return { ok: false, error: `Gagal membuat template: ${error?.message ?? 'Error'}` };
  }

  await supabase.rpc('log_cms_activity', {
    p_wedding_slug: weddingSlug,
    p_action: 'whatsapp.template_created',
    p_entity_type: 'whatsapp_template',
    p_entity_id: data.id as string,
    p_owner_group: ownerGroup,
    p_summary: `Membuat template WhatsApp "${input.name}"`,
    p_metadata: { tone: input.tone, is_global: ownerGroup === null },
  });

  revalidatePath('/whatsapp');
  revalidatePath('/activity');
  return { ok: true, data: { id: data.id as string } };
}

export async function deleteWhatsappTemplateAction(id: string): Promise<ActionResult> {
  const auth = await requireApiRole(['SUPER_ADMIN', 'GUEST_MANAGER']);
  if ('error' in auth) return { ok: false, error: auth.error };

  const supabase = await createSupabaseServer();
  const weddingSlug = getWeddingSlug();

  const { data, error } = await supabase
    .from('whatsapp_templates')
    .delete()
    .eq('id', id)
    .eq('wedding_slug', weddingSlug)
    .select('id, name, owner_group')
    .maybeSingle();

  if (error || !data) {
    return {
      ok: false,
      error: error?.message ?? 'Template tidak ditemukan atau tidak memiliki izin hapus.',
    };
  }

  await supabase.rpc('log_cms_activity', {
    p_wedding_slug: weddingSlug,
    p_action: 'whatsapp.template_deleted',
    p_entity_type: 'whatsapp_template',
    p_entity_id: id,
    p_owner_group: (data.owner_group as GuestOwnerGroup | null) ?? null,
    p_summary: `Menghapus template WhatsApp "${data.name as string}"`,
    p_metadata: {},
  });

  revalidatePath('/whatsapp');
  revalidatePath('/activity');
  return { ok: true };
}

/**
 * Simulates WhatsApp distribution locally ONLY.
 * Never connects to WhatsApp Cloud API, wa.me webhooks, or external messaging providers.
 */
export async function simulateWhatsappDistributionAction(
  raw: WhatsappSimulateInput,
): Promise<ActionResult<{ batchId: string; processedCount: number; skippedCount: number }>> {
  const auth = await requireApiRole(['SUPER_ADMIN', 'GUEST_MANAGER']);
  if ('error' in auth) return { ok: false, error: auth.error };

  const parsed = whatsappSimulateSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Permintaan simulasi tidak valid.' };
  }

  const { guestIds, templateId, customBody, channel } = parsed.data;
  const supabase = await createSupabaseServer();
  const weddingSlug = getWeddingSlug();

  let templateBody = customBody ?? '';
  let templateName = 'Pesan Kustom';

  if (templateId) {
    const { data: tpl, error: tplError } = await supabase
      .from('whatsapp_templates')
      .select('id, name, body')
      .eq('id', templateId)
      .eq('wedding_slug', weddingSlug)
      .maybeSingle();

    if (tplError || !tpl) {
      return { ok: false, error: 'Template WhatsApp tidak ditemukan.' };
    }
    templateName = tpl.name as string;
    if (!templateBody) {
      templateBody = tpl.body as string;
    }
  }

  if (!templateBody) {
    return { ok: false, error: 'Pilih template atau isi pesan terlebih dahulu.' };
  }

  // Ensure every target guest has an active token before generating preview links
  const { error: tokError } = await supabase.rpc('generate_or_rotate_invitation_tokens', {
    p_wedding_slug: weddingSlug,
    p_guest_ids: guestIds,
    p_rotate: false,
  });
  if (tokError) {
    return { ok: false, error: tokError.message };
  }

  const { data: guests, error: guestError } = await supabase
    .from('guests')
    .select(
      'id, salutation, display_name, max_guests, session_access, owner_group, invitation:guest_invitations(token, revoked_at)',
    )
    .in('id', guestIds)
    .eq('wedding_slug', weddingSlug)
    .is('archived_at', null);

  if (guestError || !guests || guests.length === 0) {
    return { ok: false, error: 'Tamu aktif tidak ditemukan atau di luar cakupan Anda.' };
  }

  const baseUrl = getWeddingAppUrl();
  const items = guests.map((g) => {
    const inv = Array.isArray(g.invitation) ? g.invitation[0] : g.invitation;
    const token = (inv as { token?: string } | null)?.token ?? '';
    const link = token ? buildPersonalizedInvitationUrl(baseUrl, token) : baseUrl;
    const rendered = renderWhatsappTemplate(templateBody, {
      salutation: (g.salutation as string | null) ?? null,
      displayName: g.display_name as string,
      maxGuests: Number(g.max_guests ?? 1),
      sessionAccess: g.session_access as EventSessionAccess,
      ownerGroup: g.owner_group as GuestOwnerGroup,
      invitationUrl: link,
    });
    return {
      guest_id: g.id as string,
      rendered_message: rendered,
    };
  });

  const { data: rpcRows, error: rpcError } = await supabase.rpc(
    'simulate_whatsapp_distribution',
    {
      p_wedding_slug: weddingSlug,
      p_items: items,
      p_template_id: templateId ?? null,
      p_template_name: templateName,
      p_channel: channel,
    },
  );

  if (rpcError || !Array.isArray(rpcRows) || rpcRows.length === 0) {
    return { ok: false, error: `Simulasi gagal: ${rpcError?.message ?? 'Kesalahan RPC'}` };
  }

  const first = rpcRows[0] as {
    batch_id: string;
    processed_count: number;
    skipped_count: number;
  };

  revalidatePath('/');
  revalidatePath('/guests');
  revalidatePath('/invitations');
  revalidatePath('/whatsapp');
  revalidatePath('/activity');

  return {
    ok: true,
    data: {
      batchId: first.batch_id,
      processedCount: Number(first.processed_count),
      skippedCount: Number(first.skipped_count),
    },
  };
}

/**
 * Prepares or records a manual Click-to-Chat (`https://wa.me/...`) send.
 * Automatically generates a 192-bit invitation token if the guest does not have one yet.
 * Never sends any automated message — the operator manually clicks Send in their own WhatsApp.
 */
export async function recordWaMeDistributionAction(raw: WaMeRecordInput): Promise<
  ActionResult<{
    logId: string;
    token: string;
    invitationUrl: string;
    waMeUrl: string | null;
    renderedMessage: string;
    phoneMasked: string | null;
  }>
> {
  const auth = await requireApiRole(['SUPER_ADMIN', 'GUEST_MANAGER']);
  if ('error' in auth) return { ok: false, error: auth.error };

  const parsed = waMeRecordSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Permintaan distribusi wa.me tidak valid.',
    };
  }

  const { guestId, channel, templateId, customBody, senderLabel } = parsed.data;
  const supabase = await createSupabaseServer();
  const weddingSlug = getWeddingSlug();

  let templateBody = customBody ?? '';
  let templateName = 'Pesan Kustom';

  if (templateId) {
    const { data: tpl, error: tplError } = await supabase
      .from('whatsapp_templates')
      .select('id, name, body')
      .eq('id', templateId)
      .eq('wedding_slug', weddingSlug)
      .maybeSingle();

    if (tplError || !tpl) {
      return { ok: false, error: 'Template WhatsApp tidak ditemukan.' };
    }
    templateName = tpl.name as string;
    if (!templateBody) {
      templateBody = tpl.body as string;
    }
  }

  if (!templateBody) {
    return { ok: false, error: 'Pilih template atau isi pesan terlebih dahulu.' };
  }

  // Ensure the guest has an active 192-bit token before building the wa.me payload
  const { data: tokRows, error: tokErr } = await supabase.rpc(
    'generate_or_rotate_invitation_tokens',
    {
      p_wedding_slug: weddingSlug,
      p_guest_ids: [guestId],
      p_rotate: false,
    },
  );
  if (tokErr) {
    return { ok: false, error: tokErr.message };
  }

  const { data: guest, error: guestErr } = await supabase
    .from('guests')
    .select(
      'id, salutation, display_name, max_guests, session_access, owner_group, phone_normalized, phone_masked, invitation:guest_invitations(token, revoked_at)',
    )
    .eq('id', guestId)
    .eq('wedding_slug', weddingSlug)
    .is('archived_at', null)
    .maybeSingle();

  if (guestErr || !guest) {
    return { ok: false, error: 'Tamu aktif tidak ditemukan atau di luar cakupan akses Anda.' };
  }

  const invRaw = Array.isArray(guest.invitation) ? guest.invitation[0] : guest.invitation;
  const tokFromRpc =
    Array.isArray(tokRows) && tokRows[0] ? (tokRows[0] as { token?: string }).token : undefined;
  const token =
    tokFromRpc ??
    ((invRaw as { token?: string; revoked_at?: string | null } | null)?.revoked_at
      ? ''
      : ((invRaw as { token?: string } | null)?.token ?? ''));

  const baseUrl = getWeddingAppUrl();
  const invitationUrl = token ? buildPersonalizedInvitationUrl(baseUrl, token) : baseUrl;
  const ownerGroup = guest.owner_group as GuestOwnerGroup;

  const renderedMessage = renderWhatsappTemplate(templateBody, {
    salutation: (guest.salutation as string | null) ?? null,
    displayName: guest.display_name as string,
    maxGuests: Number(guest.max_guests ?? 1),
    sessionAccess: guest.session_access as EventSessionAccess,
    ownerGroup,
    invitationUrl,
  });

  const waMeUrl = buildWaMeUrl(guest.phone_normalized as string | null, renderedMessage);
  const resolvedSender = senderLabel ?? OWNER_GROUP_SENDER_HINTS[ownerGroup];

  const { data: logId, error: recErr } = await supabase.rpc('record_wa_me_distribution', {
    p_wedding_slug: weddingSlug,
    p_guest_id: guestId,
    p_channel: channel,
    p_rendered_message: renderedMessage,
    p_template_id: templateId ?? null,
    p_template_name: templateName,
    p_sender_label: resolvedSender,
    p_is_simulated: isWhatsappSimulationOnly(),
  });

  if (recErr || !logId) {
    return { ok: false, error: `Gagal mencatat distribusi wa.me: ${recErr?.message ?? 'Error'}` };
  }

  if (channel === 'wa_me_manual') {
    revalidatePath('/');
    revalidatePath('/guests');
    revalidatePath('/invitations');
    revalidatePath('/whatsapp');
    revalidatePath('/activity');
  } else {
    revalidatePath('/whatsapp');
  }

  return {
    ok: true,
    data: {
      logId: String(logId),
      token,
      invitationUrl,
      waMeUrl,
      renderedMessage,
      phoneMasked: (guest.phone_masked as string | null) ?? null,
    },
  };
}
