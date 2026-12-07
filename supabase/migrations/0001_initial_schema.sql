-- Initial schema for Ferry & Nurul Wedding (Invitation Pages + CMS)
-- Run via `supabase db push` or Supabase SQL Editor

create extension if not exists "pgcrypto";

-- 1. Wedding content (managed by apps/cms, read publicly when published)
create table if not exists public.weddings (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  content jsonb not null,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Invited guests list (managed by apps/cms for personalized ?to= links & tracking)
create table if not exists public.guests (
  id uuid primary key default gen_random_uuid(),
  wedding_slug text not null references public.weddings(slug) on delete cascade,
  name text not null,
  slug text not null,
  group_label text,
  max_guests integer not null default 2 check (max_guests between 1 and 5),
  phone text,
  opened_at timestamptz,
  created_at timestamptz not null default now(),
  unique (wedding_slug, slug)
);

-- 3. RSVP & guestbook wishes (public read + validated insert via API route)
create table if not exists public.rsvps (
  id uuid primary key default gen_random_uuid(),
  wedding_slug text not null references public.weddings(slug) on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  attendance text not null check (attendance in ('hadir', 'tidak_hadir', 'ragu')),
  guest_count integer not null default 1 check (guest_count between 1 and 5),
  message text not null check (char_length(message) between 2 and 500),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_rsvps_wedding_created
  on public.rsvps (wedding_slug, created_at desc);

create index if not exists idx_guests_wedding
  on public.guests (wedding_slug, name);

-- Updated-at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_weddings_updated_at on public.weddings;
create trigger trg_weddings_updated_at
  before update on public.weddings
  for each row execute function public.set_updated_at();

-- Row Level Security
alter table public.weddings enable row level security;
alter table public.guests enable row level security;
alter table public.rsvps enable row level security;

-- Public can read published weddings
create policy "Public read published weddings"
  on public.weddings for select
  using (is_published = true);

-- Only authenticated CMS admins can mutate weddings & guests
create policy "Authenticated manage weddings"
  on public.weddings for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create policy "Authenticated manage guests"
  on public.guests for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- Public can read non-hidden RSVPs & insert new wishes
create policy "Public read visible rsvps"
  on public.rsvps for select
  using (is_hidden = false);

create policy "Public insert rsvps"
  on public.rsvps for insert
  with check (true);

create policy "Authenticated moderate rsvps"
  on public.rsvps for update
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create policy "Authenticated delete rsvps"
  on public.rsvps for delete
  using (auth.role() = 'authenticated');
