/**
 * Live room sync: the rune wrapper around sync-core.ts.
 * Watches the sync setting and flight.code, hosts or joins the room, pushes this device's changes
 * (flight onChange) and applies the room's changes (applyRemote, which never echoes back).
 */
import { untrack } from 'svelte';
import { applyRemote, flight, onChange } from './flight.svelte';
import { settings } from './settings.svelte';
import {
  base64url, normalizeServer, resolveServer, SyncController,
  type RoomRecord, type SyncSnapshot, type SyncStatus, type WsFactory,
} from './sync-core';
import type { RoomState } from './sync-types';
import { tx } from '../i18n/i18n.svelte';

export type { SyncStatus } from './sync-core';

/** The project's server, from the build (VITE_SYNC_URL). Null: no official server, sync defaults to off. */
export const OFFICIAL_SYNC: string | null = normalizeServer(import.meta.env.VITE_SYNC_URL ?? '');

const KEY = 'fb.sync';
const CLIENT_KEY = 'fb.sync.client';

/** Live sync state. `sync.status` is the indicator: 'off' | 'connecting' | 'live' | 'polling' | 'error'. */
export const sync = $state<SyncSnapshot>({ status: 'off', reason: null, role: null, server: null, key: null, pin: null });

/** The server the settings point at, or null when sync is off. */
export function currentServer(): string | null {
  return resolveServer(settings.syncMode, settings.syncUrl, OFFICIAL_SYNC);
}

/** "Official", or the server's host name. */
export function serverLabel(server: string | null): string {
  if (!server) return '';
  if (server === OFFICIAL_SYNC) return tx('Official', '官方');
  try { return new URL(server).host; } catch { return server; }
}

/** The live room for this flight code, for join links and QR codes (null: setup-only link). */
export function liveRoom(code: string | null | undefined): { key: string; server: string } | null {
  if (!code || code !== flight.code || !sync.key || !sync.server || sync.status === 'off' || sync.reason === 'ended') return null;
  return { key: sync.key, server: sync.server };
}

function loadRecord(): RoomRecord | null {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') as RoomRecord | null; } catch { return null; }
}

function clientId(): string {
  try {
    let id = sessionStorage.getItem(CLIENT_KEY);
    if (!id) { id = base64url(crypto.getRandomValues(new Uint8Array(12))); sessionStorage.setItem(CLIENT_KEY, id); }
    return id;
  } catch {
    return base64url(crypto.getRandomValues(new Uint8Array(12)));
  }
}

const controller = new SyncController({
  fetch: (...a) => fetch(...a),
  WebSocket: typeof WebSocket === 'undefined' ? undefined : (WebSocket as unknown as WsFactory),
  clientId: clientId(),
  random: (n) => crypto.getRandomValues(new Uint8Array(n)),
  getCore: () => $state.snapshot(flight.s) as unknown as Record<string, unknown>,
  applyRemote: (core) => applyRemote(core),
  load: loadRecord,
  save: (rec) => { if (rec) localStorage.setItem(KEY, JSON.stringify(rec)); else localStorage.removeItem(KEY); },
  onState: (s) => { Object.assign(sync, s); },
});

$effect.root(() => {
  $effect(() => {
    const server = currentServer();
    const code = flight.code;
    untrack(() => controller.update(server, code));
  });
});

onChange((patch) => controller.push(patch as Record<string, unknown>));

/**
 * Join a live room (from a link, QR or PIN). Call right after joinFlight(): the room's state replaces
 * this device's, then it connects. `server` is the room's server (from the link), which may differ from the setting.
 */
export function joinRoom(room: { code: string; key: string; server: string; pin?: string | null }, state?: RoomState): void {
  controller.join({ code: room.code, role: 'guest', key: room.key, server: room.server, pin: room.pin ?? null }, currentServer(), state);
}

/** Joined with a plain room code: same flight, no live sync. */
export function joinPlain(code: string): void {
  controller.joinPlain(code);
}

/** Host a fresh room for this flight after the old one closed. */
export function restartRoom(): void {
  controller.restart();
}
