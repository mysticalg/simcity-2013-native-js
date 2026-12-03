# Shared region service (development)

Node 22.22.2 or newer, using built-in SQLite. Run `npm ci`, create a private writable data directory, then set `SIMCITY_DATABASE` to its absolute SQLite path and run `node server/app.js`. The service binds loopback, port 8194 by default (`PORT` overrides). It serves the bundled frontend and `/api/` plus `/ws` from one origin.

Behind HTTPS, set `SIMCITY_ORIGIN` to the exact public origin and `SIMCITY_SECURE=1`; forward WebSocket upgrade headers. This version expects a dedicated origin or root routing, not a subpath. Keep database files outside public assets and immutable deployment directories. Back up SQLite with its online backup interface or stop the service before copying its database/WAL set. Do not copy only the main file while it is running.

Guest cookies are HttpOnly, SameSite Strict and expire after 30 days. SQL stores a SHA-256 digest of each random session token. Losing/clearing the cookie currently loses access to its city; guest recovery and abandoned-claim policy remain unfinished. Claim ownership is enforced transactionally. Clients send bounded simulation commands; they cannot upload arbitrary city saves. Edit IDs prevent duplicate charges on retry, and revisions reject stale edits. Public lists expose claim status, not guest identifiers.

The server executes the current development simulation with provisional growth, utility and scheduling behavior. At present claimed cities advance one simulated minute per second while at least one live region socket is connected; offline catch-up is not implemented. Original traffic execution, edit leases, rate limits, administrative controls, region creation and production hardening remain unfinished. The primary game UI has not yet been connected to this transport. No production deployment has been performed.

Run `npm test` for SQL persistence/restart checks, conflicting guest claims, replay protection, cross-origin rejection, HTTP city edits and live WebSocket notification checks. These are protocol tests, not proof of two physical players or controllers.
