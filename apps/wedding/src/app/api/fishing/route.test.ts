import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetFishingMemory, issueTicket, verifyTicket } from '@/lib/fishing-store';
import { isPlausibleFish } from '@/lib/fishing';
import { GET } from './route';
import { POST as CAST } from './cast/route';
import { POST as CATCH } from './catch/route';

function json(url: string, body: unknown, ip = '10.0.0.1'): NextRequest {
  return new NextRequest(`http://localhost:3000${url}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify(body),
  });
}

async function cast(pondId = 'sendang-kencana', ip = '10.0.0.1') {
  const res = await CAST(json('/api/fishing/cast', { pondId }, ip));
  return { res, body: (await res.json()) as { ticket: string; fish: { speciesId: string; rarity: string; weightGrams: number } } };
}

describe('fishing API (memory mode, no Supabase env)', () => {
  beforeEach(() => {
    __resetFishingMemory();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-08T10:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('rolls the fish on the server and records it once on catch', async () => {
    const { res, body } = await cast();
    expect(res.status).toBe(200);
    expect(isPlausibleFish(body.fish as never)).toBe(true);

    vi.advanceTimersByTime(6000);
    const caught = await CATCH(json('/api/fishing/catch', { ticket: body.ticket, guestName: 'Dina', guestCode: 'dina-solo', website: '' }));
    expect(caught.status).toBe(201);
    const saved = (await caught.json()) as { entry: { guestName: string; weightGrams: number }; rank: number };
    expect(saved.entry.guestName).toBe('Dina');
    expect(saved.entry.weightGrams).toBe(body.fish.weightGrams);
    expect(saved.rank).toBe(1);

    const again = await CATCH(json('/api/fishing/catch', { ticket: body.ticket, guestName: 'Dina' }));
    expect(again.status).toBe(409);

    const board = (await (await GET()).json()) as { entries: unknown[]; totalCatches: number };
    expect(board.entries).toHaveLength(1);
    expect(board.totalCatches).toBe(1);
  });

  it('rejects unknown ponds', async () => {
    const res = await CAST(json('/api/fishing/cast', { pondId: 'laut' }));
    expect(res.status).toBe(400);
  });

  it('rejects tickets redeemed impossibly fast, expired or forged', async () => {
    const { body } = await cast();
    const fast = await CATCH(json('/api/fishing/catch', { ticket: body.ticket, guestName: 'Dina' }));
    expect(fast.status).toBe(400);

    vi.advanceTimersByTime(11 * 60_000);
    const late = await CATCH(json('/api/fishing/catch', { ticket: body.ticket, guestName: 'Dina' }));
    expect(late.status).toBe(400);

    // Bump the weight inside the ticket body: the signature no longer matches
    const [b64, sig] = body.ticket.split('.');
    const payload = JSON.parse(Buffer.from(b64!, 'base64url').toString('utf8'));
    payload.weightGrams = payload.weightGrams + 1;
    const forged = `${Buffer.from(JSON.stringify(payload)).toString('base64url')}.${sig}`;
    expect(verifyTicket(forged, Date.now()).ok).toBe(false);
    expect(verifyTicket('garbage').ok).toBe(false);
  });

  it('refuses a validly signed ticket that carries an impossible fish', () => {
    const t = issueTicket({ speciesId: 'wader', rarity: 'biasa', weightGrams: 90_000 }, 'sendang-tirta', Date.now() - 5000);
    expect(verifyTicket(t)).toEqual({ ok: false, reason: 'invalid' });
  });

  it('sanitizes the angler name and ignores honeypot bots', async () => {
    const { body } = await cast();
    vi.advanceTimersByTime(5000);
    const bot = await CATCH(json('/api/fishing/catch', { ticket: body.ticket, guestName: 'Bot', website: 'http://spam' }));
    expect(bot.status).toBe(202);

    const res = await CATCH(json('/api/fishing/catch', { ticket: body.ticket, guestName: '<b>Raka</b>' }));
    const saved = (await res.json()) as { entry: { guestName: string } };
    expect(saved.entry.guestName).not.toContain('<');
  });

  it('rate-limits casting per IP', async () => {
    for (let i = 0; i < 20; i++) expect((await cast('sendang-tirta', '10.9.9.9')).res.status).toBe(200);
    const blocked = await CAST(json('/api/fishing/cast', { pondId: 'sendang-tirta' }, '10.9.9.9'));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('Retry-After')).toBeTruthy();
  });
});
