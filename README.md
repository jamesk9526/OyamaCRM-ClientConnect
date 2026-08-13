# Oyama Client Connect

Oyama Client Connect is a client-only pregnancy-care system. It contains no donor, donation, campaign, or fundraising data.

The project has three production parts:

- A TypeScript/Express API backed by MySQL and Prisma.
- A TypeScript/Next.js interface exported as static assets.
- A secure Electron shell that packages the Next.js interface for Windows.

## Client-care scope

The data model supports staff roles, client intake and safe-contact preferences, pregnancies, appointments, visits, services, private case notes, and audit events. Client records are archived instead of deleted. API mutations are role protected and audited.

## Local development

Requirements: Node.js 20+ (Node.js 22 LTS recommended), pnpm 10+, and MySQL 8+.

All application database settings come from `DATABASE_URL` in the environment. The Prisma schema contains no hardcoded database host, port, username, password, or database name. Create the database and service account before running migrations, then set `DATABASE_URL` to match them:

```sql
CREATE DATABASE oyama_client_connect CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'oyama'@'127.0.0.1' IDENTIFIED BY 'replace-with-a-strong-password';
GRANT ALL PRIVILEGES ON oyama_client_connect.* TO 'oyama'@'127.0.0.1';
FLUSH PRIVILEGES;
```

Use the standard MySQL URL format below. URL-encode special characters in the username or password:

```dotenv
DATABASE_URL="mysql://USERNAME:URL_ENCODED_PASSWORD@HOST:PORT/DATABASE_NAME"
```

For a local MySQL server, the host is normally `127.0.0.1`, making the complete shape `mysql://USERNAME:URL_ENCODED_PASSWORD@127.0.0.1:3306/DATABASE_NAME`.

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

The following is a complete setup for a new Hostinger VPS running Ubuntu 24.04 LTS. Replace `clients.example.org`, repository URLs, passwords, and usernames with your real values. Run application commands as the `oyama` user; use `sudo` only for operating-system configuration.

### 1. Create the VPS and point DNS

1. In Hostinger hPanel, create an Ubuntu 24.04 VPS and install all available operating-system updates.
2. Reserve the VPS public IP. In the DNS zone for your domain, create an `A` record such as `clients.example.org` pointing to that IPv4 address. Add an `AAAA` record only if IPv6 is configured and protected by the same firewall rules.
3. Wait until `dig +short clients.example.org` returns the VPS address before requesting a TLS certificate.
4. In hPanel under the VPS firewall, allow inbound TCP ports `22`, `80`, and `443`. Restrict port `22` to trusted office/admin IP addresses when practical. Do **not** expose MySQL port `3306` or application port `8556`.

