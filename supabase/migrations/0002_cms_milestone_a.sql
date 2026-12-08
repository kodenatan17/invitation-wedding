-- Milestone A: Ferry & Nurul Wedding Management CMS
-- Extends 0001_initial_schema.sql non-destructively (preserves apps/wedding 2D & 3D Diorama).
-- Local development & Supabase Local ready (RLS, RPC, triggers, indexes for 5,000+ rows).

create schema if not exists extensions;
create extension if not exists "pgcrypto" with schema extensions;
create extension if not exists "pg_trgm" with schema extensions;

-- ---------------------------------------------------------------------------
-- 1. Enums
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'cms_role' and typnamespace = 'public'::regnamespace) then
    create type public.cms_role as enum ('SUPER_ADMIN', 'GUEST_MANAGER', 'RECEPTIONIST');
  end if;

  if not exists (select 1 from pg_type where typname = 'guest_owner_group' and typnamespace = 'public'::regnamespace) then
    create type public.guest_owner_group as enum ('CPP', 'CPW', 'ORANG_TUA_CPP', 'ORANG_TUA_CPW');
  end if;

  if not exists (select 1 from pg_type where typname = 'guest_status' and typnamespace = 'public'::regnamespace) then
    create type public.guest_status as enum ('DRAFT', 'READY', 'SENT_SIMULATED', 'ARCHIVED');
  end if;

  if not exists (select 1 from pg_type where typname = 'event_session_access' and typnamespace = 'public'::regnamespace) then
    create type public.event_session_access as enum ('AKAD', 'RESEPSI', 'BOTH');
  end if;

  if not exists (select 1 from pg_type where typname = 'invitation_tier' and typnamespace = 'public'::regnamespace) then
    create type public.invitation_tier as enum ('REGULAR', 'VIP', 'VVIP', 'FAMILY');
  end if;

  if not exists (select 1 from pg_type where typname = 'distribution_status' and typnamespace = 'public'::regnamespace) then
    create type public.distribution_status as enum ('SIMULATED_QUEUED', 'SIMULATED_SENT', 'SIMULATED_FAILED', 'COPIED');
  end if;

  if not exists (select 1 from pg_type where typname = 'whatsapp_tone' and typnamespace = 'public'::regnamespace) then
    create type public.whatsapp_tone as enum ('formal', 'semi_formal', 'akrab', 'islami');
  end if;

  if not exists (select 1 from pg_type where typname = 'duplicate_strategy' and typnamespace = 'public'::regnamespace) then
    create type public.duplicate_strategy as enum ('skip', 'update', 'keep_name_dup');
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Utility Functions (Token, Phone Normalization & Masking)
-- ---------------------------------------------------------------------------
create or replace function public.generate_secure_token(p_bytes integer default 24)
returns text
language plpgsql
volatile
set search_path = public, extensions
as $$
declare
  v_b64 text;
begin
  if p_bytes < 16 or p_bytes > 64 then
    raise exception 'Token byte length must be between 16 and 64';
  end if;
  v_b64 := encode(extensions.gen_random_bytes(p_bytes), 'base64');
  return replace(replace(replace(rtrim(v_b64, '='), '+', '-'), '/', '_'), E'\n', '');
end;
$$;

create or replace function public.normalize_id_phone(p_raw text)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  v_digits text;
begin
  if p_raw is null or btrim(p_raw) = '' then
    return null;
  end if;
  v_digits := regexp_replace(p_raw, '[^0-9]', '', 'g');
  if v_digits = '' then
    return null;
  end if;
  if left(v_digits, 2) = '00' then
    v_digits := substr(v_digits, 3);
  elsif left(v_digits, 1) = '0' then
    v_digits := '62' || substr(v_digits, 2);
  elsif left(v_digits, 1) = '8' then
    v_digits := '62' || v_digits;
  end if;
  if char_length(v_digits) < 9 or char_length(v_digits) > 16 then
    return null;
  end if;
  return v_digits;
end;
$$;

create or replace function public.mask_id_phone(p_normalized text)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  v_len integer;
begin
  if p_normalized is null or btrim(p_normalized) = '' then
    return null;
  end if;
  v_len := char_length(p_normalized);
  if v_len <= 7 then
    return '+•••-••••';
  end if;
  if left(p_normalized, 2) = '62' and v_len >= 10 then
    return '+62 ' || substr(p_normalized, 3, 3) || '-••••-' || right(p_normalized, 4);
  end if;
  return '+' || left(p_normalized, 3) || '-••••-' || right(p_normalized, 4);
end;
$$;

create or replace function public.slugify_guest_label(p_text text)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  v_slug text;
begin
  v_slug := lower(coalesce(p_text, 'tamu'));
  v_slug := regexp_replace(v_slug, '[^a-z0-9]+', '-', 'g');
  v_slug := regexp_replace(v_slug, '^-+|-+$', '', 'g');
  if v_slug = '' then
    v_slug := 'tamu';
  end if;
  return left(v_slug, 48);
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Staff Profiles & Scoped Group Assignments
-- ---------------------------------------------------------------------------
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null check (char_length(btrim(full_name)) between 1 and 120),
  role public.cms_role not null default 'RECEPTIONIST',
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_user_profiles_updated_at on public.user_profiles;
create trigger trg_user_profiles_updated_at
  before update on public.user_profiles
  for each row execute function public.set_updated_at();

create table if not exists public.user_owner_group_assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  wedding_slug text not null references public.weddings(slug) on delete cascade,
  owner_group public.guest_owner_group not null,
  created_at timestamptz not null default now(),
  unique (user_id, wedding_slug, owner_group)
);

create index if not exists idx_user_owner_assignments_lookup
  on public.user_owner_group_assignments (user_id, wedding_slug, owner_group);

-- Automatically provision an INACTIVE, lowest-privilege profile on auth.users insert.
-- Deliberately ignores user_metadata.role to prevent self-signup privilege escalation.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_name text;
begin
  v_name := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '');
  if v_name is null then
    v_name := split_part(coalesce(new.email, 'pengguna'), '@', 1);
  end if;

  insert into public.user_profiles (id, email, full_name, role, is_active)
  values (new.id, lower(new.email), left(v_name, 120), 'RECEPTIONIST', false)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Authorization helpers (SECURITY DEFINER to avoid recursive RLS lookups)
create or replace function public.current_cms_role()
returns public.cms_role
language sql
stable
security definer
set search_path = public, auth
as $$
  select up.role
  from public.user_profiles up
  where up.id = auth.uid()
    and up.is_active = true
  limit 1;
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select coalesce(public.current_cms_role() = 'SUPER_ADMIN'::public.cms_role, false);
$$;

create or replace function public.current_assigned_owner_groups(p_wedding_slug text default 'ferry-nurul')
returns public.guest_owner_group[]
language sql
stable
security definer
set search_path = public, auth
as $$
  select case
    when public.is_super_admin() then
      array[
        'CPP'::public.guest_owner_group,
        'CPW'::public.guest_owner_group,
        'ORANG_TUA_CPP'::public.guest_owner_group,
        'ORANG_TUA_CPW'::public.guest_owner_group
      ]
    when public.current_cms_role() = 'GUEST_MANAGER'::public.cms_role then
      coalesce(
        (
          select array_agg(a.owner_group order by a.owner_group)
          from public.user_owner_group_assignments a
          where a.user_id = auth.uid()
            and a.wedding_slug = p_wedding_slug
        ),
        array[]::public.guest_owner_group[]
      )
    else
      array[]::public.guest_owner_group[]
  end;
