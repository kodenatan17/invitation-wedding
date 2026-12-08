-- Taman Rembug fishing ponds: every fish a guest lands, for the "Tangkapan Terbesar" leaderboard.
-- The fish (species, rarity, weight) is rolled by the wedding app's server and redeemed once via a
-- signed ticket whose id becomes this row's primary key. Inserts go only through the API route
-- (service role), so there is no public insert policy. Rows are tiny (~150 bytes), no images.

create table if not exists public.fishing_catches (
  id uuid primary key,
  wedding_slug text not null references public.weddings(slug) on delete cascade,
  guest_name text not null check (char_length(guest_name) between 1 and 60),
  guest_code text check (guest_code is null or char_length(guest_code) <= 64),
  species_id text not null check (char_length(species_id) <= 32),
  rarity text not null check (rarity in ('biasa', 'tidak-biasa', 'langka', 'epik', 'legendaris')),
  weight_grams integer not null check (weight_grams between 1 and 100000),
  pond_id text not null check (pond_id in ('sendang-tirta', 'sendang-kencana', 'kolam-koi')),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_fishing_catches_leaderboard
  on public.fishing_catches (wedding_slug, weight_grams desc, created_at);

alter table public.fishing_catches enable row level security;

create policy "Public read visible fishing catches"
  on public.fishing_catches for select
  using (is_hidden = false);

create policy "Authenticated moderate fishing catches"
  on public.fishing_catches for update
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create policy "Authenticated delete fishing catches"
  on public.fishing_catches for delete
  using (auth.role() = 'authenticated');
