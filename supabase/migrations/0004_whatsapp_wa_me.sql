-- Milestone A extension: Manual Click-to-Chat (wa.me) daily sending queue support
-- Preserves strict simulation constraint (`is_simulated = true`) for `whatsapp_simulation` channel.
-- Never sends automated WhatsApp messages — operator clicks Send manually in their own WhatsApp app/web.

-- 1. Extend enums safely (additive, idempotent)
alter type public.guest_status add value if not exists 'SENT_WA_ME';
alter type public.distribution_status add value if not exists 'WA_ME_OPENED';
alter type public.distribution_status add value if not exists 'WA_ME_CONFIRMED';

-- 2. Extend distribution_logs constraints & metadata
alter table public.distribution_logs
  add column if not exists sender_label text check (sender_label is null or char_length(sender_label) <= 100);

alter table public.distribution_logs drop constraint if exists distribution_logs_channel_check;
alter table public.distribution_logs
  add constraint distribution_logs_channel_check
  check (channel in ('whatsapp_simulation', 'copy_message', 'copy_link', 'wa_me_opened', 'wa_me_manual'));

alter table public.distribution_logs drop constraint if exists distribution_logs_is_simulated_check;
alter table public.distribution_logs
  add constraint distribution_logs_is_simulated_check
  check (
    (channel = 'whatsapp_simulation' and is_simulated = true)
    or (channel in ('copy_message', 'copy_link', 'wa_me_opened', 'wa_me_manual'))
  );

create index if not exists idx_distribution_logs_daily_wa_me
  on public.distribution_logs (wedding_slug, channel, created_at desc)
  where channel = 'wa_me_manual';

-- Update insert RLS policy to preserve whatsapp_simulation invariant while allowing manual wa.me logs
drop policy if exists "Managers insert scoped simulated distribution logs" on public.distribution_logs;
create policy "Managers insert scoped distribution logs"
  on public.distribution_logs for insert
  to authenticated
  with check (
    public.can_manage_owner_group(wedding_slug, owner_group)
    and (
      (channel = 'whatsapp_simulation' and is_simulated = true)
      or channel in ('copy_message', 'copy_link', 'wa_me_opened', 'wa_me_manual')
    )
  );

