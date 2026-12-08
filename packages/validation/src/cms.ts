import { z } from 'zod';
import type {
  EventSessionAccess,
  GuestOwnerGroup,
  GuestStatus,
  InvitationTier,
} from '@repo/types';

export const cmsRoleSchema = z.enum(['SUPER_ADMIN', 'GUEST_MANAGER', 'RECEPTIONIST']);
export const guestOwnerGroupSchema = z.enum(['CPP', 'CPW', 'ORANG_TUA_CPP', 'ORANG_TUA_CPW']);
export const guestStatusSchema = z.enum([
  'DRAFT',
  'READY',
  'SENT_WA_ME',
  'SENT_SIMULATED',
  'ARCHIVED',
]);
export const activeGuestStatusSchema = z.enum([
  'DRAFT',
  'READY',
  'SENT_WA_ME',
  'SENT_SIMULATED',
]);
export const eventSessionAccessSchema = z.enum(['AKAD', 'RESEPSI', 'BOTH']);
export const invitationTierSchema = z.enum(['REGULAR', 'VIP', 'VVIP', 'FAMILY']);
export const whatsappToneSchema = z.enum(['formal', 'semi_formal', 'akrab', 'islami']);
export const duplicateStrategySchema = z.enum(['skip', 'update', 'keep_name_dup']);
export const categoryColorSchema = z.enum([
  'gold',
  'sage',
  'navy',
  'rose',
  'amber',
  'slate',
  'plum',
  'teal',
]);
export const distributionChannelSchema = z.enum([
  'whatsapp_simulation',
  'copy_message',
  'copy_link',
  'wa_me_opened',
  'wa_me_manual',
]);

export const waMeRecordSchema = z.object({
  guestId: z.string().uuid('ID tamu tidak valid'),
  channel: z.enum(['wa_me_opened', 'wa_me_manual']),
  templateId: z.string().uuid().nullable().optional(),
  customBody: z.string().trim().min(5, 'Isi pesan minimal 5 karakter').max(4000).optional(),
  senderLabel: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
});

export type WaMeRecordInput = z.infer<typeof waMeRecordSchema>;

const optionalTrimmed = (max: number) =>
  z
    .string()
    .transform((v) => v.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim())
    .refine((v) => v.length <= max, `Maksimal ${max} karakter`)
    .transform((v) => (v.length === 0 ? null : v))
    .nullable()
    .optional();

const phoneInputSchema = z
  .string()
  .transform((v) => v.trim())
  .refine((v) => {
    if (!v) return true;
    const digits = v.replace(/[^0-9]/g, '');
    return digits.length >= 9 && digits.length <= 16;
  }, 'Nomor WhatsApp/HP harus 9–16 digit (contoh: 081100012345 atau +6281100012345)')
  .transform((v) => (v.length === 0 ? null : v))
  .nullable()
  .optional();

export const loginSchema = z.object({
  email: z.string().trim().email('Format email tidak valid').max(160),
  password: z.string().min(6, 'Kata sandi minimal 6 karakter').max(128),
});

export const guestCreateSchema = z.object({
  salutation: optionalTrimmed(40),
  name: z
    .string()
    .trim()
    .min(2, 'Nama tamu minimal 2 karakter')
    .max(120, 'Nama tamu maksimal 120 karakter')
    .transform((v) => v.replace(/[\u0000-\u001F\u007F<>]/g, '').replace(/\s+/g, ' ').trim()),
  displayName: z
    .string()
    .trim()
    .max(120, 'Nama tampil maksimal 120 karakter')
    .transform((v) => v.replace(/[\u0000-\u001F\u007F<>]/g, '').replace(/\s+/g, ' ').trim())
    .optional()
    .default(''),
  ownerGroup: guestOwnerGroupSchema,
  categoryId: z.string().uuid('Kategori tidak valid').nullable().optional(),
  groupLabel: optionalTrimmed(80),
  tier: invitationTierSchema.default('REGULAR'),
  sessionAccess: eventSessionAccessSchema.default('BOTH'),
  maxGuests: z.coerce
    .number()
    .int('Kuota pax harus angka bulat')
    .min(1, 'Minimal 1 pax')
    .max(10, 'Maksimal 10 pax per undangan'),
  phone: phoneInputSchema,
  city: optionalTrimmed(80),
  companionLabel: optionalTrimmed(60),
  tags: z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(32)
        .transform((t) => t.replace(/[<>]/g, '')),
    )
    .max(12)
    .optional()
    .default([]),
  status: activeGuestStatusSchema.default('DRAFT'),
  privateNotes: z
    .string()
    .max(1000, 'Catatan privat maksimal 1.000 karakter')
    .transform((v) => {
      const cleaned = v.replace(/\u0000/g, '').trim();
      return cleaned.length > 0 ? cleaned : null;
    })
    .nullable()
    .optional(),
  seatTableLabel: optionalTrimmed(40),
  souvenirQuota: z.coerce.number().int().min(0).max(10).optional().default(1),
  generateToken: z.boolean().optional().default(true),
});

export const guestUpdateSchema = guestCreateSchema
  .omit({ generateToken: true })
  .partial()
  .extend({
    id: z.string().uuid('ID tamu tidak valid'),
  });

export const guestBulkActionSchema = z.object({
  guestIds: z.array(z.string().uuid()).min(1, 'Pilih minimal 1 tamu').max(500, 'Maksimal 500 tamu per aksi massal'),
  action: z.enum([
    'set_status',
    'set_category',
    'set_tier',
    'set_session',
    'archive',
    'restore',
    'generate_tokens',
    'rotate_tokens',
    'delete_permanent',
  ]),
  status: activeGuestStatusSchema.optional(),
  categoryId: z.string().uuid().nullable().optional(),
  tier: invitationTierSchema.optional(),
  sessionAccess: eventSessionAccessSchema.optional(),
});

