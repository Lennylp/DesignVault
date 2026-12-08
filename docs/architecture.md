# Architecture

## Components

- `server/php/wordpress-plugin`: WordPress REST adapter, token authentication, repository and immutable version storage, snapshot validation.
- `web-client`: React/TypeScript editor. It calls the REST contract and contains browser-side import/export format adapters in `src/importExport.ts`.
- `plugins/InDesign/DesignVault.idjs`: standalone read-only UXP script for InDesign.

The implemented version model is linear: a repository contains ordered, immutable full snapshots. It has no branches, merge operation, draft state, or generic object endpoint. Saves validate the complete snapshot and append one version only when data changed.

## Data and access

Snapshots have `colors`, `fonts`, `paragraphStyles`, and `resources` arrays. Every item has `{ id, type, properties }`; optional properties are omitted until set. Colors require only a name and may define RGB, CMYK, HEX, Pantone, or RAL independently. Clients may supply display defaults for absent properties without persisting them. Object IDs are stable references. The backend validates IDs and set cross references before storing a new version. Tokens are repository-scoped and sent in the Authorization bearer header. READ tokens access read routes; READ-AND-WRITE tokens additionally access version saves, restore, and font upload. Administrator routes manage repositories and tokens.

Token authentication uses a SHA-256 hash. To support an administrator's later copy action, the secret is also stored as authenticated AES-256-GCM ciphertext using a key derived from the WordPress auth salt; plaintext is never stored. Tokens created before this migration have no ciphertext and cannot be recovered, so the admin offers a confirmed replace-and-copy action that revokes the old token and issues a new one. Changing WordPress authentication salts makes encrypted token copies unavailable, while hash-based authentication remains functional.

The client uses the existing version endpoint for imports: format adapters parse files into the snapshot shape, the review UI compares objects by ID, and the user confirms the complete merged snapshot. No new server endpoint or storage model is introduced.

## File adapters

JSON preserves the supported snapshot categories and IDs. CSS import reads HEX and `rgb()` custom properties. CSS export writes color custom properties, font-face definitions for linked font files, and classes for paragraph styles. IDML reads RGB and CMYK color definitions from the ZIP/XML package; the web import does not extract paragraph styles or embedded assets. The InDesign client can apply paragraph properties present in a snapshot, including point size, leading, justification, tracking, indents, spacing, hyphenation, keep options, rules, shading, borders, list settings, and direction. The editor exposes common optional paragraph properties and preserves additional properties imported in JSON. Adding another format should introduce a parser/serializer that maps to `DesignSystem`, leaving API persistence unchanged.

## Adobe integration

- InDesign uses one `.idjs` UXP file, reads the API over HTTPS, and applies colors and paragraph styles. It can copy font files but does not activate fonts in the current session.
- Photoshop uses a UXP plugin (Photoshop 23.3+) because standalone `.psjs` scripts cannot request network permission. Its manifest allows HTTPS only to the DesignVault API host; the command reads colors with a READ token and sets a selected value as the foreground color. It does not write into the document or swatch list.
- Illustrator uses one `.jsx` ExtendScript file to import RGB colors from an exported DesignVault JSON file into document swatches. Illustrator's supported ExtendScript Socket API provides raw TCP rather than HTTPS, so this script does not send bearer tokens or call the API directly.

The InDesign and Illustrator clients are standalone files. Photoshop is a UXP plugin bundle so it can declare the API network permission. Adobe's [Illustrator UXP migration timeline](https://developer.adobe.com/uxp/migration-center/) puts public beta after its private beta phase, so the current JSX host API is used. Google applications are out of scope.
