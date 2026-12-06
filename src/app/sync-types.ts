/**
 * Flight Bag Sync API v1 types, written by hand from docs/api/README.md.
 * Kept in this one file so it can later be swapped for types generated from docs/api/openapi.json.
 */

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

/** The room's JSON document. `core` is the panel's flight state; `mod.<moduleId>` belongs to one module. */
export interface RoomState {
  core: Record<string, unknown>;
  mod: Record<string, Record<string, unknown>>;
}

/** GET /v1/health → 200 */
export interface HealthResponse {
  api: string;
  version: string;
  name?: string;
}

/** PUT /v1/rooms/{key} body */
export interface PutRoomBody {
  /** 13 Crockford base32 characters, no dashes. */
  code: string;
  state: RoomState;
}

/** PUT /v1/rooms/{key} → 201 */
export interface PutRoomResponse {
  rev: number;
  pin: string;
  expiresAt: string;
}

/** GET /v1/rooms/{key} → 200 (+ ETag: "<rev>") */
export interface GetRoomResponse {
  rev: number;
  code: string;
  pin: string;
  state: RoomState;
  expiresAt: string;
}

/** PATCH /v1/rooms/{key} body: a JSON Merge Patch (RFC 7396) over the state; null deletes a key. */
export interface MergePatch {
  core?: Record<string, unknown>;
  mod?: Record<string, Record<string, unknown> | null>;
}

/** PATCH /v1/rooms/{key} → 200 */
export interface PatchRoomResponse {
  rev: number;
}

/** GET /v1/pin/{pin} → 200 */
export interface PinResponse {
  key: string;
}

export type ErrorCode =
  | 'invalid_key'
  | 'invalid_body'
  | 'invalid_patch'
  | 'room_exists'
  | 'room_not_found'
  | 'pin_not_found'
  | 'rev_conflict'
  | 'too_large'
  | 'rate_limited'
  | 'server_full';

/** application/problem+json (RFC 9457). Branch on `code`. */
export interface Problem {
  type?: string;
  title?: string;
  status: number;
  detail?: string;
  code: ErrorCode | (string & {});
}

/** WebSocket /v1/rooms/{key}/ws: server → client messages. */
export interface WsHello { type: 'hello'; rev: number; state: RoomState }
export interface WsPatch { type: 'patch'; rev: number; patch: MergePatch; from: string | null }
export interface WsBye { type: 'bye'; reason: 'deleted' | 'expired' | (string & {}) }
export interface WsError { type: 'error'; code: ErrorCode | (string & {}); detail?: string }
export type WsMessage = WsHello | WsPatch | WsBye | WsError;

/** Close code the server uses after `bye` or a room_not_found `error`. */
export const WS_CLOSE_GONE = 4404;
