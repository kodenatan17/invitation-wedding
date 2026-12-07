export type Scene2DId =
  | 'cover'
  | 'quote'
  | 'bride'
  | 'groom'
  | 'story'
  | 'event'
  | 'location'
  | 'gallery'
  | 'rsvp'
  | 'gift'
  | 'closing';

export interface Scene2DDefinition {
  id: Scene2DId;
  index: number;
  label: string;
  shortLabel: string;
  autoTourMs: number;
}

export const SCENES_2D: Scene2DDefinition[] = [
  { id: 'cover', index: 0, label: 'Pembuka', shortLabel: 'Cover', autoTourMs: 3600 },
  { id: 'quote', index: 1, label: 'Doa Pembuka', shortLabel: 'Doa', autoTourMs: 4400 },
  { id: 'bride', index: 2, label: 'Mempelai Wanita', shortLabel: 'Nurul', autoTourMs: 4200 },
  { id: 'groom', index: 3, label: 'Mempelai Pria', shortLabel: 'Ferry', autoTourMs: 4200 },
  { id: 'story', index: 4, label: 'Kisah Cinta', shortLabel: 'Kisah', autoTourMs: 5200 },
  { id: 'event', index: 5, label: 'Akad & Resepsi', shortLabel: 'Acara', autoTourMs: 5200 },
  { id: 'location', index: 6, label: 'Lokasi Acara', shortLabel: 'Lokasi', autoTourMs: 5200 },
  { id: 'gallery', index: 7, label: 'Galeri Potret', shortLabel: 'Galeri', autoTourMs: 5000 },
  { id: 'rsvp', index: 8, label: 'Ucapan & RSVP', shortLabel: 'RSVP', autoTourMs: 6500 },
  { id: 'gift', index: 9, label: 'Amplop Digital', shortLabel: 'Hadiah', autoTourMs: 5000 },
  { id: 'closing', index: 10, label: 'Penutup', shortLabel: 'Tutup', autoTourMs: 5000 },
];

export const SCENE_COUNT = SCENES_2D.length;
