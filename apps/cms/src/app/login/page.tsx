import { redirect } from 'next/navigation';
import { getCurrentUserProfile } from '@/lib/auth';
import { isLocalSupabaseUrl } from '@/lib/utils';
import { LoginForm } from '@/components/login-form';
import { ThemeToggle } from '@/components/theme-toggle';

export const dynamic = 'force-dynamic';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const existing = await getCurrentUserProfile();
  if (existing) {
    redirect(existing.role === 'RECEPTIONIST' ? '/receptionist' : '/');
  }

  const params = await searchParams;
  const nextPath = Array.isArray(params.next) ? params.next[0] : params.next;
  const showLocalHints =
    process.env.NODE_ENV !== 'production' &&
    isLocalSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);

  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      {/* Editorial Brand Panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-line bg-[#111B2E] p-12 text-[#F5EFE4] lg:col-span-5 lg:flex xl:col-span-6">
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            background:
              'radial-gradient(circle at 20% 20%, rgba(223, 180, 95, 0.35), transparent 55%), radial-gradient(circle at 80% 85%, rgba(116, 168, 141, 0.28), transparent 50%)',
          }}
        />
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#DFB45F]/40 bg-[#DFB45F]/15 font-serif text-lg font-semibold text-[#DFB45F]">
            FN
          </div>
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-[#DFB45F] uppercase">
              Wedding CMS
            </p>
            <p className="text-[11px] text-[#C9C0B0]">Milestone A · Manajemen Tamu Privat</p>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-5">
          <p className="text-xs tracking-[0.26em] text-[#DFB45F] uppercase">
            The Wedding of
          </p>
          <h2 className="font-serif text-5xl leading-[1.08] font-semibold tracking-tight text-[#FAF6EE]">
            Ferry &amp; Nurul
          </h2>
          <p className="text-sm leading-relaxed text-[#C9C0B0]">
            Sistem manajemen undangan privat untuk mengelola 500–2.000+ undangan keluarga &amp;
            kerabat, pemisahan kuota pax, kontrol akses berbasis peran (RLS), tautan personal
            bertoken acak, serta simulasi distribusi WhatsApp.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-4">
            <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
              <p className="text-[11px] text-[#DFB45F] uppercase tracking-wider">Keamanan</p>
              <p className="mt-1 text-xs font-medium text-[#FAF6EE]">
                Supabase Auth + PostgreSQL RLS
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
              <p className="text-[11px] text-[#7AB094] uppercase tracking-wider">Kepemilikan</p>
              <p className="mt-1 text-xs font-medium text-[#FAF6EE]">
                CPP · CPW · Ortu CPP · Ortu CPW
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-5 text-[11px] text-[#93A1B7]">
          <span>Lingkungan Pengembangan Lokal (Supabase Local)</span>
          <span>Data Sintetis · Tanpa Pengiriman WA Nyata</span>
        </div>
      </aside>

      {/* Sign-in Form Panel */}
      <main className="relative flex flex-col items-center justify-center px-6 py-12 lg:col-span-7 xl:col-span-6">
        <div className="absolute top-5 right-5 flex items-center gap-2">
          <ThemeToggle />
        </div>
        <div className="mb-8 flex items-center gap-2.5 lg:hidden">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-gold/40 bg-gold-soft font-serif text-base font-semibold text-gold">
            FN
          </div>
          <div>
            <p className="font-serif text-lg font-semibold text-ink">Ferry &amp; Nurul</p>
            <p className="text-[10px] tracking-widest text-ink-muted uppercase">Wedding CMS</p>
          </div>
        </div>
        <LoginForm nextPath={nextPath} showLocalHints={showLocalHints} />
      </main>
    </div>
  );
}
