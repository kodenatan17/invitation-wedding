import { FISHING_POND_RULES } from '@/lib/fishing';
import { FISHING_PONDS, pondInteractableId } from './fishing/ponds';

export type WorldTheme = 'day' | 'night';

export type WorldRoomId =
  | 'pelataran-pambagya'
  | 'galeri-tresna'
  | 'pendopo-agung'
  | 'taman-rembug';

export interface SpawnPoint {
  x: number;
  z: number;
  yaw: number;
}

export interface WorldRoomInfo {
  id: WorldRoomId;
  order: string;
  name: string;
  subtitle: string;
  available: boolean;
  /** World-space point to frame the diorama hero view */
  cameraTarget: [number, number, number];
  /** Default spawn when entering from the map panel */
  defaultSpawn: SpawnPoint;
  portalPosition?: [number, number, number];
  description: string;
}

/**
 * Exact art-direction palettes:
 * - DAY MODE — SEKAR ARUM (Ivory, Blush Pink, Sage Green, Champagne Gold, Natural Teak, Soft Sky Blue)
 * - NIGHT MODE — RATRI KENCANA (Midnight Blue, Indigo, Lantern Gold, Antique Bronze, Deep Forest Green, Restrained Maroon)
 *
 * IMPORTANT: Never use red for night sky, fog, or ambient lighting.
 */
export const DAY_PALETTE = {
  name: 'Sekar Arum',
  label: 'Siang',
  ivory: '#F5E7D3',
  blushPink: '#E7B6AE',
  blushDeep: '#D69990',
  sageGreen: '#A5B393',
  sageRich: '#849871',
  sageDark: '#6A7E5A',
  champagneGold: '#C6A16B',
  goldBright: '#DFBE86',
  naturalTeak: '#92684B',
  teakDark: '#6E4B35',
  teakWarm: '#A67A5B',
  softSkyBlue: '#B9D6E5',
  skyHorizon: '#F2E5D5',
  skyZenith: '#9EC5DC',
  terracotta: '#B96B4A',
  terracottaDark: '#9A5438',
  terracottaLight: '#CC805E',
  sandstone: '#E4D5BE',
  sandstoneEdge: '#CBB99F',
  stoneDark: '#8F8273',
  janurYellow: '#EAD47F',
  janurTip: '#D8B652',
  janurGreen: '#8FA368',
  water: '#8CB8C4',
  fog: '#DCE6EA',
  plinthSoil: '#D1BC9F',
  plinthWood: '#5D402E',
  sunColor: '#FFF2DC',
  hemiSky: '#CFE4F0',
  hemiGround: '#D9C2A6',
  fillColor: '#D6E6F2',
  lanternGlow: '#F8DDA2',
} as const;

export const NIGHT_PALETTE = {
  name: 'Ratri Kencana',
  label: 'Malam',
  midnightBlue: '#0D1529',
  indigo: '#213553',
  skyZenith: '#070C1A',
  skyHorizon: '#182844',
  lanternGold: '#EFC779',
  lanternWarm: '#FFD88E',
  antiqueBronze: '#8D683E',
  deepForestGreen: '#344B3C',
  restrainedMaroon: '#653039',
  fog: '#101B32',
  moonColor: '#9FB9E8',
  hemiSky: '#283F6B',
  hemiGround: '#131C30',
  rimColor: '#7698D4',
  water: '#1F3A56',
  umbrellaAccent: '#653039',
} as const;