Hostinger references: [connect to a VPS with SSH](https://www.hostinger.com/tutorials/how-to-use-ssh), [point a domain to a VPS](https://support.hostinger.com/en/articles/1583238-how-to-point-a-domain-to-your-vps), and [manage a VPS firewall](https://support.hostinger.com/en/articles/5782345-how-to-use-the-vps-firewall).

### 2. Secure Ubuntu and create the service account

Connect initially as the VPS root user, then run:

```bash
apt update
apt full-upgrade -y
apt install -y ca-certificates curl git nginx ufw mysql-server certbot python3-certbot-nginx

adduser oyama
usermod -aG sudo oyama
install -d -m 700 -o oyama -g oyama /home/oyama/.ssh
cp /root/.ssh/authorized_keys /home/oyama/.ssh/authorized_keys
chown oyama:oyama /home/oyama/.ssh/authorized_keys
chmod 600 /home/oyama/.ssh/authorized_keys

ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw enable
ufw status verbose
```

Open a second terminal and confirm `ssh oyama@clients.example.org` works **before** closing the root session. After key-based login works, edit `/etc/ssh/sshd_config.d/99-oyama-hardening.conf`:

```text
PermitRootLogin no
PasswordAuthentication no
PubkeyAuthentication yes
```

Validate and reload SSH:

```bash
sshd -t
systemctl reload ssh
```

Keep both the Hostinger firewall and UFW enabled. They protect different layers and should contain matching public-port rules.

### 3. Install Node.js and pnpm

Install Node.js 22 LTS from NodeSource, then activate the exact pnpm version declared by this repository:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo corepack enable
corepack prepare pnpm@10.15.0 --activate

node --version
pnpm --version
```

Both commands must succeed for the `oyama` user. Do not build or run the application as root.

### 4. Configure MySQL 8

Make sure MySQL listens only on loopback. In `/etc/mysql/mysql.conf.d/mysqld.cnf`, keep:

```ini
[mysqld]
bind-address = 127.0.0.1
```

Then restart MySQL and create a dedicated database and least-scope application account:

```bash
sudo systemctl enable --now mysql
sudo systemctl restart mysql
sudo mysql
```

Run the following inside the MySQL prompt. Replace the password with a long, unique value:

```sql
CREATE DATABASE oyama_client_connect
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER 'oyama'@'127.0.0.1'
  IDENTIFIED BY 'replace-with-a-long-unique-password';

GRANT ALL PRIVILEGES ON oyama_client_connect.*
  TO 'oyama'@'127.0.0.1';

FLUSH PRIVILEGES;
EXIT;
```

Confirm MySQL is not publicly reachable:

```bash
sudo ss -lntp | grep 3306
```

The listening address should be `127.0.0.1:3306`, not `0.0.0.0:3306` or `[::]:3306`. See Hostinger's [MySQL on Ubuntu guide](https://www.hostinger.com/tutorials/how-to-install-mysql-ubuntu).

### 5. Clone the application

As the `oyama` user:

```bash
sudo install -d -o oyama -g oyama /srv/oyama-client-connect
git clone git@github.com:YOUR-ORGANIZATION/OyamaCRM-ClientConnect.git /srv/oyama-client-connect
cd /srv/oyama-client-connect
```

For a private repository, create a read-only GitHub deploy key for this VPS rather than copying a developer's personal key. Verify the remote and branch before deploying:

```bash
git remote -v
git status
```

### 6. Create the production environment

Create `/srv/oyama-client-connect/.env.production` from `.env.production.example`. `DATABASE_URL` is the single source of truth for MySQL. Prisma migrations, Prisma Client, and the running Node API all read this value from the environment. URL-encode reserved characters in the MySQL username or password (`@`, `:`, `/`, `#`, `%`, and similar characters).

```dotenv
NODE_ENV=production
DATABASE_URL="mysql://oyama:URL_ENCODED_PASSWORD@127.0.0.1:3306/oyama_client_connect"
JWT_SECRET="replace-with-at-least-32-cryptographically-random-characters"
HOST=127.0.0.1
PORT=8556
CORS_ORIGINS="https://clients.example.org"

BOOTSTRAP_ADMIN_EMAIL="admin@example.org"
BOOTSTRAP_ADMIN_PASSWORD="replace-with-a-long-unique-password"
BOOTSTRAP_ADMIN_FIRST_NAME="System"
BOOTSTRAP_ADMIN_LAST_NAME="Administrator"
```

Generate the JWT secret locally with a password manager or with `openssl rand -base64 48`. Never commit `.env.production`. Restrict it to the service account:

```bash
cd /srv/oyama-client-connect
chmod 600 .env.production
chown oyama:oyama .env.production
```

The four `BOOTSTRAP_ADMIN_*` values create the first administrator only when the staff table is empty. After the first successful login, remove those four lines from `.env.production` and restart the API.

Do not add MySQL credentials to `schema.prisma`, source files, PM2 configuration, Nginx configuration, or the Electron installer. To move the API to another MySQL server or database, update only `DATABASE_URL`, reload the environment, run `pnpm prisma migrate deploy`, and restart PM2.

### 7. Perform the first application deployment

Load the environment **before** Prisma or build commands so every command uses the intended MySQL database and production settings:

```bash
cd /srv/oyama-client-connect
set -a
source .env.production
set +a

pnpm install --frozen-lockfile
pnpm prisma migrate deploy
pnpm prisma generate
pnpm build
pnpm build:server
pnpm pm2:start -- --env production --update-env
pnpm exec pm2 save
```

Verify the private API directly on the VPS:

```bash
curl --fail --silent http://127.0.0.1:8556/api/health
pnpm exec pm2 status
pnpm exec pm2 logs oyama-client-connect-api --lines 100
```

The health response should contain `"status":"ok"`. Press `Ctrl+C` to leave the log view.

Configure PM2 to restore the process after a reboot:

```bash
pnpm exec pm2 startup systemd -u oyama --hp /home/oyama
```

PM2 prints one `sudo env PATH=... pm2 startup ...` command. Copy and run that exact generated command, then run:

```bash
pnpm exec pm2 save
sudo systemctl status pm2-oyama
```

### 8. Configure Nginx as the HTTPS reverse proxy

Create `/etc/nginx/sites-available/oyama-client-connect`:

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name clients.example.org;

    client_max_body_size 1m;

    location /api/ {
        proxy_pass http://127.0.0.1:8556/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_connect_timeout 10s;
        proxy_read_timeout 60s;
    }

    location / {
        return 404;
    }
}
```

Enable and validate the site:

```bash
sudo ln -s /etc/nginx/sites-available/oyama-client-connect /etc/nginx/sites-enabled/oyama-client-connect
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl enable --now nginx
sudo systemctl reload nginx
```

Issue and install the TLS certificate only after DNS resolves correctly:

```bash
sudo certbot --nginx -d clients.example.org --redirect
sudo certbot renew --dry-run
```

Certbot updates the Nginx site to redirect HTTP to HTTPS. See Hostinger's [Nginx installation guide](https://www.hostinger.com/tutorials/how-to-install-nginx-on-ubuntu) and [Let's Encrypt guide](https://www.hostinger.com/tutorials/how-to-install-ssl-certificate).

Verify the public endpoint from another computer:

```bash
curl --fail --silent https://clients.example.org/api/health
```

Port `8556` must remain unreachable from the internet; only Nginx should connect to it locally.

### 9. Build the Electron client for this server

On the Windows build computer—not the VPS—set this value in `.env.production` before running `build-electron.bat`:

```dotenv
NEXT_PUBLIC_API_BASE_URL="https://clients.example.org/api"
```

Next.js embeds that public API address into the desktop assets at build time. Upload and distribute only `release/Oyama Client Connect Setup 1.0.0.exe`; do not upload `.env.production`, source maps, the unpacked app, or database credentials. Staff can override the API address under **Server settings** on the sign-in screen if the hostname later changes.

### 10. Repeatable server updates

Run updates as the `oyama` user from `/srv/oyama-client-connect`. Back up MySQL first, then use the requested fast-forward-only sequence:

```bash
cd /srv/oyama-client-connect
set -a
source .env.production
set +a

