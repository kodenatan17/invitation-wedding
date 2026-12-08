import fs from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { beforeAll, describe, expect, it } from 'vitest';

function loadEnv() {
  const envFile = path.resolve(__dirname, '../../.env.local');
  if (!fs.existsSync(envFile)) return;
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim();
    if (!process.env[k]) process.env[k] = v;
  }
}

loadEnv();

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
const WEDDING_SLUG = process.env.NEXT_PUBLIC_WEDDING_SLUG ?? 'ferry-nurul';
const DEMO_PW = process.env.CMS_DEMO_PASSWORD ?? 'LocalDemo!2027';

function assertLocal() {
  const parsed = new URL(SUPABASE_URL);
  if (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') {
    throw new Error(`Refusing RLS integration test on non-local URL: ${SUPABASE_URL}`);
  }
}

async function signInAs(email: string): Promise<{ client: SupabaseClient; userId: string }> {
  const client = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password: DEMO_PW,
  });
  if (error || !data.user) {
    throw new Error(`Sign-in failed for ${email}: ${error?.message}`);
  }
  return { client, userId: data.user.id };
}

describe('Supabase RLS & Security Authorization Matrix (Local Only)', () => {
  let anonClient: SupabaseClient;
  let adminClient: SupabaseClient;
  let superAdmin: { client: SupabaseClient; userId: string };
  let mgrCpp: { client: SupabaseClient; userId: string };
  let mgrCpw: { client: SupabaseClient; userId: string };
  let receptionist: { client: SupabaseClient; userId: string };

  beforeAll(async () => {
    assertLocal();
    anonClient = createClient(SUPABASE_URL, ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    adminClient = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    [superAdmin, mgrCpp, mgrCpw, receptionist] = await Promise.all([
      signInAs('superadmin@local.test'),
      signInAs('manager.cpp@local.test'),
      signInAs('manager.cpw@local.test'),
      signInAs('resepsionis@local.test'),
    ]);
  });

  it('denies anonymous access to all private CMS tables and privileged RPCs', async () => {
    for (const table of [
      'guests',
      'guest_invitations',
      'guest_categories',
      'whatsapp_templates',
      'distribution_logs',
      'import_batches',
      'activity_logs',
      'user_profiles',
      'user_owner_group_assignments',
    ]) {
      const { data, error } = await anonClient.from(table).select('*').limit(5);
      // Either denied by RLS (empty array) or permission error
      if (!error) {
        expect(data, `anon should not read ${table}`).toEqual([]);
      }
    }

    const rpcDash = await anonClient.rpc('get_dashboard_summary', { p_wedding_slug: WEDDING_SLUG });
    expect(rpcDash.error).not.toBeNull();

    const rpcRec = await anonClient.rpc('receptionist_lookup_guests', {
      p_wedding_slug: WEDDING_SLUG,
    });
    expect(rpcRec.error).not.toBeNull();
  });

  it('strictly hides phone numbers, private notes, and tokens from RECEPTIONIST', async () => {
    // Direct table access must return 0 rows
    const directGuests = await receptionist.client.from('guests').select('*').limit(5);
    expect(directGuests.data ?? []).toEqual([]);

    const directInv = await receptionist.client.from('guest_invitations').select('*').limit(5);
    expect(directInv.data ?? []).toEqual([]);

    const directLogs = await receptionist.client.from('activity_logs').select('*').limit(5);
    expect(directLogs.data ?? []).toEqual([]);

    const directWa = await receptionist.client.from('distribution_logs').select('*').limit(5);
    expect(directWa.data ?? []).toEqual([]);

    // Restricted RPC succeeds and returns ONLY safe whitelisted fields
    const lookup = await receptionist.client.rpc('receptionist_lookup_guests', {
      p_wedding_slug: WEDDING_SLUG,
      p_limit: 5,
      p_offset: 0,
    });
    expect(lookup.error).toBeNull();
    expect(Array.isArray(lookup.data)).toBe(true);
    expect((lookup.data as unknown[]).length).toBeGreaterThan(0);

    const first = (lookup.data as Array<Record<string, unknown>>)[0]!;
    expect(first).not.toHaveProperty('phone');
    expect(first).not.toHaveProperty('phone_normalized');
    expect(first).not.toHaveProperty('phone_masked');
    expect(first).not.toHaveProperty('private_notes');
    expect(first).not.toHaveProperty('token');

    // Searching by private_notes sentinel or raw synthetic phone returns 0 rows
    const noteProbe = await receptionist.client.rpc('receptionist_lookup_guests', {
      p_wedding_slug: WEDDING_SLUG,
      p_query: 'RAHASIA-SINTETIS',
    });
    expect(noteProbe.data).toEqual([]);

    const phoneProbe = await receptionist.client.rpc('receptionist_lookup_guests', {
      p_wedding_slug: WEDDING_SLUG,
      p_query: '62811000',
    });
    expect(phoneProbe.data).toEqual([]);

    // Cannot generate tokens or simulate WA
    const tokErr = await receptionist.client.rpc('generate_all_missing_tokens', {
      p_wedding_slug: WEDDING_SLUG,
    });
    expect(tokErr.error).not.toBeNull();
  });

  it('prevents role escalation by RECEPTIONIST and GUEST_MANAGER and prevents SUPER_ADMIN self-demotion', async () => {
    const recEsc = await receptionist.client
      .from('user_profiles')
      .update({ role: 'SUPER_ADMIN' })
      .eq('id', receptionist.userId);
    expect(recEsc.error).not.toBeNull();
    const recVerify = await adminClient
      .from('user_profiles')
      .select('role')
      .eq('id', receptionist.userId)
      .single();
    expect(recVerify.data?.role).toBe('RECEPTIONIST');

    const mgrEsc = await mgrCpp.client
      .from('user_profiles')
      .update({ role: 'SUPER_ADMIN' })
      .eq('id', mgrCpp.userId);
    expect(mgrEsc.error).not.toBeNull();
    const mgrVerify = await adminClient
      .from('user_profiles')
      .select('role')
      .eq('id', mgrCpp.userId)
      .single();
    expect(mgrVerify.data?.role).toBe('GUEST_MANAGER');

    const mgrGroupEsc = await mgrCpp.client.from('user_owner_group_assignments').insert({
      user_id: mgrCpp.userId,
      wedding_slug: WEDDING_SLUG,
      owner_group: 'CPW',
    });
    expect(mgrGroupEsc.error).not.toBeNull();

    const rpcEsc = await mgrCpp.client.rpc('update_user_role_and_groups', {
      p_target_user_id: mgrCpp.userId,
      p_wedding_slug: WEDDING_SLUG,
      p_role: 'SUPER_ADMIN',
      p_is_active: true,
      p_owner_groups: [],
    });
    expect(rpcEsc.error).not.toBeNull();

    // Super Admin self-demotion & deactivation blocked
    const selfDemote = await superAdmin.client.rpc('update_user_role_and_groups', {
      p_target_user_id: superAdmin.userId,
      p_wedding_slug: WEDDING_SLUG,
      p_role: 'GUEST_MANAGER',
      p_is_active: true,
      p_owner_groups: ['CPP'],
    });
    expect(selfDemote.error).not.toBeNull();
  });

  it('strictly isolates GUEST_MANAGER reads, writes, group transfers, hard deletes, and global templates', async () => {
    // CPP manager sees ONLY CPP and ORANG_TUA_CPP
    const cppRows = await mgrCpp.client.from('guests').select('owner_group').limit(200);
    expect(cppRows.error).toBeNull();
    expect((cppRows.data ?? []).length).toBeGreaterThan(0);
    for (const r of cppRows.data ?? []) {
      expect(['CPP', 'ORANG_TUA_CPP']).toContain(r.owner_group);
    }

    // CPW manager sees ONLY CPW and ORANG_TUA_CPW
    const cpwRows = await mgrCpw.client.from('guests').select('owner_group').limit(200);
    expect(cpwRows.error).toBeNull();
    expect((cpwRows.data ?? []).length).toBeGreaterThan(0);
    for (const r of cpwRows.data ?? []) {
      expect(['CPW', 'ORANG_TUA_CPW']).toContain(r.owner_group);
    }

    // CPP manager cannot insert CPW guest
    const badInsert = await mgrCpp.client.from('guests').insert({
      wedding_slug: WEDDING_SLUG,
      name: 'Unauthorized CPW Guest',
      display_name: 'Unauthorized CPW Guest',
      slug: `rls-unauth-${Date.now()}`,
      owner_group: 'CPW',
      max_guests: 2,
    });
    expect(badInsert.error).not.toBeNull();

    // CPP manager CAN create a CPP guest, CANNOT move it to CPW, CANNOT hard-delete it
    const slug = `rls-cpp-test-${Date.now()}`;
    const okInsert = await mgrCpp.client
      .from('guests')
      .insert({
        wedding_slug: WEDDING_SLUG,
        name: 'RLS Test CPP',
        display_name: 'RLS Test CPP',
        slug,
        owner_group: 'CPP',
        max_guests: 3,
        phone: '081100088801',
        private_notes: 'SECRET-NOTE-CPP',
      })
      .select('id')
      .single();
    expect(okInsert.error).toBeNull();
    const guestId = okInsert.data!.id as string;

    try {
      // CPW manager cannot read CPP guest
      const crossRead = await mgrCpw.client.from('guests').select('id').eq('id', guestId);
      expect(crossRead.data).toEqual([]);

      // CPP manager cannot reassign guest to CPW
      const crossMove = await mgrCpp.client
        .from('guests')
        .update({ owner_group: 'CPW' })
        .eq('id', guestId);
      expect(crossMove.error).not.toBeNull();

      // CPP manager cannot generate token for a CPW guest
      const { data: oneCpw } = await adminClient
        .from('guests')
        .select('id')
        .eq('owner_group', 'CPW')
        .is('archived_at', null)
        .limit(1)
        .single();
      const crossTok = await mgrCpp.client.rpc('generate_or_rotate_invitation_tokens', {
        p_wedding_slug: WEDDING_SLUG,
        p_guest_ids: [oneCpw!.id],
        p_rotate: false,
      });
      expect(crossTok.error).not.toBeNull();

      // CPP manager cannot hard-delete even after archiving
      await mgrCpp.client
        .from('guests')
        .update({ archived_at: new Date().toISOString(), status: 'ARCHIVED' })
        .eq('id', guestId);
      const hardDel = await mgrCpp.client.from('guests').delete().eq('id', guestId).select('id');
      expect(hardDel.data ?? []).toEqual([]);

      // CPP manager cannot modify global WA template
      const { data: globalTpl } = await adminClient
        .from('whatsapp_templates')
        .select('id, name')
        .is('owner_group', null)
        .limit(1)
        .single();
      const updGlobal = await mgrCpp.client
        .from('whatsapp_templates')
        .update({ name: 'Hijacked Global' })
        .eq('id', globalTpl!.id)
        .select('id');
      expect(updGlobal.data ?? []).toEqual([]);
    } finally {
      // Clean up test guest via super admin service role
      await adminClient.from('guests').delete().eq('id', guestId);
    }
  });

  it('validates secure token resolution, rotation invalidation, simulated-only WA constraint, and immutable activity_logs', async () => {
    const { data: created, error: createErr } = await superAdmin.client
      .from('guests')
      .insert({
        wedding_slug: WEDDING_SLUG,
        salutation: 'Bapak',
        name: 'Token Rotate Test',
        display_name: 'Token Rotate Test & Ibu',
        slug: `tok-rotate-${Date.now()}`,
        owner_group: 'CPP',
        max_guests: 2,
        phone: '+6281100088899',
        private_notes: 'DO-NOT-EXPOSE-PUBLIC',
      })
      .select('id')
      .single();
    expect(createErr).toBeNull();
    const guestId = created!.id as string;

    try {
      const gen1 = await superAdmin.client.rpc('generate_or_rotate_invitation_tokens', {
        p_wedding_slug: WEDDING_SLUG,
        p_guest_ids: [guestId],
        p_rotate: false,
      });
      expect(gen1.error).toBeNull();
      const token1 = (gen1.data as Array<{ token: string; token_version: number }>)[0]!;
      expect(token1.token.length).toBe(32);
      expect(token1.token_version).toBe(1);

      // Public anon lookup resolves ONLY non-sensitive display fields
      const resolved1 = await anonClient.rpc('resolve_invitation_by_token', {
        p_token: token1.token,
      });
      expect(resolved1.error).toBeNull();
      const pub = (resolved1.data as Array<Record<string, unknown>>)[0]!;
      expect(pub.display_name).toBe('Token Rotate Test & Ibu');
      expect(pub.max_guests).toBe(2);
      expect(pub).not.toHaveProperty('phone');
      expect(pub).not.toHaveProperty('private_notes');
      expect(pub).not.toHaveProperty('owner_group');

      // Rotate token -> old token immediately stops resolving
      const gen2 = await superAdmin.client.rpc('generate_or_rotate_invitation_tokens', {
        p_wedding_slug: WEDDING_SLUG,
        p_guest_ids: [guestId],
        p_rotate: true,
      });
      const token2 = (gen2.data as Array<{ token: string; token_version: number }>)[0]!;
      expect(token2.token).not.toBe(token1.token);
      expect(token2.token_version).toBe(2);

      const staleLookup = await anonClient.rpc('resolve_invitation_by_token', {
        p_token: token1.token,
      });
      expect(staleLookup.data).toEqual([]);

      // DB check constraint blocks non-simulated distribution_logs
      const nonSim = await superAdmin.client.from('distribution_logs').insert({
        wedding_slug: WEDDING_SLUG,
        guest_id: guestId,
        owner_group: 'CPP',
        channel: 'whatsapp_simulation',
        status: 'SIMULATED_SENT',
        rendered_message_preview: 'Test',
        is_simulated: false,
      });
      expect(nonSim.error).not.toBeNull();

      // Archiving invalidates active token resolution
      await superAdmin.client
        .from('guests')
        .update({ archived_at: new Date().toISOString(), status: 'ARCHIVED' })
        .eq('id', guestId);
      const archivedLookup = await anonClient.rpc('resolve_invitation_by_token', {
        p_token: token2.token,
      });
      expect(archivedLookup.data).toEqual([]);

      // activity_logs is immutable even for SUPER_ADMIN (and service_role via trigger!)
      const { data: latestLog } = await superAdmin.client
        .from('activity_logs')
        .select('id, metadata')
        .order('created_at', { ascending: false })
        .limit(1)
        .single();
      expect(latestLog).not.toBeNull();
      const rawJson = JSON.stringify(latestLog!.metadata);
      expect(rawJson).not.toContain(token1.token);
      expect(rawJson).not.toContain(token2.token);

      const updLog = await adminClient
        .from('activity_logs')
        .update({ summary: 'Tampered' })
        .eq('id', latestLog!.id);
      expect(updLog.error).not.toBeNull();

      const delLog = await adminClient.from('activity_logs').delete().eq('id', latestLog!.id);
      expect(delLog.error).not.toBeNull();
    } finally {
      await adminClient.from('guests').delete().eq('id', guestId);
    }
  });

  it('accurately distinguishes active invitation count from total invited pax', async () => {
    const dash = await superAdmin.client.rpc('get_dashboard_summary', {
      p_wedding_slug: WEDDING_SLUG,
    });
    expect(dash.error).toBeNull();
    const totals = (dash.data as { totals: { active_invitations: number; active_pax: number } }).totals;
    expect(totals.active_invitations).toBeGreaterThan(0);
    expect(totals.active_pax).toBeGreaterThan(totals.active_invitations);
  });

  it('enforces RLS on wa.me manual Click-to-Chat RPCs and daily progress', async () => {
    // anon & receptionist denied daily progress
    const anonProg = await anonClient.rpc('get_wa_me_daily_progress', {
      p_wedding_slug: WEDDING_SLUG,
    });
    expect(anonProg.error).not.toBeNull();

    const recProg = await receptionist.client.rpc('get_wa_me_daily_progress', {
      p_wedding_slug: WEDDING_SLUG,
    });
    expect(recProg.error).not.toBeNull();

    // Pick a CPW guest and confirm CPP manager & receptionist cannot record wa.me on it
    const { data: oneCpw } = await adminClient
      .from('guests')
      .select('id')
      .eq('owner_group', 'CPW')
      .is('archived_at', null)
      .limit(1)
      .single();

    const recRec = await receptionist.client.rpc('record_wa_me_distribution', {
      p_wedding_slug: WEDDING_SLUG,
      p_guest_id: oneCpw!.id,
      p_channel: 'wa_me_manual',
      p_rendered_message: 'Unauthorized',
    });
    expect(recRec.error).not.toBeNull();

    const crossRec = await mgrCpp.client.rpc('record_wa_me_distribution', {
      p_wedding_slug: WEDDING_SLUG,
      p_guest_id: oneCpw!.id,
      p_channel: 'wa_me_manual',
      p_rendered_message: 'Cross owner attempt',
    });
    expect(crossRec.error).not.toBeNull();

    // Create a temporary CPP guest, record wa_me_opened + wa_me_manual via CPP manager, verify status & progress
    const { data: tmpGuest } = await adminClient
      .from('guests')
      .insert({
        wedding_slug: WEDDING_SLUG,
        name: 'WA Me RLS Test',
        display_name: 'WA Me RLS Test',
        slug: `wame-rls-${Date.now()}`,
        owner_group: 'CPP',
        max_guests: 2,
        phone: '+6281100088776',
        status: 'READY',
      })
      .select('id')
      .single();

    try {
      const opened = await mgrCpp.client.rpc('record_wa_me_distribution', {
        p_wedding_slug: WEDDING_SLUG,
        p_guest_id: tmpGuest!.id,
        p_channel: 'wa_me_opened',
        p_rendered_message: 'Halo WA Me Test',
        p_sender_label: 'WA Pribadi Ferry (CPP)',
        p_is_simulated: true,
      });
      expect(opened.error).toBeNull();

      const confirmed = await mgrCpp.client.rpc('record_wa_me_distribution', {
        p_wedding_slug: WEDDING_SLUG,
        p_guest_id: tmpGuest!.id,
        p_channel: 'wa_me_manual',
        p_rendered_message: 'Halo WA Me Test',
        p_sender_label: 'WA Pribadi Ferry (CPP)',
        p_is_simulated: true,
      });
      expect(confirmed.error).toBeNull();

      const { data: refreshed } = await adminClient
        .from('guests')
        .select('status')
        .eq('id', tmpGuest!.id)
        .single();
      expect(refreshed?.status).toBe('SENT_WA_ME');

      const prog = await mgrCpp.client.rpc('get_wa_me_daily_progress', {
        p_wedding_slug: WEDDING_SLUG,
      });
      expect(prog.error).toBeNull();
      expect((prog.data as { sent_today_mine: number }).sent_today_mine).toBeGreaterThanOrEqual(1);
    } finally {
      await adminClient.from('guests').delete().eq('id', tmpGuest!.id);
    }
  });
});