$$;

create or replace function public.can_manage_owner_group(
  p_wedding_slug text,
  p_owner_group public.guest_owner_group
)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select case
    when public.is_super_admin() then true
    when public.current_cms_role() = 'GUEST_MANAGER'::public.cms_role then
      exists (
        select 1
        from public.user_owner_group_assignments a
        where a.user_id = auth.uid()
          and a.wedding_slug = p_wedding_slug
          and a.owner_group = p_owner_group
      )
    else false
  end;
$$;

-- Anti-escalation & last-admin guard on user_profiles.
-- Runs SECURITY INVOKER so `current_user` reflects the actual caller role (never 'postgres' for JWT calls).
create or replace function public.guard_user_profile_changes()
returns trigger
language plpgsql
security invoker
set search_path = public, auth
as $$
declare
  v_jwt_role text := coalesce(nullif(auth.role(), ''), nullif(current_setting('request.jwt.claim.role', true), ''), '');
  v_other_admins integer;
begin
  -- Allow migrations / local superuser scripts (when no JWT is active) and explicit service_role calls only
  if (v_jwt_role = '' and current_user in ('postgres', 'supabase_admin', 'supabase_auth_admin'))
     or v_jwt_role = 'service_role'
     or current_user = 'service_role' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  if tg_op = 'DELETE' then
    if not public.is_super_admin() then
      raise exception 'Hanya SUPER_ADMIN yang dapat menghapus profil pengguna' using errcode = '42501';
    end if;
    if old.id = auth.uid() then
      raise exception 'Tidak dapat menghapus akun sendiri' using errcode = '42501';
    end if;
    if old.role = 'SUPER_ADMIN' and old.is_active then
      select count(*) into v_other_admins
      from public.user_profiles
      where role = 'SUPER_ADMIN' and is_active = true and id <> old.id;
      if v_other_admins = 0 then
        raise exception 'Harus tersisa minimal satu SUPER_ADMIN aktif' using errcode = '42501';
      end if;
    end if;
    return old;
  end if;

  -- UPDATE guard
  if new.role is distinct from old.role
     or new.is_active is distinct from old.is_active
     or new.email is distinct from old.email then
    if not public.is_super_admin() then
      raise exception 'Eskalasi peran atau perubahan status akun ditolak' using errcode = '42501';
    end if;
    if old.id = auth.uid() and (new.role is distinct from old.role or new.is_active = false) then
      raise exception 'Tidak dapat menurunkan peran atau menonaktifkan akun sendiri' using errcode = '42501';
    end if;
    if old.role = 'SUPER_ADMIN' and old.is_active and (new.role <> 'SUPER_ADMIN' or new.is_active = false) then
      select count(*) into v_other_admins
      from public.user_profiles
      where role = 'SUPER_ADMIN' and is_active = true and id <> old.id;
      if v_other_admins = 0 then
        raise exception 'Harus tersisa minimal satu SUPER_ADMIN aktif' using errcode = '42501';
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_user_profile_changes on public.user_profiles;
create trigger trg_guard_user_profile_changes
  before update or delete on public.user_profiles
  for each row execute function public.guard_user_profile_changes();

-- ---------------------------------------------------------------------------
-- 4. Guest Relationship Categories
-- ---------------------------------------------------------------------------
create table if not exists public.guest_categories (
  id uuid primary key default gen_random_uuid(),
  wedding_slug text not null references public.weddings(slug) on delete cascade,
  code text not null check (code ~ '^[a-z0-9_]{2,48}$'),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  description text check (description is null or char_length(description) <= 240),
  color_token text not null default 'sage'
    check (color_token in ('gold', 'sage', 'navy', 'rose', 'amber', 'slate', 'plum', 'teal')),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (wedding_slug, code)
);

drop trigger if exists trg_guest_categories_updated_at on public.guest_categories;
create trigger trg_guest_categories_updated_at
  before update on public.guest_categories
  for each row execute function public.set_updated_at();

create index if not exists idx_guest_categories_wedding
  on public.guest_categories (wedding_slug, sort_order, name);

-- ---------------------------------------------------------------------------
-- 5. Extend Guests Table (Preserves 0001_initial_schema.sql columns)
-- ---------------------------------------------------------------------------
alter table public.guests drop constraint if exists guests_max_guests_check;
alter table public.guests add constraint guests_max_guests_check check (max_guests between 1 and 10);

alter table public.guests
  add column if not exists salutation text check (salutation is null or char_length(salutation) <= 40),
  add column if not exists display_name text,
  add column if not exists owner_group public.guest_owner_group not null default 'CPP',
  add column if not exists category_id uuid references public.guest_categories(id) on delete set null,
  add column if not exists tier public.invitation_tier not null default 'REGULAR',
  add column if not exists session_access public.event_session_access not null default 'BOTH',
  add column if not exists phone_normalized text,
  add column if not exists phone_masked text,
  add column if not exists city text check (city is null or char_length(city) <= 80),
  add column if not exists companion_label text check (companion_label is null or char_length(companion_label) <= 60),
  add column if not exists tags text[] not null default '{}',
  add column if not exists status public.guest_status not null default 'DRAFT',
  add column if not exists private_notes text check (private_notes is null or char_length(private_notes) <= 1000),
  -- Future-milestone schema hooks (unused in Milestone A UI flows)
  add column if not exists seat_table_label text check (seat_table_label is null or char_length(seat_table_label) <= 40),
  add column if not exists souvenir_quota integer not null default 1 check (souvenir_quota between 0 and 10),
  -- Soft archive & audit metadata
  add column if not exists archived_at timestamptz,
  add column if not exists archived_by uuid references public.user_profiles(id) on delete set null,
  add column if not exists created_by uuid references public.user_profiles(id) on delete set null,
  add column if not exists updated_by uuid references public.user_profiles(id) on delete set null,
  add column if not exists updated_at timestamptz not null default now();

update public.guests
set display_name = name
where display_name is null;

alter table public.guests
  alter column display_name set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'guests_display_name_len_check'
      and conrelid = 'public.guests'::regclass
  ) then
    alter table public.guests
      add constraint guests_display_name_len_check
      check (char_length(btrim(display_name)) between 1 and 120);
  end if;
end $$;

-- Full-text search vector intentionally EXCLUDES phone and private_notes
-- so search can never leak sensitive values to restricted roles.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'guests'
      and column_name = 'search_vector'
  ) then
    alter table public.guests
      add column search_vector tsvector generated always as (
        to_tsvector(
          'simple',
          coalesce(name, '') || ' ' ||
          coalesce(display_name, '') || ' ' ||
          coalesce(salutation, '') || ' ' ||
          coalesce(city, '') || ' ' ||
          coalesce(group_label, '') || ' ' ||
          coalesce(companion_label, '') || ' ' ||
          coalesce(slug, '')
        )
      ) stored;
  end if;