export const WORLD_ROOMS: WorldRoomInfo[] = [
  {
    id: 'pelataran-pambagya',
    order: '01',
    name: 'Pelataran Pambagya',
    subtitle: 'Halaman Penyambutan',
    available: true,
    cameraTarget: [0, 0.65, 0.7],
    defaultSpawn: { x: 0, z: 7.9, yaw: Math.PI },
    description:
      'Halaman penyambutan utama berhiaskan gapura Joglo, janur kuning melengkung, payung agung, taman bunga miniatur, dan sepasang penerima tamu adat Jawa.',
  },
  {
    id: 'galeri-tresna',
    order: '02',
    name: 'Galeri Tresna',
    subtitle: 'Galeri Foto & Kisah Cinta',
    available: true,
    cameraTarget: [-0.2, 0.9, -0.3],
    defaultSpawn: { x: 5.5, z: 0.4, yaw: -Math.PI / 2 },
    portalPosition: [-7.4, 0, -0.8],
    description:
      'Paviliun barat tempat memajang bingkai potret bertema Siang/Malam serta 4 prasasti perjalanan cinta Ferry & Nurul (2022–2027).',
  },
  {
    id: 'pendopo-agung',
    order: '03',
    name: 'Pendopo Agung',
    subtitle: 'Joglo Utama & Pelaminan',
    available: true,
    cameraTarget: [0, 1.15, -0.8],
    defaultSpawn: { x: 0, z: 6.2, yaw: Math.PI },
    portalPosition: [0, 0, -7.2],
    description:
      'Pendopo agung utama beratap Joglo dengan panggung pelaminan ukir gebyok, mempelai Ferry & Nurul, meja akad, kembar mayang, dan gamelan mini.',
  },
  {
    id: 'taman-rembug',
    order: '04',
    name: 'Taman Rembug',
    subtitle: 'Taman Koi & Pohon Harapan',
    available: true,
    cameraTarget: [0.1, 0.85, -0.2],
    defaultSpawn: { x: -5.8, z: -0.4, yaw: Math.PI / 2 },
    portalPosition: [7.4, 0, -0.8],
    description:
      'Taman timur yang asri dengan kolam koi berjembatan kayu lengkung, dua kolam pancing (Sendang Tirta & Sendang Kencana), bale gazebo, sudut wedang berlampu gantung, dan Pohon Harapan.',
  },
];

export interface InteractableDefinition {
  id: string;
  kind: 'npc' | 'portal' | 'sign' | 'exhibit' | 'wishing-tree';
  title: string;
  role: string;
  promptLabel: string;
  position: [number, number, number];
  radius: number;
  roomId?: WorldRoomId;
  /** When set on a portal, interacting transitions immediately into this room */
  targetRoom?: WorldRoomId;
  targetSpawn?: SpawnPoint;
  /** Optional portrait asset key under /images/2d/{siang|malam}/{key}.webp for gallery inspection */
  portraitKey?:
    | 'calon-pengantin'
    | 'calon-pengantin-duduk'
    | 'calon-pengantin-wanita'
    | 'calon-pengantin-pria'
    | 'pagar'
    | 'altar';
  lines: string[];
}

