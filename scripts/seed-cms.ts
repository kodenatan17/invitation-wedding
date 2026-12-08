/**
 * Idempotent LOCAL-ONLY synthetic seed script for Ferry & Nurul Wedding CMS.
 *
 * Usage:
 *   pnpm db:seed                        # defaults to 100 synthetic guests
 *   pnpm tsx scripts/seed-cms.ts --count=100 --reset-guests
 *   pnpm db:seed:5k                     # optional 5,000-record scale test later
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

function loadLocalEnv() {
  const candidates = [
    path.resolve(process.cwd(), 'apps/cms/.env.local'),
    path.resolve(process.cwd(), '.env.local'),
  ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const content = fs.readFileSync(file, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

loadLocalEnv();

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
const WEDDING_SLUG = process.env.NEXT_PUBLIC_WEDDING_SLUG ?? 'ferry-nurul';

// Hard safety guard — NEVER seed remote / production Supabase!
const parsedUrl = new URL(SUPABASE_URL);
if (parsedUrl.hostname !== '127.0.0.1' && parsedUrl.hostname !== 'localhost') {
  console.error(
    `[ABORT] Refusing to seed non-local Supabase URL: ${SUPABASE_URL}. Only localhost / 127.0.0.1 is allowed.`,
  );
  process.exit(1);
}

if (!SERVICE_KEY) {
  console.error('[ABORT] SUPABASE_SERVICE_ROLE_KEY tidak ditemukan di apps/cms/.env.local');
  process.exit(1);
}

const args = process.argv.slice(2);
const countArg = args.find((a) => a.startsWith('--count='));
const targetCount = countArg ? Math.max(10, Math.min(10000, Number(countArg.split('=')[1]))) : 100;
const resetGuests = args.includes('--reset-guests');

const DEMO_PASSWORD = process.env.CMS_DEMO_PASSWORD ?? 'LocalDemo!2027';

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const FIRST_NAMES_MALE = [
  'Aditya', 'Agung', 'Ahmad', 'Andi', 'Arief', 'Bagas', 'Bambang', 'Bayu', 'Bima', 'Budi',
  'Cahyo', 'Darmawan', 'Dimas', 'Dwi', 'Eko', 'Fajar', 'Farhan', 'Galih', 'Gilang', 'Hadi',
  'Hendra', 'Ilham', 'Indra', 'Irfan', 'Joko', 'Kurniawan', 'Lukman', 'Mahendra', 'Nugroho', 'Prasetyo',
  'Putra', 'Raka', 'Reza', 'Ridwan', 'Rizky', 'Santoso', 'Satria', 'Sigit', 'Slamet', 'Surya',
  'Taufik', 'Teguh', 'Wahyu', 'Wibowo', 'Wisnu', 'Yoga', 'Yusuf', 'Zaki',
];

const FIRST_NAMES_FEMALE = [
  'Adinda', 'Aisyah', 'Amalia', 'Anisa', 'Arini', 'Ayu', 'Bella', 'Citra', 'Desi', 'Dewi',
  'Diah', 'Dina', 'Dita', 'Eka', 'Endah', 'Fadhilah', 'Farah', 'Fitri', 'Gita', 'Hana',
  'Indah', 'Intan', 'Kartika', 'Kirana', 'Larasati', 'Lestari', 'Maya', 'Mega', 'Melati', 'Nadia',
  'Naila', 'Niken', 'Nisa', 'Novita', 'Puspita', 'Putri', 'Rahma', 'Ratna', 'Rina', 'Salsa',
  'Sari', 'Sekar', 'Siti', 'Sri', 'Tari', 'Tiara', 'Utami', 'Wulan', 'Yuni', 'Zahra',
];

const LAST_NAMES = [
  'Wijaya', 'Santoso', 'Pratama', 'Kusuma', 'Hidayat', 'Nugraha', 'Saputra', 'Setiawan', 'Hartono',
  'Wibisono', 'Permana', 'Ramadhan', 'Purnomo', 'Susanto', 'Maulana', 'Firmansyah', 'Utomo',
  'Gunawan', 'Handayani', 'Rahmawati', 'Suryadi', 'Budiman', 'Kurnia', 'Lestari', 'Cahyadi',
  'Hakim', 'Fauzi', 'Prabowo', 'Subekti', 'Mulyadi', 'Ningsih', 'Pramono', 'Haryanto', 'Salim',
];

const CITIES = [
  'Yogyakarta', 'Jakarta Selatan', 'Jakarta Pusat', 'Bandung', 'Semarang', 'Surabaya',
  'Solo', 'Magelang', 'Sleman', 'Bantul', 'Tangerang', 'Bekasi', 'Depok', 'Malang', 'Bogor',
];

const GROUP_LABELS: Record<string, string[]> = {
  CPP: ['Tim Engineering', 'Alumni Teknik', 'Komunitas Lari', 'Sahabat SMA', 'Geng Kampus'],
  CPW: ['Rekan Pendidikan', 'Alumni FKIP', 'Sahabat SMP', 'Komunitas Buku', 'Keluarga Jogja'],
  ORANG_TUA_CPP: ['Pengajian RW 04', 'Dharma Wanita', 'Purnabakti BUMN', 'Keluarga Besar Klaten', 'Tetangga Komplek'],
  ORANG_TUA_CPW: ['Paguyuban Kraton', 'Arisan Ibu-Ibu', 'Rekan Dinas', 'Keluarga Besar Bantul', 'Pengajian Masjid'],
};

const CATEGORIES = [
  { code: 'keluarga_inti', name: 'Keluarga Inti', description: 'Keluarga kandung & saudara dekat kedua mempelai', color_token: 'gold', sort_order: 10 },
  { code: 'keluarga_besar', name: 'Keluarga Besar', description: 'Paman, bibi, sepupu, dan kerabat besar', color_token: 'amber', sort_order: 20 },
  { code: 'sahabat', name: 'Sahabat & Teman Dekat', description: 'Sahabat sekolah, kuliah, dan teman dekat', color_token: 'sage', sort_order: 30 },
  { code: 'rekan_kerja', name: 'Rekan Kerja & Kantor', description: 'Kolega, pimpinan, dan mitra profesional', color_token: 'navy', sort_order: 40 },
  { code: 'relasi_orang_tua', name: 'Relasi Orang Tua', description: 'Kolega dan sahabat orang tua mempelai', color_token: 'plum', sort_order: 50 },
  { code: 'tetangga', name: 'Tetangga & Lingkungan', description: 'Warga sekitar, RT/RW, dan tokoh masyarakat', color_token: 'teal', sort_order: 60 },
  { code: 'komunitas', name: 'Komunitas & Alumni', description: 'Himpunan alumni, hobi, dan organisasi', color_token: 'slate', sort_order: 70 },
  { code: 'tamu_vip', name: 'Tamu Kehormatan / VIP', description: 'Sesepuh, ustadz, dan tamu kehormatan', color_token: 'rose', sort_order: 80 },
] as const;

const OWNER_GROUPS = ['CPP', 'CPW', 'ORANG_TUA_CPP', 'ORANG_TUA_CPW'] as const;

const DEMO_USERS = [
  {
    email: 'superadmin@local.test',
    fullName: 'Ferry & Nurul (Super Admin)',
    role: 'SUPER_ADMIN' as const,
    groups: [] as Array<(typeof OWNER_GROUPS)[number]>,
  },
  {
    email: 'manager.cpp@local.test',
    fullName: 'Rama — Pengelola CPP',
    role: 'GUEST_MANAGER' as const,
    groups: ['CPP', 'ORANG_TUA_CPP'] as Array<(typeof OWNER_GROUPS)[number]>,
  },
  {
    email: 'manager.cpw@local.test',
    fullName: 'Nadia — Pengelola CPW',
    role: 'GUEST_MANAGER' as const,
    groups: ['CPW', 'ORANG_TUA_CPW'] as Array<(typeof OWNER_GROUPS)[number]>,
  },
  {
    email: 'resepsionis@local.test',
    fullName: 'Sinta — Meja Resepsionis',
    role: 'RECEPTIONIST' as const,
    groups: [] as Array<(typeof OWNER_GROUPS)[number]>,
  },
];

const TEMPLATES = [
  {
    name: 'Undangan Resmi Islami (Utama)',
    owner_group: null,
    tone: 'islami',
    is_default: true,
    body: `Assalamu'alaikum Warahmatullahi Wabarakatuh.

Yth. *{{nama_lengkap}}*,

Dengan memohon rahmat dan ridho Allah SWT, tanpa mengurangi rasa hormat, kami bermaksud mengundang Bapak/Ibu/Saudara/i untuk menghadiri acara pernikahan kami:

*{{nama_mempelai}}*

• Tanggal: {{tanggal_acara}}
• Sesi: {{sesi}} ({{waktu_acara}})
• Lokasi: {{lokasi_acara}}
• Kuota Undangan: {{kuota_pax}} orang

Informasi lengkap & undangan digital personal dapat diakses melalui tautan berikut:
{{link_undangan}}

Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir serta memberikan doa restu.

Wassalamu'alaikum Warahmatullahi Wabarakatuh.
Kami yang berbahagia, Ferry & Nurul beserta keluarga.`,
  },
  {
    name: 'Undangan Formal Rekan Kerja & VIP',
    owner_group: null,
    tone: 'formal',
    is_default: false,
    body: `Kepada Yth. {{nama_lengkap}},

Dengan hormat, perkenankan kami mengundang Bapak/Ibu untuk menghadiri acara pernikahan *{{nama_mempelai}}* yang insyaAllah akan diselenggarakan pada:

Tanggal : {{tanggal_acara}}
Sesi    : {{sesi}} ({{waktu_acara}})
Tempat  : {{lokasi_acara}}
Kuota   : {{kuota_pax}} pax

Silakan buka undangan digital personal melalui tautan berikut:
{{link_undangan}}

Atas perhatian, kehadiran, dan doa restu Bapak/Ibu, kami ucapkan terima kasih.

Hormat kami,
Ferry & Nurul`,
  },
  {
    name: 'Undangan Akrab Sahabat CPP',
    owner_group: 'CPP',
    tone: 'akrab',
    is_default: false,
    body: `Halo {{nama_lengkap}}! ✨

Kabar bahagia nih — aku dan Nurul insyaAllah bakal melangsungkan pernikahan pada *{{tanggal_acara}}* di *{{lokasi_acara}}*!

Sesi: {{sesi}} ({{waktu_acara}})
Kuota undangan: *{{kuota_pax}} orang*

Cek detail lengkap dan dunia 3D undangan kami di sini ya:
{{link_undangan}}

Ditunggu banget kehadiran & doa restunya! 🙌
— Ferry & Nurul`,
  },
  {
    name: 'Undangan Hangat Sahabat CPW',
    owner_group: 'CPW',
    tone: 'semi_formal',
    is_default: false,
    body: `Assalamu'alaikum {{nama_lengkap}}, apa kabar? 🌿

InsyaAllah pada *{{tanggal_acara}}*, aku (Nurul) dan Mas Ferry akan melangsungkan akad & resepsi pernikahan di *{{lokasi_acara}}*.

• Sesi: {{sesi}} ({{waktu_acara}})
• Kuota: {{kuota_pax}} pax

Ini link undangan personal untukmu:
{{link_undangan}}

Semoga berkenan hadir dan ikut mendoakan ya. Terima kasih banyak! 💛`,
  },
];

// Deterministic PRNG for repeatable synthetic test fixtures
function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function generateToken24(): string {
  return crypto.randomBytes(24).toString('base64url');
}

async function ensureUsers() {
  const { data: existingList, error: listErr } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 100,
  });
  if (listErr) throw listErr;

  const byEmail = new Map(
    (existingList.users ?? []).map((u) => [(u.email ?? '').toLowerCase(), u]),
  );

  const ids: Record<string, string> = {};

  for (const demo of DEMO_USERS) {
    let userId = byEmail.get(demo.email)?.id;
    if (!userId) {
      const { data: created, error } = await supabase.auth.admin.createUser({
        email: demo.email,
        password: DEMO_PASSWORD,
        email_confirm: true,
        user_metadata: { full_name: demo.fullName },
      });
      if (error || !created.user) throw error ?? new Error(`Failed creating ${demo.email}`);
      userId = created.user.id;
    } else {
      await supabase.auth.admin.updateUserById(userId, {
        password: DEMO_PASSWORD,
        email_confirm: true,
      });
    }

    const { error: profErr } = await supabase.from('user_profiles').upsert({
      id: userId,
      email: demo.email,
      full_name: demo.fullName,
      role: demo.role,
      is_active: true,
    });
    if (profErr) throw profErr;

    await supabase
      .from('user_owner_group_assignments')
      .delete()
      .eq('user_id', userId)
      .eq('wedding_slug', WEDDING_SLUG);

    if (demo.role === 'GUEST_MANAGER' && demo.groups.length > 0) {
      const { error: asgErr } = await supabase.from('user_owner_group_assignments').insert(
        demo.groups.map((grp) => ({
          user_id: userId,
          wedding_slug: WEDDING_SLUG,
          owner_group: grp,
        })),
      );
      if (asgErr) throw asgErr;
    }

    ids[demo.email] = userId;
  }

  return ids;
}

async function main() {
  const startedAt = Date.now();
  console.log(`🌱 Seeding local Supabase (${SUPABASE_URL}) — target ${targetCount} synthetic guests...`);

  // 1. Ensure wedding record exists
  const { error: weddingErr } = await supabase.from('weddings').upsert(
    {
      slug: WEDDING_SLUG,
      title: 'The Wedding of Ferry & Nurul',
      is_published: true,
      content: {
        slug: WEDDING_SLUG,
        isPlaceholder: true,
      },
    },
    { onConflict: 'slug', ignoreDuplicates: true },
  );
  if (weddingErr) throw weddingErr;

  // 2. Seed synthetic staff accounts
  const userIds = await ensureUsers();
  const superAdminId = userIds['superadmin@local.test']!;
  console.log(`✓ Staff accounts ready (${Object.keys(userIds).length} local users, password: ${DEMO_PASSWORD})`);

  // 3. Seed guest categories
  const { data: catRows, error: catErr } = await supabase
    .from('guest_categories')
    .upsert(
      CATEGORIES.map((c) => ({ ...c, wedding_slug: WEDDING_SLUG, is_active: true })),
      { onConflict: 'wedding_slug,code' },
    )
    .select('id, code, name');
  if (catErr) throw catErr;
  const categories = (catRows ?? []) as Array<{ id: string; code: string; name: string }>;
  const catByCode = new Map(categories.map((c) => [c.code, c.id]));
  console.log(`✓ Categories ready (${categories.length})`);

  // 4. Seed WhatsApp templates (idempotent by name)
  const { data: existingTemplates } = await supabase
    .from('whatsapp_templates')
    .select('id, name')
    .eq('wedding_slug', WEDDING_SLUG);
  const existingTplNames = new Set((existingTemplates ?? []).map((t) => t.name as string));

  for (const tpl of TEMPLATES) {
    if (!existingTplNames.has(tpl.name)) {
      const { error } = await supabase.from('whatsapp_templates').insert({
        wedding_slug: WEDDING_SLUG,
        name: tpl.name,
        owner_group: tpl.owner_group,
        tone: tpl.tone,
        body: tpl.body,
        is_default: tpl.is_default,
        is_active: true,
        created_by: superAdminId,
        updated_by: superAdminId,
      });
      if (error) throw error;
    }
  }
  const { data: allTemplates } = await supabase
    .from('whatsapp_templates')
    .select('id, name')
    .eq('wedding_slug', WEDDING_SLUG);
  const defaultTpl = allTemplates?.[0] ?? null;
  console.log(`✓ WhatsApp templates ready (${allTemplates?.length ?? 0})`);

  // 5. Optional reset guests
  if (resetGuests) {
    console.log('↻ Resetting existing synthetic guests...');
    await supabase.from('distribution_logs').delete().eq('wedding_slug', WEDDING_SLUG);
    await supabase.from('guest_invitations').delete().eq('wedding_slug', WEDDING_SLUG);
    await supabase.from('guests').delete().eq('wedding_slug', WEDDING_SLUG);
  }

  // Check existing guest count for idempotency
  const { count: existingCount } = await supabase
    .from('guests')
    .select('id', { count: 'exact', head: true })
    .eq('wedding_slug', WEDDING_SLUG);

  const currentCount = existingCount ?? 0;
  if (currentCount >= targetCount && !resetGuests) {
    console.log(`✓ Already have ${currentCount} guests (target ${targetCount}). Use --reset-guests to recreate.`);
    return;
  }

  const rng = createRng(20270214);
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)]!;

  const toCreate = resetGuests ? targetCount : targetCount - currentCount;
  const startIdx = resetGuests ? 1 : currentCount + 1;
  const archivedTarget = Math.max(2, Math.round(toCreate * 0.05));

  const BATCH_SIZE = 250;
  let totalInserted = 0;
  let totalPax = 0;
  let totalTokens = 0;
  const simulatedLogRows: Array<Record<string, unknown>> = [];

  for (let offset = 0; offset < toCreate; offset += BATCH_SIZE) {
    const size = Math.min(BATCH_SIZE, toCreate - offset);
    const guestBatch: Array<Record<string, unknown>> = [];

    for (let j = 0; j < size; j++) {
      const seq = startIdx + offset + j;
      const isMale = rng() > 0.48;
      const first = isMale ? pick(FIRST_NAMES_MALE) : pick(FIRST_NAMES_FEMALE);
      const last = pick(LAST_NAMES);
      const baseName = `${first} ${last}`;

      // Distribute realistically across 4 owner groups
      const rOwner = rng();
      const ownerGroup: (typeof OWNER_GROUPS)[number] =
        rOwner < 0.28
          ? 'CPP'
          : rOwner < 0.56
            ? 'CPW'
            : rOwner < 0.78
              ? 'ORANG_TUA_CPP'
              : 'ORANG_TUA_CPW';

      const isParentGroup = ownerGroup === 'ORANG_TUA_CPP' || ownerGroup === 'ORANG_TUA_CPW';
      const rPax = rng();
      const maxGuests =
        rPax < 0.22 ? 1 : rPax < 0.72 ? 2 : rPax < 0.88 ? 3 : rPax < 0.96 ? 4 : rPax < 0.99 ? 5 : 6;

      let salutation = isMale ? (isParentGroup ? 'Bapak' : 'Mas') : isParentGroup ? 'Ibu' : 'Mbak';
      let displayName = baseName;
      let companionLabel: string | null = null;

      if (maxGuests === 2) {
        if (isParentGroup) {
          salutation = 'Bapak/Ibu';
          displayName = `${baseName} & ${isMale ? 'Ibu' : 'Suami'}`;
          companionLabel = isMale ? 'Istri' : 'Suami';
        } else {
          displayName = `${baseName} & Pasangan`;
          companionLabel = 'Pasangan';
        }
      } else if (maxGuests >= 3) {
        salutation = isParentGroup ? 'Keluarga Bapak/Ibu' : 'Keluarga';
        displayName = `${baseName} Sekeluarga`;
        companionLabel = 'Keluarga';
      }

      const tierRoll = rng();
      const tier =
        tierRoll < 0.05 ? 'VVIP' : tierRoll < 0.2 ? 'VIP' : tierRoll < 0.42 ? 'FAMILY' : 'REGULAR';

      const sessionRoll = rng();
      const sessionAccess =
        tier === 'VVIP' || tier === 'FAMILY'
          ? 'BOTH'
          : sessionRoll < 0.14
            ? 'AKAD'
            : sessionRoll < 0.62
              ? 'RESEPSI'
              : 'BOTH';

      const catCode =
        tier === 'VVIP'
          ? 'tamu_vip'
          : tier === 'FAMILY'
            ? rng() < 0.35
              ? 'keluarga_inti'
              : 'keluarga_besar'
            : isParentGroup
              ? pick(['relasi_orang_tua', 'tetangga', 'keluarga_besar', 'komunitas'] as const)
              : pick(['sahabat', 'rekan_kerja', 'komunitas'] as const);

      const isArchived = offset + j >= toCreate - archivedTarget;
      const statusRoll = rng();
      const status = isArchived
        ? 'ARCHIVED'
        : statusRoll < 0.24
          ? 'DRAFT'
          : statusRoll < 0.66
            ? 'READY'
            : 'SENT_SIMULATED';

      // Strictly reserved synthetic local phone range (+62811000xxxxx) — never real people
      const hasPhone = rng() > 0.1;
      const phone = hasPhone ? `+62811000${String(seq).padStart(5, '0')}` : null;
      const city = pick(CITIES);
      const groupLabel = pick(GROUP_LABELS[ownerGroup]!);
      const seatTableLabel =
        tier === 'VVIP'
          ? `VVIP-${String((seq % 4) + 1).padStart(2, '0')}`
          : tier === 'VIP'
            ? `VIP-${String((seq % 10) + 1).padStart(2, '0')}`
            : null;

      totalPax += maxGuests;

      guestBatch.push({
        wedding_slug: WEDDING_SLUG,
        salutation,
        name: baseName,
        display_name: displayName,
        slug: `synth-${String(seq).padStart(5, '0')}-${first.toLowerCase()}`,
        owner_group: ownerGroup,
        category_id: catByCode.get(catCode) ?? null,
        group_label: groupLabel,
        tier,
        session_access: sessionAccess,
        max_guests: maxGuests,
        phone,
        city,
        companion_label: companionLabel,
        tags: [city.toLowerCase().split(' ')[0]!, catCode === 'tamu_vip' ? 'prioritas' : 'sintetis'],
        status,
        private_notes:
          seq % 4 === 0
            ? `[RAHASIA-SINTETIS-#${seq}] Preferensi kursi dekat keluarga ${ownerGroup}.`
            : null,
        seat_table_label: seatTableLabel,
        souvenir_quota: maxGuests >= 4 ? 2 : 1,
        archived_at: isArchived ? new Date(Date.now() - 86400_000 * 2).toISOString() : null,
        created_by: superAdminId,
        updated_by: superAdminId,
      });
    }

    const { data: inserted, error: insErr } = await supabase
      .from('guests')
      .insert(guestBatch)
      .select('id, owner_group, status, display_name, phone_masked, archived_at');
    if (insErr) throw insErr;

    const invBatch: Array<Record<string, unknown>> = [];
    for (const g of inserted ?? []) {
      if (g.archived_at) continue;
      // Leave ~20% of DRAFT guests without token so bulk token generation is demonstrable
      if (g.status === 'DRAFT' && rng() < 0.75) continue;
      const tok = generateToken24();
      invBatch.push({
        guest_id: g.id,
        wedding_slug: WEDDING_SLUG,
        owner_group: g.owner_group,
        token: tok,
        token_version: 1,
        generated_by: superAdminId,
      });

      if (g.status === 'SENT_SIMULATED' && simulatedLogRows.length < 25) {
        simulatedLogRows.push({
          wedding_slug: WEDDING_SLUG,
          guest_id: g.id,
          owner_group: g.owner_group,
          template_id: defaultTpl?.id ?? null,
          template_name: defaultTpl?.name ?? 'Undangan Resmi Islami (Utama)',
          channel: 'whatsapp_simulation',
          status: 'SIMULATED_SENT',
          recipient_phone_masked: g.phone_masked,
          rendered_message_preview: `[SIMULASI SEED] Assalamu'alaikum Yth. ${g.display_name}, kami mengundang Anda ke pernikahan Ferry & Nurul. Link: http://localhost:3000/?inv=${tok.slice(0, 8)}...`,
          is_simulated: true,
          actor_id: superAdminId,
          metadata: { source: 'seed-cms.ts' },
        });
      }
    }

    if (invBatch.length > 0) {
      const { error: invErr } = await supabase.from('guest_invitations').insert(invBatch);
      if (invErr) throw invErr;
      totalTokens += invBatch.length;
    }

    totalInserted += inserted?.length ?? 0;
  }

  if (simulatedLogRows.length > 0) {
    const { error: logErr } = await supabase.from('distribution_logs').insert(simulatedLogRows);
    if (logErr) throw logErr;
  }

  await supabase.from('activity_logs').insert({
    wedding_slug: WEDDING_SLUG,
    actor_id: superAdminId,
    actor_email: 'superadmin@local.test',
    actor_role: 'SUPER_ADMIN',
    action: 'system.seeded',
    entity_type: 'seed',
    entity_id: `count-${totalInserted}`,
    owner_group: null,
    summary: `Seed lokal selesai: ${totalInserted} undangan sintetis (${totalPax} pax), ${totalTokens} token aman`,
    metadata: {
      inserted_invitations: totalInserted,
      total_pax: totalPax,
      tokens_created: totalTokens,
      is_synthetic: true,
    },
  });

  const elapsed = ((Date.now() - startedAt) / 1000).toFixed(2);
  console.log(
    `✅ Seed selesai dalam ${elapsed}s — ${totalInserted} undangan (${totalPax} total pax), ${totalTokens} token, ${simulatedLogRows.length} log simulasi WA.`,
  );
}

main().catch((err) => {
  console.error('❌ Seed gagal:', err);
  process.exit(1);
});
