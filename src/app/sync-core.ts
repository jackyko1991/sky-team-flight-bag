/**
 * Live room sync (Flight Bag Sync API v1, docs/api/README.md): pure logic, no runes.
 * fetch, WebSocket and timers are injected so every path is unit-tested with fakes (tests/sync.test.ts).
 * The rune wrapper is sync.svelte.ts.
 */
import type { GetRoomResponse, HealthResponse, MergePatch, PinResponse, PutRoomResponse, RoomState, WsMessage } from './sync-types';
import { WS_CLOSE_GONE } from './sync-types';

export type SyncStatus = 'off' | 'connecting' | 'live' | 'polling' | 'error';
/** Why the status is 'error': can't reach the server, the room was deleted/expired, or the server refused the room. */
export type SyncReason = 'unreachable' | 'ended' | 'rejected' | null;
export type SyncMode = 'official' | 'custom' | 'off';

/** host = this device made the room; guest = joined with a key; local = joined with a plain code (setup only, no sync). */
export type SyncRole = 'host' | 'guest' | 'local';

/** What this device remembers about its room (localStorage), tied to the flight code. */
export interface RoomRecord {
  code: string;
  role: SyncRole;
  server: string | null;
  key: string | null;
  pin: string | null;
  /** The room was deleted or expired: stop syncing until a new room is made or joined. */
  ended?: boolean;
}

export interface SyncSnapshot {
  status: SyncStatus;
  reason: SyncReason;
  role: SyncRole | null;
  server: string | null;
  key: string | null;
  pin: string | null;
}

export interface Timers {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
  setInterval(fn: () => void, ms: number): unknown;
  clearInterval(handle: unknown): void;
}

export interface WsLike {
  onopen: ((e: unknown) => void) | null;
  onmessage: ((e: { data: unknown }) => void) | null;
  onclose: ((e: { code: number }) => void) | null;
  onerror: ((e: unknown) => void) | null;
  send(data: string): void;
  close(code?: number): void;
}
export type WsFactory = new (url: string) => WsLike;

export interface ControllerDeps {
  fetch: typeof fetch;
  /** Missing (no WebSocket support) → polling. */
  WebSocket?: WsFactory;
  timers?: Timers;
  /** Random per tab; sent as X-Client-Id so our own broadcasts are skipped. */
  clientId: string;
  random(len: number): Uint8Array;
  /** Snapshot of the panel's flight state (room `core`). */
  getCore(): Record<string, unknown>;
  /** Apply a remote core patch (null = clear key) without echo or undo. */
  applyRemote(core: Record<string, unknown>): void;
  load(): RoomRecord | null;
  save(rec: RoomRecord | null): void;
  onState(s: SyncSnapshot): void;
}

export const COALESCE_MS = 80;
export const POLL_MS = 2_000;
export const PING_MS = 50_000;
export const WS_RETRY_WHILE_POLLING_MS = 30_000;
const MAX_BACKOFF = 30_000;

const KEY_RE = /^[A-Za-z0-9_-]{22}$/;
const PIN_RE = /^[0-9A-HJKMNP-TV-Z]{6}$/;

const realTimers: Timers = {
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: (h) => globalThis.clearTimeout(h as ReturnType<typeof setTimeout>),
  setInterval: (fn, ms) => globalThis.setInterval(fn, ms),
  clearInterval: (h) => globalThis.clearInterval(h as ReturnType<typeof setInterval>),
};

const backoff = (n: number, base = 1_000): number => Math.min(MAX_BACKOFF, base * 2 ** n);

/* ---------- pure helpers ---------- */

export function base64url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Room key: 16 random bytes as base64url, 22 characters. */
export function newKey(random: (len: number) => Uint8Array): string {
  return base64url(random(16));
}

export function isKey(s: string): boolean {
  return KEY_RE.test(s);
}

/** "a.example/" → "https://a.example". Keeps a path prefix; null if it isn't an http(s) URL. */
export function normalizeServer(input: string | null | undefined): string | null {
  const s = (input ?? '').trim();
  if (!s) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : `https://${s}`);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    return u.origin + u.pathname.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

