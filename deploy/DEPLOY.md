# Deploying Hearth to `aether.uplink.fi` (`https://hearth.uplink.fi`)

Hearth runs as a native **systemd** service (`hearth.service`) under a dedicated `hearth` system user in `/opt/hearth`, listening on `127.0.0.1:3100` using Node 24, backed by the server's existing **PostgreSQL 16** cluster, proxied via **Nginx + Certbot**, and deployed automatically via **GitHub Actions** on pushes to `main`.

---

## 1. One-Time Server Setup (on `aether.uplink.fi`)

SSH into the server:
```bash
ssh aether.uplink.fi
```

### A. Create the Dedicated `hearth` System User & Directories
```bash
sudo useradd --system --home /opt/hearth --shell /usr/sbin/nologin hearth
sudo usermod -aG hearth niklas

sudo mkdir -p /opt/hearth/app /opt/hearth/backups
sudo chown root:hearth /opt/hearth
sudo chmod 750 /opt/hearth

# niklas owns /opt/hearth/app so GitHub Actions rsync works without root; hearth reads/executes it
sudo chown niklas:hearth /opt/hearth/app
sudo chmod 755 /opt/hearth/app

sudo chown hearth:hearth /opt/hearth/backups
sudo chmod 770 /opt/hearth/backups
```
*(Note: after `usermod -aG hearth niklas`, start a fresh SSH session so `niklas` picks up the `hearth` group.)*

### B. Create the PostgreSQL Database & Role (if not already done)
```bash
sudo -u postgres psql <<'SQL'
CREATE USER hearth WITH PASSWORD 'REPLACE_WITH_STRONG_DB_PASSWORD';
CREATE DATABASE hearth OWNER hearth;
SQL
```

### C. Create `/opt/hearth/.env`
Generate a `BETTER_AUTH_SECRET` (`openssl rand -base64 32`) and create `/opt/hearth/.env` readable only by `root` and the `hearth` group:
```bash
sudo tee /opt/hearth/.env > /dev/null <<'EOF'
DATABASE_URL=postgresql://hearth:REPLACE_WITH_STRONG_DB_PASSWORD@127.0.0.1:5432/hearth
BETTER_AUTH_SECRET=REPLACE_WITH_OPENSSL_RAND_BASE64_32
BETTER_AUTH_URL=https://hearth.uplink.fi
NEXT_PUBLIC_APP_URL=https://hearth.uplink.fi
EOF
sudo chown root:hearth /opt/hearth/.env
sudo chmod 640 /opt/hearth/.env
```

### D. Install the systemd Service & Deploy Sudoers Rule
Copy `deploy/hearth.service` to `/etc/systemd/system/hearth.service`, then enable it:
```bash
sudo systemctl daemon-reload
sudo systemctl enable hearth.service
```

Allow `niklas` to restart `hearth.service` non-interactively during GitHub Actions deploys:
```bash
echo "niklas ALL=(ALL) NOPASSWD: /bin/systemctl restart hearth.service, /bin/systemctl status hearth.service" | sudo tee /etc/sudoers.d/hearth-deploy
sudo chmod 440 /etc/sudoers.d/hearth-deploy
```

### E. Configure Nginx & HTTPS (Certbot)
Copy `deploy/nginx-hearth.conf` to `/etc/nginx/sites-available/hearth`, enable it, and issue a Let's Encrypt certificate:
```bash
sudo ln -sf /etc/nginx/sites-available/hearth /etc/nginx/sites-enabled/hearth
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d hearth.uplink.fi
```

### F. Optional: Daily Database Backups
Copy `deploy/backup-db.sh` to `/opt/hearth/backup-db.sh`:
```bash
sudo chown root:hearth /opt/hearth/backup-db.sh
sudo chmod 750 /opt/hearth/backup-db.sh
```
Add a daily cron entry (e.g. in `/etc/cron.d/hearth-backup`):
```cron
0 3 * * * hearth /opt/hearth/backup-db.sh >> /opt/hearth/backups/backup.log 2>&1
```

---

## 2. GitHub Actions Setup

### A. Create a Dedicated SSH Deploy Key
On your local machine (or server):
```bash
ssh-keygen -t ed25519 -C "github-actions-hearth" -f ~/.ssh/hearth_deploy_key -N ""
```
Add the **public** key (`hearth_deploy_key.pub`) to `/home/niklas/.ssh/authorized_keys` on `aether.uplink.fi`.

### B. Add GitHub Repository Secrets
In your GitHub repository → **Settings → Secrets and variables → Actions**, add:

| Secret            | Value                                  |
| ----------------- | -------------------------------------- |
| `SSH_HOST`        | `aether.uplink.fi`                     |
| `SSH_USER`        | `niklas`                               |
| `SSH_PRIVATE_KEY` | Contents of `~/.ssh/hearth_deploy_key` |

### C. Deploy
Push to `main` (or trigger **Deploy Hearth** manually from the Actions tab). The workflow will:
1. Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, and `pnpm build:migrator`.
2. `rsync` the standalone server, static assets, `public/`, `drizzle/` migrations, and `migrate.cjs` to `/opt/hearth/app`.
3. Run `node /opt/hearth/app/migrate.cjs` against PostgreSQL 16.
4. Restart `hearth.service` and verify `http://127.0.0.1:3100/api/health`.

---

## Useful Operations Commands
```bash
# View live logs
journalctl -u hearth.service -f

# Check service status
sudo systemctl status hearth.service

# Verify health endpoint
curl -i https://hearth.uplink.fi/api/health
```
