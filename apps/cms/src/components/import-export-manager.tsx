'use client';

import * as React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileWarning,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  DuplicateStrategy,
  GuestOwnerGroup,
  ImportBatch,
  ImportPreviewResult,
  UserProfile,
} from '@repo/types';
import {
  formatNumberId,
  formatRelativeWibDate,
  OWNER_GROUP_LABELS,
  serializeCsvRow,
} from '@repo/utils';
import { CMS_BASE_PATH } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import {
  Label,
  NativeSelect,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from './ui/controls';
import { OwnerGroupBadge } from './cms-badges';

interface CommitSummary {
  fileName: string;
  totalRows: number;
  insertedRows: number;
  updatedRows: number;
  skippedDuplicateRows: number;
  errorRows: number;
  tokensCreated: number;
}

export function ImportExportManager({
  profile,
  initialBatches,
}: {
  profile: UserProfile;
  initialBatches: ImportBatch[];
}) {
  const [file, setFile] = React.useState<File | null>(null);
  const [preview, setPreview] = React.useState<ImportPreviewResult | null>(null);
  const [strategy, setStrategy] = React.useState<DuplicateStrategy>('skip');
  const [generateTokens, setGenerateTokens] = React.useState(true);
  const [analyzing, setAnalyzing] = React.useState(false);
  const [committing, setCommitting] = React.useState(false);
  const [commitResult, setCommitResult] = React.useState<CommitSummary | null>(null);
  const [batches, setBatches] = React.useState<ImportBatch[]>(initialBatches);

  // Export options
  const [exportFormat, setExportFormat] = React.useState<'xlsx' | 'csv'>('xlsx');
  const [exportOwner, setExportOwner] = React.useState<GuestOwnerGroup | ''>('');
  const [exportArchived, setExportArchived] = React.useState(false);
  const [includePhone, setIncludePhone] = React.useState(false);
  const [includeLinks, setIncludeLinks] = React.useState(true);
  const [includeNotes, setIncludeNotes] = React.useState(false);

  const allowedOwners: GuestOwnerGroup[] =
    profile.role === 'SUPER_ADMIN'
      ? ['CPP', 'CPW', 'ORANG_TUA_CPP', 'ORANG_TUA_CPW']
      : profile.assignedOwnerGroups;

  const handleFileSelect = async (selected: File | null) => {
    setFile(selected);
    setPreview(null);
    setCommitResult(null);
    if (!selected) return;

    setAnalyzing(true);
    try {
      const fd = new FormData();
      fd.append('file', selected);
      const res = await fetch(`${CMS_BASE_PATH}/api/import/preview`, {
        method: 'POST',
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? 'Gagal membaca berkas');
        setFile(null);
        return;
      }
      setPreview(json as ImportPreviewResult);
      toast.success(`Pratinjau selesai: ${json.totalRows} baris dianalisis`);
    } catch {
      toast.error('Kesalahan jaringan saat menganalisis berkas');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCommit = async () => {
    if (!file || !preview) return;
    setCommitting(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('duplicateStrategy', strategy);
      fd.append('generateTokens', String(generateTokens));

      const res = await fetch(`${CMS_BASE_PATH}/api/import/commit`, {
        method: 'POST',
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? 'Gagal menjalankan impor');
        return;
      }
      setCommitResult(json as CommitSummary);
      setBatches((prev) => [
        {
          id: json.batchId ?? `tmp-${Date.now()}`,
          weddingSlug: 'ferry-nurul',
          fileName: json.fileName,
          fileType: preview.fileType,
          duplicateStrategy: strategy,
          totalRows: json.totalRows,
          insertedRows: json.insertedRows,
          updatedRows: json.updatedRows,
          skippedDuplicateRows: json.skippedDuplicateRows,
          errorRows: json.errorRows,
          summary: { tokens_created: json.tokensCreated },
          actorId: profile.id,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      toast.success(`Impor berhasil: ${json.insertedRows} baru, ${json.updatedRows} diperbarui`);
    } catch {
      toast.error('Kesalahan saat menyimpan batch impor');
    } finally {
      setCommitting(false);
    }
  };

  const downloadErrorReport = () => {
    if (!preview || preview.errors.length === 0) return;
    const lines = [
      serializeCsvRow(['baris', 'kolom', 'pesan_galat', 'nama_tampil']),
      ...preview.errors.map((e) =>
        serializeCsvRow([e.rowNumber, e.field, e.message, e.rawDisplayName ?? '']),
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\r\n')}\r\n`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `galat-impor-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const buildExportHref = () => {
    const qs = new URLSearchParams({ format: exportFormat });
    if (exportOwner) qs.set('ownerGroup', exportOwner);
    if (exportArchived) qs.set('archived', '1');
    if (includePhone) qs.set('includePhone', '1');
    if (includeLinks) qs.set('includeLinks', '1');
    if (includeNotes) qs.set('includeNotes', '1');
    return `${CMS_BASE_PATH}/api/export?${qs.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.2em] text-gold uppercase">
          Data Massal · Excel &amp; CSV
        </p>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">
          Impor &amp; Ekspor Tamu
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Unggah berkas <code>.xlsx</code> atau <code>.csv</code> sintetis dengan validasi Zod,
          deteksi duplikat otomatis (nomor WA ternormalisasi &amp; nama tampil), serta ekspor aman
          anti formula-injection.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-warning/35 bg-warning-soft px-4 py-3 text-xs text-warning">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          <strong>Lingkungan Pengembangan:</strong> Gunakan hanya data tamu sintetis &amp; nomor
          cadangan (mis. <code>0811000xxxxx</code>). Jangan mengimpor data tamu nyata.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* IMPORT PANEL */}
        <Card className="xl:col-span-8">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle>Impor Massal Tamu</CardTitle>
              <CardDescription>
                Maks. 5 MB · hingga 5.500 baris · kolom pemilik sesuai izin peran Anda
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" asChild>
                <a href={`${CMS_BASE_PATH}/api/import/template?format=xlsx`}>
                  <Download className="h-3.5 w-3.5" />
                  Template XLSX
                </a>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <a href={`${CMS_BASE_PATH}/api/import/template?format=csv`}>
                  <Download className="h-3.5 w-3.5" />
                  Template CSV
                </a>
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            <label
              htmlFor="import-file-input"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = e.dataTransfer.files[0] ?? null;
                void handleFileSelect(dropped);
              }}
              className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line-strong bg-surface-subtle/40 px-6 py-10 text-center transition-colors hover:border-gold hover:bg-gold-soft/20"
            >
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gold-soft text-gold">
                <Upload className="h-5 w-5" />
              </div>
              <p className="text-sm font-semibold text-ink">
                {analyzing
                  ? 'Menganalisis berkas & memeriksa duplikat…'
                  : file
                    ? file.name
                    : 'Klik untuk pilih berkas atau seret ke sini'}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Mendukung <code>.xlsx</code> (Excel) dan <code>.csv</code> (koma / titik koma, UTF-8)
              </p>
              <input
                id="import-file-input"
                type="file"
                accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="sr-only"
                onChange={(e) => void handleFileSelect(e.target.files?.[0] ?? null)}
              />
            </label>

            {preview ? (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 tabular-nums">
                  <div className="rounded-xl border border-line bg-surface-subtle/50 p-3">
                    <p className="text-[11px] text-ink-muted">Total Baris</p>
                    <p className="text-xl font-semibold text-ink">
                      {formatNumberId(preview.totalRows)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-sage-border bg-sage-soft p-3">
                    <p className="text-[11px] text-sage">Valid &amp; Total Pax</p>
                    <p className="text-xl font-semibold text-sage">
                      {formatNumberId(preview.validRows)}{' '}
                      <span className="text-xs font-normal">
                        ({formatNumberId(preview.totalPaxValid)} pax)
                      </span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-warning/30 bg-warning-soft p-3">
                    <p className="text-[11px] text-warning">Duplikat Terdeteksi</p>
                    <p className="text-xl font-semibold text-warning">
                      {formatNumberId(preview.duplicateInFileCount + preview.duplicateInDbCount)}
                    </p>
                    <p className="text-[10px] text-warning/80">
                      {preview.duplicateInFileCount} di file · {preview.duplicateInDbCount} di DB
                    </p>
                  </div>
                  <div className="rounded-xl border border-danger/30 bg-danger-soft p-3">
                    <p className="text-[11px] text-danger">Baris Galat</p>
                    <p className="text-xl font-semibold text-danger">
                      {formatNumberId(preview.errorRows)}
                    </p>
                  </div>
                </div>

                {/* Strategy + Commit Controls */}
                <div className="flex flex-col gap-4 rounded-xl border border-line bg-surface-subtle/40 p-4 sm:flex-row sm:items-end sm:justify-between">
                  <div className="grid flex-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="dup-strategy">Penanganan Duplikat</Label>
                      <NativeSelect
                        id="dup-strategy"
                        value={strategy}
                        onChange={(e) => setStrategy(e.target.value as DuplicateStrategy)}
                      >
                        <option value="skip">Lewati duplikat (Default)</option>
                        <option value="update">Perbarui data di database</option>
                        <option value="keep_name_dup">Impor jika hanya nama sama</option>
                      </NativeSelect>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-line bg-surface px-3 py-2">
                      <div>
                        <p className="text-xs font-medium text-ink">Token Otomatis</p>
                        <p className="text-[10px] text-ink-muted">Generate link personal baru</p>
                      </div>
                      <Switch checked={generateTokens} onCheckedChange={setGenerateTokens} />
                    </div>
                  </div>
                  <Button
                    onClick={handleCommit}
                    disabled={committing || preview.validRows === 0}
                    data-testid="commit-import-btn"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    {committing ? 'Mengimpor…' : 'Jalankan Impor'}
                  </Button>
                </div>

                {commitResult ? (
                  <div
                    className="flex items-start gap-3 rounded-xl border border-sage-border bg-sage-soft px-4 py-3 text-xs text-sage"
                    data-testid="import-commit-result"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-semibold">Impor selesai — {commitResult.fileName}</p>
                      <p className="mt-0.5 tabular-nums">
                        {formatNumberId(commitResult.insertedRows)} ditambahkan ·{' '}
                        {formatNumberId(commitResult.updatedRows)} diperbarui ·{' '}
                        {formatNumberId(commitResult.skippedDuplicateRows)} duplikat dilewati ·{' '}
                        {formatNumberId(commitResult.errorRows)} galat ·{' '}
                        {formatNumberId(commitResult.tokensCreated)} token dibuat.
                      </p>
                    </div>
                  </div>
                ) : null}

                {/* Tabs for Sample, Duplicates, Errors */}
                <Tabs defaultValue="sample">
                  <TabsList>
                    <TabsTrigger value="sample">
                      Contoh Baris ({preview.sampleRows.length})
                    </TabsTrigger>
                    <TabsTrigger value="duplicates">
                      Duplikat ({preview.duplicates.length})
                    </TabsTrigger>
                    <TabsTrigger value="errors">Galat ({preview.errors.length})</TabsTrigger>
                  </TabsList>

                  <TabsContent value="sample">
                    <div className="overflow-x-auto rounded-lg border border-line">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-surface-subtle/70 text-[11px] text-ink-muted">
                          <tr>
                            <th className="px-3 py-2">#</th>
                            <th className="px-3 py-2">Nama Tampil</th>
                            <th className="px-3 py-2">Pemilik</th>
                            <th className="px-3 py-2">Kategori</th>
                            <th className="px-3 py-2">Pax</th>
                            <th className="px-3 py-2">WA (Tersamar)</th>
                            <th className="px-3 py-2">Status Cek</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line tabular-nums">
                          {preview.sampleRows.map((r) => (
                            <tr key={r.rowNumber}>
                              <td className="px-3 py-2 text-ink-muted">{r.rowNumber}</td>
                              <td className="px-3 py-2 font-medium text-ink">
                                {r.salutation ? `${r.salutation} ` : ''}
                                {r.displayName}
                              </td>
                              <td className="px-3 py-2">
                                <OwnerGroupBadge group={r.ownerGroup} short />
                              </td>
                              <td className="px-3 py-2 text-ink-secondary">
                                {r.categoryName ?? '—'}
                              </td>
                              <td className="px-3 py-2">{r.maxGuests}</td>
                              <td className="px-3 py-2 text-ink-muted">{r.phoneMasked ?? '—'}</td>
                              <td className="px-3 py-2">
                                {r.duplicateStatus === 'unique' ? (
                                  <Badge variant="sage">Baru</Badge>
                                ) : r.duplicateStatus === 'in_file' ? (
                                  <Badge variant="warning">Duplikat File</Badge>
                                ) : (
                                  <Badge variant="warning">Sudah di DB</Badge>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </TabsContent>

                  <TabsContent value="duplicates">
                    {preview.duplicates.length === 0 ? (
                      <p className="rounded-lg border border-line bg-surface-subtle/30 p-6 text-center text-xs text-ink-muted">
                        Tidak ada duplikat yang terdeteksi.
                      </p>
                    ) : (
                      <div className="overflow-x-auto rounded-lg border border-line max-h-72 overflow-y-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-surface-subtle/70 text-[11px] text-ink-muted sticky top-0">
                            <tr>
                              <th className="px-3 py-2">Baris</th>
                              <th className="px-3 py-2">Nama</th>
                              <th className="px-3 py-2">WA</th>
                              <th className="px-3 py-2">Sumber</th>
                              <th className="px-3 py-2">Cocok Pada</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line">
                            {preview.duplicates.map((d, i) => (
                              <tr key={`${d.rowNumber}-${i}`}>
                                <td className="px-3 py-2 tabular-nums">{d.rowNumber}</td>
                                <td className="px-3 py-2 font-medium text-ink">{d.displayName}</td>
                                <td className="px-3 py-2 text-ink-muted">
                                  {d.phoneMasked ?? '—'}
                                </td>
                                <td className="px-3 py-2">
                                  <Badge variant="warning">
                                    {d.matchSource === 'in_file'
                                      ? `Duplikat baris #${d.firstRowNumber}`
                                      : `Database (${d.existingDisplayName ?? ''})`}
                                  </Badge>
                                </td>
                                <td className="px-3 py-2 text-ink-secondary">
                                  {d.matchType === 'both'
                                    ? 'Nomor WA & Nama'
                                    : d.matchType === 'phone'
                                      ? 'Nomor WA'
                                      : 'Nama Tampil'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="errors">
                    {preview.errors.length === 0 ? (
                      <p className="rounded-lg border border-line bg-surface-subtle/30 p-6 text-center text-xs text-ink-muted">
                        Semua baris lolos validasi.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex justify-end">
                          <Button variant="outline" size="sm" onClick={downloadErrorReport}>
                            <FileWarning className="h-3.5 w-3.5" />
                            Unduh CSV Galat
                          </Button>
                        </div>
                        <div className="overflow-x-auto rounded-lg border border-line max-h-72 overflow-y-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-surface-subtle/70 text-[11px] text-ink-muted sticky top-0">
                              <tr>
                                <th className="px-3 py-2">Baris</th>
                                <th className="px-3 py-2">Kolom</th>
                                <th className="px-3 py-2">Nama</th>
                                <th className="px-3 py-2">Keterangan</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-line">
                              {preview.errors.map((e, i) => (
                                <tr key={`${e.rowNumber}-${i}`}>
                                  <td className="px-3 py-2 tabular-nums">{e.rowNumber}</td>
                                  <td className="px-3 py-2 font-mono text-[11px]">{e.field}</td>
                                  <td className="px-3 py-2 text-ink-secondary">
                                    {e.rawDisplayName ?? '—'}
                                  </td>
                                  <td className="px-3 py-2 text-danger">{e.message}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* EXPORT PANEL */}
        <Card className="xl:col-span-4 h-fit">
          <CardHeader>
            <CardTitle>Ekspor Daftar Tamu</CardTitle>
            <CardDescription>
              Hanya mengekspor tamu dalam cakupan RLS Anda. Sel diawali <code>=,+,-,@</code>{' '}
              otomatis dinetralkan.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="exp-format">Format Berkas</Label>
              <NativeSelect
                id="exp-format"
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value as 'xlsx' | 'csv')}
              >
                <option value="xlsx">Excel (.xlsx)</option>
                <option value="csv">CSV UTF-8 (.csv)</option>
              </NativeSelect>
            </div>

            <div className="space-y-1">
              <Label htmlFor="exp-owner">Filter Pemilik Tamu</Label>
              <NativeSelect
                id="exp-owner"
                value={exportOwner}
                onChange={(e) => setExportOwner(e.target.value as GuestOwnerGroup | '')}
              >
                <option value="">Semua Grup yang Diizinkan</option>
                {allowedOwners.map((og) => (
                  <option key={og} value={og}>
                    {OWNER_GROUP_LABELS[og]}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-2.5 rounded-xl border border-line bg-surface-subtle/40 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-medium text-ink">Sertakan tautan personal</p>
                  <p className="text-[10px] text-ink-muted">Berisi token undangan</p>
                </div>
                <Switch checked={includeLinks} onCheckedChange={setIncludeLinks} />
              </div>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-medium text-ink">Sertakan nomor WA asli</p>
                  <p className="text-[10px] text-ink-muted">Nonaktif = nomor tersamar</p>
                </div>
                <Switch checked={includePhone} onCheckedChange={setIncludePhone} />
              </div>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-medium text-ink">Sertakan catatan privat</p>
                  <p className="text-[10px] text-ink-muted">Khusus penggunaan internal</p>
                </div>
                <Switch checked={includeNotes} onCheckedChange={setIncludeNotes} />
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-line pt-2.5">
                <p className="font-medium text-ink">Ekspor data arsip</p>
                <Switch checked={exportArchived} onCheckedChange={setExportArchived} />
              </div>
            </div>

            <div className="flex items-start gap-2 text-[11px] text-ink-muted">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" />
              <span>Setiap pengunduhan ekspor dicatat otomatis ke Log Aktivitas.</span>
            </div>

            <Button className="w-full" asChild data-testid="export-download-btn">
              <a href={buildExportHref()}>
                <Download className="h-4 w-4" />
                Unduh {exportFormat.toUpperCase()}
              </a>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Import History */}
      <Card>
        <CardHeader>
          <CardTitle>Riwayat Batch Impor</CardTitle>
          <CardDescription>Catatan audit impor Excel &amp; CSV terakhir</CardDescription>
        </CardHeader>
        <CardContent>
          {batches.length === 0 ? (
            <p className="py-6 text-center text-xs text-ink-muted">Belum ada riwayat impor.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-line">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-subtle/70 text-[11px] text-ink-muted">
                  <tr>
                    <th className="px-3 py-2">Waktu</th>
                    <th className="px-3 py-2">Nama Berkas</th>
                    <th className="px-3 py-2">Strategi</th>
                    <th className="px-3 py-2 text-right">Total</th>
                    <th className="px-3 py-2 text-right">Baru</th>
                    <th className="px-3 py-2 text-right">Diperbarui</th>
                    <th className="px-3 py-2 text-right">Duplikat</th>
                    <th className="px-3 py-2 text-right">Galat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line tabular-nums">
                  {batches.map((b) => (
                    <tr key={b.id}>
                      <td className="px-3 py-2 text-ink-muted whitespace-nowrap">
                        {formatRelativeWibDate(b.createdAt)}
                      </td>
                      <td className="px-3 py-2 font-medium text-ink">
                        {b.fileName}{' '}
                        <Badge variant="outline" className="ml-1 uppercase">
                          {b.fileType}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-ink-secondary">{b.duplicateStrategy}</td>
                      <td className="px-3 py-2 text-right">{formatNumberId(b.totalRows)}</td>
                      <td className="px-3 py-2 text-right font-semibold text-sage">
                        {formatNumberId(b.insertedRows)}
                      </td>
                      <td className="px-3 py-2 text-right text-gold">
                        {formatNumberId(b.updatedRows)}
                      </td>
                      <td className="px-3 py-2 text-right text-warning">
                        {formatNumberId(b.skippedDuplicateRows)}
                      </td>
                      <td className="px-3 py-2 text-right text-danger">
                        {formatNumberId(b.errorRows)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
