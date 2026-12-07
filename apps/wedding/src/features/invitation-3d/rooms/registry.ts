export type Room3DId =
  | 'foyer'
  | 'couple'
  | 'story'
  | 'event'
  | 'gallery'
  | 'rsvp'
  | 'gift'
  | 'closing';

export interface Room3DDefinition {
  id: Room3DId;
  keyNumber: string;
  label: string;
  subtitle: string;
  position: [number, number, number];
  target: [number, number, number];
  accentColorSiang: string;
  accentColorMalam: string;
}

export const ROOMS_3D: Room3DDefinition[] = [
  {
    id: 'foyer',
    keyNumber: '1',
    label: 'Foyer',
    subtitle: 'Gapura Pendopo Pembuka',
    position: [0, 2.2, 8.8],
    target: [0, 1.5, 0],
    accentColorSiang: '#f3b7b0',
    accentColorMalam: '#e0b052',
  },
  {
    id: 'couple',
    keyNumber: '2',
    label: 'Mempelai',
    subtitle: 'Ferry & Nurul',
    position: [6, 2.1, 6.4],
    target: [6, 1.4, -1.5],
    accentColorSiang: '#e8c4a6',
    accentColorMalam: '#a4232d',
  },
  {
    id: 'story',
    keyNumber: '3',
    label: 'Kisah',
    subtitle: 'Lorong Perjalanan Cinta',
    position: [12, 2.1, 6.4],
    target: [12, 1.4, -1.5],
    accentColorSiang: '#d7c4a5',
    accentColorMalam: '#d4a048',
  },
  {
    id: 'event',
    keyNumber: '4',
    label: 'Acara',
    subtitle: 'Akad Nikah & Resepsi',
    position: [18, 2.2, 6.8],
    target: [18, 1.4, -1.5],
    accentColorSiang: '#c8d6bd',
    accentColorMalam: '#b82934',
  },
  {
    id: 'gallery',
    keyNumber: '5',
    label: 'Galeri',
    subtitle: 'Bingkai Potret Mempelai',
    position: [24, 2.1, 6.4],
    target: [24, 1.4, -1.5],
    accentColorSiang: '#f2c8c2',
    accentColorMalam: '#e6ba62',
  },
  {
    id: 'rsvp',
    keyNumber: '6',
    label: 'Ucapan & RSVP',
    subtitle: 'Meja Buku Tamu',
    position: [30, 2.1, 6.4],
    target: [30, 1.4, -1.5],
    accentColorSiang: '#dec0a0',
    accentColorMalam: '#9e212b',
  },
  {
    id: 'gift',
    keyNumber: '7',
    label: 'Amplop Digital',
    subtitle: 'Tanda Kasih',
    position: [36, 2.1, 6.4],
    target: [36, 1.4, -1.5],
    accentColorSiang: '#e6b89c',
    accentColorMalam: '#dca94e',
  },
  {
    id: 'closing',
    keyNumber: '8',
    label: 'Penutup',
    subtitle: 'Terima Kasih & Doa Restu',
    position: [0, 3.2, 11.2],
    target: [0, 1.6, 0],
    accentColorSiang: '#f6d2c8',
    accentColorMalam: '#f0c76e',
  },
];
