import { describe, expect, it } from 'vitest';
import {
  buildPersonalizedInvitationUrl,
  buildWaMeUrl,
  maskIndonesianPhone,
  normalizeIndonesianPhone,
  parseCsvText,
  renderWhatsappTemplate,
  sanitizeSpreadsheetCell,
  serializeCsvRow,
} from '@repo/utils';
import {
  guestCreateSchema,
  parseGuestStatusSynonym,
  parseOwnerGroupSynonym,
  parseSessionSynonym,
  parseTierSynonym,
  userRoleUpdateSchema,
} from '@repo/validation';
import { sanitizePostgrestTerm } from './queries';

describe('CMS Utility & Security Helpers', () => {
  it('normalizes and masks Indonesian phone numbers consistently', () => {
    expect(normalizeIndonesianPhone('0811-0001-2345')).toBe('6281100012345');
    expect(normalizeIndonesianPhone('+62 811 0001 2345')).toBe('6281100012345');
    expect(normalizeIndonesianPhone('81100012345')).toBe('6281100012345');
    expect(normalizeIndonesianPhone('12345')).toBeNull();
    expect(normalizeIndonesianPhone('')).toBeNull();

    expect(maskIndonesianPhone('081100012345')).toBe('+62 811-••••-2345');
    expect(maskIndonesianPhone('+6281100099887')).toBe('+62 811-••••-9887');
  });

  it('neutralizes CSV/Excel formula injection payloads', () => {
    expect(sanitizeSpreadsheetCell('=CMD("calc")')).toBe('\'=CMD("calc")');
    expect(sanitizeSpreadsheetCell('+1+1')).toBe("'+1+1");
    expect(sanitizeSpreadsheetCell('-2+3')).toBe("'-2+3");
    expect(sanitizeSpreadsheetCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)");
    expect(sanitizeSpreadsheetCell('\t=HYPERLINK("http://evil")')).toBe(
      "'\t=HYPERLINK(\"http://evil\")",
    );
    expect(sanitizeSpreadsheetCell('Budi Santoso')).toBe('Budi Santoso');
    expect(sanitizeSpreadsheetCell(42)).toBe('42');

    const csvLine = serializeCsvRow(['=1+1', 'Nama, Dengan Koma', 'Normal']);
    expect(csvLine).toBe('\'=1+1,"Nama, Dengan Koma",Normal');
  });

  it('parses RFC-4180 CSV with BOM, quoted commas, escaped quotes, and semicolons', () => {
    const commaCsv = '\uFEFFnama,kota,catatan\r\n"Budi, S.T.",Jakarta,"Suka ""kopi"""\r\nSari,Solo,OK';
    const parsed = parseCsvText(commaCsv);
    expect(parsed.headers).toEqual(['nama', 'kota', 'catatan']);
    expect(parsed.rows).toEqual([
      ['Budi, S.T.', 'Jakarta', 'Suka "kopi"'],
      ['Sari', 'Solo', 'OK'],
    ]);

    const semiCsv = 'nama;pemilik;kuota_pax\nAndi;CPP;2\nDina;CPW;3';
    const parsedSemi = parseCsvText(semiCsv);
    expect(parsedSemi.headers).toEqual(['nama', 'pemilik', 'kuota_pax']);
    expect(parsedSemi.rows).toHaveLength(2);
    expect(parsedSemi.rows[1]).toEqual(['Dina', 'CPW', '3']);
  });

  it('strips PostgREST .or() filter injection characters and LIKE wildcards', () => {
    expect(sanitizePostgrestTerm('budi,owner_group.eq.CPW')).toBe('budi owner group.eq.CPW');
    expect(sanitizePostgrestTerm('test)(status.eq.ARCHIVED)%_*')).toBe('test status.eq.ARCHIVED');
  });

  it('renders WhatsApp templates without duplicating salutation', () => {
    const msg = renderWhatsappTemplate(
      'Yth. {{nama_lengkap}} ({{kuota_pax}} pax · {{sesi}}): {{link_undangan}}',
      {
        salutation: 'Bapak',
        displayName: 'Bapak Santoso',
        maxGuests: 2,
        sessionAccess: 'BOTH',
        ownerGroup: 'CPP',
        invitationUrl: buildPersonalizedInvitationUrl('http://localhost:3000', 'abcDEF123456789012345678'),
      },
    );
    expect(msg).toContain('Yth. Bapak Santoso (2 pax · Akad & Resepsi):');
    expect(msg).not.toContain('Bapak Bapak');
    expect(msg).toContain('http://localhost:3000/?inv=abcDEF123456789012345678');
  });

  it('parses Indonesian synonyms & validates schemas strictly', () => {
    expect(parseOwnerGroupSynonym('CPP — Ferry')).toBe('CPP');
    expect(parseOwnerGroupSynonym('Ortu CPW')).toBe('ORANG_TUA_CPW');
    expect(parseOwnerGroupSynonym('Orang Tua CPP')).toBe('ORANG_TUA_CPP');
    expect(parseOwnerGroupSynonym('unknown')).toBeNull();

    expect(parseSessionSynonym('Akad & Resepsi')).toBe('BOTH');
    expect(parseTierSynonym('Keluarga')).toBe('FAMILY');
    expect(parseGuestStatusSynonym('Siap Kirim')).toBe('READY');
    expect(parseGuestStatusSynonym('Terkirim (WA)')).toBe('SENT_WA_ME');

    const invalidPax = guestCreateSchema.safeParse({
      name: 'Budi',
      ownerGroup: 'CPP',
      maxGuests: 25,
    });
    expect(invalidPax.success).toBe(false);

    const invalidMgr = userRoleUpdateSchema.safeParse({
      userId: '11111111-1111-4111-8111-111111111111',
      role: 'GUEST_MANAGER',
      isActive: true,
      ownerGroups: [],
    });
    expect(invalidMgr.success).toBe(false);
  });

  it('builds safe official https://wa.me Click-to-Chat URLs and rejects invalid phones', () => {
    const url = buildWaMeUrl(
      '0811-0001-2345',
      'Halo Bapak Budi!\nLink: http://localhost:3000/?inv=abc_123',
    );
    expect(url).toBe(
      'https://wa.me/6281100012345?text=Halo%20Bapak%20Budi!%0ALink%3A%20http%3A%2F%2Flocalhost%3A3000%2F%3Finv%3Dabc_123',
    );
    expect(buildWaMeUrl('12345', 'Halo')).toBeNull();
    expect(buildWaMeUrl(null, 'Halo')).toBeNull();
    // Injection payload in phone gets stripped to digits only or rejected
    expect(buildWaMeUrl('https://evil.test/081', 'Halo')).toBeNull();
    expect(buildWaMeUrl('+6281100099999', '')).toBe('https://wa.me/6281100099999');
  });
});