end $$;

-- High-volume indexes (tuned for 5,000+ rows)
create index if not exists idx_guests_active_filter
  on public.guests (wedding_slug, owner_group, status, created_at desc)
  where archived_at is null;

create index if not exists idx_guests_archived_filter
  on public.guests (wedding_slug, archived_at desc)
  where archived_at is not null;

create index if not exists idx_guests_category
  on public.guests (wedding_slug, category_id)
  where archived_at is null;

create index if not exists idx_guests_tier_session
  on public.guests (wedding_slug, tier, session_access)
  where archived_at is null;

create index if not exists idx_guests_phone_dup
  on public.guests (wedding_slug, phone_normalized)
  where phone_normalized is not null and archived_at is null;

create index if not exists idx_guests_display_name_dup
  on public.guests (wedding_slug, lower(btrim(display_name)))
  where archived_at is null;

create index if not exists idx_guests_search_vector
  on public.guests using gin (search_vector);

create index if not exists idx_guests_display_name_trgm
  on public.guests using gin (display_name extensions.gin_trgm_ops);

create index if not exists idx_guests_name_trgm
  on public.guests using gin (name extensions.gin_trgm_ops);

create index if not exists idx_guests_tags_gin
  on public.guests using gin (tags);

create or replace function public.normalize_guest_before_write()
returns trigger
language plpgsql
set search_path = public, auth, extensions
as $$
begin
  new.name := left(regexp_replace(btrim(coalesce(new.name, '')), '\s+', ' ', 'g'), 120);
  if new.display_name is null or btrim(new.display_name) = '' then
    new.display_name := new.name;
  else
    new.display_name := left(regexp_replace(btrim(new.display_name), '\s+', ' ', 'g'), 120);
  end if;

  if new.salutation is not null then
    new.salutation := nullif(btrim(new.salutation), '');
  end if;
  if new.city is not null then
    new.city := nullif(btrim(new.city), '');
  end if;
  if new.companion_label is not null then
    new.companion_label := nullif(btrim(new.companion_label), '');
  end if;
  if new.private_notes is not null then
    new.private_notes := nullif(btrim(new.private_notes), '');
  end if;
  if new.phone is not null then
    new.phone := nullif(btrim(new.phone), '');
  end if;

  new.phone_normalized := public.normalize_id_phone(new.phone);
  new.phone_masked := public.mask_id_phone(new.phone_normalized);

  if new.slug is null or btrim(new.slug) = '' then
    new.slug := public.slugify_guest_label(new.display_name) || '-' || left(replace(gen_random_uuid()::text, '-', ''), 6);
  else
    new.slug := left(regexp_replace(lower(btrim(new.slug)), '[^a-z0-9-]+', '-', 'g'), 80);
  end if;

  -- Keep status & archived_at consistent
  if new.archived_at is not null then
    new.status := 'ARCHIVED';
    if new.archived_by is null then
      new.archived_by := auth.uid();
    end if;
  elsif new.status = 'ARCHIVED' then
    new.archived_at := now();
    if new.archived_by is null then
      new.archived_by := auth.uid();
    end if;
  else
    new.archived_by := null;
  end if;

  if tg_op = 'INSERT' and new.created_by is null then
    new.created_by := auth.uid();
  end if;
  if auth.uid() is not null then
    new.updated_by := auth.uid();
  end if;
  new.updated_at := now();

  return new;
end;
$$;

drop trigger if exists trg_normalize_guest_before_write on public.guests;
create trigger trg_normalize_guest_before_write
  before insert or update on public.guests
  for each row execute function public.normalize_guest_before_write();

