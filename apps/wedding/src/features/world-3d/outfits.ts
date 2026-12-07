/**
 * Guest avatar wardrobe — Javanese traditional attire (busana adat Jawa).
 * Plain data (no three.js) so the DOM wardrobe panel can import it without pulling WebGL code.
 */

export type AvatarGender = 'pria' | 'wanita';
export type OutfitStyle = 'adat' | 'hijab';

/** Jarik / kain batik motif used on the lower wrap (and blangkon) */
export type BatikMotif = 'parang' | 'kawung' | 'truntum' | 'sidomukti' | 'sekar-jagad' | 'lurik';

export type TopCut =
  /** Beskap: closed men's jacket with diagonal front flap and gold buttons */
  | 'beskap'
  /** Surjan: men's striped/plain collared shirt-jacket (Yogyakarta) */
  | 'surjan'
  /** Kebaya Kutubaru: short kebaya with contrasting centre panel (kutubaru) */
  | 'kutubaru'
  /** Kebaya Kartini: longer kebaya to the hip with lace hem */
  | 'kartini'
  /** Kebaya Beludru: velvet kebaya with gold bordir trim (Solo Putri) */
  | 'beludru';

export type Headwear =
  | 'blangkon-solo'
  | 'blangkon-jogja'
  | 'sanggul-ukel'
  | 'sanggul-bokor'
  | 'sanggul-kartini'
  | 'hijab-pashmina'
  | 'hijab-solo-putri'
  | 'hijab-ronce';

export type OutfitAccessory =
  | 'keris'
  | 'kalung-melati'
  | 'bros'
  | 'selendang'
  | 'ronce-melati'
  | 'cunduk-mentul'
  | 'kalung-emas';

export interface AvatarOutfit {
  id: string;
  gender: AvatarGender;
  style: OutfitStyle;
  name: string;
  /** One-line description shown in the wardrobe panel */
  description: string;
  top: {
    cut: TopCut;
    color: string;
    /** Trim / bordir / buttons colour */
    trim: string;
    /** Inner panel (kutubaru) or shirt collar colour */
    inner?: string;
    /** Use the lurik stripe texture on the top (surjan lurik) */
    lurik?: boolean;
  };
  jarik: {
    motif: BatikMotif;
    base: string;
    ink: string;
    accent: string;
  };
  /** Sabuk / stagen / slepe belt colour */
  belt: string;
  headwear: Headwear;
  /** Blangkon fabric, hijab fabric, or hair colour */
  headColor: string;
  /** Secondary head colour: blangkon batik ink, ciput / inner hijab, hairpiece */
  headAccent: string;
  accessories: OutfitAccessory[];
  /** Selendang (shoulder sash) colour, when the outfit has one */
  sash?: string;
  shoes: string;
}

const GOLD = '#D9AE5F';

