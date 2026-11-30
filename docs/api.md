# DesignVault API (linear model)

Base: `/wp-json/designvault/v1`. All requests authenticate with a repository
token as `Authorization: Bearer <token>` (never in the URL). Responses use
`{ "data": … }` on success and `{ "error": { code, message, details } }` on
failure. Read tokens may read; write tokens may save, restore and upload fonts.

The model is **linear and immutable**: a repository has one current version and a
chronological history of full, unchangeable snapshots. There are no branches,
merges or drafts.

## Design-system snapshot

```json
{
  "colors": [
    { "id": "color-kundenblau", "name": "MeinKundenBlau",
      "hex": "#1450A0", "rgb": [20, 80, 160], "cmyk": [100, 80, 0, 10], "pantone": "300 C", "ral": "RAL 5015" }
  ],
  "fonts": [
    { "id": "font-arial-bold", "family": "Arial", "style": "Bold",
      "postscriptName": "Arial-BoldMT", "file": "https://…/arial-bold.ttf" }
  ],
  "paragraphStyles": [
    { "id": "ps-h1", "name": "Ueberschrift_H1", "fontId": "font-arial-bold",
      "pointSize": 24, "leading": 28, "colorId": "color-kundenblau",
      "basedOnId": null, "nextStyleId": "ps-fliesstext" }
  ],
  "resources": [
    { "id": "resource-brand-assets", "name": "Brand assets", "type": "link",
      "url": "https://example.com/brand-assets", "description": "Shared brand files" }
  ]
}
```

- Ids are stable (`color-…`, `font-…`, `ps-…`); names are display-only and may
  change without breaking references.
- A color carries HEX, RGB, CMYK, Pantone and RAL as independent values. The web
  client can manually convert HEX to CMYK or CMYK to HEX on request; this standard
  conversion has no ICC profile and can differ from print results. At least one
  representation must be present.
- `hex` is optional for older snapshots; the web client derives a display HEX
  from RGB when the field is absent.
- `resources` is optional for older snapshots and defaults to an empty list. Each
  resource has a name, `link` or `image` type, an HTTP(S) URL and an optional description.
- Paragraph styles reference a font (`fontId`), a color (`colorId`) and optionally
  other styles (`basedOnId`, `nextStyleId`), all by id.

## Endpoints

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/session` | token | Resolve the token's repository and permission |
| GET | `/repositories/{id}` | read | Repository metadata |
| GET | `/repositories/{id}/latest` | read | Current version (with full snapshot) |
| GET | `/repositories/{id}/versions` | read | Chronological version list (metadata) |
| GET | `/repositories/{id}/versions/{n}` | read | One version (with full snapshot) |
| POST | `/repositories/{id}/versions` | write | Save the current system as a new version |
| POST | `/repositories/{id}/versions/{n}/restore` | write | Save version n's content as a new version |
| GET | `/repositories/{id}/versions/compare?a=&b=` | read | Diff two versions by stable id |
| POST | `/repositories/{id}/fonts` | write | Upload one font file (multipart `file`) |
| POST | `/repositories` | WP admin | Create a repository |
| POST | `/repositories/{id}/tokens` | WP admin | Issue a read/write token |
| DELETE | `/repositories/{id}/tokens/{tokenId}` | WP admin | Revoke a token |

### Save a version — `POST …/versions`

Body: `{ "system": { colors, fonts, paragraphStyles, resources? }, "comment": "optional" }`.
The server validates, compares with the latest version and:

- **unchanged** → `200 { "status": "unchanged", "message": … }` (no new version).
- **invalid** → `422 { error.code: "validation_error", error.details.errors: [ { field, objectId, message } ] }`.
- **saved** → `201 { "status": "saved", "version": { version, createdAt, changeDescription, comment, snapshot } }`.

The change description is generated automatically (e.g. `MeinKundenBlau CMYK:
100 80 0 10 → 100 70 0 5`, `Font Arial Bold hinzugefügt`); the user comment is a
separate field. No author is recorded — DesignVault has no accounts.

### Validation (spec §7)

A save is rejected (no version written) when a paragraph style references a
missing font or color, `basedOnId`/`nextStyleId` point to a missing style, a
`basedOnId` chain forms a cycle, a color has no representation or has an invalid
HEX value, a resource has no name or valid HTTP(S) URL, or a font has no file.
Validation runs in the backend.