-- 3. Record manual Click-to-Chat (wa.me) open or confirmed-sent event
create or replace function public.record_wa_me_distribution(
  p_wedding_slug text,
  p_guest_id uuid,
  p_channel text, -- 'wa_me_opened' | 'wa_me_manual'
  p_rendered_message text,
  p_template_id uuid default null,
  p_template_name text default null,
  p_sender_label text default null,
  p_is_simulated boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_role public.cms_role := public.current_cms_role();
  v_guest record;
  v_status public.distribution_status;
  v_log_id uuid;
begin
  if v_role not in ('SUPER_ADMIN'::public.cms_role, 'GUEST_MANAGER'::public.cms_role) then
    raise exception 'Akses ditolak: tidak memiliki izin mencatat distribusi WhatsApp' using errcode = '42501';
  end if;

  if p_channel not in ('wa_me_opened', 'wa_me_manual') then
    raise exception 'Channel wa.me tidak valid';
  end if;

  select g.id, g.wedding_slug, g.owner_group, g.display_name, g.phone_masked, g.archived_at
  into v_guest
  from public.guests g
  where g.id = p_guest_id
    and g.wedding_slug = p_wedding_slug;

  if not found or v_guest.archived_at is not null then
    raise exception 'Tamu aktif tidak ditemukan';
  end if;

  if not public.can_manage_owner_group(v_guest.wedding_slug, v_guest.owner_group) then
    raise exception 'Akses ditolak: tamu berada di luar grup kepemilikan Anda' using errcode = '42501';
  end if;

  v_status := case
    when p_channel = 'wa_me_manual' then 'WA_ME_CONFIRMED'::public.distribution_status
    else 'WA_ME_OPENED'::public.distribution_status
  end;

  insert into public.distribution_logs (
    wedding_slug,
    guest_id,
    owner_group,
    template_id,
    template_name,
    channel,
    status,
    recipient_phone_masked,
    rendered_message_preview,
    sender_label,
    is_simulated,
    actor_id,
    metadata
  )
  values (
    p_wedding_slug,
    v_guest.id,
    v_guest.owner_group,
    p_template_id,
    left(p_template_name, 100),
    p_channel,
    v_status,
    v_guest.phone_masked,
    left(coalesce(p_rendered_message, ''), 4500),
    left(p_sender_label, 100),
    coalesce(p_is_simulated, false),
    auth.uid(),
    jsonb_build_object(
      'mode', 'wa_me_click_to_chat',
      'sender_label', left(coalesce(p_sender_label, ''), 100)
    )
  )
  returning id into v_log_id;

  if p_channel = 'wa_me_manual' then
    update public.guests
    set status = 'SENT_WA_ME'
    where id = v_guest.id and archived_at is null;

    perform public.log_cms_activity(
      p_wedding_slug,
      'whatsapp.wa_me_sent',
      'guest',
      v_guest.id::text,
      v_guest.owner_group,
      format('Menandai undangan "%s" terkirim via wa.me', v_guest.display_name),
      jsonb_build_object(
        'channel', p_channel,
        'template_name', left(coalesce(p_template_name, ''), 100),
        'sender_label', left(coalesce(p_sender_label, ''), 100),
        'is_simulated', coalesce(p_is_simulated, false)
      )
    );
  end if;

  return v_log_id;
end;
$$;

-- 4. Today's progress counter (Asia/Jakarta calendar day) for wa.me daily batch queue
create or replace function public.get_wa_me_daily_progress(
  p_wedding_slug text default 'ferry-nurul'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth
as $$
declare
  v_role public.cms_role := public.current_cms_role();
  v_allowed_groups public.guest_owner_group[];
  v_day_start timestamptz :=
    date_trunc('day', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';
  v_sent_today_total bigint := 0;
  v_sent_today_mine bigint := 0;
  v_opened_today_mine bigint := 0;
  v_remaining_with_phone bigint := 0;
  v_remaining_pax bigint := 0;
  v_by_owner jsonb;
begin
  if v_role not in ('SUPER_ADMIN'::public.cms_role, 'GUEST_MANAGER'::public.cms_role) then
    raise exception 'Akses ditolak' using errcode = '42501';
  end if;

  v_allowed_groups := public.current_assigned_owner_groups(p_wedding_slug);

  select
    count(distinct dl.guest_id) filter (where dl.channel = 'wa_me_manual'),
    count(distinct dl.guest_id) filter (where dl.channel = 'wa_me_manual' and dl.actor_id = auth.uid()),
    count(distinct dl.guest_id) filter (where dl.channel = 'wa_me_opened' and dl.actor_id = auth.uid())
  into v_sent_today_total, v_sent_today_mine, v_opened_today_mine
  from public.distribution_logs dl
  where dl.wedding_slug = p_wedding_slug
    and dl.owner_group = any(v_allowed_groups)
    and dl.created_at >= v_day_start;

  select
    count(*) filter (where g.phone_normalized is not null),
    coalesce(sum(g.max_guests), 0)
  into v_remaining_with_phone, v_remaining_pax
  from public.guests g
  where g.wedding_slug = p_wedding_slug
    and g.archived_at is null
    and g.owner_group = any(v_allowed_groups)
    and g.status in ('DRAFT', 'READY');

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'owner_group', og.grp,
        'sent_today', coalesce(s.sent_today, 0),
        'remaining', coalesce(r.remaining, 0)
      )
      order by og.ord
    ),
    '[]'::jsonb
  )
  into v_by_owner
  from unnest(
    array['CPP','CPW','ORANG_TUA_CPP','ORANG_TUA_CPW']::public.guest_owner_group[]
  ) with ordinality as og(grp, ord)
  left join (
    select dl.owner_group, count(distinct dl.guest_id) as sent_today
    from public.distribution_logs dl
    where dl.wedding_slug = p_wedding_slug
      and dl.channel = 'wa_me_manual'
      and dl.created_at >= v_day_start
      and dl.owner_group = any(v_allowed_groups)
    group by dl.owner_group
  ) s on s.owner_group = og.grp
  left join (
    select g.owner_group, count(*) as remaining
    from public.guests g
    where g.wedding_slug = p_wedding_slug
      and g.archived_at is null
      and g.status in ('DRAFT', 'READY')
      and g.owner_group = any(v_allowed_groups)
    group by g.owner_group
  ) r on r.owner_group = og.grp
  where og.grp = any(v_allowed_groups);

  return jsonb_build_object(
    'sent_today_total', v_sent_today_total,
    'sent_today_mine', v_sent_today_mine,
    'opened_today_mine', v_opened_today_mine,
    'remaining_with_phone', v_remaining_with_phone,
    'remaining_pax', v_remaining_pax,
    'by_owner_group', v_by_owner
  );
end;
$$;