export const guestCategorySchema = z.object({
  id: z.string().uuid().optional(),
  code: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{2,48}$/, 'Kode hanya boleh huruf kecil, angka, dan underscore (2–48 karakter)'),
  name: z.string().trim().min(2, 'Nama kategori minimal 2 karakter').max(80),
  description: optionalTrimmed(240),
  colorToken: categoryColorSchema.default('sage'),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

export const whatsappTemplateSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, 'Nama template minimal 2 karakter').max(100),
  ownerGroup: guestOwnerGroupSchema.nullable().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  tone: whatsappToneSchema.default('formal'),
  body: z
    .string()
    .trim()
    .min(10, 'Isi pesan minimal 10 karakter')
    .max(4000, 'Isi pesan maksimal 4.000 karakter'),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const whatsappSimulateSchema = z.object({
  guestIds: z.array(z.string().uuid()).min(1, 'Pilih minimal 1 tamu').max(500, 'Maksimal 500 tamu per simulasi'),
  templateId: z.string().uuid().nullable().optional(),
  customBody: z.string().trim().min(10).max(4000).optional(),
  channel: distributionChannelSchema.default('whatsapp_simulation'),
});

export const userRoleUpdateSchema = z
  .object({
    userId: z.string().uuid('ID pengguna tidak valid'),
    role: cmsRoleSchema,
    isActive: z.boolean(),
    ownerGroups: z.array(guestOwnerGroupSchema).default([]),
  })
  .refine(
    (data) => data.role !== 'GUEST_MANAGER' || !data.isActive || data.ownerGroups.length > 0,
    {
      message: 'Pengelola Tamu aktif harus memiliki minimal 1 grup kepemilikan',
      path: ['ownerGroups'],
    },
  );

export function parseOwnerGroupSynonym(raw: string | null | undefined): GuestOwnerGroup | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase().replace(/[\s—–-]+/g, '_');
  if (['cpp', 'cpp_ferry', 'ferry', 'mempelai_pria', 'pria'].includes(s)) return 'CPP';
  if (['cpw', 'cpw_nurul', 'nurul', 'mempelai_wanita', 'wanita'].includes(s)) return 'CPW';
  if (
    ['orang_tua_cpp', 'ortu_cpp', 'keluarga_cpp', 'orangtua_cpp', 'orang_tua_ferry', 'ortu_ferry'].includes(s)
  ) {
    return 'ORANG_TUA_CPP';
  }
  if (
    ['orang_tua_cpw', 'ortu_cpw', 'keluarga_cpw', 'orangtua_cpw', 'orang_tua_nurul', 'ortu_nurul'].includes(s)
  ) {
    return 'ORANG_TUA_CPW';
  }
  return null;
}

export function parseSessionSynonym(raw: string | null | undefined): EventSessionAccess | null {
  if (!raw || !raw.trim()) return 'BOTH';
  const s = raw.trim().toLowerCase();
  if (['akad', 'akad nikah', 'pagi'].includes(s)) return 'AKAD';
  if (['resepsi', 'siang', 'malam'].includes(s)) return 'RESEPSI';
  if (['both', 'keduanya', 'semua', 'all', 'akad & resepsi', 'akad dan resepsi', 'akad+resepsi'].includes(s)) {
    return 'BOTH';
  }
  return null;
}

export function parseTierSynonym(raw: string | null | undefined): InvitationTier | null {
  if (!raw || !raw.trim()) return 'REGULAR';
  const s = raw.trim().toLowerCase();
  if (['regular', 'reguler', 'biasa', 'umum', 'standar'].includes(s)) return 'REGULAR';
  if (['family', 'keluarga', 'keluarga inti'].includes(s)) return 'FAMILY';
  if (['vip'].includes(s)) return 'VIP';
  if (['vvip'].includes(s)) return 'VVIP';
  return null;
}

export function parseGuestStatusSynonym(raw: string | null | undefined): Exclude<GuestStatus, 'ARCHIVED'> | null {
  if (!raw || !raw.trim()) return 'DRAFT';
  const s = raw.trim().toLowerCase();
  if (['draft', 'draf'].includes(s)) return 'DRAFT';
  if (['ready', 'siap', 'siap kirim'].includes(s)) return 'READY';
  if (['sent_wa_me', 'terkirim_wa', 'terkirim (wa)', 'wa.me'].includes(s)) {
    return 'SENT_WA_ME';
  }
  if (['sent_simulated', 'terkirim', 'terkirim (simulasi)', 'simulasi'].includes(s)) {
    return 'SENT_SIMULATED';
  }
  return null;
}

export type LoginInput = z.infer<typeof loginSchema>;
export type GuestCreateInput = z.infer<typeof guestCreateSchema>;
export type GuestUpdateInput = z.infer<typeof guestUpdateSchema>;
export type GuestBulkActionInput = z.infer<typeof guestBulkActionSchema>;
export type GuestCategoryInput = z.infer<typeof guestCategorySchema>;
export type WhatsappTemplateInput = z.infer<typeof whatsappTemplateSchema>;
export type WhatsappSimulateInput = z.infer<typeof whatsappSimulateSchema>;
export type UserRoleUpdateInput = z.infer<typeof userRoleUpdateSchema>;
