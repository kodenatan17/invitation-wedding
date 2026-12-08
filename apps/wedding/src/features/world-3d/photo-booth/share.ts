export const PHOTO_FILE_NAME = 'foto-bersama-ferry-nurul.jpg';

export interface ShareLink {
  id: 'whatsapp' | 'x' | 'facebook';
  label: string;
  href: string;
}

/**
 * Text-and-link share targets for browsers that cannot share files (most desktops).
 * The web cannot upload an image straight to Instagram/Facebook: on desktop the guest downloads
 * the photo and attaches it; on phones the native share sheet (navigator.share) sends the file.
 */
export function buildShareLinks(text: string, url: string): ShareLink[] {
  const message = `${text} ${url}`.trim();
  return [
    { id: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${encodeURIComponent(message)}` },
    {
      id: 'x',
      label: 'X',
      href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
    },
    {
      id: 'facebook',
      label: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    },
  ];
}

/** True when this browser can put an image file into the native share sheet */
export function canShareFile(file: File): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return false;
  if (typeof navigator.canShare !== 'function') return false;
  try {
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}
