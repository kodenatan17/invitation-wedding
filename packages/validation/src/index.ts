import { z } from 'zod';

export const MAX_GUEST_NAME_LENGTH = 60;
export const MAX_RSVP_MESSAGE_LENGTH = 500;

export const attendanceSchema = z.enum(['hadir', 'tidak_hadir', 'ragu']);

export const themeModeSchema = z.enum(['siang', 'malam']);

export const rsvpCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Nama minimal 2 karakter')
    .max(MAX_GUEST_NAME_LENGTH, `Nama maksimal ${MAX_GUEST_NAME_LENGTH} karakter`)
    .transform((v) => v.replace(/\s+/g, ' ')),
  attendance: attendanceSchema,
  guestCount: z.coerce
    .number()
    .int('Jumlah tamu harus berupa angka bulat')
    .min(1, 'Minimal 1 tamu')
    .max(5, 'Maksimal 5 tamu'),
  message: z
    .string()
    .trim()
    .min(2, 'Mohon tuliskan ucapan atau doa singkat')
    .max(MAX_RSVP_MESSAGE_LENGTH, `Ucapan maksimal ${MAX_RSVP_MESSAGE_LENGTH} karakter`),
  website: z.string().max(0, 'Invalid submission').optional().default(''),
});

export type ValidatedRsvpInput = z.infer<typeof rsvpCreateSchema>;

export const guestQuerySchema = z
  .string()
  .optional()
  .transform((raw) => {
    if (!raw) return 'Tamu Undangan';
    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      decoded = raw;
    }
    // Strip control characters and angle brackets — always rendered as plain DOM text
    const cleaned = decoded
      .replace(/[\u0000-\u001F\u007F<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_GUEST_NAME_LENGTH);
    return cleaned.length > 0 ? cleaned : 'Tamu Undangan';
  });

export * from './cms';