pnpm db:backup /home/oyama/backups

git pull --ff-only
pnpm install --frozen-lockfile
pnpm prisma migrate deploy
pnpm prisma generate
pnpm build
pnpm build:server
pnpm pm2:start -- --env production --update-env
pnpm pm2:restart -- --env production --update-env
pnpm exec pm2 save

curl --fail --silent http://127.0.0.1:8556/api/health
curl --fail --silent https://clients.example.org/api/health
```

`pm2:start` safely creates the named process on a first deployment. On later deployments, `pm2:restart` reloads the compiled server and environment. Do not run `prisma migrate dev` or `prisma db push` in production.

`pnpm db:backup` also reads the MySQL host, port, user, password, and database name exclusively from `DATABASE_URL`. It does not put the password in the process command line. The optional argument selects the backup directory; generated `.sql.gz` files are permission-restricted.

### 11. Backups, monitoring, and maintenance

- Enable Hostinger automatic VPS backups or snapshots in hPanel, but also keep encrypted MySQL dumps outside the VPS. A snapshot alone is not a substitute for tested database restoration.
- Automate daily `mysqldump --single-transaction` backups, encrypt them, copy them to restricted off-site storage, and test restoration regularly. Never place backups inside the Git repository or a public web directory.
- Keep Ubuntu, MySQL, Nginx, Node.js, and application dependencies patched. Reboot after kernel updates during a maintenance window and confirm `systemctl status pm2-oyama nginx mysql` afterward.
- Monitor `https://clients.example.org/api/health`, disk space (`df -h`), PM2 status, certificate renewal, and failed SSH attempts. Restrict access to logs because they may contain operational metadata.
- Use separate staff accounts, disable departed staff promptly, periodically review roles, and never share the bootstrap administrator password.
- Before storing real client information, establish retention, breach-response, access-review, and backup-restoration procedures appropriate to your jurisdiction. This software configuration alone does not establish HIPAA or other regulatory compliance.

### Troubleshooting

- **502 Bad Gateway:** run `pnpm exec pm2 status`, inspect `pnpm exec pm2 logs oyama-client-connect-api --lines 100`, and verify `curl http://127.0.0.1:8556/api/health` succeeds.
- **API starts then exits:** confirm `.env.production` is loaded, `DATABASE_URL` begins with `mysql://`, MySQL is running, and the password is URL-encoded.
- **Migration fails:** load `.env.production`, confirm the MySQL account named in `DATABASE_URL` has privileges on the database named in that same URL, then inspect `pnpm prisma migrate status`. Do not manually mark migrations complete unless the schema has been independently verified.
- **Electron cannot connect:** confirm the public HTTPS health URL works, `NEXT_PUBLIC_API_BASE_URL` was set before the Windows build, and the workstation is not using an old value saved under **Server settings**.
- **Certificate request fails:** confirm DNS points to this VPS and both Hostinger firewall and UFW allow ports 80 and 443.
- **Service does not return after reboot:** run `sudo systemctl status pm2-oyama`, repeat the generated `pm2 startup` command, and run `pnpm exec pm2 save` as `oyama`.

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
