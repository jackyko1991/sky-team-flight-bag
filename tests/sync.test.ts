import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildJoinPath, checkHealth, formatPin, isPin, lookupPin, newKey, normalizePin, normalizeServer, parseJoin,
  resolveServer, SyncController, toMergePatch, wsUrl, type ControllerDeps, type RoomRecord, type SyncSnapshot,
} from '../src/app/sync-core';

const S = 'https://sync.example';
const CODE = '2000000000G4H';
const KEY = 'AbCdEfGhIjKlMnOpQrSt_-';

/* ---------- fakes ---------- */

class FakeWS {
  static all: FakeWS[] = [];
  onopen: ((e: unknown) => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  sent: string[] = [];
  closed = false;
  constructor(public url: string) { FakeWS.all.push(this); }
  send(s: string): void { this.sent.push(s); }
  close(): void { this.closed = true; }
  open(): void { this.onopen?.({}); }
  msg(m: unknown): void { this.onmessage?.({ data: JSON.stringify(m) }); }
  drop(code = 1006): void { this.onclose?.({ code }); }
  fail(): void { this.onerror?.({}); this.onclose?.({ code: 1006 }); }
  static last(): FakeWS { const w = FakeWS.all.at(-1); if (!w) throw new Error('no ws'); return w; }
}

type Call = { method: string; url: string; headers: Record<string, string>; body: unknown };
type Handler = (c: Call) => Response | Promise<Response>;

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
}