/** The server the settings point at, or null when sync is off or unavailable. */
export function resolveServer(mode: SyncMode, customUrl: string, official: string | null): string | null {
  if (mode === 'off') return null;
  if (mode === 'custom') return normalizeServer(customUrl);
  return official;
}

export function wsUrl(server: string, key: string): string {
  return `${server.replace(/^http/, 'ws')}/v1/rooms/${key}/ws`;
}

/** JSON Merge Patch for a local change: undefined (a cleared key) becomes null. */
export function toMergePatch(patch: Record<string, unknown>): MergePatch {
  const core: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) core[k] = v === undefined ? null : v;
  return { core };
}

/** Join-link path after `#/join/`: CODE, CODE~KEY (official server) or CODE~KEY~SERVER. */
export function buildJoinPath(code: string, room?: { key: string; server: string } | null, official?: string | null): string {
  const c = encodeURIComponent(code);
  if (!room) return c;
  return room.server === official ? `${c}~${room.key}` : `${c}~${room.key}~${encodeURIComponent(room.server)}`;
}

export interface JoinTarget { code: string; key?: string; server?: string }

/** Reads a join link, a scanned QR URL, the router's decoded part or a typed code. */
export function parseJoin(text: string): JoinTarget | null {
  let s = text.trim();
  const m = s.match(/#\/join\/([^?#/]+)/);
  if (m) s = m[1]!;
  if (!s) return null;
  const [rawCode = '', rawKey, ...rest] = s.split('~');
  const dec = (x: string): string => { try { return decodeURIComponent(x); } catch { return x; } };
  const out: JoinTarget = { code: dec(rawCode).replace(/[\s-]/g, '').toUpperCase() };
  const key = rawKey ? dec(rawKey) : '';
  if (isKey(key)) {
    out.key = key;
    const server = rest.length ? normalizeServer(dec(rest.join('~'))) : null;
    if (server) out.server = server;
  }
  return out;
}

/** Upper-case, drop separators, read Crockford look-alikes (O→0, I/L→1); at most 6 characters. */
export function normalizePin(input: string): string {
  return input.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1').slice(0, 6);
}

export function isPin(s: string): boolean {
  return PIN_RE.test(s);
}

/** "7kq2mx" → "7KQ-2MX" (also while typing). */
export function formatPin(input: string): string {
  const p = normalizePin(input);
  return p.length > 3 ? `${p.slice(0, 3)}-${p.slice(3)}` : p;
}

/* ---------- HTTP ---------- */

export type HealthResult = { kind: 'ok'; version: string } | { kind: 'incompatible' } | { kind: 'unreachable' };

export async function checkHealth(f: typeof fetch, server: string): Promise<HealthResult> {
  let res: Response;
  try {
    res = await f(`${server}/v1/health`);
  } catch {
    return { kind: 'unreachable' };
  }
  if (!res.ok) return { kind: 'unreachable' };
  try {
    const h = (await res.json()) as HealthResponse;
    return h?.api === 'v1' ? { kind: 'ok', version: String(h.version ?? '?') } : { kind: 'incompatible' };
  } catch {
    return { kind: 'incompatible' };
  }
}

async function problemCode(res: Response): Promise<string> {
  try {
    const p = (await res.json()) as { code?: string };
    return p?.code ?? `http_${res.status}`;
  } catch {
    return `http_${res.status}`;
  }
}

export type PinResult = { ok: true; key: string } | { ok: false; error: 'pin_not_found' | 'rate_limited' | 'unreachable' };

export async function lookupPin(f: typeof fetch, server: string, pin: string): Promise<PinResult> {
  const p = normalizePin(pin);
  if (!isPin(p)) return { ok: false, error: 'pin_not_found' };
  let res: Response;
  try {
    res = await f(`${server}/v1/pin/${p}`);
  } catch {
    return { ok: false, error: 'unreachable' };
  }
  if (res.ok) {
    try {
      const body = (await res.json()) as PinResponse;
      if (isKey(body.key)) return { ok: true, key: body.key };
    } catch { /* fall through */ }
    return { ok: false, error: 'unreachable' };
  }
  if (res.status === 429) return { ok: false, error: 'rate_limited' };
  if (res.status === 404) return { ok: false, error: 'pin_not_found' };
  return { ok: false, error: 'unreachable' };
}

export type RoomResult =
  | { ok: true; room: GetRoomResponse }
  | { ok: false; error: 'not_modified' | 'room_not_found' | 'unreachable' };

export async function getRoom(f: typeof fetch, server: string, key: string, rev?: number | null): Promise<RoomResult> {
  let res: Response;
  try {
    res = await f(`${server}/v1/rooms/${key}`, rev != null ? { headers: { 'If-None-Match': `"${rev}"` } } : undefined);
  } catch {
    return { ok: false, error: 'unreachable' };
  }
  if (res.status === 304) return { ok: false, error: 'not_modified' };
  if (res.status === 404) return { ok: false, error: 'room_not_found' };
  if (!res.ok) return { ok: false, error: 'unreachable' };
  try {
    return { ok: true, room: (await res.json()) as GetRoomResponse };
  } catch {
    return { ok: false, error: 'unreachable' };
  }
}

/* ---------- one room connection ---------- */

interface LinkEvents {
  status(s: SyncStatus, reason: SyncReason): void;
  created(key: string, pin: string): void;
  ended(): void;
}

/**
 * One device's connection to one room: creates it (host without a key), then WebSocket live updates,
 * falling back to polling; pushes local changes as coalesced PATCHes.
 */
class RoomLink {
  key: string | null;
  status: SyncStatus = 'connecting';
  reason: SyncReason = null;
  private t: Timers;
  private ws: WsLike | null = null;
  private wsOpen = false;
  private rev: number | null = null;
  private stopped = false;
  private attempts = 0;
  private createAttempts = 0;
  private reconnectTimer: unknown = null;
  private pingTimer: unknown = null;
  private pollTimer: unknown = null;
  private wsRetryTimer: unknown = null;
  private flushTimer: unknown = null;
  private polling = false;
  private pollFails = 0;
  private patchFails = 0;
  private outbox: Record<string, unknown> = {};
  private inflight: Record<string, unknown> = {};
  private sending = false;

  constructor(private d: ControllerDeps, readonly server: string, readonly code: string, readonly role: SyncRole, key: string | null, private ev: LinkEvents) {
    this.key = key;
    this.t = d.timers ?? realTimers;
  }

  start(): void {
    this.setStatus('connecting', null);
    if (this.key) this.connect();
    else void this.create();
  }

  stop(): void {
    this.stopped = true;
    for (const h of [this.reconnectTimer, this.pollTimer, this.wsRetryTimer, this.flushTimer]) if (h != null) this.t.clearTimeout(h);
    if (this.pingTimer != null) this.t.clearInterval(this.pingTimer);
    this.reconnectTimer = this.pollTimer = this.wsRetryTimer = this.flushTimer = this.pingTimer = null;
    this.dropSocket();
  }

  push(patch: Record<string, unknown>): void {
    if (this.stopped) return;
    Object.assign(this.outbox, patch);
    if (this.flushTimer == null) this.flushTimer = this.t.setTimeout(() => { this.flushTimer = null; void this.flush(); }, COALESCE_MS);
  }

  private setStatus(s: SyncStatus, reason: SyncReason): void {
    if (this.stopped) return;
    this.status = s;
    this.reason = reason;
    this.ev.status(s, reason);
  }

  private end(): void {
    if (this.stopped) return;
    this.setStatus('error', 'ended');
    this.stop();
    this.ev.ended();
  }

  /* --- creation (host) --- */

  private async create(): Promise<void> {
    for (let tries = 0; tries < 3 && !this.stopped; tries++) {
      const key = newKey(this.d.random);
      const state: RoomState = { core: this.d.getCore(), mod: {} };
      let res: Response;
      try {
        res = await this.d.fetch(`${this.server}/v1/rooms/${key}`, {
          method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: this.code, state }),
        });
      } catch {
        return this.retryCreate();
      }
      if (this.stopped) return;
      if (res.status === 201 || res.ok) {
        let pin = '';
        try { pin = ((await res.json()) as PutRoomResponse).pin ?? ''; } catch { /* no pin */ }
        if (this.stopped) return;
        this.key = key;
        this.ev.created(key, pin);
        this.connect();
        if (Object.keys(this.outbox).length) void this.flush();
        return;
      }
      const code = await problemCode(res);
      if (code === 'room_exists') continue;
      if (res.status === 429 || res.status >= 500) return this.retryCreate();
      this.setStatus('error', 'rejected');
      return;
    }
    if (!this.stopped) this.setStatus('error', 'rejected');
  }

  private retryCreate(): void {
    if (this.stopped) return;
    this.setStatus('error', 'unreachable');
    this.reconnectTimer = this.t.setTimeout(() => { this.reconnectTimer = null; void this.create(); }, backoff(this.createAttempts++));
  }

  /* --- WebSocket --- */

  private dropSocket(): void {
    const ws = this.ws;
    this.ws = null;
    this.wsOpen = false;
    if (this.pingTimer != null) { this.t.clearInterval(this.pingTimer); this.pingTimer = null; }
    if (!ws) return;
    ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null;
    try { ws.close(); } catch { /* already closed */ }
  }

  private connect(): void {
    if (this.stopped || !this.key) return;
    if (!this.d.WebSocket) return this.startPolling();
    let ws: WsLike;
    try {
      ws = new this.d.WebSocket(wsUrl(this.server, this.key));
    } catch {
      return this.startPolling();
    }
    this.ws = ws;
    this.wsOpen = false;
    ws.onopen = () => {
      this.wsOpen = true;
      this.pingTimer = this.t.setInterval(() => { try { ws.send('ping'); } catch { /* closing */ } }, PING_MS);
    };
    ws.onmessage = (e) => this.onMessage(e.data);
    ws.onerror = () => { /* onclose follows */ };
    ws.onclose = (e) => {
      const wasOpen = this.wsOpen;
      this.dropSocket();
      if (this.stopped) return;
      if (e.code === WS_CLOSE_GONE) return this.end();
      if (this.polling) return this.scheduleWsRetry();
      if (!wasOpen) return this.startPolling();
      this.setStatus('connecting', null);
      this.reconnectTimer = this.t.setTimeout(() => { this.reconnectTimer = null; this.connect(); }, backoff(this.attempts++));
    };
  }

  private onMessage(data: unknown): void {
    let m: WsMessage;
    try {
      m = JSON.parse(String(data)) as WsMessage;
    } catch {
      return; // 'pong'
    }
    if (m.type === 'hello') {
      this.rev = m.rev;
      this.attempts = 0;
      this.stopPolling();
      this.adopt(m.state?.core);
      this.setStatus('live', null);
    } else if (m.type === 'patch') {
      if (this.rev != null && m.rev <= this.rev) return;
      if (this.rev != null && m.rev > this.rev + 1) { void this.resync(); return; }
      this.rev = m.rev;
      if (m.from === this.d.clientId) return;
      if (m.patch?.core) this.adopt(m.patch.core);
    } else if (m.type === 'bye') {
      this.end();
    } else if (m.type === 'error' && m.code === 'room_not_found') {
      this.end();
    }
  }

  /** Apply remote core values, except keys this device changed and hasn't got onto the server yet. */
  private adopt(core: Record<string, unknown> | undefined): void {
    if (!core) return;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(core)) if (!(k in this.outbox) && !(k in this.inflight)) out[k] = v;
    if (Object.keys(out).length) this.d.applyRemote(out);
  }

  private async resync(): Promise<void> {
    if (!this.key) return;
    const r = await getRoom(this.d.fetch, this.server, this.key);
    if (this.stopped) return;
    if (r.ok) { this.rev = r.room.rev; this.adopt(r.room.state?.core); }
    else if (r.error === 'room_not_found') this.end();
  }

  /* --- polling fallback --- */

  private startPolling(): void {
    if (this.stopped || this.polling) return;
    this.polling = true;
    this.setStatus('polling', null);
    void this.poll();
    this.scheduleWsRetry();
  }

  private stopPolling(): void {
    this.polling = false;
    if (this.pollTimer != null) { this.t.clearTimeout(this.pollTimer); this.pollTimer = null; }
    if (this.wsRetryTimer != null) { this.t.clearTimeout(this.wsRetryTimer); this.wsRetryTimer = null; }
  }

  private scheduleWsRetry(): void {
    if (this.stopped || !this.d.WebSocket || this.wsRetryTimer != null) return;
    this.wsRetryTimer = this.t.setTimeout(() => { this.wsRetryTimer = null; if (this.polling && !this.ws) this.connect(); }, WS_RETRY_WHILE_POLLING_MS);
  }

  private async poll(): Promise<void> {
    if (!this.polling || this.stopped || !this.key) return;
    const r = await getRoom(this.d.fetch, this.server, this.key, this.rev);
    if (!this.polling || this.stopped) return;
    if (r.ok || r.error === 'not_modified') {
      if (r.ok && r.room.rev !== this.rev) { this.rev = r.room.rev; this.adopt(r.room.state?.core); }
      this.pollFails = 0;
      if (this.status !== 'polling') this.setStatus('polling', null);
    } else if (r.error === 'room_not_found') {
      return this.end();
    } else {
      this.pollFails++;
      this.setStatus('error', 'unreachable');
    }
    this.pollTimer = this.t.setTimeout(() => { this.pollTimer = null; void this.poll(); }, this.pollFails ? backoff(this.pollFails, POLL_MS) : POLL_MS);
  }

  /* --- local changes --- */

  private async flush(): Promise<void> {
    if (this.stopped || !this.key || this.sending || !Object.keys(this.outbox).length) return;
    this.inflight = this.outbox;
    this.outbox = {};
    this.sending = true;
    let res: Response | null = null;
    try {
      res = await this.d.fetch(`${this.server}/v1/rooms/${this.key}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/merge-patch+json', 'X-Client-Id': this.d.clientId },
        body: JSON.stringify(toMergePatch(this.inflight)),
      });
    } catch { /* network: retry */ }
    this.sending = false;
    if (this.stopped) return;
    if (res?.status === 404) return this.end();
    const retry = !res || res.status === 429 || res.status >= 500;
    if (retry) {
      this.outbox = { ...this.inflight, ...this.outbox };
      this.inflight = {};
      const after = Number(res?.headers.get('Retry-After')) * 1000 || backoff(this.patchFails++);
      if (this.flushTimer != null) this.t.clearTimeout(this.flushTimer);
      this.flushTimer = this.t.setTimeout(() => { this.flushTimer = null; void this.flush(); }, after);
      return;
    }
    // Success, or a patch the server will never take (invalid/too large): drop it either way.
    this.patchFails = 0;
    this.inflight = {};
    if (Object.keys(this.outbox).length && this.flushTimer == null) {
      this.flushTimer = this.t.setTimeout(() => { this.flushTimer = null; void this.flush(); }, COALESCE_MS);
    }
  }
}

/* ---------- controller: which room, if any ---------- */

const OFF: SyncSnapshot = { status: 'off', reason: null, role: null, server: null, key: null, pin: null };

/**
 * Decides which room this device is in from (server setting, flight code) and the saved record,
 * and runs the connection. With no server or no flight it does nothing at all on the network.
 *
 * Rules:
 * - Same flight code as the record → keep that room (a guest keeps the server from its join link).
 * - New flight code (new flight, or a module toggled) → the old room is left; a hosted one is DELETEd
 *   (its guests get `bye` and must re-join anyway, since the code changed). Then this device hosts a new room.
 * - A host whose server setting changed moves the room to the new server the same way.
 * - Joined with a plain code (role local) → no sync for that flight.
 * - Room deleted or expired → stop until `restart()` or a new join.
 */
export class SyncController {
  private link: RoomLink | null = null;
  private server: string | null = null;
  private code: string | null = null;
  private snap: SyncSnapshot = OFF;

  constructor(private d: ControllerDeps) {}

  get snapshot(): SyncSnapshot { return this.snap; }

  update(server: string | null, code: string | null): void {
    this.server = server;
    this.code = code;
    if (!server || !code) return this.idle(OFF);
    let rec = this.d.load();
    if (rec && rec.code !== code) { this.leave(rec); rec = null; }
    if (rec?.role === 'local') return this.idle({ ...OFF, role: 'local' });
    if (rec?.role === 'host' && rec.server !== server) { this.leave(rec); rec = null; }
    if (rec?.ended || (rec && !rec.server)) return this.idle({ ...OFF, status: 'error', reason: 'ended', role: rec.role, server: rec.server });
    if (!rec) {
      rec = { code, role: 'host', server, key: null, pin: null };
      this.d.save(rec);
    }
    const l = this.link;
    if (l && l.code === rec.code && l.server === rec.server && l.role === rec.role && (rec.key === null || rec.key === l.key)) return;
    this.closeLink();
    this.connect(rec);
  }

  /** Called by the join page after joinFlight(): adopt the room's state and connect. */
  join(rec: RoomRecord, settingsServer: string | null, state?: RoomState): void {
    const old = this.d.load();
    if (old && old.code !== rec.code) this.leave(old);
    this.closeLink();
    this.d.save({ ...rec, role: 'guest', ended: false });
    if (state?.core) this.d.applyRemote(state.core);
    this.update(settingsServer, rec.code);
  }

  /** Joined with a plain room code: same flight, no live sync. Keeps a room this device already has for that code. */
  joinPlain(code: string): void {
    const old = this.d.load();
    if (old?.code === code) return;
    if (old) this.leave(old);
    this.closeLink();
    this.d.save({ code, role: 'local', server: null, key: null, pin: null });
    this.update(this.server, code);
  }

  /** Host a fresh room for the current flight (after the old one ended). */
  restart(): void {
    if (!this.server || !this.code) return;
    this.closeLink();
    this.d.save({ code: this.code, role: 'host', server: this.server, key: null, pin: null });
    this.update(this.server, this.code);
  }

  push(patch: Record<string, unknown>): void {
    this.link?.push(patch);
  }

  stop(): void {
    this.idle(OFF);
  }

  private idle(s: SyncSnapshot): void {
    this.closeLink();
    this.emit(s);
  }

  private closeLink(): void {
    this.link?.stop();
    this.link = null;
  }

  private emit(s: SyncSnapshot): void {
    this.snap = s;
    this.d.onState(s);
  }

  private connect(rec: RoomRecord): void {
    const server = rec.server!;
    let current: RoomRecord = rec;
    const snap = (status: SyncStatus, reason: SyncReason): SyncSnapshot =>
      ({ status, reason, role: current.role, server, key: current.key, pin: current.pin });
    const link: RoomLink = new RoomLink(this.d, server, rec.code, rec.role, rec.key, {
      status: (s, r) => { if (this.link === link) this.emit(snap(s, r)); },
      created: (key, pin) => {
        if (this.link !== link) return;
        current = { ...current, key, pin: pin || null };
        this.d.save(current);
        this.emit(snap(link.status, link.reason));
      },
      ended: () => {
        if (this.link !== link) return;
        current = { ...current, ended: true };
        this.d.save(current);
        this.link = null;
        this.emit(snap('error', 'ended'));
      },
    });
    this.link = link;
    link.start();
  }

  /** Leave a room: a hosted one is deleted (best effort), a joined one is just forgotten. */
  private leave(rec: RoomRecord): void {
    this.closeLink();
    if (rec.role === 'host' && rec.key && rec.server && !rec.ended) {
      this.d.fetch(`${rec.server}/v1/rooms/${rec.key}`, { method: 'DELETE' }).catch(() => { /* expires on its own */ });
    }
  }
}
