import type { Metadata } from 'next';
import { parseGuestName } from '@repo/utils';
import { getWeddingContent } from '@/lib/wedding-store';
import { WorldPreviewClient } from '@/features/world-3d/WorldPreviewClient';

export const metadata: Metadata = {
  title: 'Pelataran Pambagya 3D — The Wedding of Ferry & Nurul',
  description:
    'Diorama 3D interaktif pernikahan adat Jawa Ferry & Nurul — 4 Area (Pelataran Pambagya, Galeri Tresna, Pendopo Agung, Taman Rembug) dalam mode Siang & Malam.',
};

interface WorldPreviewPageProps {
  searchParams: Promise<{
    to?: string | string[];
    g?: string | string[];
    max?: string | string[];
  }>;
}

function firstParam(val: string | string[] | undefined): string | undefined {
  return Array.isArray(val) ? val[0] : val;
}

export default async function WorldPreviewPage({ searchParams }: WorldPreviewPageProps) {
  const params = await searchParams;
  const guestName = parseGuestName(params.to);
  const guestCode = firstParam(params.g);
  const maxParam = firstParam(params.max);
  const content = await getWeddingContent();

  return (
    <WorldPreviewClient
      guestName={guestName}
      guestCode={guestCode}
      maxParam={maxParam}
      content={content}
    />
  );
}