function fakeFetch(handler: Handler) {
  const calls: Call[] = [];
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((v, k) => { headers[k] = v; });
    const c: Call = { method: init?.method ?? 'GET', url: String(input), headers, body: init?.body ? JSON.parse(String(init.body)) : undefined };
    calls.push(c);
    return handler(c);
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

/** A server that answers room creation and reads, and accepts patches. */
function server(over: Partial<Record<string, Handler>> = {}): Handler {
  let rev = 1;
  return (c) => {
    const k = `${c.method} ${new URL(c.url).pathname.replace(/rooms\/[^/]+/, 'rooms/:key').replace(/pin\/[^/]+/, 'pin/:pin')}`;
    const h = over[k];
    if (h) return h(c);
    if (k === 'PUT /v1/rooms/:key') return json(201, { rev: 1, pin: '7KQ2MX', expiresAt: 'x' });
    if (k === 'PATCH /v1/rooms/:key') return json(200, { rev: ++rev });
    if (k === 'GET /v1/rooms/:key') return json(200, { rev, code: CODE, pin: '7KQ2MX', state: { core: { fuel: 9 }, mod: {} }, expiresAt: 'x' }, { ETag: `"${rev}"` });
    if (k === 'DELETE /v1/rooms/:key') return new Response(null, { status: 204 });
    return json(404, { status: 404, code: 'room_not_found' });
  };
}

function setup(handler: Handler = server(), rec: RoomRecord | null = null) {
  const f = fakeFetch(handler);
  const store: { rec: RoomRecord | null } = { rec };
  const applied: Record<string, unknown>[] = [];
  const snaps: SyncSnapshot[] = [];
  let n = 0;
  const deps: ControllerDeps = {
    fetch: f.fn,
    WebSocket: FakeWS,
    clientId: 'me',
    random: (len) => Uint8Array.from({ length: len }, () => (n++ * 37) & 255),
    getCore: () => ({ v: 1, fuel: 20, round: 1 }),
    applyRemote: (core) => { applied.push(core); },
    load: () => store.rec,
    save: (r) => { store.rec = r; },
    onState: (s) => { snaps.push(s); },
  };
  const c = new SyncController(deps);
  return { c, f, store, applied, snaps, last: () => snaps.at(-1) };
}

/** Starts a guest on an existing room and opens the socket with a hello at `rev`. */
async function live(rev = 5, handler?: Handler) {
  const t = setup(handler, { code: CODE, role: 'guest', server: S, key: KEY, pin: '7KQ2MX' });
  t.c.update(S, CODE);
  await vi.advanceTimersByTimeAsync(0);
  const ws = FakeWS.last();
  ws.open();
  ws.msg({ type: 'hello', rev, state: { core: { fuel: 14 }, mod: {} } });
  return { ...t, ws };
}

beforeEach(() => { vi.useFakeTimers(); FakeWS.all = []; });
afterEach(() => { vi.useRealTimers(); });

/* ---------- tests ---------- */

describe('sync: off', () => {
  it('makes zero network calls when there is no server', async () => {
    const t = setup();
    t.c.update(null, CODE);
    t.c.push({ fuel: 3 });
    t.c.update(null, null);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(t.f.calls).toHaveLength(0);
    expect(FakeWS.all).toHaveLength(0);
    expect(t.last()?.status).toBe('off');
  });

  it('makes zero network calls when there is no flight', async () => {
    const t = setup();
    t.c.update(S, null);
    t.c.push({ fuel: 3 });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(t.f.calls).toHaveLength(0);
    expect(FakeWS.all).toHaveLength(0);
  });

  it('a setup-only join (plain code) makes no network calls', async () => {
    const t = setup();
    t.c.joinPlain(CODE);
    t.c.update(S, CODE);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(t.f.calls).toHaveLength(0);
    expect(FakeWS.all).toHaveLength(0);
  });
});

describe('sync: servers and health', () => {
  it('normalises server URLs', () => {
    expect(normalizeServer('https://a.example/')).toBe('https://a.example');
    expect(normalizeServer(' a.example ')).toBe('https://a.example');
    expect(normalizeServer('http://localhost:8000')).toBe('http://localhost:8000');
    expect(normalizeServer('https://a.example/sync/')).toBe('https://a.example/sync');
    expect(normalizeServer('')).toBeNull();
    expect(normalizeServer('ftp://x')).toBeNull();
  });

  it('resolves the server from the settings', () => {
    expect(resolveServer('official', '', S)).toBe(S);
    expect(resolveServer('official', '', null)).toBeNull();
    expect(resolveServer('custom', 'b.example', S)).toBe('https://b.example');
    expect(resolveServer('custom', '', S)).toBeNull();
    expect(resolveServer('off', 'b.example', S)).toBeNull();
  });

  it('turns http into ws and https into wss', () => {
    expect(wsUrl('https://a.example', KEY)).toBe(`wss://a.example/v1/rooms/${KEY}/ws`);
    expect(wsUrl('http://localhost:8000/x', KEY)).toBe(`ws://localhost:8000/x/v1/rooms/${KEY}/ws`);
  });

  it('maps the health check', async () => {
    const ok = fakeFetch(() => json(200, { api: 'v1', version: '1.2.0', name: 'flight-bag-server' }));
    expect(await checkHealth(ok.fn, S)).toEqual({ kind: 'ok', version: '1.2.0' });
    expect(ok.calls[0]?.url).toBe(`${S}/v1/health`);
    const v2 = fakeFetch(() => json(200, { api: 'v2', version: '2.0.0' }));
    expect(await checkHealth(v2.fn, S)).toEqual({ kind: 'incompatible' });
    const down = fakeFetch(() => { throw new TypeError('failed'); });
    expect(await checkHealth(down.fn, S)).toEqual({ kind: 'unreachable' });
    const err = fakeFetch(() => json(500, {}));
    expect(await checkHealth(err.fn, S)).toEqual({ kind: 'unreachable' });
    const junk = fakeFetch(() => new Response('<html>', { status: 200 }));
    expect(await checkHealth(junk.fn, S)).toEqual({ kind: 'incompatible' });
  });
});

describe('sync: host creates a room', () => {
  it('makes a 22-character base64url key from 16 random bytes', () => {
    const key = newKey(() => new Uint8Array(16).fill(255));
    expect(key).toBe('_____________________w');
    expect(newKey((n) => Uint8Array.from({ length: n }, (_, i) => i * 13))).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });

  it('PUTs the room with the code and a core snapshot, saves it and connects', async () => {
    const t = setup();
    t.c.update(S, CODE);
    await vi.advanceTimersByTimeAsync(0);
    const put = t.f.calls[0]!;
    expect(put.method).toBe('PUT');
    expect(put.url).toMatch(new RegExp(`^${S}/v1/rooms/[A-Za-z0-9_-]{22}$`));
    expect(put.body).toEqual({ code: CODE, state: { core: { v: 1, fuel: 20, round: 1 }, mod: {} } });
    const key = put.url.split('/').at(-1)!;
    expect(t.store.rec).toMatchObject({ key, server: S, pin: '7KQ2MX', code: CODE, role: 'host' });
    expect(FakeWS.last().url).toBe(`wss://sync.example/v1/rooms/${key}/ws`);
    expect(t.last()).toMatchObject({ key, pin: '7KQ2MX', server: S, role: 'host' });
  });

  it('is idempotent and reuses a saved room for the same flight', async () => {
    const t = setup(server(), { code: CODE, role: 'host', server: S, key: KEY, pin: '7KQ2MX' });
    t.c.update(S, CODE);
    t.c.update(S, CODE);
    await vi.advanceTimersByTimeAsync(0);
    expect(t.f.calls.filter((c) => c.method === 'PUT')).toHaveLength(0);
    expect(FakeWS.all).toHaveLength(1);
  });

  it('a new flight code leaves (DELETEs) the old room and makes a new one', async () => {
    const t = setup(server(), { code: CODE, role: 'host', server: S, key: KEY, pin: '7KQ2MX' });
    t.c.update(S, CODE);
    await vi.advanceTimersByTimeAsync(0);
    t.c.update(S, '3000000000G4H');
    await vi.advanceTimersByTimeAsync(0);
    expect(t.f.calls.find((c) => c.method === 'DELETE')?.url).toBe(`${S}/v1/rooms/${KEY}`);
    expect(t.f.calls.find((c) => c.method === 'PUT')?.body).toMatchObject({ code: '3000000000G4H' });
    expect(FakeWS.all[0]?.closed).toBe(true);
    expect(t.store.rec?.code).toBe('3000000000G4H');
  });

  it('tries a fresh key when the key is taken', async () => {
    let first = true;
    const t = setup(server({ 'PUT /v1/rooms/:key': () => {
      if (first) { first = false; return json(409, { status: 409, code: 'room_exists' }); }
      return json(201, { rev: 1, pin: 'ABCDEF', expiresAt: 'x' });
    } }));
    t.c.update(S, CODE);
    await vi.advanceTimersByTimeAsync(0);
    const puts = t.f.calls.filter((c) => c.method === 'PUT');
    expect(puts).toHaveLength(2);
    expect(puts[0]!.url).not.toBe(puts[1]!.url);
    expect(t.store.rec?.pin).toBe('ABCDEF');
  });

  it('shows an error and retries when the server is unreachable', async () => {
    let down = true;
    const t = setup(server({ 'PUT /v1/rooms/:key': () => {
      if (down) throw new TypeError('offline');
      return json(201, { rev: 1, pin: '7KQ2MX', expiresAt: 'x' });
    } }));
    t.c.update(S, CODE);
    await vi.advanceTimersByTimeAsync(0);
    expect(t.last()).toMatchObject({ status: 'error', reason: 'unreachable' });
    down = false;
    await vi.advanceTimersByTimeAsync(5_000);
    expect(t.store.rec?.key).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });
});

describe('sync: join links', () => {
  it('builds the three forms', () => {
    expect(buildJoinPath(CODE)).toBe(CODE);
    expect(buildJoinPath(CODE, { key: KEY, server: S }, S)).toBe(`${CODE}~${KEY}`);
    expect(buildJoinPath(CODE, { key: KEY, server: 'https://my.host' }, S)).toBe(`${CODE}~${KEY}~https%3A%2F%2Fmy.host`);
    expect(buildJoinPath(CODE, { key: KEY, server: 'https://my.host' }, null)).toBe(`${CODE}~${KEY}~https%3A%2F%2Fmy.host`);
  });

  it('parses the bare code, both link forms and full scanned URLs', () => {
    expect(parseJoin(CODE)).toEqual({ code: CODE });
    expect(parseJoin('2000-0000-00g4h')).toEqual({ code: CODE });
    expect(parseJoin(`${CODE}~${KEY}`)).toEqual({ code: CODE, key: KEY });
    // the router hands the page the decoded part; a scanned QR holds the encoded one
    expect(parseJoin(`${CODE}~${KEY}~https://my.host`)).toEqual({ code: CODE, key: KEY, server: 'https://my.host' });
    expect(parseJoin(`https://app.example/fb/#/join/${CODE}~${KEY}~https%3A%2F%2Fmy.host`)).toEqual({ code: CODE, key: KEY, server: 'https://my.host' });
    expect(parseJoin(`https://app.example/fb/#/join/${CODE}`)).toEqual({ code: CODE });
    expect(parseJoin(`https://app.example/#/join/${CODE}~${KEY}`)).toEqual({ code: CODE, key: KEY });
  });

  it('keeps the key case and rejects a malformed key', () => {
    expect(parseJoin(`${CODE}~${KEY}`)?.key).toBe(KEY);
    expect(parseJoin(`${CODE}~short`)).toEqual({ code: CODE });
  });

  it('round-trips', () => {
    for (const server of [S, 'http://localhost:8000', 'https://h.example/~me/sync']) {
      const path = buildJoinPath(CODE, { key: KEY, server }, S);
      const back = parseJoin(`https://app/#/join/${path}`);
      expect(back).toEqual(server === S ? { code: CODE, key: KEY } : { code: CODE, key: KEY, server });
    }
  });
});

describe('sync: PIN', () => {
  it('formats and normalises', () => {
    expect(normalizePin('7kq-2mx')).toBe('7KQ2MX');
    expect(normalizePin(' 7kq 2m')).toBe('7KQ2M');
    expect(normalizePin('o1l')).toBe('011');
    expect(formatPin('7kq2mx')).toBe('7KQ-2MX');
    expect(formatPin('7kq')).toBe('7KQ');
    expect(formatPin('7kq2')).toBe('7KQ-2');
    expect(isPin('7KQ2MX')).toBe(true);
    expect(isPin('7KQ2M')).toBe(false);
    expect(isPin('7KQ2MU')).toBe(false);
  });

  it('looks a PIN up on the server', async () => {
    const f = fakeFetch(server({ 'GET /v1/pin/:pin': () => json(200, { key: KEY }) }));
    expect(await lookupPin(f.fn, S, '7kq-2mx')).toEqual({ ok: true, key: KEY });
    expect(f.calls[0]?.url).toBe(`${S}/v1/pin/7KQ2MX`);
    const nf = fakeFetch(() => json(404, { status: 404, code: 'pin_not_found' }));
    expect(await lookupPin(nf.fn, S, '7KQ2MX')).toEqual({ ok: false, error: 'pin_not_found' });
    const rl = fakeFetch(() => json(429, { status: 429, code: 'rate_limited' }));
    expect(await lookupPin(rl.fn, S, '7KQ2MX')).toEqual({ ok: false, error: 'rate_limited' });
    const down = fakeFetch(() => { throw new TypeError('x'); });
    expect(await lookupPin(down.fn, S, '7KQ2MX')).toEqual({ ok: false, error: 'unreachable' });
  });
});

describe('sync: live updates', () => {
  it('hello adopts the room state and goes live', async () => {
    const t = await live(5);
    expect(t.ws.url).toBe(`wss://sync.example/v1/rooms/${KEY}/ws`);
    expect(t.applied).toEqual([{ fuel: 14 }]);
    expect(t.last()?.status).toBe('live');
  });

  it('applies remote patches and skips its own', async () => {
    const t = await live(5);
    t.ws.msg({ type: 'patch', rev: 6, patch: { core: { fuel: 13 } }, from: 'other' });
    t.ws.msg({ type: 'patch', rev: 7, patch: { core: { fuel: 12 } }, from: 'me' });
    t.ws.msg({ type: 'patch', rev: 8, patch: { mod: { kerosene: { x: 1 } } }, from: null });
    t.ws.msg({ type: 'patch', rev: 9, patch: { core: { coffee: null } }, from: null });
    expect(t.applied).toEqual([{ fuel: 14 }, { fuel: 13 }, { coffee: null }]);
    expect(t.f.calls).toHaveLength(0);
  });

  it('re-GETs the room when a rev is missed', async () => {
    const t = await live(5);
    t.ws.msg({ type: 'patch', rev: 8, patch: { core: { fuel: 13 } }, from: 'other' });
    await vi.advanceTimersByTimeAsync(0);
    expect(t.f.calls.map((c) => `${c.method} ${c.url}`)).toEqual([`GET ${S}/v1/rooms/${KEY}`]);
    expect(t.applied.at(-1)).toEqual({ fuel: 9 });
  });

  it('sends local changes as a merge patch with undefined → null and X-Client-Id', async () => {
    expect(toMergePatch({ fuel: 14, coffee: undefined })).toEqual({ core: { fuel: 14, coffee: null } });
    const t = await live(5);
    t.c.push({ fuel: 14, coffee: undefined });
    await vi.advanceTimersByTimeAsync(200);
    const p = t.f.calls[0]!;
    expect(p.method).toBe('PATCH');
    expect(p.url).toBe(`${S}/v1/rooms/${KEY}`);
    expect(p.body).toEqual({ core: { fuel: 14, coffee: null } });
    expect(p.headers['x-client-id']).toBe('me');
    expect(p.headers['content-type']).toBe('application/merge-patch+json');
  });

  it('coalesces rapid changes into one PATCH, later values winning', async () => {
    const t = await live(5);
    t.c.push({ fuel: 14 });
    await vi.advanceTimersByTimeAsync(20);
    t.c.push({ round: 2 });
    t.c.push({ fuel: 12 });
    await vi.advanceTimersByTimeAsync(200);
    const patches = t.f.calls.filter((c) => c.method === 'PATCH');
    expect(patches).toHaveLength(1);
    expect(patches[0]!.body).toEqual({ core: { fuel: 12, round: 2 } });
  });

  it('keeps unsent local keys when remote state arrives', async () => {
    const t = await live(5);
    t.c.push({ fuel: 3 });
    t.ws.msg({ type: 'patch', rev: 6, patch: { core: { fuel: 13, round: 4 } }, from: 'other' });
    expect(t.applied.at(-1)).toEqual({ round: 4 });
  });

  it('retries a PATCH that failed on the network', async () => {
    let down = true;
    const t = await live(5, server({ 'PATCH /v1/rooms/:key': () => { if (down) throw new TypeError('x'); return json(200, { rev: 6 }); } }));
    t.c.push({ fuel: 3 });
    await vi.advanceTimersByTimeAsync(200);
    down = false;
    t.c.push({ round: 2 });
    await vi.advanceTimersByTimeAsync(10_000);
    const bodies = t.f.calls.filter((c) => c.method === 'PATCH').map((c) => c.body);
    expect(bodies.at(-1)).toEqual({ core: { fuel: 3, round: 2 } });
  });

  it('falls back to polling with If-None-Match when the socket cannot open', async () => {
    let rev = 5;
    let core: Record<string, unknown> = { fuel: 14 };
    const handler = server({ 'GET /v1/rooms/:key': (c) => {
      if (c.headers['if-none-match'] === `"${rev}"`) return new Response(null, { status: 304 });
      return json(200, { rev, code: CODE, pin: '7KQ2MX', state: { core, mod: {} }, expiresAt: 'x' }, { ETag: `"${rev}"` });
    } });
    const t = setup(handler, { code: CODE, role: 'guest', server: S, key: KEY, pin: '7KQ2MX' });
    t.c.update(S, CODE);
    await vi.advanceTimersByTimeAsync(0);
    FakeWS.last().fail();
    await vi.advanceTimersByTimeAsync(0);
    expect(t.last()?.status).toBe('polling');
    expect(t.applied).toEqual([{ fuel: 14 }]);
    await vi.advanceTimersByTimeAsync(2_000);
    const gets = t.f.calls.filter((c) => c.method === 'GET');
    expect(gets.at(-1)?.headers['if-none-match']).toBe('"5"');
    expect(t.applied).toHaveLength(1); // 304: nothing new
    rev = 6; core = { fuel: 11 };
    await vi.advanceTimersByTimeAsync(2_000);
    expect(t.applied.at(-1)).toEqual({ fuel: 11 });
    expect(t.last()?.status).toBe('polling');
  });

  it('reconnects with backoff after the socket drops', async () => {
    const t = await live(5);
    t.ws.drop(1006);
    expect(t.last()?.status).toBe('connecting');
    expect(FakeWS.all).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1_100);
    expect(FakeWS.all).toHaveLength(2);
    FakeWS.last().open();
    FakeWS.last().msg({ type: 'hello', rev: 7, state: { core: { fuel: 2 }, mod: {} } });
    expect(t.last()?.status).toBe('live');
  });

  it('pings so the server does not close an idle socket', async () => {
    const t = await live(5);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(t.ws.sent).toContain('ping');
  });

  for (const how of ['bye', '4404'] as const) {
    it(`stops on ${how}`, async () => {
      const t = await live(5);
      if (how === 'bye') t.ws.msg({ type: 'bye', reason: 'deleted' });
      t.ws.drop(4404);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(FakeWS.all).toHaveLength(1);
      expect(t.f.calls).toHaveLength(0);
      expect(t.last()).toMatchObject({ status: 'error', reason: 'ended' });
      expect(t.store.rec?.ended).toBe(true);
      t.c.push({ fuel: 1 });
      t.c.update(S, CODE);
      await vi.advanceTimersByTimeAsync(1_000);
      expect(t.f.calls).toHaveLength(0);
      expect(FakeWS.all).toHaveLength(1);
    });
  }
});

