# Oyama Client Connect

Oyama Client Connect is a client-only pregnancy-care system. It contains no donor, donation, campaign, or fundraising data.

The project has three production parts:

- A TypeScript/Express API backed by MySQL and Prisma.
- A TypeScript/Next.js interface exported as static assets.
- A secure Electron shell that packages the Next.js interface for Windows.

## Client-care scope

The data model supports staff roles, client intake and safe-contact preferences, pregnancies, appointments, visits, services, private case notes, and audit events. Client records are archived instead of deleted. API mutations are role protected and audited.

## Local development

Requirements: Node.js 20+, pnpm 10+, and MySQL 8+.

Create the production database and service account before running migrations. Use a dedicated password and grant the account access only to this application database:

```sql
CREATE DATABASE oyama_client_connect CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'oyama'@'127.0.0.1' IDENTIFIED BY 'replace-with-a-strong-password';
GRANT ALL PRIVILEGES ON oyama_client_connect.* TO 'oyama'@'127.0.0.1';
FLUSH PRIVILEGES;
```

Then use `DATABASE_URL="mysql://oyama:URL_ENCODED_PASSWORD@127.0.0.1:3306/oyama_client_connect"`. URL-encode special characters in the password.

```bash
cp .env.example .env
pnpm install
pnpm prisma migrate dev
pnpm prisma generate
pnpm dev:server
```

In another terminal, run `pnpm dev`. The Next.js dev interface is available at `http://localhost:3000`; the API defaults to `http://localhost:8556/api`.

For the first login, set `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` before starting the API. The account is created only if the staff table is empty. Remove both values after the first successful start.

## Production server

Copy `.env.production.example` to `.env.production`, restrict it to the service account, and replace every placeholder. MySQL should use the `utf8mb4_0900_ai_ci` collation and must not be exposed publicly. The API binds to `127.0.0.1:8556` by default; place it behind an HTTPS reverse proxy and route `/api` to port 8556.

The requested update sequence is supported directly:

```bash
git pull --ff-only
pnpm install --frozen-lockfile
pnpm prisma migrate deploy
pnpm prisma generate
pnpm build
pnpm build:server
set -a
source .env.production
set +a
pnpm pm2:start -- --env production --update-env
pnpm pm2:restart -- --env production --update-env
pnpm pm2 save
```

On a first deployment, `pm2:start` creates the process. On later deployments, `pm2:restart` reloads the built server and environment. The health endpoint is `GET /api/health`.

Important: because Next.js exports the API address into the desktop assets at build time, load `.env.production` before `pnpm build` if you want the packaged default to be a public HTTPS URL. Users can also change the API URL under **Server settings** on the sign-in screen.

## Windows desktop installer

Build on Windows by double-clicking `build-electron.bat`, or run:

```powershell
pnpm install --frozen-lockfile
pnpm prisma generate
pnpm build:desktop
```

The one-click NSIS installer is written to `release/`. It installs for the current Windows user, creates Desktop and Start Menu shortcuts, uses the Oyama Client Connect icon, and can launch the application when installation finishes. The installer contains no database and no database credentials. It talks only to the configured HTTPS API. Sessions are kept in memory-backed session storage and are cleared when the Electron application closes.

## Verification

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm build:server
pnpm build:electron
```

Before handling real client data, configure encrypted database backups, TLS, host firewall rules, centralized logs with restricted access, a retention policy, staff offboarding, and an incident-response process. Legal/privacy requirements vary by jurisdiction; the application alone does not establish HIPAA or other regulatory compliance.
