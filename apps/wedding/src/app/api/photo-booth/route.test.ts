import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { GET, POST } from './route';

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function makeForm(overrides: Record<string, string | Blob | null> = {}): FormData {
  const form = new FormData();
  const fields: Record<string, string | Blob | null> = {
    photo: new Blob([JPEG], { type: 'image/jpeg' }),
    thumb: new Blob([JPEG], { type: 'image/jpeg' }),
    guestName: 'Dina & Suami',
    guestCode: 'dina-pasangan',
    pose: 'couple',
    source: 'studio',
    website: '',
    ...overrides,
  };
  for (const [k, v] of Object.entries(fields)) {
    if (v === null) continue;
    if (typeof v === 'string') form.set(k, v);
    else form.set(k, v, `${k}.jpg`);
  }
  return form;
}

function post(form: FormData, ip: string): NextRequest {
  return new NextRequest('http://localhost:3000/api/photo-booth', {
    method: 'POST',
    headers: { 'x-forwarded-for': ip },
    body: form,
  });
}

describe('/api/photo-booth route handler (memory fallback)', () => {
  it('pins a JPEG photo and lists it newest first', async () => {
    const res = await POST(post(makeForm(), '10.1.0.1'));
    expect(res.status).toBe(201);
    const json = (await res.json()) as { entry: { guestName: string; thumbUrl: string }; source: string };
    expect(json.source).toBe('memory');
    expect(json.entry.guestName).toBe('Dina & Suami');
    expect(json.entry.thumbUrl.startsWith('data:image/jpeg;base64,')).toBe(true);

    const list = (await (await GET()).json()) as { entries: { guestName: string }[] };
    expect(list.entries[0]?.guestName).toBe('Dina & Suami');
  });

  it('rejects non-JPEG bytes, oversized files and bad pose/source', async () => {
    const png = await POST(post(makeForm({ photo: new Blob([PNG], { type: 'image/jpeg' }) }), '10.1.0.2'));
    expect(png.status).toBe(400);
    const big = await POST(
      post(makeForm({ photo: new Blob([JPEG, new Uint8Array(500 * 1024)], { type: 'image/jpeg' }) }), '10.1.0.3'),
    );
    expect(big.status).toBe(400);
    const pose = await POST(post(makeForm({ pose: 'selfie' }), '10.1.0.4'));
    expect(pose.status).toBe(400);
  });

  it('strips markup from the guest name and defaults an empty one', async () => {
    const res = await POST(post(makeForm({ guestName: '<b>Raka</b>' }), '10.1.0.5'));
    const json = (await res.json()) as { entry: { guestName: string } };
    expect(json.entry.guestName).toBe('bRaka/b');
    const empty = await POST(post(makeForm({ guestName: null }), '10.1.0.6'));
    expect(((await empty.json()) as { entry: { guestName: string } }).entry.guestName).toBe('Tamu Undangan');
  });

  it('silently accepts honeypot submissions without saving', async () => {
    const res = await POST(post(makeForm({ website: 'spam', guestName: 'Bot' }), '10.1.0.7'));
    expect(res.status).toBe(202);
    const list = (await (await GET()).json()) as { entries: { guestName: string }[] };
    expect(list.entries.some((e) => e.guestName === 'Bot')).toBe(false);
  });

  it('rate-limits one IP after 4 photos', async () => {
    const ip = '10.1.0.8';
    for (let i = 0; i < 4; i++) expect((await POST(post(makeForm(), ip))).status).toBe(201);
    expect((await POST(post(makeForm(), ip))).status).toBe(429);
  });
});