describe('sync: joining a room', () => {
  it('a guest record connects to the link server, not the settings one, and never creates', async () => {
    const t = setup();
    t.c.join({ code: CODE, role: 'guest', server: 'https://my.host', key: KEY, pin: null }, S, { core: { fuel: 7 }, mod: {} });
    t.c.update(S, CODE);
    await vi.advanceTimersByTimeAsync(0);
    expect(t.applied[0]).toEqual({ fuel: 7 });
    expect(t.f.calls.filter((c) => c.method === 'PUT')).toHaveLength(0);
    expect(FakeWS.all).toHaveLength(1);
    expect(FakeWS.last().url).toBe(`wss://my.host/v1/rooms/${KEY}/ws`);
  });

  it('joining a room for another flight DELETEs the room it was hosting', async () => {
    const t = setup(server(), { code: '3000000000G4H', role: 'host', server: S, key: 'X'.repeat(22), pin: null });
    t.c.join({ code: CODE, role: 'guest', server: S, key: KEY, pin: null }, S);
    await vi.advanceTimersByTimeAsync(0);
    expect(t.f.calls.find((c) => c.method === 'DELETE')?.url).toBe(`${S}/v1/rooms/${'X'.repeat(22)}`);
    expect(t.store.rec).toMatchObject({ role: 'guest', key: KEY });
  });
});