export const INTERACTABLES_BY_ROOM: Record<WorldRoomId, InteractableDefinition[]> = {
  'pelataran-pambagya': [
    {
      id: 'npc-bagas',
      kind: 'npc',
      title: 'Mas Bagas',
      role: 'Penerima Tamu · Beskap Jawa',
      promptLabel: 'Sapa Mas Bagas',
      position: [-2.25, 0.12, 5.55],
      radius: 2.35,
      lines: [
        'Sugeng rawuh! Selamat datang di pernikahan Ferry & Nurul. Monggo, silakan menikmati suasana pernikahan kami.',
        'Keempat area kini sudah terbuka penuh! Masuk melewati gapura Joglo lalu kunjungi Galeri Tresna (barat), Pendopo Agung (utara), atau Taman Rembug (timur).',
        'Gunakan tombol Siang / Malam (tombol N) kapan saja untuk merasakan peralihan suasana Sekar Arum dan Ratri Kencana di seluruh dunia.',
      ],
    },
    {
      id: 'npc-sekar',
      kind: 'npc',
      title: 'Mbak Sekar',
      role: 'Penerima Tamu · Kebaya Jawa',
      promptLabel: 'Sapa Mbak Sekar',
      position: [2.25, 0.12, 5.55],
      radius: 2.35,
      lines: [
        'Sugeng rawuh! Terima kasih sudah berkenan hadir di hari bahagia Ferry & Nurul. Semoga langkah Bapak/Ibu selalu dilimpahi berkah.',
        'Mas Ferry dan Mbak Nurul sudah menanti di panggung pelaminan Pendopo Agung di sisi utara. Anda juga bisa berpindah cepat melalui menu Area di kanan bawah atau tombol angka 1–4.',
        'Jangan lupa singgah di Taman Rembug untuk menggantungkan doa pada Pohon Harapan!',
      ],
    },
    {
      id: 'welcome-sign',
      kind: 'sign',
      title: 'Papan Penyambutan',
      role: 'Pelataran Pambagya · Ruang 01',
      promptLabel: 'Baca Papan',
      position: [3.65, 0, 7.65],
      radius: 1.95,
      lines: [
        '“The Wedding of Ferry & Nurul — Pelataran Pambagya. Dengan memohon rahmat dan ridho Allah SWT, selamat datang para tamu terhormat.”',
        'Kontrol: WASD / panah (atau joystick layar sentuh) untuk berjalan · E untuk berinteraksi / masuk gerbang · N ganti Siang/Malam · R reset kamera · 1–4 pindah ruangan.',
      ],
    },
    {
      id: 'portal-galeri',
      kind: 'portal',
      title: 'Gerbang Galeri Tresna',
      role: 'Ruang 02 · Galeri Foto & Kisah',
      promptLabel: 'Masuk Galeri Tresna',
      position: [-6.5, 0.18, -0.8],
      radius: 2.3,
      roomId: 'galeri-tresna',
      targetRoom: 'galeri-tresna',
      targetSpawn: { x: 5.5, z: 0.2, yaw: -Math.PI / 2 },
      lines: ['Memasuki Galeri Tresna — paviliun foto dan perjalanan cinta Ferry & Nurul.'],
    },
    {
      id: 'portal-pendopo',
      kind: 'portal',
      title: 'Tangga Pendopo Agung',
      role: 'Ruang 03 · Joglo Utama',
      promptLabel: 'Masuk Pendopo Agung',
      position: [0, 0.18, -6.1],
      radius: 2.6,
      roomId: 'pendopo-agung',
      targetRoom: 'pendopo-agung',
      targetSpawn: { x: 0, z: 6.2, yaw: Math.PI },
      lines: ['Memasuki Pendopo Agung — singgasana pelaminan Ferry & Nurul.'],
    },
    {
      id: 'portal-taman',
      kind: 'portal',
      title: 'Gapura Taman Rembug',
      role: 'Ruang 04 · Taman Santai',
      promptLabel: 'Masuk Taman Rembug',
      position: [6.5, 0.18, -0.8],
      radius: 2.3,
      roomId: 'taman-rembug',
      targetRoom: 'taman-rembug',
      targetSpawn: { x: -5.8, z: -0.4, yaw: Math.PI / 2 },
      lines: ['Memasuki Taman Rembug — kolam koi, gazebo wedang, dan Pohon Harapan.'],
    },
  ],

  'galeri-tresna': [
    {
      id: 'npc-laras',
      kind: 'npc',
      title: 'Mbak Laras',
      role: 'Kurator · Galeri Tresna',
      promptLabel: 'Tanya Mbak Laras',
      position: [3.2, 0.2, 2.7],
      radius: 2.2,
      lines: [
        'Sugeng rawuh di Galeri Tresna! Di dinding utara dan barat terpasang enam bingkai potret adat Jawa Ferry & Nurul.',
        'Coba ganti mode Siang dan Malam saat berada di sini — semua lukisan potret di bingkai emas ikut berganti warna dari Sekar Arum menjadi Ratri Kencana!',
        'Di tengah galeri ada 4 prasasti miniatur kenangan dari tahun 2022 hingga 2027. Silakan dekati untuk membaca ceritanya.',
      ],
    },
    {
      id: 'gal-frame-1',
      kind: 'exhibit',
      title: 'Berjalan Bersisian',
      role: 'Potret 01 · Adat Jawa Klasik',
      promptLabel: 'Lihat Potret 01',
      position: [-4.4, 0.2, -5.2],
      radius: 2.0,
      portraitKey: 'calon-pengantin',
      lines: [
        'Ferry & Nurul berdiri berdampingan dalam balutan busana adat Jawa — melambangkan kesetaraan langkah dan keteduhan hati.',
        'Foto prewedding asli akan otomatis menggantikan ilustrasi ini saat diisi melalui CMS.',
      ],
    },
    {
      id: 'gal-frame-2',
      kind: 'exhibit',
      title: 'Duduk di Pelaminan',
      role: 'Potret 02 · Harmoni & Restu',
      promptLabel: 'Lihat Potret 02',
      position: [-1.4, 0.2, -5.2],
      radius: 2.0,
      portraitKey: 'calon-pengantin-duduk',
      lines: [
        'Momen tenang duduk bersanding di kursi pelaminan ukir kayu jati, dikelilingi doa restu kedua keluarga besar.',
      ],
    },
    {
      id: 'gal-frame-3',
      kind: 'exhibit',
      title: 'Singgasana Janji Suci',
      role: 'Potret 03 · Altar Joglo',
      promptLabel: 'Lihat Potret 03',
      position: [1.6, 0.2, -5.2],
      radius: 2.0,
      portraitKey: 'altar',
      lines: [
        'Inspirasi arsitektur gebyok dan atap Joglo dengan payung agung yang juga dihadirkan secara penuh di Ruang 03 — Pendopo Agung.',
      ],
    },
    {
      id: 'gal-frame-4',
      kind: 'exhibit',
      title: 'Gapura Doa & Kehangatan',
      role: 'Potret 04 · Gerbang Pambagya',
      promptLabel: 'Lihat Potret 04',
      position: [4.4, 0.2, -5.2],
      radius: 2.0,
      portraitKey: 'pagar',
      lines: [
        'Pintu kayu ukir yang selalu terbuka lebar, menyambut setiap kerabat dan sahabat dengan hangat.',
      ],
    },
    {
      id: 'gal-frame-5',
      kind: 'exhibit',
      title: 'Mempelai Wanita — Nurul',
      role: 'Potret 05 · Paes & Kebaya Jawa',
      promptLabel: 'Lihat Potret Nurul',
      position: [-5.3, 0.2, -2.1],
      radius: 2.1,
      portraitKey: 'calon-pengantin-wanita',
      lines: [
        'Nurul Hidayah, S.Pd. — anggun dalam balutan kebaya, batik parang, paes Jawa, cunduk mentul, dan ronce melati.',
      ],
    },
    {
      id: 'gal-frame-6',
      kind: 'exhibit',
      title: 'Mempelai Pria — Ferry',
      role: 'Potret 06 · Beskap & Keris',
      promptLabel: 'Lihat Potret Ferry',
      position: [-5.3, 0.2, 2.1],
      radius: 2.1,
      portraitKey: 'calon-pengantin-pria',
      lines: [
        'Ferry Pratama, S.Kom. — gagah mengenakan beskap, blangkon, kalung melati, kain parang, dan keris pusaka.',
      ],
    },
    {
      id: 'story-2022',
      kind: 'exhibit',
      title: '2022 · Awal Pertemuan',
      role: 'Prasasti Kisah I · Dua Cangkir Kopi',
      promptLabel: 'Baca Kisah 2022',
      position: [-2.7, 0.2, 1.4],
      radius: 1.75,
      lines: [
        'Pertemuan sederhana yang tidak direncanakan menjadi awal percakapan panjang penuh kehangatan dan tawa. [Placeholder CMS]',
      ],
    },
    {
      id: 'story-2024',
      kind: 'exhibit',
      title: '2024 · Langkah Bersama',
      role: 'Prasasti Kisah II · Kompas & Lentera',
      promptLabel: 'Baca Kisah 2024',
      position: [-0.9, 0.2, -1.1],
      radius: 1.75,
      lines: [
        'Melewati jarak, waktu, dan doa yang sama, kami belajar saling memahami serta menguatkan satu sama lain. [Placeholder CMS]',
      ],
    },
    {
      id: 'story-2026',
      kind: 'exhibit',
      title: '2026 · Lamaran & Khitbah',
      role: 'Prasasti Kisah III · Sepasang Cincin',
      promptLabel: 'Baca Kisah 2026',
      position: [1.1, 0.2, 1.4],
      radius: 1.75,
      lines: [
        'Dengan restu kedua orang tua dan keluarga besar, niat baik itu kami ikat dalam momen lamaran yang khidmat. [Placeholder CMS]',
      ],
    },
    {
      id: 'story-2027',
      kind: 'exhibit',
      title: '2027 · Hari Bahagia',
      role: 'Prasasti Kisah IV · Gunungan Emas',
      promptLabel: 'Baca Kisah 2027',
      position: [2.7, 0.2, -1.1],
      radius: 1.75,
      lines: [
        'InsyaAllah kami memulai lembaran baru rumah tangga yang sakinah, mawaddah, warahmah bersama doa restu Anda. [Placeholder CMS]',
      ],
    },
    {
      id: 'galeri-return',
      kind: 'portal',
      title: 'Kembali ke Pelataran Pambagya',
      role: 'Ruang 01 · Halaman Utama',
      promptLabel: 'Ke Pelataran Pambagya',
      position: [6.7, 0.2, 0.2],
      radius: 2.3,
      targetRoom: 'pelataran-pambagya',
      targetSpawn: { x: -5.4, z: -0.8, yaw: Math.PI / 2 },
      lines: ['Kembali ke Pelataran Pambagya.'],
    },
  ],

  'pendopo-agung': [
    {
      id: 'couple-pelaminan',
      kind: 'npc',
      title: 'Ferry & Nurul',
      role: 'Mempelai · Pelaminan Agung',
      promptLabel: 'Sapa Ferry & Nurul',
      position: [0, 0.22, -3.5],
      radius: 2.8,
      portraitKey: 'calon-pengantin-duduk',
      lines: [
        '“Assalamu’alaikum warahmatullahi wabarakatuh! Matur nuwun sanget sudah hadir dan meluangkan waktu untuk merayakan hari bahagia kami.”',
        'Ferry & Nurul: “Doa restu Bapak/Ibu/Saudara/i adalah hadiah terindah bagi langkah awal keluarga kecil kami.”',
        'Rangkaian Acara (Placeholder CMS): Minggu, 14 Februari 2027 · Akad Nikah 08:00 WIB · Resepsi 11:00–14:00 WIB di Pendopo Agung Yogyakarta.',
      ],
    },
    {
      id: 'akad-table',
      kind: 'exhibit',
      title: 'Meja Akad Nikah',
      role: 'Prosesi Sakral · 08:00 – 10:00 WIB',
      promptLabel: 'Lihat Info Akad',
      position: [-4.5, 0.22, 0.1],
      radius: 2.1,
      lines: [
        'Akad Nikah insyaAllah dilangsungkan pada Minggu, 14 Februari 2027 pukul 08:00–10:00 WIB dengan suasana khidmat dan penuh syukur.',
        'Meja ukir jati dihiasi rangkaian melati segar dan kotak mahar kuningan. [Data detail menyusul dari CMS]',
      ],
    },
    {
      id: 'gamelan-set',
      kind: 'exhibit',
      title: 'Gamelan & Gong Ageng',
      role: 'Karawitan Tradisional Jawa',
      promptLabel: 'Lihat Gamelan',
      position: [4.6, 0.22, -0.4],
      radius: 2.2,
      lines: [
        'Perangkat saron perunggu, kendang, dan Gong Ageng melantunkan gendhing pambagya menyambut kedatangan para tamu undangan.',
        'Nyalakan tombol suara di pojok kanan atas untuk mendengarkan musik latar (Cundamani di mode Siang & Gunslinger di mode Malam).',
      ],
    },
    {
      id: 'photo-board',
      kind: 'exhibit',
      title: 'Papan Kenangan',
      role: 'Album Foto Bersama Mempelai',
      promptLabel: 'Lihat Papan Kenangan',
      position: [4.7, 0.22, 6.55],
      radius: 1.9,
      lines: [
        'Papan Kenangan: foto-foto para tamu bersama Ferry & Nurul dari Photo Booth di Pelaminan.',
        'Belum berfoto? Sapa Ferry & Nurul di Pelaminan, pilih “Foto Bersama”, lalu “Pajang di Papan Kenangan”.',
      ],
    },
    {
      id: 'pendopo-return',
      kind: 'portal',
      title: 'Kembali ke Pelataran Pambagya',
      role: 'Ruang 01 · Halaman Utama',
      promptLabel: 'Ke Pelataran Pambagya',
      position: [0, 0.22, 7.2],
      radius: 2.4,
      targetRoom: 'pelataran-pambagya',
      targetSpawn: { x: 0, z: -4.9, yaw: 0 },
      lines: ['Kembali ke Pelataran Pambagya.'],
    },
  ],

  'taman-rembug': [
    {
      id: 'npc-wiryo',
      kind: 'npc',
      title: 'Pak Wiryo',
      role: 'Sesepuh & Tuan Rumah Taman',
      promptLabel: 'Sapa Pak Wiryo',
      position: [2.2, 0.08, 4.3],
      radius: 2.3,
      lines: [
        'Monggo pinarak, silakan santai di Taman Rembug! Cicipi hangatnya wedang jahe dan jajanan pasar di sudut taman ini.',
        'Cobalah berjalan menyeberangi jembatan kayu di atas kolam koi menuju Pohon Harapan di sudut timur laut.',
        'Di malam hari (Ratri Kencana), lampu gantung taman dan lentera doa di Pohon Harapan menyala indah bersama kunang-kunang.',
        'Suka memancing? Pancing di Kolam Koi dari jembatan, atau di Sendang Tirta (barat daya) dan Sendang Kencana (timur). Kumpulkan 15 jenis ikan dan rebut Tangkapan Terbesar!',
      ],
    },
    ...FISHING_PONDS.map(
      (pond): InteractableDefinition => ({
        id: pondInteractableId(pond.id),
        kind: 'exhibit',
        title: `Kolam Pancing ${pond.name}`,
        role: FISHING_POND_RULES[pond.id].blurb,
        promptLabel: `Memancing di ${pond.name}`,
        position: [pond.x, 0.06, pond.z],
        radius: pond.interactRadius,
        lines: [
          pond.kind === 'koi'
            ? 'Kolam Koi utama: memancing dari atas jembatan lengkung (kail dilempar ke sisi yang Anda hadapi) atau dari tepian kolam.'
            : `${pond.name}: lempar kail, tunggu pelampung bergetar, lalu tarik-menarik dengan ikan sampai tertangkap.`,
          'Tahan TARIK untuk menggulung, lepaskan saat senar terlalu tegang agar tidak putus. Jenis, berat, dan kelangkaan ikan selalu acak.',
        ],
      }),
    ),
    {
      id: 'wishing-tree',
      kind: 'wishing-tree',
      title: 'Pohon Harapan',
      role: 'Doa & Ucapan Tamu (Preview Lokal)',
      promptLabel: 'Baca / Gantung Harapan',
      position: [4.5, 0.12, -3.5],
      radius: 2.6,
      lines: [
        'Ranting pohon kamboja tua ini dipenuhi pita doa dari sahabat dan keluarga untuk Ferry & Nurul. Anda juga dapat menggantungkan satu harapan singkat di sini (simpan lokal preview).',
      ],
    },
    {
      id: 'gazebo-bale',
      kind: 'exhibit',
      title: 'Bale Rembug (Gazebo)',
      role: 'Tempat Silaturahmi & Teh Hangat',
      promptLabel: 'Lihat Bale Rembug',
      position: [-3.9, 0.14, -3.5],
      radius: 2.25,
      lines: [
        'Gazebo beratap Limasan dengan bantal batik dan sajian teh melati hangat — ruang teduh untuk berbincang bersama kerabat lama sambil memandang ikan koi.',
      ],
    },
    {
      id: 'wedang-cart',
      kind: 'exhibit',
      title: 'Gerobak Wedang & Jajanan',
      role: 'Sajian Hangat Khas Jawa',
      promptLabel: 'Lihat Menu Sajian',
      position: [4.9, 0.08, 4.4],
      radius: 2.1,
      lines: [
        'Menu sajian tradisional: Wedang Uwuh Yogyakarta, Wedang Jahe Gula Aren, Klepon, Serabi Solo, dan Lemper Ayam. Monggo dinikmati!',
      ],
    },
    {
      id: 'taman-return',
      kind: 'portal',
      title: 'Kembali ke Pelataran Pambagya',
      role: 'Ruang 01 · Halaman Utama',
      promptLabel: 'Ke Pelataran Pambagya',
      position: [-6.8, 0.1, -0.4],
      radius: 2.3,
      targetRoom: 'pelataran-pambagya',
      targetSpawn: { x: 5.4, z: -0.8, yaw: -Math.PI / 2 },
      lines: ['Kembali ke Pelataran Pambagya.'],
    },
  ],
};

