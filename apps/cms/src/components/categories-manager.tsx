'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { CategoryColorToken, GuestCategory, UserProfile } from '@repo/types';
import { CATEGORY_COLOR_META, formatNumberId } from '@repo/utils';
import { deleteGuestCategoryAction, saveGuestCategoryAction } from '@/actions/categories';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { Label, NativeSelect, Switch } from './ui/controls';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';

export function CategoriesManager({
  profile,
  initialCategories,
  countsByCategory,
}: {
  profile: UserProfile;
  initialCategories: GuestCategory[];
  countsByCategory: Record<string, { invitations: number; pax: number }>;
}) {
  const router = useRouter();
  const isSuper = profile.role === 'SUPER_ADMIN';
  const [categories, setCategories] = React.useState(initialCategories);

  React.useEffect(() => {
    setCategories(initialCategories);
  }, [initialCategories]);
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<GuestCategory | null>(null);
  const [code, setCode] = React.useState('');
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [colorToken, setColorToken] = React.useState<CategoryColorToken>('sage');
  const [sortOrder, setSortOrder] = React.useState(0);
  const [isActive, setIsActive] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  const openModal = (cat: GuestCategory | null) => {
    setEditing(cat);
    if (cat) {
      setCode(cat.code);
      setName(cat.name);
      setDescription(cat.description ?? '');
      setColorToken(cat.colorToken);
      setSortOrder(cat.sortOrder);
      setIsActive(cat.isActive);
    } else {
      setCode('');
      setName('');
      setDescription('');
      setColorToken('sage');
      setSortOrder((categories.length + 1) * 10);
      setIsActive(true);
    }
    setOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await saveGuestCategoryAction({
      id: editing?.id,
      code,
      name,
      description: description || null,
      colorToken,
      sortOrder,
      isActive,
    });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error ?? 'Gagal menyimpan kategori');
      return;
    }
    toast.success(editing ? 'Kategori diperbarui' : 'Kategori baru ditambahkan');
    setOpen(false);
    router.refresh();
  };

  const handleDelete = async (cat: GuestCategory) => {
    if (!window.confirm(`Hapus kategori "${cat.name}"? Tamu di kategori ini akan menjadi "Tanpa Kategori".`)) {
      return;
    }
    const res = await deleteGuestCategoryAction(cat.id);
    if (!res.ok) {
      toast.error(res.error ?? 'Gagal menghapus kategori');
      return;
    }
    setCategories((prev) => prev.filter((c) => c.id !== cat.id));
    toast.success('Kategori dihapus');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.2em] text-gold uppercase">
            Taksonomi Tamu
          </p>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">
            Kategori Hubungan
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {isSuper
              ? 'Kelola kategori relasi tamu yang digunakan pada formulir, filter, impor, dan grafik.'
              : 'Daftar kategori relasi tamu (hanya Super Admin yang dapat mengubah kategori).'}
          </p>
        </div>
        {isSuper ? (
          <Button onClick={() => openModal(null)}>
            <Plus className="h-4 w-4" />
            Tambah Kategori
          </Button>
        ) : null}
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line bg-surface-subtle/70 text-[11px] text-ink-muted">
              <tr>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Kode Impor</th>
                <th className="px-4 py-3">Keterangan</th>
                <th className="px-4 py-3 text-right">Undangan</th>
                <th className="px-4 py-3 text-right">Total Pax</th>
                <th className="px-4 py-3">Status</th>
                {isSuper ? <th className="px-4 py-3 text-right">Aksi</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-line tabular-nums">
              {categories.map((cat) => {
                const counts = countsByCategory[cat.id] ?? { invitations: 0, pax: 0 };
                const meta = CATEGORY_COLOR_META[cat.colorToken] ?? CATEGORY_COLOR_META.slate;
                return (
                  <tr key={cat.id} className="hover:bg-surface-subtle/30">
                    <td className="px-4 py-3 font-semibold text-ink">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: meta.hex }}
                        />
                        {cat.name}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-ink-secondary">
                      {cat.code}
                    </td>
                    <td className="px-4 py-3 text-ink-muted max-w-xs truncate">
                      {cat.description ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-ink">
                      {formatNumberId(counts.invitations)}
                    </td>
                    <td className="px-4 py-3 text-right text-sage">
                      {formatNumberId(counts.pax)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={cat.isActive ? 'sage' : 'neutral'}>
                        {cat.isActive ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    </td>
                    {isSuper ? (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1">
                          <Button
                            size="iconSm"
                            variant="ghost"
                            onClick={() => openModal(cat)}
                            title="Ubah"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="iconSm"
                            variant="ghost"
                            onClick={() => void handleDelete(cat)}
                            title="Hapus"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-danger" />
                          </Button>
                        </div>
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">
              {editing ? 'Ubah Kategori' : 'Kategori Baru'}
            </DialogTitle>
            <DialogDescription>
              Kode kategori dapat digunakan langsung pada kolom <code>kategori</code> saat impor
              Excel/CSV.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="cat-name">Nama Kategori</Label>
                <Input
                  id="cat-name"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (!editing) {
                      setCode(
                        e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '_')
                          .replace(/^_+|_+$/g, '')
                          .slice(0, 48),
                      );
                    }
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="cat-code">Kode Unik</Label>
                <Input
                  id="cat-code"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toLowerCase())}
                  placeholder="sahabat_kuliah"
                  className="font-mono text-xs"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="cat-desc">Deskripsi</Label>
              <Input
                id="cat-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Opsional"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="cat-color">Warna Penanda</Label>
                <NativeSelect
                  id="cat-color"
                  value={colorToken}
                  onChange={(e) => setColorToken(e.target.value as CategoryColorToken)}
                >
                  {(Object.keys(CATEGORY_COLOR_META) as CategoryColorToken[]).map((k) => (
                    <option key={k} value={k}>
                      {CATEGORY_COLOR_META[k].label}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label htmlFor="cat-sort">Urutan</Label>
                <Input
                  id="cat-sort"
                  type="number"
                  min={0}
                  max={999}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(Number(e.target.value))}
                />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-line bg-surface-subtle/50 px-3 py-2">
              <span className="text-xs font-medium text-ink">Kategori aktif</span>
              <Switch checked={isActive} onCheckedChange={setIsActive} />
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Menyimpan…' : 'Simpan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