export const AVATAR_OUTFITS: AvatarOutfit[] = [
  // ───────────────────────── PRIA · 6 setelan adat Jawa ─────────────────────────
  {
    id: 'pria-beskap-solo',
    gender: 'pria',
    style: 'adat',
    name: 'Beskap Landung Solo',
    description: 'Beskap hitam, jarik Parang, blangkon Solo & keris',
    top: { cut: 'beskap', color: '#23201F', trim: GOLD, inner: '#F3EBDD' },
    jarik: { motif: 'parang', base: '#6B4630', ink: '#2C1D14', accent: '#E8D5B0' },
    belt: '#7A1F2B',
    headwear: 'blangkon-solo',
    headColor: '#5A3A27',
    headAccent: '#E2CFA8',
    accessories: ['keris'],
    shoes: '#1E1A18',
  },
  {
    id: 'pria-surjan-lurik',
    gender: 'pria',
    style: 'adat',
    name: 'Surjan Lurik Yogyakarta',
    description: 'Surjan lurik cokelat, jarik Sidomukti, blangkon Jogja bermondolan',
    top: { cut: 'surjan', color: '#7A5638', trim: '#3B2618', inner: '#E9DCC4', lurik: true },
    jarik: { motif: 'sidomukti', base: '#EADBC0', ink: '#4B3020', accent: '#A9743F' },
    belt: '#3B2618',
    headwear: 'blangkon-jogja',
    headColor: '#4B3020',
    headAccent: '#D8C29A',
    accessories: ['keris'],
    shoes: '#2A1E17',
  },
  {
    id: 'pria-beskap-putih',
    gender: 'pria',
    style: 'adat',
    name: 'Beskap Putih Sikepan',
    description: 'Beskap putih akad, jarik Truntum, kalung ronce melati',
    top: { cut: 'beskap', color: '#F4EFE6', trim: GOLD, inner: '#FFFFFF' },
    jarik: { motif: 'truntum', base: '#5C3A28', ink: '#F0E2C6', accent: '#C9A060' },
    belt: '#C9A060',
    headwear: 'blangkon-solo',
    headColor: '#6B4630',
    headAccent: '#F0E2C6',
    accessories: ['kalung-melati', 'keris'],
    shoes: '#F1E6D2',
  },
  {
    id: 'pria-jawi-jangkep',
    gender: 'pria',
    style: 'adat',
    name: 'Jawi Jangkep Biru Ratri',
    description: 'Surjan biru tua polos, jarik Kawung, blangkon Jogja',
    top: { cut: 'surjan', color: '#1E2C4A', trim: GOLD, inner: '#E6DCC8' },
    jarik: { motif: 'kawung', base: '#E4D3B4', ink: '#2E2420', accent: '#8C6A3E' },
    belt: '#C9A060',
    headwear: 'blangkon-jogja',
    headColor: '#2E2420',
    headAccent: '#C9A060',
    accessories: ['keris'],
    shoes: '#1B1716',
  },
  {
    id: 'pria-beskap-beludru',
    gender: 'pria',
    style: 'adat',
    name: 'Beskap Beludru Marun',
    description: 'Beskap beludru marun bordir emas, jarik Sekar Jagad',
    top: { cut: 'beskap', color: '#6A1F2C', trim: '#E3BC6E', inner: '#F3EBDD' },
    jarik: { motif: 'sekar-jagad', base: '#3E2A20', ink: '#D9B678', accent: '#9E4A3A' },
    belt: '#E3BC6E',
    headwear: 'blangkon-solo',
    headColor: '#3E2A20',
    headAccent: '#D9B678',
    accessories: ['keris', 'kalung-emas'],
    shoes: '#2B1A17',
  },
  {
    id: 'pria-beskap-sage',
    gender: 'pria',
    style: 'adat',
    name: 'Beskap Sage Among Tamu',
    description: 'Beskap hijau sage, jarik Kawung, blangkon Solo cokelat',
    top: { cut: 'beskap', color: '#61786A', trim: GOLD, inner: '#F5E7D3' },
    jarik: { motif: 'kawung', base: '#394B43', ink: '#EDE2CE', accent: '#C6A16B' },
    belt: '#C6A16B',
    headwear: 'blangkon-solo',
    headColor: '#394B43',
    headAccent: '#EDE2CE',
    accessories: ['keris'],
    shoes: '#3A2A20',
  },

  // ───────────────────────── WANITA · 3 setelan adat Jawa ─────────────────────────
  {
    id: 'wanita-kutubaru',
    gender: 'wanita',
    style: 'adat',
    name: 'Kebaya Kutubaru Sekar',
    description: 'Kebaya kutubaru blush, jarik Parang, sanggul ukel tekuk & melati',
    top: { cut: 'kutubaru', color: '#E7B6AE', trim: GOLD, inner: '#F6E7D6' },
    jarik: { motif: 'parang', base: '#6B4630', ink: '#2C1D14', accent: '#E8D5B0' },
    belt: '#C9A060',
    headwear: 'sanggul-ukel',
    headColor: '#2A1C16',
    headAccent: '#FFFFFF',
    accessories: ['bros', 'cunduk-mentul'],
    shoes: '#D9B678',
  },
  {
    id: 'wanita-beludru-solo',
    gender: 'wanita',
    style: 'adat',
    name: 'Kebaya Beludru Solo Putri',
    description: 'Kebaya beludru hitam bordir emas, jarik Sidomukti, sanggul bokor',
    top: { cut: 'beludru', color: '#1F1A22', trim: '#E3BC6E' },
    jarik: { motif: 'sidomukti', base: '#4B3020', ink: '#E9D6A8', accent: '#A9743F' },
    belt: '#E3BC6E',
    headwear: 'sanggul-bokor',
    headColor: '#1F1612',
    headAccent: '#E3BC6E',
    accessories: ['cunduk-mentul', 'kalung-emas', 'ronce-melati'],
    shoes: '#E3BC6E',
  },
  {
    id: 'wanita-kartini',
    gender: 'wanita',
    style: 'adat',
    name: 'Kebaya Kartini Gading',
    description: 'Kebaya Kartini gading berenda, jarik Truntum, selendang sage',
    top: { cut: 'kartini', color: '#F4E9D8', trim: '#E4CFAE' },
    jarik: { motif: 'truntum', base: '#5C3A28', ink: '#F0E2C6', accent: '#C9A060' },
    belt: '#C9A060',
    headwear: 'sanggul-kartini',
    headColor: '#2A1C16',
    headAccent: '#FFFFFF',
    accessories: ['selendang', 'bros', 'ronce-melati'],
    sash: '#9DAF8A',
    shoes: '#C9A060',
  },

  // ───────────────────────── WANITA · 3 setelan hijab adat Jawa ─────────────────────────
  {
    id: 'hijab-kutubaru-sage',
    gender: 'wanita',
    style: 'hijab',
    name: 'Hijab Kutubaru Sage',
    description: 'Kebaya kutubaru sage, hijab pashmina gading, jarik Kawung & bros emas',
    top: { cut: 'kutubaru', color: '#849871', trim: GOLD, inner: '#F2E6D3' },
    jarik: { motif: 'kawung', base: '#E4D3B4', ink: '#3E3426', accent: '#8C6A3E' },
    belt: '#C9A060',
    headwear: 'hijab-pashmina',
    headColor: '#EFE3CF',
    headAccent: '#C9B79A',
    accessories: ['bros', 'selendang'],
    sash: '#B8925C',
    shoes: '#C9A060',
  },
  {
    id: 'hijab-solo-putri',
    gender: 'wanita',
    style: 'hijab',
    name: 'Hijab Solo Putri Marun',
    description: 'Kebaya beludru marun bordir emas, hijab marun & mahkota cunduk',
    top: { cut: 'beludru', color: '#6A1F2C', trim: '#E3BC6E' },
    jarik: { motif: 'sidomukti', base: '#4B3020', ink: '#E9D6A8', accent: '#A9743F' },
    belt: '#E3BC6E',
    headwear: 'hijab-solo-putri',
    headColor: '#5A1A26',
    headAccent: '#E3BC6E',
    accessories: ['cunduk-mentul', 'kalung-emas'],
    shoes: '#E3BC6E',
  },
  {
    id: 'hijab-kartini-ronce',
    gender: 'wanita',
    style: 'hijab',
    name: 'Hijab Kartini Ronce Melati',
    description: 'Kebaya Kartini blush berenda, hijab blush, untaian ronce melati',
    top: { cut: 'kartini', color: '#EFC7C0', trim: '#F7E4DF' },
    jarik: { motif: 'parang', base: '#6B4630', ink: '#2C1D14', accent: '#E8D5B0' },
    belt: '#C9A060',
    headwear: 'hijab-ronce',
    headColor: '#E9BDB5',
    headAccent: '#F6DDD6',
    accessories: ['ronce-melati', 'bros'],
    shoes: '#D9B678',
  },
];

export const DEFAULT_OUTFIT_ID = 'pria-beskap-sage';
export const DEFAULT_COMPANION_OUTFIT_ID = 'wanita-kutubaru';

export function getOutfit(id: string | null | undefined, fallbackId: string = DEFAULT_OUTFIT_ID): AvatarOutfit {
  return (
    AVATAR_OUTFITS.find((o) => o.id === id) ??
    AVATAR_OUTFITS.find((o) => o.id === fallbackId) ??
    AVATAR_OUTFITS.find((o) => o.id === DEFAULT_OUTFIT_ID)!
  );
}

export function getCompanionOutfit(id: string | null | undefined): AvatarOutfit {
  return getOutfit(id, DEFAULT_COMPANION_OUTFIT_ID);
}

export function isHijab(outfit: AvatarOutfit): boolean {
  return outfit.headwear.startsWith('hijab');
}
