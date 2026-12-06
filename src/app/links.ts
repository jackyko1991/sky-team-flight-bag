import { buildJoinPath } from './sync-core';
import { liveRoom, OFFICIAL_SYNC } from './sync.svelte';

/**
 * Full URL that opens the join screen for a flight code (for QR codes).
 * With live sync on, the current room rides along: #/join/CODE~KEY (official server) or
 * #/join/CODE~KEY~SERVER (another server). Without it, the plain #/join/CODE as before.
 */
export function joinUrl(code: string, room: { key: string; server: string } | null = liveRoom(code)): string {
  return `${location.origin}${import.meta.env.BASE_URL}#/join/${buildJoinPath(code, room, OFFICIAL_SYNC)}`;
}

/** Set by CI from the GitHub repository (VITE_REPO_URL); empty in local builds. */
export const REPO_URL: string = import.meta.env.VITE_REPO_URL ?? '';
