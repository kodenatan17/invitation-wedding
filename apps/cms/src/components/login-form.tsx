'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Lock, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { loginSchema, type LoginInput } from '@repo/validation';
import { signInAction } from '@/actions/auth';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/controls';
import { Badge } from './ui/badge';

const LOCAL_DEMO_ACCOUNTS = [
  {
    role: 'Super Admin',
    scope: 'Semua grup (CPP, CPW, Ortu)',
    email: 'superadmin@local.test',
    password: 'LocalDemo!2027',
  },
  {
    role: 'Pengelola CPP',
    scope: 'CPP — Ferry & Ortu CPP',
    email: 'manager.cpp@local.test',
    password: 'LocalDemo!2027',
  },
  {
    role: 'Pengelola CPW',
    scope: 'CPW — Nurul & Ortu CPW',
    email: 'manager.cpw@local.test',
    password: 'LocalDemo!2027',
  },
  {
    role: 'Resepsionis',
    scope: 'Pencarian terbatas (mobile-first)',
    email: 'resepsionis@local.test',
    password: 'LocalDemo!2027',
  },
] as const;

export function LoginForm({
  nextPath,
  showLocalHints,
}: {
  nextPath?: string;
  showLocalHints: boolean;
}) {
  const router = useRouter();
  const [showPassword, setShowPassword] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [hintsOpen, setHintsOpen] = React.useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    try {
      const result = await signInAction({
        email: values.email,
        password: values.password,
        next: nextPath,
      });
      if (result.error) {
        setServerError(result.error);
        return;
      }
      toast.success('Berhasil masuk ke Wedding CMS');
      router.replace(result.redirectTo ?? '/');
      router.refresh();
    } catch {
      setServerError('Terjadi kendala koneksi ke layanan autentikasi lokal.');
    }
  };

  return (
    <div className="w-full max-w-[400px] space-y-6">
      <div className="space-y-2">
        <Badge variant="sage" className="mb-1">
          <ShieldCheck className="h-3 w-3" />
          Akses Privat — Mode Lokal
        </Badge>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">
          Masuk ke CMS
        </h1>
        <p className="text-sm text-ink-muted">
          Kelola daftar tamu, tautan undangan personal, dan simulasi distribusi WhatsApp.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError ? (
          <div
            role="alert"
            className="rounded-xl border border-danger/35 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger"
          >
            {serverError}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="email">Alamat Email</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="nama@local.test"
              className="h-10 pl-9"
              {...register('email')}
            />
          </div>
          {errors.email ? (
            <p className="text-[11px] text-danger">{errors.email.message}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Kata Sandi</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••••••"
              className="h-10 pr-10 pl-9"
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-ink-muted hover:text-ink cursor-pointer"
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password ? (
            <p className="text-[11px] text-danger">{errors.password.message}</p>
          ) : null}
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Memverifikasi sesi…' : 'Masuk Dashboard'}
        </Button>
      </form>

      {showLocalHints ? (
        <div className="rounded-xl border border-line bg-surface-subtle/60 p-3.5">
          <button
            type="button"
            onClick={() => setHintsOpen((prev) => !prev)}
            className="flex w-full items-center justify-between text-left text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-gold" />
              Akun Demo Lokal (Synthetic Only)
            </span>
            <span className="text-[11px] text-ink-muted">
              {hintsOpen ? 'Tutup' : 'Pilih cepat'}
            </span>
          </button>

          {hintsOpen ? (
            <div className="mt-3 grid gap-2">
              {LOCAL_DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setValue('email', acc.email, { shouldValidate: true });
                    setValue('password', acc.password, { shouldValidate: true });
                    setServerError(null);
                  }}
                  className="flex items-center justify-between rounded-lg border border-line bg-surface px-3 py-2 text-left transition-colors hover:border-gold cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-semibold text-ink">{acc.role}</p>
                    <p className="text-[11px] text-ink-muted">{acc.scope}</p>
                  </div>
                  <span className="font-mono text-[10px] text-gold">{acc.email}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