/** Flat default export preserved for backward compatibility with Room 01 references */
export const INTERACTABLES: InteractableDefinition[] = INTERACTABLES_BY_ROOM['pelataran-pambagya'];

export const INITIAL_LOCAL_WISHES: Array<{ author: string; text: string }> = [
  {
    author: 'Ayu & Dimas',
    text: 'Barakallahu lakuma! Semoga Ferry & Nurul selalu saling menjaga dalam suka dan duka.',
  },
  {
    author: 'Rizky Ramadhan',
    text: 'Selamat menempuh hidup baru! Semoga jadi keluarga sakinah, mawaddah, warahmah.',
  },
  {
    author: 'Tante Sari',
    text: 'Indah sekali tamannya. Bahagia terus ya Nak Ferry & Mbak Nurul!',
  },
];

export const MOCK_GUEST = {
  displayName: 'Tamu Kehormatan',
  greetingNote: 'Pelataran Pambagya · Ruang 01',
};

/**
 * Smooth clay-miniature render tones (Sekar Arum day). Lusher and warmer than the brief's
 * pastel UI swatches above so foliage, lawn and clay read vividly after tone mapping.
 */
export const DIORAMA_TONES = {
  lawn: '#97BF62',
  lawnLight: '#A9CC72',
  lawnDeep: '#7FA94E',
  leafLight: '#8EBE56',
  leafMid: '#76A845',
  leafDeep: '#5F9139',
  leafShade: '#5C8C38',
  blossomPink: '#F2B8C6',
  blossomWhite: '#FFF9F0',
  blossomCream: '#FBE9B7',
  bark: '#8A5B3A',
  barkDark: '#6F4529',
  clay: '#CC6640',
  gold: '#D9AE5F',
} as const;
