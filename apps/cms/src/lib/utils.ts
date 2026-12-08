import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const CMS_BASE_PATH = '/cms';

export function getWeddingSlug(): string {
  return process.env.NEXT_PUBLIC_WEDDING_SLUG?.trim() || 'ferry-nurul';
}

export function getWeddingAppUrl(): string {
  return (process.env.NEXT_PUBLIC_WEDDING_APP_URL?.trim() || 'http://localhost:3000').replace(
    /\/+$/,
    '',
  );
}

export function isLocalSupabaseUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === 'localhost' ||
      parsed.hostname === 'host.docker.internal'
    );
  } catch {
    return false;
  }
}

export function isWhatsappSimulationOnly(): boolean {
  return process.env.NEXT_PUBLIC_WHATSAPP_SIMULATION_ONLY !== 'false';
}
