# Architecture

## Boundaries

The web client depends only on the JSON contract in `api.yaml`. It knows neither WordPress routes nor PHP types. The WordPress adapter translates HTTP requests into small domain/repository operations; domain values and API response shapes are plain PHP data. A future Node.js server can implement the same paths, payloads, status codes, and error envelope without changing the client.

The plugin is organized into `Api` (route registration, input validation, auth), `Domain` (repository rules), and `Infrastructure` (wpdb-backed persistence and migrations). WordPress is kept at the HTTP/persistence edges.

## Data and identity

Repositories receive opaque UUIDs and a separate public slug suitable for links. The link is an identifier only. Access requires a repository-scoped token. Tokens are generated from cryptographic randomness, returned once, and stored as SHA-256 hashes. Authorization uses constant-time hash comparison, checks revocation and `read`/`write` scope, and never reads credentials from query parameters.

The initial migration creates repository and token tables. Each table has a migration version option; schema changes should be added as forward migrations. Repository ownership is the creating WordPress user's ID, while API tokens provide client access independent of a WordPress session.

## API

All responses are JSON. Success payloads use `{ "data": ... }`; errors use `{ "error": { "code": ..., "message": ..., "details": ... } }`. IDs and links are stable across server implementations. `GET /repositories/{id}/objects` and `/history` currently return empty collections, ready for later domain storage. This phase does not implement commits, branches, merges, or diffs.

Creation endpoints are administrator-only in this initial plugin. Repository scoped read endpoints require `read` or `write`; future mutation endpoints must require `write`. The client retains the token in memory only.
