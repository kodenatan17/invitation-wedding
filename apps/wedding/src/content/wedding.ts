import type { WeddingContent } from '@repo/types';

/**
 * Single source of truth fallback content for both 2D (mobile) and 3D (desktop).
 * In production, `getWeddingContent()` merges live records managed via Supabase / CMS.
 *
 * NOTE: Marked `isPlaceholder: true` until real full names, dates, venues, maps links,
 * and bank account details are entered through the CMS.
 */
export const defaultWeddingContent: WeddingContent = {
  slug: process.env.NEXT_PUBLIC_WEDDING_SLUG ?? 'ferry-nurul',
  isPlaceholder: true,
  couple: {
    bride: {
      name: 'Nurul',
      fullName: 'Nurul Hidayah, S.Pd.',
      childOrder: 'Putri kedua',
      parents: 'Putri kedua dari Bapak [Nama Ayah Mempelai Wanita] & Ibu [Nama Ibu Mempelai Wanita]',
      fatherName: 'Bapak [Nama Ayah Mempelai Wanita]',
      motherName: 'Ibu [Nama Ibu Mempelai Wanita]',
      origin: 'Yogyakarta',
      photo: {
        siang: '/images/2d/siang/calon-pengantin-wanita.webp',
        malam: '/images/2d/malam/calon-pengantin-wanita.webp',
      },
      instagram: 'nurul.placeholder',
    },
    groom: {
      name: 'Ferry',
      fullName: 'Ferry Pratama, S.Kom.',
      childOrder: 'Putra pertama',
      parents: 'Putra pertama dari Bapak [Nama Ayah Mempelai Pria] & Ibu [Nama Ibu Mempelai Pria]',
      fatherName: 'Bapak [Nama Ayah Mempelai Pria]',
      motherName: 'Ibu [Nama Ibu Mempelai Pria]',
      origin: 'Jakarta',
      photo: {
        siang: '/images/2d/siang/calon-pengantin-pria.webp',
        malam: '/images/2d/malam/calon-pengantin-pria.webp',
      },
      instagram: 'ferry.placeholder',
    },
  },
  openingSubtitle: 'You are invited to our',
  openingTitle: 'Wedding Day',
  openingQuote: {
    text: 'Dengan memohon rahmat dan ridho Allah SWT, kami bermaksud menyelenggarakan akad nikah dan resepsi pernikahan putra-putri kami.',
    source: 'Assalamu’alaikum Warahmatullahi Wabarakatuh',
  },
  verseQuote: {
    text: 'Dan di antara tanda-tanda (kebesaran)-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya, dan Dia menjadikan di antaramu rasa kasih dan sayang.',
    source: 'QS. Ar-Rum : 21',
  },
  closingText:
    'Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu kepada kedua mempelai.',
  events: [
    {
      id: 'akad-nikah',
      kind: 'akad',
      title: 'Akad Nikah',
      dateIso: '2027-02-14T08:00:00+07:00',
      dateLabel: 'Minggu, 14 Februari 2027',
      startTime: '08:00 WIB',
      endTime: '10:00 WIB',
      timezoneLabel: 'WIB',
      venue: 'Pendopo Agung [Placeholder]',
      address: 'Jl. Contoh Kenangan No. 14, Kec. Gondokusuman, Kota Yogyakarta',
      mapsUrl: 'https://maps.google.com/?q=-7.782889,110.367083',
      dressCode: 'Busana Tradisional / Pastel & Earth Tone',
    },
    {
      id: 'resepsi',
      kind: 'resepsi',
      title: 'Resepsi',
      dateIso: '2027-02-14T11:00:00+07:00',
      dateLabel: 'Minggu, 14 Februari 2027',
      startTime: '11:00 WIB',
      endTime: '14:00 WIB',
      timezoneLabel: 'WIB',
      venue: 'Pendopo Agung [Placeholder]',
      address: 'Jl. Contoh Kenangan No. 14, Kec. Gondokusuman, Kota Yogyakarta',
      mapsUrl: 'https://maps.google.com/?q=-7.782889,110.367083',
      dressCode: 'Batik / Kebaya / Formal Elegan',
    },
  ],
  story: [
    {
      id: 'first-meet',
      year: '2022',
      title: 'Awal Pertemuan',
      text: 'Pertemuan sederhana yang tidak direncanakan menjadi awal percakapan panjang penuh kehangatan dan tawa. [Isi dari CMS]',
      imageKey: 'pagar',
    },
    {
      id: 'growing-together',
      year: '2024',
      title: 'Langkah Bersama',
      text: 'Melewati jarak, waktu, dan doa yang sama, kami belajar saling memahami serta menguatkan satu sama lain. [Isi dari CMS]',
      imageKey: 'calon-pengantin',
    },
    {
      id: 'engagement',
      year: '2026',
      title: 'Lamaran & Khitbah',
      text: 'Dengan restu kedua orang tua dan keluarga besar, niat baik itu kami ikat dalam momen lamaran yang khidmat. [Isi dari CMS]',
      imageKey: 'calon-pengantin-duduk',
    },
    {
      id: 'wedding-day',
      year: '2027',
      title: 'Hari Bahagia',
      text: 'InsyaAllah kami memulai lembaran baru rumah tangga yang sakinah, mawaddah, warahmah bersama doa restu Anda. [Isi dari CMS]',
      imageKey: 'altar',
    },
  ],
  gallery: [
    {
      id: 'gal-1',
      caption: 'Ferry & Nurul — Berjalan Bersisian',
      subtitle: 'Adat Jawa Klasik',
      alt: 'Ilustrasi pengantin adat Jawa Ferry dan Nurul berdiri berdampingan',
      w: 680,
      h: 980,
      assetKey: 'calon-pengantin',
    },
    {
      id: 'gal-2',
      caption: 'Duduk di Pelaminan',
      subtitle: 'Harmoni & Restu',
      alt: 'Ilustrasi pengantin adat Jawa Ferry dan Nurul duduk bersama di kursi ukir',
      w: 760,
      h: 960,
      assetKey: 'calon-pengantin-duduk',
    },
    {
      id: 'gal-3',
      caption: 'Mempelai Wanita — Nurul',
      subtitle: 'Paes & Kebaya Jawa',
      alt: 'Ilustrasi mempelai wanita adat Jawa mengenakan paes dan kebaya',
      w: 560,
      h: 1020,
      assetKey: 'calon-pengantin-wanita',
    },
    {
      id: 'gal-4',
      caption: 'Mempelai Pria — Ferry',
      subtitle: 'Beskap, Blangkon & Keris',
      alt: 'Ilustrasi mempelai pria adat Jawa mengenakan beskap, blangkon, dan keris',
      w: 560,
      h: 1020,
      assetKey: 'calon-pengantin-pria',
    },
    {
      id: 'gal-5',
      caption: 'Gapura Pendopo',
      subtitle: 'Gerbang Doa & Kehangatan',
      alt: 'Ilustrasi gapura kayu ukir gebyok adat Jawa berhias bunga',
      w: 900,
      h: 1180,
      assetKey: 'pagar',
    },
    {
      id: 'gal-6',
      caption: 'Altar Pelaminan',
      subtitle: 'Singgasana Janji Suci',
      alt: 'Ilustrasi altar pelaminan joglo ukir adat Jawa dengan payung agung',
      w: 860,
      h: 1140,
      assetKey: 'altar',
    },
  ],
  gift: {
    intro:
      'Doa restu Bapak/Ibu/Saudara/i merupakan karunia terindah bagi kami. Namun apabila berkenan memberikan tanda kasih, dapat disalurkan melalui:',
    accounts: [
      {
        id: 'bca-placeholder',
        bank: 'Bank BCA',
        accountName: 'Ferry Pratama [Placeholder]',
        accountNumber: '1234 5678 9012',
        branch: 'KCP Contoh Jakarta',
      },
      {
        id: 'mandiri-placeholder',
        bank: 'Bank Mandiri',
        accountName: 'Nurul Hidayah [Placeholder]',
        accountNumber: '1370 0098 7654 3',
        branch: 'KCP Contoh Yogyakarta',
      },
    ],
    physicalAddress: {
      recipient: 'Ferry & Nurul (Keluarga Mempelai Wanita)',
      address: 'Jl. Contoh Kenangan No. 14, Gondokusuman, Kota Yogyakarta 55221 [Placeholder]',
      note: 'Mohon cantumkan nama pengirim pada paket.',
    },
  },
  music: {
    defaultByTheme: {
      siang: 'cundamani',
      malam: 'gunslinger',
    },
    tracks: [
      {
        id: 'cundamani',
        src: '/audio/cundamani.mp3',
        title: 'Cundamani',
        artist: 'Instrumental / Soundtrack',
        credit: 'Audio aset pribadi (Siang)',
        recommendedTheme: 'siang',
      },
      {
        id: 'gunslinger',
        src: '/audio/gunslinger.mp3',
        title: 'Gunslinger',
        artist: 'Soundtrack',
        credit: 'Audio aset pribadi (Malam)',
        recommendedTheme: 'malam',
      },
    ],
  },
  meta: {
    title: 'The Wedding of Ferry & Nurul',
    description:
      'Undangan pernikahan digital Ferry & Nurul. Dengan memohon rahmat Allah SWT, kami mengundang Bapak/Ibu/Saudara/i untuk hadir dan memberikan doa restu.',
    ogImage: '/opengraph-image',
    hashtag: '#FerryNurul2027',
    invitationUrl: process.env.NEXT_PUBLIC_SITE_URL ?? 'https://ferry-nurul-wedding.vercel.app',
  },
};
