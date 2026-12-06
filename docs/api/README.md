# Flight Bag Sync API · v1

The Flight Bag sync server keeps one small shared state per **room**, so the devices at a table stay in step. The main flight panel and the module screens (Kerosene, Wind, your own homebrew module) all read and write the same room.

This is a public standard for fan developers: any app, module or tool can use it, and anyone can run a server that follows it.

- **Spec:** [`openapi.json`](openapi.json) (OpenAPI 3.1). Every server also serves it live at `/openapi.json`, with interactive docs at `/docs` and `/redoc`.
- **Changes:** [`CHANGELOG.md`](CHANGELOG.md).
- **Server:** the official server is run by the project. You can also self-host the Docker image (see [Self-hosting](#self-hosting)).

The server knows **nothing about game rules**. It stores JSON, merges patches and tells everyone what changed. All rules live in the apps.

---

## Concepts

| Term | What it is |
|---|---|
| **Room key** | 22 random URL-safe characters (128 bits), made by the host device. It's the room's address and its password: whoever has it can read and write. Share it only through the QR code, the join link or a PIN. |
| **Room code** | The 13-character flight setup code (`XXXX-XXXX-XXXXX`), for example card, modules and devices. Two tables flying the same card get the same code, so it is **not** an address. The server stores it so joiners can set up the same flight. |
| **PIN** | 6 characters a person can type, standing in for the key. Look it up with `GET /v1/pin/{pin}`. |
| **State** | The room's JSON document: `{ "core": {...}, "mod": { "<moduleId>": {...} } }`. |
| **rev** | A number that goes up by 1 on every change. Use it to spot missed updates. |
| **Patch** | A JSON Merge Patch ([RFC 7396](https://www.rfc-editor.org/rfc/rfc7396)) over the state. |

### State namespacing

```json
{
  "core": { "v": 1, "round": 3, "axis": -1, "fuel": 14, "...": "..." },
  "mod": {
    "kerosene": { "...": "..." },
    "heading":  { "bearing": 4 },
    "my-fan-module": { "anything": "you like" }
  }
}
```

- `core` is the Flight Bag panel's flight state. Its shape is versioned by `core.v`.
- `mod.<moduleId>` belongs to one module. A homebrew module writes **only its own subtree**. It may read anything.
- Module ids: lowercase letters, digits and `-`, 1–32 characters, starting with a letter or digit.
- These are the only two top-level keys. Anything else is rejected.

### Merge rules (RFC 7396, in short)

- An object merges key by key: `{"core": {"fuel": 14}}` changes only `core.fuel`.
- `null` deletes a key: `{"core": {"coffee": null}}`.
- Arrays and plain values are replaced whole: `{"core": {"traffic": [0, 1, 0]}}`.
- Two devices that change **different keys** never overwrite each other. When two devices change the same key, the last write wins.
- Undo is local. A device sends the old values of the keys it changed, as a normal patch.

---

## Quick start (curl)

```bash
S=http://localhost:8000          # or your server
KEY=$(python -c "import secrets;print(secrets.token_urlsafe(16))")   # 22 chars

# Host creates the room
curl -X PUT "$S/v1/rooms/$KEY" -H 'Content-Type: application/json' \
  -d '{"code":"2000000000G4H","state":{"core":{"v":1,"fuel":20},"mod":{}}}'
# → 201 {"rev":1,"pin":"7KQ2MX","expiresAt":"2026-12-07T15:00:00Z"}

# A module device changes fuel
curl -X PATCH "$S/v1/rooms/$KEY" -H 'Content-Type: application/merge-patch+json' \
  -H 'X-Client-Id: kerosene-dev2' -d '{"core":{"fuel":14}}'
# → 200 {"rev":2}

# Anyone reads it
curl "$S/v1/rooms/$KEY"
# → 200 {"rev":2,"code":"2000000000G4H","pin":"7KQ2MX","state":{...},"expiresAt":"..."}

# Typing a PIN instead of scanning
curl "$S/v1/pin/7KQ2MX"
# → 200 {"key":"<KEY>"}

# Live updates
websocat "ws://localhost:8000/v1/rooms/$KEY/ws"
```

---

## HTTP routes

All bodies are JSON (UTF-8). Every route is under `/v1`, except the docs routes.

| Method | Path | Body | Success | Errors |
|---|---|---|---|---|
| `GET` | `/v1/health` | | `200 {"api":"v1","version":"1.0.0","name":"flight-bag-server"}` | |
| `PUT` | `/v1/rooms/{key}` | `{"code": string(13), "state": State}` | `201 {"rev":1,"pin","expiresAt"}` | `invalid_key` 400, `invalid_body` 422, `room_exists` 409, `too_large` 413, `rate_limited` 429, `server_full` 503 |
| `GET` | `/v1/rooms/{key}` | | `200 {"rev","code","pin","state","expiresAt"}` + `ETag: "<rev>"` | `room_not_found` 404 |
| `PATCH` | `/v1/rooms/{key}` | merge patch (`application/merge-patch+json`) | `200 {"rev"}` | `room_not_found` 404, `invalid_patch` 422, `rev_conflict` 412, `too_large` 413, `rate_limited` 429 |
| `DELETE` | `/v1/rooms/{key}` | | `204` | `room_not_found` 404 |
| `GET` | `/v1/pin/{pin}` | | `200 {"key"}` | `pin_not_found` 404, `rate_limited` 429 |

Details:

- **`{key}`** must match `^[A-Za-z0-9_-]{22}$`.
- **`code`** must match `^[0-9A-HJKMNP-TV-Z]{13}$` (Crockford base32, no dashes).
- **`PUT` state** must be `{"core": object, "mod": object}`.
- **Conditional GET:** send `If-None-Match: "<rev>"`. If nothing changed you get `304` with no body, which keeps polling cheap.
- **Optional `If-Match: "<rev>"` on `PATCH`:** the patch applies only if the room is still at that rev, otherwise `412 rev_conflict`. Most clients don't need it.
- **`X-Client-Id`** (optional, up to 64 characters): echoed as `from` in the WebSocket broadcast, so a client can skip its own changes.
- **PIN:** 6 characters of Crockford base32 without `I L O U`, case-insensitive. It lives as long as its room.
- **Expiry:** a room expires 24 h after its **last write**. `expiresAt` tells you when.
- **CORS:** methods `GET PUT PATCH DELETE`; request headers `Content-Type, If-Match, If-None-Match, X-Client-Id`; exposed header `ETag`.

## WebSocket: `/v1/rooms/{key}/ws`

Server → client messages only (send writes with `PATCH`). Each one is a JSON text frame:

| `type` | Fields | When |
|---|---|---|
| `hello` | `rev`, `state` | right after you connect |
| `patch` | `rev`, `patch`, `from` (the writer's `X-Client-Id` or `null`) | after every change |
| `bye` | `reason`: `deleted` or `expired` | before the server closes (close code `4404`) |
| `error` | `code`, `detail` | e.g. `room_not_found`, then close `4404` |

- The client may send the text `ping`; the server answers `pong`. The server closes connections idle for 120 s.
- **Missed messages:** if a `patch` arrives with `rev` more than one above the last rev you saw, `GET` the room again.
- **Fallback:** if WebSockets are blocked, poll `GET` every 2 s with `If-None-Match`.
- The server checks the `Origin` header against its allowed list. Clients that aren't browsers send no `Origin` and are allowed.

## Errors

Every error is `application/problem+json` ([RFC 9457](https://www.rfc-editor.org/rfc/rfc9457)):

```json
{
  "type": "https://github.com/jackyko1991/sky-team-flight-bag/blob/main/docs/api/README.md#errors",
  "title": "Room not found",
  "status": 404,
  "detail": "No room with this key, or it has expired.",
  "code": "room_not_found"
}
```

Branch on **`code`**, which is stable across versions. `title` and `detail` are for people and may change.

| `code` | Status | Meaning |
|---|---|---|
| `invalid_key` | 400 | The key isn't 22 URL-safe characters |
| `invalid_body` | 422 | The `PUT` body is malformed (bad code, state not `{core, mod}`) |
| `invalid_patch` | 422 | The patch isn't an object, has keys other than `core`/`mod`, or has a bad module id |
| `room_exists` | 409 | `PUT` on a key that's already taken |
| `room_not_found` | 404 | Unknown or expired key |
| `pin_not_found` | 404 | Unknown or expired PIN |
| `rev_conflict` | 412 | `If-Match` rev is stale |
| `too_large` | 413 | Body over 16 KB, or the state would grow over 64 KB |
| `rate_limited` | 429 | Too many requests; see `Retry-After` |
| `server_full` | 503 | The server is at its room limit |

## Limits (defaults; self-hosters can change them)

| What | Limit |
|---|---|
| Request body | 16 KB |
| Room state | 64 KB |
| Room creation | 30 per hour per IP |
| PIN lookups | 10 per minute per IP |
| Writes | 20 per second per room |
| Rooms on a server | 5000 |
| Room lifetime | 24 h after the last write |

## Join links (Flight Bag app)

The app's QR code and share link carry everything a device needs:

```
https://<app>/#/join/{CODE}~{KEY}               official server
https://<app>/#/join/{CODE}~{KEY}~{SERVER}      another server; SERVER = encodeURIComponent(origin)
```

A plain `#/join/{CODE}` still sets up the same flight, but without live sync.

## Versioning

- The major version is in the path (`/v1`). Within v1, changes are **additive only**: new optional fields, routes, error codes and message types. Clients must ignore fields they don't know.
- A breaking change gets `/v2`, and the server keeps `/v1` for at least one release after that.
- `GET /v1/health` reports `api` and the server `version` (semver). Check `api` before using a server.
- `core.v` versions the Flight Bag panel's state shape, separately from the API.

## Privacy

There are no accounts. A room holds game state only, and it is deleted 24 h after the last write. Servers keep client IPs only in memory for rate limiting, and access logs leave them out.

## Self-hosting

The server ships as a Docker image (amd64 + arm64) with a `docker-compose.yml` that runs Caddy for HTTPS. A Cloudflare Tunnel profile is optional. To use it:

1. Run the compose file on your machine or VM.
2. In Flight Bag, open **Settings → Sync server → Custom** and enter `https://your.host`.
3. The app calls `/v1/health` to check the server. Join links made on your device then point at your server.

Settings, as environment variables:

| Variable | Default | Meaning |
|---|---|---|
| `ALLOWED_ORIGINS` | `https://jackyko1991.github.io,http://localhost:5181` | Browser origins allowed for CORS and WebSocket |
| `DB_PATH` | `/data/rooms.db` | SQLite file |
| `ROOM_TTL_HOURS` | `24` | Lifetime after the last write |
| `MAX_ROOMS` | `5000` | Room cap |
| `TRUSTED_PROXIES` | `127.0.0.1` | Proxies whose `X-Forwarded-For` is trusted (Caddy, cloudflared) |
| `PORT` | `8000` | Listen port |

The browser app is served over HTTPS, so a server it talks to must use HTTPS/WSS too. The exception is `localhost`, which works for development.
