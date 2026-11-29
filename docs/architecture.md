# Architecture

## Boundaries

The web client depends only on the JSON contract in `api.yaml`. It knows neither WordPress routes nor PHP types. The WordPress adapter translates HTTP requests into small domain/repository operations; domain values and API response shapes are plain PHP data. A future Node.js server can implement the same paths, payloads, status codes, and error envelope without changing the client.

The plugin is organized into `Api` (route registration, input validation, auth), `Domain` (repository rules), and `Infrastructure` (wpdb-backed persistence and migrations). WordPress is kept at the HTTP/persistence edges.

## Data and identity

Repositories receive opaque UUIDs and a separate public slug suitable for links. The link is an identifier only. Access requires a repository-scoped token. Tokens are generated from cryptographic randomness, returned once, and stored as SHA-256 hashes. Authorization uses constant-time hash comparison, checks revocation and `read`/`write` scope, and never reads credentials from query parameters.

Migrations create repository, token, and branch tables. Each repository starts with a `main` branch at version `0.1`. Each branch stores its own object snapshot and version; creating a branch copies the source branch snapshot. Object saves increment the final numeric version component. Repository ownership is the creating WordPress user's ID, while API tokens provide client access independent of a WordPress session.

## API

API success responses use `{ "data": ... }`; API errors use `{ "error": { "code": ..., "message": ..., "details": ... } }`. Object reads, writes, and exports accept a `branch` query parameter and default to `main`. JSON and CSS exports include the selected branch's current version. The import endpoint accepts IDML paragraph styles and WOFF/WOFF2/TTF/OTF font files. CSS and Markdown palettes are parsed in the web client and saved through the object endpoint.

Repository and token creation/revocation are administrator-only. The token-only `GET /session` route resolves the repository and permission from a repository-scoped bearer token. Other repository reads require `read` or `write`; object changes, branch creation, and imports require a `write` token. The client retains the token in memory only. Full commit history, branch merging, and diffs are not implemented.

## Typography and font assets

Typography remains a normal branch object with a stable object ID and InDesign-oriented fields. `fontAssetId`, `basedOn`, and `nextStyle` refer to object IDs in the same branch snapshot; writes reject dangling or incorrectly typed references and cycles in `basedOn`. Existing typography fields such as `family`, `weight`, and `value` remain readable for compatibility. Font files use the existing WordPress media storage and are represented by `fontAsset` objects with family, style, format, MIME type, file size, storage reference, upload time, and SHA-256 metadata. Existing font imports stored as `asset` objects remain visible and readable.

Read-only clients use `GET /repositories/{id}/typography` and `GET /repositories/{id}/font-assets`, with the same bearer token and optional `branch` parameter as `/objects`. These endpoints return the complete typed objects with branch and version metadata; the file URL/storage reference remains the asset download reference. The web workspace currently exposes Colors, Paragraph styles, and Font assets as separate sections.

## WordPress admin

The plugin adds a **DesignVault** submenu beneath **Comments**. Repository creation and updates use the same `RepositoryService` and `RepositoryStore` as the REST API. Archiving is a reversible timestamp on the repository record; permanent deletion removes its tokens, branch snapshots, repository row, and imported font attachments owned by that repository. Token secrets remain hash-only and are revealed once at generation.
