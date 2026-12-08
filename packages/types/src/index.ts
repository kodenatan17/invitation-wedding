export type ThemeMode = 'siang' | 'malam';

export type ExperienceMode = '2d' | '3d';

export type EventKind = 'akad' | 'resepsi';

export type AttendanceStatus = 'hadir' | 'tidak_hadir' | 'ragu';

export interface CouplePerson {
  name: string;
  fullName: string;
  childOrder: string;
  parents: string;
  fatherName: string;
  motherName: string;
  origin?: string;
  photo: {
    siang: string;
    malam: string;
  };
  instagram?: string;
}

export interface WeddingEvent {
  id: string;
  kind: EventKind;
  title: string;
  /** ISO date-time with explicit Asia/Jakarta offset, e.g. 2026-12-20T09:00:00+07:00 */
  dateIso: string;
  /** Display date label in Indonesian */
  dateLabel: string;
  startTime: string;
  endTime: string;
  timezoneLabel: string;
  venue: string;
  address: string;
  mapsUrl: string;
  dressCode?: string;
}

export interface StoryMilestone {
  id: string;
  year: string;
  title: string;
  text: string;
  imageKey: 'calon-pengantin' | 'calon-pengantin-duduk' | 'calon-pengantin-wanita' | 'calon-pengantin-pria' | 'pagar' | 'altar';
}

export interface GalleryItem {
  id: string;
  caption: string;
  alt: string;
  subtitle?: string;
  w: number;
  h: number;
  /** Uses themed 2D illustration asset keys until real CMS prewedding photos are uploaded */
  assetKey?: 'calon-pengantin' | 'calon-pengantin-duduk' | 'calon-pengantin-wanita' | 'calon-pengantin-pria' | 'pagar' | 'altar';
  customSrc?: string;
}

export interface GiftAccount {
  id: string;
  bank: string;
  accountName: string;
  accountNumber: string;
  branch?: string;
}

export interface PhysicalGiftAddress {
  recipient: string;
  address: string;
  phone?: string;
  note?: string;
}

export interface MusicTrack {
  id: string;
  src: string;
  title: string;
  artist: string;
  credit: string;
  recommendedTheme: ThemeMode;
}

export interface QuoteBlock {
  text: string;
  source: string;
  arabic?: string;
}

export interface WeddingMeta {
  title: string;
  description: string;
  ogImage: string;
  hashtag: string;
  invitationUrl: string;
}

export interface WeddingContent {
  slug: string;
  isPlaceholder: boolean;
  couple: {
    bride: CouplePerson;
    groom: CouplePerson;
  };
  openingSubtitle: string;
  openingTitle: string;
  openingQuote: QuoteBlock;
  verseQuote: QuoteBlock;
  closingText: string;
  events: WeddingEvent[];
  story: StoryMilestone[];
  gallery: GalleryItem[];
  gift: {
    intro: string;
    accounts: GiftAccount[];
    physicalAddress?: PhysicalGiftAddress;
  };
  music: {
    defaultByTheme: Record<ThemeMode, string>;
    tracks: MusicTrack[];
  };
  meta: WeddingMeta;
}

export interface GuestRecord {
  id: string;
  weddingSlug: string;
  name: string;
  slug: string;
  groupLabel?: string;
  maxGuests: number;
  phone?: string;
  openedAt?: string | null;
  createdAt: string;
}

export interface RsvpEntry {
  id: string;
  weddingSlug: string;
  name: string;
  attendance: AttendanceStatus;
  guestCount: number;
  message: string;
  createdAt: string;
}

export interface RsvpCreateInput {
  name: string;
  attendance: AttendanceStatus;
  guestCount: number;
  message: string;
  /** Anti-bot honeypot field — must remain empty */
  website?: string;
}

export interface Theme2DAssetManifest {
  theme: ThemeMode;
  langit: string;
  tanggaPendopo: string;
  altar: string;
  pagar: string;
  calonPengantin: string;
  calonPengantinDuduk: string;
  calonPengantinPria: string;
  calonPengantinWanita: string;
  bismillah: string;
  pillarLeft: string;
  pillarRight: string;
  creatures: {
    label: string;
    tl: string;
    tr: string;
    center: string;
    bl: string;
    br: string;
  };
  florals: {
    cornerTl: string;
    cornerTr: string;
    crestTop: string;
    garlandLg: string;
    garlandSm: string;
    clusterL: string;
    clusterR: string;
    payungL: string;
    payungR: string;
    basket: string;
    melatiL: string;
    melatiR: string;
  };
}

export * from './cms';
