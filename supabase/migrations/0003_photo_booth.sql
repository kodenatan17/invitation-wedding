-- Photo Booth "Papan Kenangan": photos guests chose to pin on the board in Pendopo Agung.
-- Images live in the public Storage bucket `photo-booth` at mid quality (≈720×900 JPEG + 240×300 thumb);
-- this table keeps one row per photo. Inserts go only through the wedding app's API route
-- (service role), so there is no public insert policy.

create table if not exists public.photo_booth_photos (
  id uuid primary key default gen_random_uuid(),
  wedding_slug text not null references public.weddings(slug) on delete cascade,
  guest_name text not null check (char_length(guest_name) between 1 and 60),
  guest_code text check (guest_code is null or char_length(guest_code) <= 64),
  pose text not null check (pose in ('couple', 'frame')),
  source text not null check (source in ('camera', 'studio')),
  image_path text not null,
  thumb_path text not null,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_photo_booth_wedding_created
  on public.photo_booth_photos (wedding_slug, created_at desc);

alter table public.photo_booth_photos enable row level security;

create policy "Public read visible photo booth photos"
  on public.photo_booth_photos for select
  using (is_hidden = false);

create policy "Authenticated moderate photo booth photos"
  on public.photo_booth_photos for update
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create policy "Authenticated delete photo booth photos"
  on public.photo_booth_photos for delete
  using (auth.role() = 'authenticated');

-- Public bucket (read by URL); 400 KB cap per object, JPEG only. Writes use the service role.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photo-booth', 'photo-booth', true, 409600, array['image/jpeg'])
on conflict (id) do nothing;
