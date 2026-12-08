'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, ShieldCheck, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import type { CmsRole, GuestOwnerGroup, UserProfile } from '@repo/types';
import {
  OWNER_GROUPS,
  OWNER_GROUP_LABELS,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
} from '@repo/utils';
import { createLocalStaffAction, updateUserRoleAction } from '@/actions/users';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { Checkbox, Label, NativeSelect, Switch } from './ui/controls';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { OwnerGroupBadge, RoleBadge } from './cms-badges';

export function UsersManager({
  currentUserId,
  users,
}: {
  currentUserId: string;
  users: UserProfile[];
}) {
  const router = useRouter();
  const [editUser, setEditUser] = React.useState<UserProfile | null>(null);
  const [role, setRole] = React.useState<CmsRole>('RECEPTIONIST');
  const [isActive, setIsActive] = React.useState(true);
  const [groups, setGroups] = React.useState<GuestOwnerGroup[]>([]);
  const [saving, setSaving] = React.useState(false);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [newEmail, setNewEmail] = React.useState('');
  const [newName, setNewName] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [newRole, setNewRole] = React.useState<CmsRole>('GUEST_MANAGER');
  const [newGroups, setNewGroups] = React.useState<GuestOwnerGroup[]>(['CPP']);
  const [creating, setCreating] = React.useState(false);

  const openEdit = (u: UserProfile) => {
    setEditUser(u);
    setRole(u.role);
    setIsActive(u.isActive);
    setGroups(u.role === 'GUEST_MANAGER' ? u.assignedOwnerGroups : ['CPP']);
  };

  const toggleGroup = (
    list: GuestOwnerGroup[],
    setter: React.Dispatch<React.SetStateAction<GuestOwnerGroup[]>>,
    grp: GuestOwnerGroup,
  ) => {
    setter(list.includes(grp) ? list.filter((g) => g !== grp) : [...list, grp]);
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    setSaving(true);
    const res = await updateUserRoleAction({
      userId: editUser.id,
      role,
      isActive,
      ownerGroups: role === 'GUEST_MANAGER' ? groups : [],
    });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error ?? 'Gagal memperbarui peran');
      return;
    }
    toast.success(`Peran ${editUser.email} diperbarui`);
    setEditUser(null);
    router.refresh();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    const res = await createLocalStaffAction({
      email: newEmail,
      fullName: newName,
      password: newPassword,
      role: newRole,
      ownerGroups: newRole === 'GUEST_MANAGER' ? newGroups : [],
    });
    setCreating(false);
    if (!res.ok) {
      toast.error(res.error ?? 'Gagal membuat akun');
      return;
    }
    toast.success(`Akun lokal ${newEmail} berhasil dibuat`);
    setCreateOpen(false);
    router.refresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.2em] text-gold uppercase">
            Khusus Super Admin · Anti-Eskalasi RLS
          </p>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">
            Pengguna &amp; Peran
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Atur peran staf dan cakupan grup kepemilikan tamu. Trigger database mencegah eskalasi
            mandiri dan lockout Super Admin terakhir.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <UserPlus className="h-4 w-4" />
          Tambah Staf Lokal
        </Button>
      </div>

      {/* Role Legend */}
      <div className="grid gap-3 md:grid-cols-3">
        {(['SUPER_ADMIN', 'GUEST_MANAGER', 'RECEPTIONIST'] as const).map((r) => (
          <div key={r} className="cms-card rounded-xl p-4 space-y-1.5">
            <RoleBadge role={r} />
            <p className="text-xs leading-relaxed text-ink-muted">{ROLE_DESCRIPTIONS[r]}</p>
          </div>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line bg-surface-subtle/70 text-[11px] text-ink-muted">
              <tr>
                <th className="px-4 py-3">Nama &amp; Email</th>
                <th className="px-4 py-3">Peran</th>
                <th className="px-4 py-3">Cakupan Grup Tamu</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {users.map((u) => {
                const isSelf = u.id === currentUserId;
                return (
                  <tr key={u.id} className="hover:bg-surface-subtle/30">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink">
                        {u.fullName}{' '}
                        {isSelf ? (
                          <Badge variant="outline" className="ml-1">
                            Anda
                          </Badge>
                        ) : null}
                      </p>
                      <p className="font-mono text-[11px] text-ink-muted">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <RoleBadge role={u.role} />
                    </td>
                    <td className="px-4 py-3">
                      {u.role === 'SUPER_ADMIN' ? (
                        <span className="inline-flex items-center gap-1 text-gold font-medium">
                          <ShieldCheck className="h-3.5 w-3.5" /> Semua 4 Grup
                        </span>
                      ) : u.role === 'RECEPTIONIST' ? (
                        <span className="text-ink-muted">
                          Pencarian terbatas (tanpa WA/catatan/token)
                        </span>
                      ) : u.assignedOwnerGroups.length === 0 ? (
                        <Badge variant="danger">Belum ditugaskan</Badge>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {u.assignedOwnerGroups.map((g) => (
                            <OwnerGroupBadge key={g} group={g} short />
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={u.isActive ? 'sage' : 'danger'}>
                        {u.isActive ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isSelf}
                        onClick={() => openEdit(u)}
                        title={isSelf ? 'Tidak dapat mengubah peran sendiri' : 'Ubah peran'}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Atur
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Edit Role Dialog */}
      <Dialog open={Boolean(editUser)} onOpenChange={(v) => !v && setEditUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">Atur Peran Staf</DialogTitle>
            <DialogDescription>
              {editUser?.fullName} ({editUser?.email})
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveRole} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="edit-role">Peran</Label>
              <NativeSelect
                id="edit-role"
                value={role}
                onChange={(e) => setRole(e.target.value as CmsRole)}
              >
                {(['SUPER_ADMIN', 'GUEST_MANAGER', 'RECEPTIONIST'] as const).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </NativeSelect>
            </div>

            {role === 'GUEST_MANAGER' ? (
              <div className="space-y-2 rounded-xl border border-line bg-surface-subtle/40 p-3.5">
                <p className="text-xs font-semibold text-ink">Grup Kepemilikan yang Ditugaskan</p>
                <div className="grid gap-2">
                  {OWNER_GROUPS.map((grp) => (
                    <label key={grp} className="flex items-center gap-2.5 text-xs cursor-pointer">
                      <Checkbox
                        checked={groups.includes(grp)}
                        onCheckedChange={() => toggleGroup(groups, setGroups, grp)}
                      />
                      <span>{OWNER_GROUP_LABELS[grp]}</span>
                    </label>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="flex items-center justify-between rounded-lg border border-line bg-surface-subtle/40 px-3 py-2.5">
              <span className="text-xs font-medium text-ink">Akun aktif</span>
              <Switch checked={isActive} onCheckedChange={setIsActive} />
            </div>

            <DialogFooter>
              <Button variant="ghost" onClick={() => setEditUser(null)}>
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Menyimpan…' : 'Simpan Peran'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create Local Staff Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">Tambah Staf Lokal</DialogTitle>
            <DialogDescription>
              Membuat akun Supabase Auth lokal baru (khusus lingkungan pengembangan).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="new-name">Nama Lengkap</Label>
              <Input
                id="new-name"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Panitia Keluarga"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="new-email">Email Lokal</Label>
              <Input
                id="new-email"
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="panitia@local.test"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="new-pw">Kata Sandi (min. 8 karakter)</Label>
              <Input
                id="new-pw"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="new-role">Peran</Label>
              <NativeSelect
                id="new-role"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as CmsRole)}
              >
                {(['GUEST_MANAGER', 'RECEPTIONIST', 'SUPER_ADMIN'] as const).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </NativeSelect>
            </div>
            {newRole === 'GUEST_MANAGER' ? (
              <div className="space-y-2 rounded-xl border border-line bg-surface-subtle/40 p-3.5">
                <p className="text-xs font-semibold text-ink">Grup Kepemilikan</p>
                {OWNER_GROUPS.map((grp) => (
                  <label key={grp} className="flex items-center gap-2.5 text-xs cursor-pointer">
                    <Checkbox
                      checked={newGroups.includes(grp)}
                      onCheckedChange={() => toggleGroup(newGroups, setNewGroups, grp)}
                    />
                    <span>{OWNER_GROUP_LABELS[grp]}</span>
                  </label>
                ))}
              </div>
            ) : null}
            <DialogFooter>
              <Button variant="ghost" onClick={() => setCreateOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? 'Membuat…' : 'Buat Akun'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
