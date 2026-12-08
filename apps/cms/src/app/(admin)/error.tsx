'use client';

import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto my-12 max-w-lg rounded-2xl border border-danger/30 bg-surface p-8 text-center shadow-sm">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-danger-soft text-danger">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h2 className="font-serif text-2xl font-semibold text-ink">Terjadi Kesalahan</h2>
      <p className="mt-2 text-xs leading-relaxed text-ink-muted">
        {error.message || 'Gagal memuat data dari Supabase lokal. Pastikan layanan database berjalan.'}
      </p>
      <Button onClick={reset} className="mt-5">
        <RefreshCw className="h-4 w-4" />
        Muat Ulang
      </Button>
    </div>
  );
}
