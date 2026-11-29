# DesignVault

DesignVault is a client-independent platform for managing design systems. Phase 1 uses a WordPress plugin as the API server; the React client talks only to the versioned JSON API, so a future Node.js server can implement the same contract.

## Structure

```text
plugins/                         Future Adobe and Figma integrations
server/php/wordpress-plugin/     WordPress REST API plugin
web-client/                      React, TypeScript and Vite client
docs/                            Architecture and API contract
```

## Start the WordPress API

1. Copy `server/php/wordpress-plugin/` into your WordPress `wp-content/plugins/designvault/` directory (or symlink it during local development).
2. Activate **DesignVault API** in WordPress Admin. Activation creates the plugin's repository and token tables; schema changes run through the plugin migration version.
3. Open the **DesignVault** top-level menu in WordPress Admin to create, edit, archive, restore, and permanently delete repositories, and to generate or revoke scoped access tokens.
4. Sign in as a WordPress administrator and create a repository and an initial token from the API if needed:

```sh
curl -X POST 'https://your-wordpress.test/wp-json/designvault/v1/repositories' \
  -u 'admin:APPLICATION_PASSWORD' -H 'Content-Type: application/json' \
  -d '{"name":"Brand system","description":"Shared brand foundations"}'

curl -X POST 'https://your-wordpress.test/wp-json/designvault/v1/repositories/REPOSITORY_ID/tokens' \
  -u 'admin:APPLICATION_PASSWORD' -H 'Content-Type: application/json' \
  -d '{"name":"Local web client","permission":"write"}'
```

Repository and token creation/revocation requires `manage_options`. The token response is shown once; store it securely. Only a SHA-256 hash is stored. Repository and branch reads, object changes, imports, and exports use `Authorization: Bearer <token>`; tokens are never accepted in URLs. Object writes, imports, and branch creation require a `write` token. Exports accept `?branch={name}&format=json|css`; object reads and writes also accept `?branch={name}`. Revoke a token with `DELETE /wp-json/designvault/v1/repositories/{id}/tokens/{tokenId}` using WordPress administrator authentication. The response to token creation includes its numeric `id` for later revocation.

## Start the web client

Install Node.js 20+ and npm, then:

```sh
cd web-client
cp .env.example .env.local
npm install
npm run dev
```

Set `VITE_API_BASE_URL` in `.env.local` to `https://your-wordpress.test/wp-json/designvault/v1` when the client and WordPress use different origins. Otherwise, the client uses the current host's `/wp-json/designvault/v1` endpoint. The client sends the repository-scoped token as a Bearer header; `GET /session` resolves its repository and permission. Configure the WordPress host to allow the client origin through CORS when they are on different origins.

Build the client with `npm run build` and publish the complete `web-client/dist/` directory together at the URL where the client page is hosted. The Vite build uses relative asset paths, so it also works below a subpath such as `/designVault/`. The WordPress plugin adds a DesignVault top-level admin menu and exposes the API; it does not host the client bundle itself.

## Development

API contract: [docs/api.yaml](docs/api.yaml). Architecture and security notes: [docs/architecture.md](docs/architecture.md).

No Git push is performed as part of this setup.