-- 5. Update dashboard summary RPC to include SENT_WA_ME cleanly alongside SENT_SIMULATED
create or replace function public.get_dashboard_summary(p_wedding_slug text default 'ferry-nurul')
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth
as $$
declare
  v_role public.cms_role;
  v_allowed_groups public.guest_owner_group[];
  v_totals jsonb;
  v_by_owner jsonb;
  v_by_category jsonb;
  v_by_status jsonb;
  v_by_session jsonb;
  v_by_tier jsonb;
  v_sim_sends bigint := 0;
  v_wa_me_sends bigint := 0;
  v_imports bigint := 0;
begin
  v_role := public.current_cms_role();
  if v_role is null then
    raise exception 'Akses ditolak: autentikasi diperlukan' using errcode = '42501';
  end if;

  if v_role = 'GUEST_MANAGER' then
    v_allowed_groups := public.current_assigned_owner_groups(p_wedding_slug);
  else
    v_allowed_groups := array[
      'CPP'::public.guest_owner_group,
      'CPW'::public.guest_owner_group,
      'ORANG_TUA_CPP'::public.guest_owner_group,
      'ORANG_TUA_CPW'::public.guest_owner_group
    ];
  end if;

  select jsonb_build_object(
    'active_invitations', count(*) filter (where g.archived_at is null),
    'active_pax', coalesce(sum(g.max_guests) filter (where g.archived_at is null), 0),
    'avg_pax', coalesce(round(avg(g.max_guests) filter (where g.archived_at is null), 2), 0),
    'archived_invitations', case when v_role = 'RECEPTIONIST' then null else count(*) filter (where g.archived_at is not null) end,
    'archived_pax', case when v_role = 'RECEPTIONIST' then null else coalesce(sum(g.max_guests) filter (where g.archived_at is not null), 0) end,
    'draft_invitations', count(*) filter (where g.archived_at is null and g.status = 'DRAFT'),
    'draft_pax', coalesce(sum(g.max_guests) filter (where g.archived_at is null and g.status = 'DRAFT'), 0),
    'ready_invitations', count(*) filter (where g.archived_at is null and g.status = 'READY'),
    'ready_pax', coalesce(sum(g.max_guests) filter (where g.archived_at is null and g.status = 'READY'), 0),
    'sent_simulated_invitations', count(*) filter (where g.archived_at is null and g.status = 'SENT_SIMULATED'),
    'sent_simulated_pax', coalesce(sum(g.max_guests) filter (where g.archived_at is null and g.status = 'SENT_SIMULATED'), 0),
    'sent_wa_me_invitations', count(*) filter (where g.archived_at is null and g.status = 'SENT_WA_ME'),
    'sent_wa_me_pax', coalesce(sum(g.max_guests) filter (where g.archived_at is null and g.status = 'SENT_WA_ME'), 0),
    'with_token_count', case when v_role = 'RECEPTIONIST' then null else count(*) filter (where g.archived_at is null and gi.id is not null and gi.revoked_at is null) end,
    'without_token_count', case when v_role = 'RECEPTIONIST' then null else count(*) filter (where g.archived_at is null and (gi.id is null or gi.revoked_at is not null)) end,
    'with_phone_count', case when v_role = 'RECEPTIONIST' then null else count(*) filter (where g.archived_at is null and g.phone_normalized is not null) end
  )
  into v_totals
  from public.guests g
  left join public.guest_invitations gi on gi.guest_id = g.id
  where g.wedding_slug = p_wedding_slug
    and g.owner_group = any(v_allowed_groups);

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'owner_group', og.grp,
        'invitations', coalesce(s.invitations, 0),
        'pax', coalesce(s.pax, 0),
        'draft', coalesce(s.draft, 0),
        'ready', coalesce(s.ready, 0),
        'sent_simulated', coalesce(s.sent_simulated, 0),
        'sent_wa_me', coalesce(s.sent_wa_me, 0)
      )
      order by og.ord
    ),
    '[]'::jsonb
  )
  into v_by_owner
  from unnest(
    array['CPP','CPW','ORANG_TUA_CPP','ORANG_TUA_CPW']::public.guest_owner_group[]
  ) with ordinality as og(grp, ord)
  left join (
    select
      g.owner_group,
      count(*) as invitations,
      coalesce(sum(g.max_guests), 0) as pax,
      count(*) filter (where g.status = 'DRAFT') as draft,
      count(*) filter (where g.status = 'READY') as ready,
      count(*) filter (where g.status = 'SENT_SIMULATED') as sent_simulated,
      count(*) filter (where g.status = 'SENT_WA_ME') as sent_wa_me
    from public.guests g
    where g.wedding_slug = p_wedding_slug
      and g.archived_at is null
      and g.owner_group = any(v_allowed_groups)
    group by g.owner_group
  ) s on s.owner_group = og.grp
  where og.grp = any(v_allowed_groups);

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'category_id', c.category_id,
        'code', c.code,
        'name', c.name,
        'color_token', c.color_token,
        'invitations', c.invitations,
        'pax', c.pax
      )
      order by c.invitations desc, c.name asc
    ),
    '[]'::jsonb
  )
  into v_by_category
  from (
    select
      gc.id as category_id,
      coalesce(gc.code, 'tanpa_kategori') as code,
      coalesce(gc.name, 'Tanpa Kategori') as name,
      coalesce(gc.color_token, 'slate') as color_token,
      count(*) as invitations,
      coalesce(sum(g.max_guests), 0) as pax
    from public.guests g
    left join public.guest_categories gc on gc.id = g.category_id
    where g.wedding_slug = p_wedding_slug
      and g.archived_at is null
      and g.owner_group = any(v_allowed_groups)
    group by gc.id, gc.code, gc.name, gc.color_token
  ) c;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'status', st.status,
        'invitations', coalesce(s.invitations, 0),
        'pax', coalesce(s.pax, 0)
      )
      order by st.ord
    ),
    '[]'::jsonb
  )
  into v_by_status
  from unnest(array['DRAFT','READY','SENT_WA_ME','SENT_SIMULATED']::public.guest_status[]) with ordinality as st(status, ord)
  left join (
    select g.status, count(*) as invitations, coalesce(sum(g.max_guests), 0) as pax
    from public.guests g
    where g.wedding_slug = p_wedding_slug
      and g.archived_at is null
      and g.owner_group = any(v_allowed_groups)
    group by g.status
  ) s on s.status = st.status;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'session_access', se.session_access,
        'invitations', coalesce(s.invitations, 0),
        'pax', coalesce(s.pax, 0)
      )
      order by se.ord
    ),
    '[]'::jsonb
  )
  into v_by_session
  from unnest(array['AKAD','RESEPSI','BOTH']::public.event_session_access[]) with ordinality as se(session_access, ord)
  left join (
    select g.session_access, count(*) as invitations, coalesce(sum(g.max_guests), 0) as pax
    from public.guests g
    where g.wedding_slug = p_wedding_slug
      and g.archived_at is null
      and g.owner_group = any(v_allowed_groups)
    group by g.session_access
  ) s on s.session_access = se.session_access;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'tier', ti.tier,
        'invitations', coalesce(s.invitations, 0),
        'pax', coalesce(s.pax, 0)
      )
      order by ti.ord
    ),
    '[]'::jsonb
  )
  into v_by_tier
  from unnest(array['VVIP','VIP','FAMILY','REGULAR']::public.invitation_tier[]) with ordinality as ti(tier, ord)
  left join (
    select g.tier, count(*) as invitations, coalesce(sum(g.max_guests), 0) as pax
    from public.guests g
    where g.wedding_slug = p_wedding_slug
      and g.archived_at is null
      and g.owner_group = any(v_allowed_groups)
    group by g.tier
  ) s on s.tier = ti.tier;

  if v_role <> 'RECEPTIONIST' then
    select
      count(*) filter (where dl.channel = 'whatsapp_simulation'),
      count(*) filter (where dl.channel = 'wa_me_manual')
    into v_sim_sends, v_wa_me_sends
    from public.distribution_logs dl
    where dl.wedding_slug = p_wedding_slug
      and dl.owner_group = any(v_allowed_groups);

    select count(*) into v_imports
    from public.import_batches ib
    where ib.wedding_slug = p_wedding_slug
      and (v_role = 'SUPER_ADMIN' or ib.actor_id = auth.uid());
  end if;

  return jsonb_build_object(
    'role', v_role,
    'assigned_owner_groups', to_jsonb(v_allowed_groups),
    'totals', v_totals,
    'by_owner_group', v_by_owner,
    'by_category', v_by_category,
    'by_status', v_by_status,
    'by_session', v_by_session,
    'by_tier', v_by_tier,
    'total_simulated_sends', case when v_role = 'RECEPTIONIST' then null else v_sim_sends end,
    'total_wa_me_sends', case when v_role = 'RECEPTIONIST' then null else v_wa_me_sends end,
    'total_import_batches', case when v_role = 'RECEPTIONIST' then null else v_imports end
  );
end;
$$;

-- 6. Function Execute Grants (NEVER grant to anon!)
revoke all on function public.record_wa_me_distribution(text, uuid, text, text, uuid, text, text, boolean) from public, anon;
revoke all on function public.get_wa_me_daily_progress(text) from public, anon;

grant execute on function public.record_wa_me_distribution(text, uuid, text, text, uuid, text, text, boolean) to authenticated, service_role;
grant execute on function public.get_wa_me_daily_progress(text) to authenticated, service_role;
