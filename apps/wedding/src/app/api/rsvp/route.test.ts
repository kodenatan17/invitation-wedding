import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { GET, POST } from './route';

function makePostRequest(body: unknown, ip = '10.0.0.1'): NextRequest {
  return new NextRequest('http://localhost:3000/api/rsvp', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': ip,
    },
    body: JSON.stringify(body),
  });
}

describe('/api/rsvp route handler', () => {
  it('returns seeded entries on GET when Supabase env is unset', async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const json = (await res.json()) as { entries: unknown[]; source: string };
    expect(json.source).toBe('memory');
    expect(json.entries.length).toBeGreaterThanOrEqual(3);
  });

  it('creates an RSVP entry on valid POST and normalizes tidak_hadir count to 1', async () => {
    const res = await POST(
      makePostRequest(
        {
          name: '  Siti   Aminah ',
          attendance: 'tidak_hadir',
          guestCount: 4,
          message: 'Mohon maaf belum bisa hadir, semoga sakinah mawaddah warahmah!',
          website: '',
        },
        '10.0.0.2',
      ),
    );
    expect(res.status).toBe(201);
    const json = (await res.json()) as {
      entry: { name: string; guestCount: number; attendance: string };
    };
    expect(json.entry.name).toBe('Siti Aminah');
    expect(json.entry.attendance).toBe('tidak_hadir');
    expect(json.entry.guestCount).toBe(1);
  });

  it('silently accepts honeypot bot payloads with 202 without inserting', async () => {
    const before = ((await (await GET()).json()) as { entries: unknown[] }).entries.length;
    const res = await POST(
      makePostRequest(
        {
          name: 'Bot User',
          attendance: 'hadir',
          guestCount: 1,
          message: 'Buy crypto now',
          website: 'https://bot.invalid',
        },
        '10.0.0.3',
      ),
    );
    expect(res.status).toBe(202);
    const after = ((await (await GET()).json()) as { entries: unknown[] }).entries.length;
    expect(after).toBe(before);
  });

  it('rejects invalid payload with 400 and enforces per-IP rate limiting (429)', async () => {
    const bad = await POST(
      makePostRequest({ name: 'X', attendance: 'hadir', guestCount: 1, message: 'ok' }, '10.0.0.4'),
    );
    expect(bad.status).toBe(400);

    for (let i = 0; i < 5; i++) {
      const ok = await POST(
        makePostRequest(
          { name: `Tamu ${i}`, attendance: 'hadir', guestCount: 1, message: 'Selamat!' },
          '10.0.0.99',
        ),
      );
      expect(ok.status).toBe(201);
    }
    const throttled = await POST(
      makePostRequest(
        { name: 'Tamu 6', attendance: 'hadir', guestCount: 1, message: 'Selamat!' },
        '10.0.0.99',
      ),
    );
    expect(throttled.status).toBe(429);
  });
});