-- ---------------------------------------------------------------------------
-- 6. Personalized Invitation Tokens (1:1 separated table)
-- ---------------------------------------------------------------------------
create table if not exists public.guest_invitations (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid not null unique references public.guests(id) on delete cascade,
  wedding_slug text not null references public.weddings(slug) on delete cascade,
  owner_group public.guest_owner_group not null,
  token text not null unique default public.generate_secure_token(24)
    check (char_length(token) between 22 and 96),
  token_version integer not null default 1 check (token_version >= 1),
  -- Future-milestone schema hook for QR Guest Pass (unused in Milestone A)
  qr_pass_code text unique,
  generated_by uuid references public.user_profiles(id) on delete set null,
  generated_at timestamptz not null default now(),
  rotated_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_guest_invitations_updated_at on public.guest_invitations;
create trigger trg_guest_invitations_updated_at
  before update on public.guest_invitations
  for each row execute function public.set_updated_at();

create index if not exists idx_guest_invitations_owner
  on public.guest_invitations (wedding_slug, owner_group);

create index if not exists idx_guest_invitations_active_token
  on public.guest_invitations (token)
  where revoked_at is null;

-- Keep owner_group & wedding_slug on guest_invitations locked to parent guest
create or replace function public.sync_invitation_from_guest_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_guest record;
begin
  select wedding_slug, owner_group into v_guest
  from public.guests
  where id = new.guest_id;

  if not found then
    raise exception 'Tamu tidak ditemukan';
  end if;

  new.wedding_slug := v_guest.wedding_slug;
  new.owner_group := v_guest.owner_group;
  return new;
end;
$$;

drop trigger if exists trg_sync_invitation_from_guest_insert on public.guest_invitations;
create trigger trg_sync_invitation_from_guest_insert
  before insert or update of guest_id on public.guest_invitations
  for each row execute function public.sync_invitation_from_guest_insert();

-- ---------------------------------------------------------------------------
-- 7. WhatsApp Message Templates
-- ---------------------------------------------------------------------------
create table if not exists public.whatsapp_templates (
  id uuid primary key default gen_random_uuid(),
  wedding_slug text not null references public.weddings(slug) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 100),
  owner_group public.guest_owner_group, -- NULL = global template editable only by SUPER_ADMIN
  category_id uuid references public.guest_categories(id) on delete set null,
  tone public.whatsapp_tone not null default 'formal',
  body text not null check (char_length(btrim(body)) between 10 and 4000),
  is_default boolean not null default false,
  is_active boolean not null default true,
  created_by uuid references public.user_profiles(id) on delete set null,
  updated_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_whatsapp_templates_updated_at on public.whatsapp_templates;
create trigger trg_whatsapp_templates_updated_at
  before update on public.whatsapp_templates
  for each row execute function public.set_updated_at();

create index if not exists idx_whatsapp_templates_wedding
  on public.whatsapp_templates (wedding_slug, owner_group, is_active);

-- ---------------------------------------------------------------------------
-- 8. Simulated Distribution Logs (Strict Development Guard: is_simulated = true)
-- ---------------------------------------------------------------------------
create table if not exists public.distribution_logs (
  id uuid primary key default gen_random_uuid(),
  wedding_slug text not null references public.weddings(slug) on delete cascade,
  guest_id uuid not null references public.guests(id) on delete cascade,
  owner_group public.guest_owner_group not null,
  template_id uuid references public.whatsapp_templates(id) on delete set null,
  template_name text,
  channel text not null default 'whatsapp_simulation'
    check (channel in ('whatsapp_simulation', 'copy_message', 'copy_link')),
  status public.distribution_status not null default 'SIMULATED_SENT',
  recipient_phone_masked text,
  rendered_message_preview text not null check (char_length(rendered_message_preview) <= 4500),
  is_simulated boolean not null default true check (is_simulated = true),
  batch_id uuid,
  actor_id uuid references public.user_profiles(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_distribution_logs_lookup
  on public.distribution_logs (wedding_slug, owner_group, created_at desc);

create index if not exists idx_distribution_logs_guest
  on public.distribution_logs (guest_id, created_at desc);

create index if not exists idx_distribution_logs_batch
  on public.distribution_logs (batch_id)
  where batch_id is not null;

-- Propagate owner_group reassignment from guests to invitations & distribution_logs
create or replace function public.propagate_guest_owner_group()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.owner_group is distinct from old.owner_group then
    update public.guest_invitations
    set owner_group = new.owner_group
    where guest_id = new.id;

    update public.distribution_logs
    set owner_group = new.owner_group
    where guest_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_propagate_guest_owner_group on public.guests;
create trigger trg_propagate_guest_owner_group
  after update of owner_group on public.guests
  for each row execute function public.propagate_guest_owner_group();

-- ---------------------------------------------------------------------------
-- 9. Import Batches
-- ---------------------------------------------------------------------------
create table if not exists public.import_batches (
  id uuid primary key default gen_random_uuid(),
  wedding_slug text not null references public.weddings(slug) on delete cascade,
  file_name text not null check (char_length(file_name) between 1 and 200),
  file_type text not null check (file_type in ('csv', 'xlsx')),
  duplicate_strategy public.duplicate_strategy not null default 'skip',
  total_rows integer not null default 0 check (total_rows >= 0),
  inserted_rows integer not null default 0 check (inserted_rows >= 0),
  updated_rows integer not null default 0 check (updated_rows >= 0),
  skipped_duplicate_rows integer not null default 0 check (skipped_duplicate_rows >= 0),
  error_rows integer not null default 0 check (error_rows >= 0),
  summary jsonb not null default '{}'::jsonb,
  actor_id uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_import_batches_wedding
  on public.import_batches (wedding_slug, created_at desc);

-- ---------------------------------------------------------------------------
-- 10. Immutable Activity Logs (Audit Trail)
-- ---------------------------------------------------------------------------
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  wedding_slug text not null references public.weddings(slug) on delete cascade,
  actor_id uuid references public.user_profiles(id) on delete set null,
  actor_email text,
  actor_role public.cms_role,
  action text not null check (char_length(action) between 3 and 80),
  entity_type text not null check (char_length(entity_type) between 2 and 60),
  entity_id text,
  owner_group public.guest_owner_group,
  summary text not null check (char_length(summary) between 1 and 300),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_activity_logs_wedding
  on public.activity_logs (wedding_slug, created_at desc);

create index if not exists idx_activity_logs_owner
  on public.activity_logs (wedding_slug, owner_group, created_at desc);

create index if not exists idx_activity_logs_action
  on public.activity_logs (wedding_slug, action, created_at desc);

-- Prevent ANY update or delete on activity_logs even via SQL/triggers except schema owner cleanup
create or replace function public.prevent_activity_log_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'activity_logs bersifat immutable dan tidak dapat diubah atau dihapus' using errcode = '42501';
end;
$$;

drop trigger if exists trg_prevent_activity_log_update on public.activity_logs;
create trigger trg_prevent_activity_log_update
  before update on public.activity_logs
  for each row execute function public.prevent_activity_log_mutation();

drop trigger if exists trg_prevent_activity_log_delete on public.activity_logs;
create trigger trg_prevent_activity_log_delete
  before delete on public.activity_logs
  for each row execute function public.prevent_activity_log_mutation();

-- Optional non-breaking future-milestone hook on rsvps (unused in Milestone A UI)
alter table public.rsvps
  add column if not exists guest_id uuid references public.guests(id) on delete set null;

-- ---------------------------------------------------------------------------
-- 11. Row Level Security Policies
-- ---------------------------------------------------------------------------
alter table public.user_profiles enable row level security;
alter table public.user_owner_group_assignments enable row level security;
alter table public.guest_categories enable row level security;
alter table public.guests enable row level security;
alter table public.guest_invitations enable row level security;
alter table public.whatsapp_templates enable row level security;
alter table public.distribution_logs enable row level security;
alter table public.import_batches enable row level security;
alter table public.activity_logs enable row level security;

-- Drop overly permissive 0001 policies
drop policy if exists "Authenticated manage weddings" on public.weddings;
drop policy if exists "Authenticated manage guests" on public.guests;
drop policy if exists "Authenticated moderate rsvps" on public.rsvps;
drop policy if exists "Authenticated delete rsvps" on public.rsvps;

-- weddings
create policy "Super admin manage weddings"
  on public.weddings for all
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- rsvps (public select/insert policies from 0001 remain intact for apps/wedding)
create policy "Super admin moderate rsvps"
  on public.rsvps for update
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "Super admin delete rsvps"
  on public.rsvps for delete
  to authenticated
  using (public.is_super_admin());

-- user_profiles
create policy "Users read own profile or super admin reads all"
  on public.user_profiles for select
  to authenticated
  using (id = auth.uid() or public.is_super_admin());

create policy "Users update own name or super admin updates profiles"
  on public.user_profiles for update
  to authenticated
  using (id = auth.uid() or public.is_super_admin())
  with check (
    public.is_super_admin()
    or (
      id = auth.uid()
      and role = public.current_cms_role()
      and is_active = true
    )
  );

create policy "Super admin insert profiles"
  on public.user_profiles for insert
  to authenticated
  with check (public.is_super_admin());

-- user_owner_group_assignments
create policy "Users read own owner group assignments"
  on public.user_owner_group_assignments for select
  to authenticated
  using (user_id = auth.uid() or public.is_super_admin());

create policy "Super admin manage owner group assignments"
  on public.user_owner_group_assignments for all
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- guest_categories
create policy "Active staff read guest categories"
  on public.guest_categories for select
  to authenticated
  using (public.current_cms_role() is not null);

create policy "Super admin manage guest categories"
  on public.guest_categories for all
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- guests (DENIED for anon AND RECEPTIONIST — receptionist uses restricted RPC only)
create policy "Managers read scoped guests"
  on public.guests for select
  to authenticated
  using (public.can_manage_owner_group(wedding_slug, owner_group));

create policy "Managers insert scoped guests"
  on public.guests for insert
  to authenticated
  with check (public.can_manage_owner_group(wedding_slug, owner_group));

create policy "Managers update scoped guests"
  on public.guests for update
  to authenticated
  using (public.can_manage_owner_group(wedding_slug, owner_group))
  with check (public.can_manage_owner_group(wedding_slug, owner_group));

create policy "Super admin delete archived guests"
  on public.guests for delete
  to authenticated
  using (public.is_super_admin() and archived_at is not null);

-- guest_invitations (DENIED for anon AND RECEPTIONIST)
create policy "Managers read scoped invitations"
  on public.guest_invitations for select
  to authenticated
  using (public.can_manage_owner_group(wedding_slug, owner_group));

create policy "Managers insert scoped invitations"
  on public.guest_invitations for insert
  to authenticated
  with check (public.can_manage_owner_group(wedding_slug, owner_group));

create policy "Managers update scoped invitations"
  on public.guest_invitations for update
  to authenticated
  using (public.can_manage_owner_group(wedding_slug, owner_group))
  with check (public.can_manage_owner_group(wedding_slug, owner_group));

create policy "Super admin delete invitations"
  on public.guest_invitations for delete
  to authenticated
  using (public.is_super_admin());

-- whatsapp_templates (DENIED for anon AND RECEPTIONIST)
create policy "Managers read global or scoped whatsapp templates"
  on public.whatsapp_templates for select
  to authenticated
  using (
    public.is_super_admin()
    or (
      public.current_cms_role() = 'GUEST_MANAGER'::public.cms_role
      and (owner_group is null or public.can_manage_owner_group(wedding_slug, owner_group))
    )
  );

create policy "Managers insert scoped whatsapp templates"
  on public.whatsapp_templates for insert
  to authenticated
  with check (
    public.is_super_admin()
    or (
      public.current_cms_role() = 'GUEST_MANAGER'::public.cms_role
      and owner_group is not null
      and public.can_manage_owner_group(wedding_slug, owner_group)
    )
  );

create policy "Managers update scoped whatsapp templates"
  on public.whatsapp_templates for update
  to authenticated
  using (
    public.is_super_admin()
    or (
      public.current_cms_role() = 'GUEST_MANAGER'::public.cms_role
      and owner_group is not null
      and public.can_manage_owner_group(wedding_slug, owner_group)
    )
  )
  with check (
    public.is_super_admin()
    or (
      public.current_cms_role() = 'GUEST_MANAGER'::public.cms_role
      and owner_group is not null
      and public.can_manage_owner_group(wedding_slug, owner_group)
    )
  );

create policy "Managers delete scoped whatsapp templates"
  on public.whatsapp_templates for delete
  to authenticated
  using (
    public.is_super_admin()
    or (
      public.current_cms_role() = 'GUEST_MANAGER'::public.cms_role
      and owner_group is not null
      and public.can_manage_owner_group(wedding_slug, owner_group)
    )
  );

-- distribution_logs (append-only, simulated-only, DENIED for anon AND RECEPTIONIST)
create policy "Managers read scoped distribution logs"
  on public.distribution_logs for select
  to authenticated
  using (public.can_manage_owner_group(wedding_slug, owner_group));

create policy "Managers insert scoped simulated distribution logs"
  on public.distribution_logs for insert
  to authenticated
  with check (
    is_simulated = true
    and public.can_manage_owner_group(wedding_slug, owner_group)
  );

-- import_batches (append-only, DENIED for anon AND RECEPTIONIST)
create policy "Managers read own or super admin reads all import batches"
  on public.import_batches for select
  to authenticated
  using (
    public.is_super_admin()
    or (public.current_cms_role() = 'GUEST_MANAGER'::public.cms_role and actor_id = auth.uid())
  );

create policy "Managers insert own import batches"
  on public.import_batches for insert
  to authenticated
  with check (
    public.current_cms_role() in ('SUPER_ADMIN'::public.cms_role, 'GUEST_MANAGER'::public.cms_role)
    and actor_id = auth.uid()
  );

-- activity_logs (read-only via RLS; inserts go strictly through SECURITY DEFINER RPC)
create policy "Managers read scoped activity logs"
  on public.activity_logs for select
  to authenticated
  using (
    public.is_super_admin()
    or (
      public.current_cms_role() = 'GUEST_MANAGER'::public.cms_role
      and (
        actor_id = auth.uid()
        or (owner_group is not null and public.can_manage_owner_group(wedding_slug, owner_group))
      )
    )
  );

-- ---------------------------------------------------------------------------
-- 12. RPC Functions
-- ---------------------------------------------------------------------------

-- Sanitized server-verified activity logging
create or replace function public.log_cms_activity(
  p_wedding_slug text,
  p_action text,
  p_entity_type text,
  p_entity_id text default null,
  p_owner_group public.guest_owner_group default null,
  p_summary text default '',
  p_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_profile record;
  v_clean_meta jsonb;
  v_id uuid;
begin
  select id, email, role, is_active into v_profile
  from public.user_profiles
  where id = auth.uid() and is_active = true;

  if not found then
    raise exception 'Tidak terautentikasi atau akun tidak aktif' using errcode = '42501';
  end if;

  if v_profile.role = 'RECEPTIONIST' and p_action not in ('auth.login', 'auth.logout') then
    raise exception 'Aksi log tidak diizinkan untuk peran ini' using errcode = '42501';
  end if;

  v_clean_meta := coalesce(p_metadata, '{}'::jsonb)
    - 'token'
    - 'invitation_token'
    - 'password'
    - 'secret'
    - 'phone'
    - 'phone_normalized'
    - 'private_notes';

  insert into public.activity_logs (
    wedding_slug,
    actor_id,
    actor_email,
    actor_role,
    action,
    entity_type,
    entity_id,
    owner_group,
    summary,
    metadata
  )
  values (
    p_wedding_slug,
    v_profile.id,
    v_profile.email,
    v_profile.role,
    left(btrim(p_action), 80),
    left(btrim(p_entity_type), 60),
    left(p_entity_id, 120),
    p_owner_group,
    left(coalesce(nullif(btrim(p_summary), ''), p_action), 300),
    v_clean_meta
  )
  returning id into v_id;

  return v_id;
end;
$$;

-- Public read-only token lookup for apps/wedding (?inv=<token>).
-- Returns ONLY non-sensitive display fields. Does NOT record open tracking (deferred to Milestone B).
create or replace function public.resolve_invitation_by_token(p_token text)
returns table (
  wedding_slug text,
  slug text,
  salutation text,
  display_name text,
  companion_label text,
  max_guests integer,
  session_access public.event_session_access,
  tier public.invitation_tier
)
language sql
stable
security definer
set search_path = public
as $$
  select
    g.wedding_slug,
    g.slug,
    g.salutation,
    g.display_name,
    g.companion_label,
    g.max_guests,
    g.session_access,
    g.tier
  from public.guest_invitations gi
  join public.guests g on g.id = gi.guest_id
  where p_token is not null
    and char_length(p_token) between 22 and 96
    and gi.token = p_token
    and gi.revoked_at is null
    and g.archived_at is null
  limit 1;
$$;

-- Restricted lookup RPC for mobile-first RECEPTIONIST workspace (also previewable by SUPER_ADMIN / GUEST_MANAGER).
-- Strictly omits phone, phone_normalized, phone_masked, private_notes, invitation tokens, and archived rows.
create or replace function public.receptionist_lookup_guests(
  p_wedding_slug text default 'ferry-nurul',
  p_query text default null,
  p_owner_group public.guest_owner_group default null,
  p_session public.event_session_access default null,
  p_tier public.invitation_tier default null,
  p_limit integer default 30,
  p_offset integer default 0
)
returns table (
  id uuid,
  salutation text,
  display_name text,
  companion_label text,
  owner_group public.guest_owner_group,
  category_name text,
  category_color text,
  tier public.invitation_tier,
  session_access public.event_session_access,
  max_guests integer,
  city text,
  status public.guest_status,
  seat_table_label text,
  total_count bigint,
  total_pax bigint
)
language plpgsql
stable
security definer
set search_path = public, auth
as $$
declare
  v_role public.cms_role;
  v_allowed_groups public.guest_owner_group[];
  v_clean_query text;
  v_limit integer := greatest(1, least(coalesce(p_limit, 30), 60));
  v_offset integer := greatest(0, coalesce(p_offset, 0));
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

  v_clean_query := nullif(btrim(regexp_replace(coalesce(p_query, ''), '[%_\\]', '', 'g')), '');

  return query
  with filtered as (
    select
      g.id,
      g.salutation,
      g.display_name,
      g.companion_label,
      g.owner_group,
      gc.name as category_name,
      gc.color_token as category_color,
      g.tier,
      g.session_access,
      g.max_guests,
      g.city,
      g.status,
      g.seat_table_label
    from public.guests g
    left join public.guest_categories gc on gc.id = g.category_id
    where g.wedding_slug = p_wedding_slug
      and g.archived_at is null
      and g.owner_group = any(v_allowed_groups)
      and (p_owner_group is null or g.owner_group = p_owner_group)
      and (p_session is null or g.session_access = p_session or (p_session <> 'BOTH' and g.session_access = 'BOTH'))
      and (p_tier is null or g.tier = p_tier)
      and (
        v_clean_query is null
        or g.display_name ilike ('%' || v_clean_query || '%')
        or g.name ilike ('%' || v_clean_query || '%')
        or coalesce(g.city, '') ilike ('%' || v_clean_query || '%')
        or g.search_vector @@ plainto_tsquery('simple', v_clean_query)
      )
  ),
  agg as (
    select count(*)::bigint as cnt, coalesce(sum(f.max_guests), 0)::bigint as pax
    from filtered f
  )
  select
    f.id,
    f.salutation,
    f.display_name,
    f.companion_label,
    f.owner_group,
    f.category_name,
    f.category_color,
    f.tier,
    f.session_access,
    f.max_guests,
    f.city,
    f.status,
    f.seat_table_label,
    agg.cnt as total_count,
    agg.pax as total_pax
  from filtered f
  cross join agg
  order by f.display_name asc
  limit v_limit
  offset v_offset;
end;
$$;

-- Database-driven dashboard summary (role-scoped, distinguishes invitations vs invited pax)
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
        'sent_simulated', coalesce(s.sent_simulated, 0)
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
      count(*) filter (where g.status = 'SENT_SIMULATED') as sent_simulated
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
  from unnest(array['DRAFT','READY','SENT_SIMULATED']::public.guest_status[]) with ordinality as st(status, ord)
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
    select count(*) into v_sim_sends
    from public.distribution_logs dl
    where dl.wedding_slug = p_wedding_slug
      and dl.owner_group = any(v_allowed_groups)
      and dl.channel = 'whatsapp_simulation';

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
    'total_import_batches', case when v_role = 'RECEPTIONIST' then null else v_imports end
  );
end;
$$;

-- Filtered guest totals (SECURITY INVOKER — honors RLS automatically)
create or replace function public.get_filtered_guest_totals(
  p_wedding_slug text default 'ferry-nurul',
  p_search text default null,
  p_owner_group public.guest_owner_group default null,
  p_category_id uuid default null,
  p_status public.guest_status default null,
  p_tier public.invitation_tier default null,
  p_session public.event_session_access default null,
  p_archived boolean default false,
  p_has_token text default null
)
returns table (
  total_invitations bigint,
  total_pax bigint
)
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_clean text := nullif(btrim(regexp_replace(coalesce(p_search, ''), '[%_\\]', '', 'g')), '');
  v_digits text := nullif(regexp_replace(coalesce(p_search, ''), '[^0-9]', '', 'g'), '');
begin
  return query
  select
    count(*)::bigint as total_invitations,
    coalesce(sum(g.max_guests), 0)::bigint as total_pax
  from public.guests g
  left join public.guest_invitations gi on gi.guest_id = g.id and gi.revoked_at is null
  where g.wedding_slug = p_wedding_slug
    and (case when p_archived then g.archived_at is not null else g.archived_at is null end)
    and (p_owner_group is null or g.owner_group = p_owner_group)
    and (p_category_id is null or g.category_id = p_category_id)
    and (p_status is null or g.status = p_status)
    and (p_tier is null or g.tier = p_tier)
    and (p_session is null or g.session_access = p_session)
    and (
      p_has_token is null
      or (p_has_token = 'yes' and gi.id is not null)
      or (p_has_token = 'no' and gi.id is null)
    )
    and (
      v_clean is null
      or g.display_name ilike ('%' || v_clean || '%')
      or g.name ilike ('%' || v_clean || '%')
      or coalesce(g.city, '') ilike ('%' || v_clean || '%')
      or coalesce(g.group_label, '') ilike ('%' || v_clean || '%')
      or (v_digits is not null and char_length(v_digits) >= 4 and coalesce(g.phone_normalized, '') like ('%' || v_digits || '%'))
      or g.search_vector @@ plainto_tsquery('simple', v_clean)
    );
end;
$$;

-- Generate or rotate cryptographically random invitation tokens for specific guest IDs
create or replace function public.generate_or_rotate_invitation_tokens(
  p_wedding_slug text,
  p_guest_ids uuid[],
  p_rotate boolean default false
)
returns table (
  guest_id uuid,
  token text,
  token_version integer,
  action text
)
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_role public.cms_role := public.current_cms_role();
  v_unauthorized integer;
  v_created integer := 0;
  v_rotated integer := 0;
  v_rec record;
  v_new_token text;
  v_existing record;
begin
  if v_role not in ('SUPER_ADMIN'::public.cms_role, 'GUEST_MANAGER'::public.cms_role) then
    raise exception 'Akses ditolak: tidak memiliki izin mengelola token undangan' using errcode = '42501';
  end if;

  if p_guest_ids is null or array_length(p_guest_ids, 1) is null then
    return;
  end if;

  if array_length(p_guest_ids, 1) > 1000 then
    raise exception 'Maksimal 1.000 tamu per permintaan token';
  end if;

  select count(*) into v_unauthorized
  from public.guests g
  where g.id = any(p_guest_ids)
    and (g.wedding_slug <> p_wedding_slug or not public.can_manage_owner_group(g.wedding_slug, g.owner_group));

  if v_unauthorized > 0 then
    raise exception 'Akses ditolak: terdapat tamu di luar grup kepemilikan Anda' using errcode = '42501';
  end if;

  for v_rec in
    select g.id, g.owner_group, g.status
    from public.guests g
    where g.id = any(p_guest_ids)
      and g.wedding_slug = p_wedding_slug
      and g.archived_at is null
      and public.can_manage_owner_group(g.wedding_slug, g.owner_group)
  loop
    select gi.id, gi.token, gi.token_version, gi.revoked_at
    into v_existing
    from public.guest_invitations gi
    where gi.guest_id = v_rec.id;

    if not found then
      v_new_token := public.generate_secure_token(24);
      insert into public.guest_invitations (guest_id, wedding_slug, owner_group, token, token_version, generated_by)
      values (v_rec.id, p_wedding_slug, v_rec.owner_group, v_new_token, 1, auth.uid());

      if v_rec.status = 'DRAFT' then
        update public.guests set status = 'READY' where id = v_rec.id;
      end if;

      v_created := v_created + 1;
      guest_id := v_rec.id;
      token := v_new_token;
      token_version := 1;
      action := 'generated';
      return next;
    elsif p_rotate or v_existing.revoked_at is not null then
      v_new_token := public.generate_secure_token(24);
      update public.guest_invitations
      set
        token = v_new_token,
        token_version = v_existing.token_version + 1,
        rotated_at = now(),
        revoked_at = null,
        generated_by = auth.uid()
      where id = v_existing.id;

      if v_rec.status = 'DRAFT' then
        update public.guests set status = 'READY' where id = v_rec.id;
      end if;

      v_rotated := v_rotated + 1;
      guest_id := v_rec.id;
      token := v_new_token;
      token_version := v_existing.token_version + 1;
      action := 'rotated';
      return next;
    else
      guest_id := v_rec.id;
      token := v_existing.token;
      token_version := v_existing.token_version;
      action := 'unchanged';
      return next;
    end if;
  end loop;

  if v_created > 0 or v_rotated > 0 then
    perform public.log_cms_activity(
      p_wedding_slug,
      case when p_rotate then 'invitation.token_rotated' else 'invitation.token_generated' end,
      'guest_invitation',
      case when array_length(p_guest_ids, 1) = 1 then p_guest_ids[1]::text else 'batch' end,
      null,
      format('Token undangan diproses: %s dibuat baru, %s diputar ulang', v_created, v_rotated),
      jsonb_build_object('created_count', v_created, 'rotated_count', v_rotated)
    );
  end if;
end;
$$;

-- Fast bulk token generation for ALL active guests missing a token (supports 5,000+ rows in 1 round-trip)
create or replace function public.generate_all_missing_tokens(
  p_wedding_slug text default 'ferry-nurul',
  p_owner_group public.guest_owner_group default null
)
returns integer
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_role public.cms_role := public.current_cms_role();
  v_inserted integer := 0;
begin
  if v_role not in ('SUPER_ADMIN'::public.cms_role, 'GUEST_MANAGER'::public.cms_role) then
    raise exception 'Akses ditolak' using errcode = '42501';
  end if;

  if p_owner_group is not null and not public.can_manage_owner_group(p_wedding_slug, p_owner_group) then
    raise exception 'Akses ditolak untuk grup kepemilikan ini' using errcode = '42501';
  end if;

  with missing as (
    select g.id, g.wedding_slug, g.owner_group
    from public.guests g
    left join public.guest_invitations gi on gi.guest_id = g.id
    where g.wedding_slug = p_wedding_slug
      and g.archived_at is null
      and gi.id is null
      and (p_owner_group is null or g.owner_group = p_owner_group)
      and public.can_manage_owner_group(g.wedding_slug, g.owner_group)
  ),
  ins as (
    insert into public.guest_invitations (guest_id, wedding_slug, owner_group, token, token_version, generated_by)
    select m.id, m.wedding_slug, m.owner_group, public.generate_secure_token(24), 1, auth.uid()
    from missing m
    returning guest_id
  ),
  promoted as (
    update public.guests g
    set status = 'READY'
    from ins
    where g.id = ins.guest_id
      and g.status = 'DRAFT'
  )
  select count(*) into v_inserted from ins;

  if v_inserted > 0 then
    perform public.log_cms_activity(
      p_wedding_slug,
      'invitation.token_bulk_generated',
      'guest_invitation',
      'batch',
      p_owner_group,
      format('Membuat %s token undangan baru secara massal', v_inserted),
      jsonb_build_object('created_count', v_inserted)
    );
  end if;

  return v_inserted;
end;
$$;

-- Simulated WhatsApp distribution (NEVER sends real messages; DB enforces is_simulated = true)
create or replace function public.simulate_whatsapp_distribution(
  p_wedding_slug text,
  p_items jsonb, -- array of { guest_id, rendered_message }
  p_template_id uuid default null,
  p_template_name text default null,
  p_channel text default 'whatsapp_simulation'
)
returns table (
  batch_id uuid,
  processed_count integer,
  skipped_count integer
)
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_role public.cms_role := public.current_cms_role();
  v_batch_id uuid := gen_random_uuid();
  v_processed integer := 0;
  v_skipped integer := 0;
  v_item jsonb;
  v_guest_id uuid;
  v_msg text;
  v_guest record;
  v_status public.distribution_status;
begin
  if v_role not in ('SUPER_ADMIN'::public.cms_role, 'GUEST_MANAGER'::public.cms_role) then
    raise exception 'Akses ditolak: tidak memiliki izin simulasi distribusi' using errcode = '42501';
  end if;

  if p_channel not in ('whatsapp_simulation', 'copy_message', 'copy_link') then
    raise exception 'Channel distribusi tidak valid';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Daftar tamu simulasi tidak valid';
  end if;

  if jsonb_array_length(p_items) > 500 then
    raise exception 'Maksimal 500 tamu per batch simulasi';
  end if;

  v_status := case
    when p_channel = 'whatsapp_simulation' then 'SIMULATED_SENT'::public.distribution_status
    else 'COPIED'::public.distribution_status
  end;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_guest_id := (v_item ->> 'guest_id')::uuid;
    v_msg := left(coalesce(v_item ->> 'rendered_message', ''), 4500);

    select g.id, g.wedding_slug, g.owner_group, g.phone_masked, g.archived_at
    into v_guest
    from public.guests g
    where g.id = v_guest_id
      and g.wedding_slug = p_wedding_slug;

    if not found or v_guest.archived_at is not null then
      v_skipped := v_skipped + 1;
      continue;
    end if;

    if not public.can_manage_owner_group(v_guest.wedding_slug, v_guest.owner_group) then
      raise exception 'Akses ditolak: tamu di luar grup kepemilikan Anda' using errcode = '42501';
    end if;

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
      is_simulated,
      batch_id,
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
      v_msg,
      true,
      v_batch_id,
      auth.uid(),
      jsonb_build_object('mode', 'local_simulation_only')
    );

    if p_channel = 'whatsapp_simulation' then
      update public.guests
      set status = 'SENT_SIMULATED'
      where id = v_guest.id and archived_at is null;
    end if;

    v_processed := v_processed + 1;
  end loop;

  if v_processed > 0 then
    perform public.log_cms_activity(
      p_wedding_slug,
      case when p_channel = 'whatsapp_simulation' then 'whatsapp.simulated_send' else 'whatsapp.message_copied' end,
      'distribution_log',
      v_batch_id::text,
      null,
      format('Simulasi distribusi (%s): %s tamu diproses, %s dilewati', p_channel, v_processed, v_skipped),
      jsonb_build_object(
        'channel', p_channel,
        'processed_count', v_processed,
        'skipped_count', v_skipped,
        'is_simulated', true,
        'template_name', left(coalesce(p_template_name, ''), 100)
      )
    );
  end if;

  batch_id := v_batch_id;
  processed_count := v_processed;
  skipped_count := v_skipped;
  return next;
end;
$$;

-- Super admin role & owner group management
create or replace function public.update_user_role_and_groups(
  p_target_user_id uuid,
  p_wedding_slug text,
  p_role public.cms_role,
  p_is_active boolean,
  p_owner_groups public.guest_owner_group[] default array[]::public.guest_owner_group[]
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_target record;
  v_grp public.guest_owner_group;
begin
  if not public.is_super_admin() then
    raise exception 'Hanya SUPER_ADMIN yang dapat mengubah peran pengguna' using errcode = '42501';
  end if;

  select id, email, role, is_active into v_target
  from public.user_profiles
  where id = p_target_user_id;

  if not found then
    raise exception 'Pengguna tidak ditemukan';
  end if;

  if p_target_user_id = auth.uid() and (p_role <> v_target.role or p_is_active = false) then
    raise exception 'Tidak dapat menurunkan peran atau menonaktifkan akun sendiri' using errcode = '42501';
  end if;

  update public.user_profiles
  set role = p_role, is_active = p_is_active
  where id = p_target_user_id;

  delete from public.user_owner_group_assignments
  where user_id = p_target_user_id
    and wedding_slug = p_wedding_slug;

  if p_role = 'GUEST_MANAGER' and p_owner_groups is not null then
    foreach v_grp in array p_owner_groups loop
      insert into public.user_owner_group_assignments (user_id, wedding_slug, owner_group)
      values (p_target_user_id, p_wedding_slug, v_grp)
      on conflict (user_id, wedding_slug, owner_group) do nothing;
    end loop;
  end if;

  perform public.log_cms_activity(
    p_wedding_slug,
    'user.role_updated',
    'user_profile',
    p_target_user_id::text,
    null,
    format('Memperbarui peran %s menjadi %s (aktif: %s)', v_target.email, p_role, p_is_active),
    jsonb_build_object(
      'previous_role', v_target.role,
      'new_role', p_role,
      'is_active', p_is_active,
      'owner_groups', case when p_role = 'GUEST_MANAGER' then to_jsonb(coalesce(p_owner_groups, array[]::public.guest_owner_group[])) else '[]'::jsonb end
    )
  );

  return jsonb_build_object(
    'id', p_target_user_id,
    'role', p_role,
    'is_active', p_is_active,
    'owner_groups', case when p_role = 'GUEST_MANAGER' then to_jsonb(coalesce(p_owner_groups, array[]::public.guest_owner_group[])) else '[]'::jsonb end
  );
end;
$$;

-- Fast indexed duplicate check for bulk Excel/CSV import (RLS enforced via SECURITY INVOKER)
create or replace function public.check_guest_duplicates(
  p_wedding_slug text,
  p_phones text[] default array[]::text[],
  p_names text[] default array[]::text[]
)
returns table (
  id uuid,
  display_name text,
  phone_normalized text,
  owner_group public.guest_owner_group
)
language sql
stable
security invoker
set search_path = public
as $$
  select g.id, g.display_name, g.phone_normalized, g.owner_group
  from public.guests g
  where g.wedding_slug = p_wedding_slug
    and g.archived_at is null
    and (
      (coalesce(array_length(p_phones, 1), 0) > 0 and g.phone_normalized = any(p_phones))
      or (coalesce(array_length(p_names, 1), 0) > 0 and lower(btrim(g.display_name)) = any(p_names))
    );
$$;

-- ---------------------------------------------------------------------------
-- 13. Strict Function Execute Grants
-- ---------------------------------------------------------------------------
revoke all on function public.generate_secure_token(integer) from public, anon;
revoke all on function public.current_cms_role() from public, anon;
revoke all on function public.is_super_admin() from public, anon;
revoke all on function public.current_assigned_owner_groups(text) from public, anon;
revoke all on function public.can_manage_owner_group(text, public.guest_owner_group) from public, anon;
revoke all on function public.log_cms_activity(text, text, text, text, public.guest_owner_group, text, jsonb) from public, anon;
revoke all on function public.resolve_invitation_by_token(text) from public;
revoke all on function public.receptionist_lookup_guests(text, text, public.guest_owner_group, public.event_session_access, public.invitation_tier, integer, integer) from public, anon;
revoke all on function public.get_dashboard_summary(text) from public, anon;
revoke all on function public.get_filtered_guest_totals(text, text, public.guest_owner_group, uuid, public.guest_status, public.invitation_tier, public.event_session_access, boolean, text) from public, anon;
revoke all on function public.generate_or_rotate_invitation_tokens(text, uuid[], boolean) from public, anon;
revoke all on function public.generate_all_missing_tokens(text, public.guest_owner_group) from public, anon;
revoke all on function public.simulate_whatsapp_distribution(text, jsonb, uuid, text, text) from public, anon;
revoke all on function public.update_user_role_and_groups(uuid, text, public.cms_role, boolean, public.guest_owner_group[]) from public, anon;
revoke all on function public.check_guest_duplicates(text, text[], text[]) from public, anon;

-- Only resolve_invitation_by_token is granted to anon (safe display fields only)
grant execute on function public.resolve_invitation_by_token(text) to anon, authenticated, service_role;

grant execute on function public.generate_secure_token(integer) to authenticated, service_role;
grant execute on function public.current_cms_role() to authenticated, service_role;
grant execute on function public.is_super_admin() to authenticated, service_role;
grant execute on function public.current_assigned_owner_groups(text) to authenticated, service_role;
grant execute on function public.can_manage_owner_group(text, public.guest_owner_group) to authenticated, service_role;
grant execute on function public.log_cms_activity(text, text, text, text, public.guest_owner_group, text, jsonb) to authenticated, service_role;
grant execute on function public.receptionist_lookup_guests(text, text, public.guest_owner_group, public.event_session_access, public.invitation_tier, integer, integer) to authenticated, service_role;
grant execute on function public.get_dashboard_summary(text) to authenticated, service_role;
grant execute on function public.get_filtered_guest_totals(text, text, public.guest_owner_group, uuid, public.guest_status, public.invitation_tier, public.event_session_access, boolean, text) to authenticated, service_role;
grant execute on function public.generate_or_rotate_invitation_tokens(text, uuid[], boolean) to authenticated, service_role;
grant execute on function public.generate_all_missing_tokens(text, public.guest_owner_group) to authenticated, service_role;
grant execute on function public.simulate_whatsapp_distribution(text, jsonb, uuid, text, text) to authenticated, service_role;
grant execute on function public.update_user_role_and_groups(uuid, text, public.cms_role, boolean, public.guest_owner_group[]) to authenticated, service_role;
grant execute on function public.check_guest_duplicates(text, text[], text[]) to authenticated, service_role;
