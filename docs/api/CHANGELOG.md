# Sync API changelog

## v1 (1.0.0), first release
- Rooms: `PUT`, `GET` (ETag / 304), `PATCH` (JSON Merge Patch, optional `If-Match`), `DELETE`.
- PIN lookup `GET /v1/pin/{pin}`.
- WebSocket `/v1/rooms/{key}/ws`: `hello`, `patch`, `bye`, `error`.
- State namespacing `core` / `mod.<moduleId>`.
- Errors as `application/problem+json` with stable `code`.
