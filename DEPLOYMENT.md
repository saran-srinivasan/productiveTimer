# Production CI/CD Deployment Guide (Oracle Cloud VM + GHCR)

This document describes the automated CI/CD pipeline for **ProductiveTimer**, targeting an Oracle Cloud Infrastructure (OCI) `VM.Standard.E2.1.Micro` instance (1 OCPU, 1 GB RAM, 50 GB storage, AMD64/x86_64, Ubuntu/Debian Linux) running Docker and Docker Compose v2 behind a host reverse proxy.

---

## 1. CI/CD Architecture

### Application Packaging Reality
In this repository, the React/Vite frontend and Node.js/Fastify backend are built in a multi-stage [`Dockerfile`](./Dockerfile) and served from a single container (`productive-timer`) using SQLite persistence:

- **Stage 1 (`node:22-bookworm-slim`)**: Builds the React + TypeScript + Vite SPA into `/app/dist`.
- **Stage 2 (`node:22-bookworm-slim`)**: Builds the TypeScript Fastify backend into `/app/backend/dist` and prunes dev dependencies.
- **Stage 3 (`node:22-bookworm-slim`)**: Runs `node /app/backend/dist/main.js` on port `3001`, serving both `/api/*` endpoints (including `GET /api/health`) and the static SPA (`/app/dist`), with SQLite stored on the host bind mount `./data:/app/data/productive_timer.db` and migrations in `/app/backend/migrations/`.

Because the Oracle VM has only **1 GB RAM**, Docker images are built exclusively on GitHub-hosted `ubuntu-latest` runners (`linux/amd64`), pushed to GitHub Container Registry (GHCR), and pulled on the VM with `docker compose up -d --no-build`.

```text
GitHub Repository (push to main / workflow_dispatch)
       |
       v
GitHub Actions (.github/workflows/deploy.yml)
  |-- test-backend: npm --prefix backend run check, build, test
  |-- test-frontend: tsc -b, vitest run, playwright smoke tests
  |-- build-and-push (needs both test jobs):
  |     Docker Buildx (linux/amd64, GHA layer cache)
  |     Push ghcr.io/saran-srinivasan/productivetimer:<sha> and :latest
       |
       v
GitHub Container Registry (GHCR)
       |
       v
deploy job (SSH + SCP with concurrency lock)
  |-- Sync docker-compose.yml & scripts/*.sh to VM_APP_PATH
  |-- Pass GHCR read-only token via SSH stdin (never in CLI args)
       |
       v
Oracle Cloud VM (scripts/deploy.sh)
  |-- docker login ghcr.io (read-only token)
  |-- docker compose pull app
  |-- Record previous tag -> .deploy/previous_tag
  |-- docker compose up -d --no-build --remove-orphans app
  |-- Wait for container healthcheck + curl http://127.0.0.1:3001/api/health & /
```

---

## 2. Required GitHub Repository Secrets

Configure these secrets in **GitHub Repository -> Settings -> Secrets and variables -> Actions -> New repository secret**:

| Secret | Required | Purpose |
|---|---|---|
| `VM_HOST` | Yes | Public IP address or DNS hostname of the Oracle Cloud VM |
| `VM_USER` | Yes | Dedicated Linux SSH username on the VM (e.g., `deploy` or `ubuntu`) |
| `VM_SSH_KEY` | Yes | Private SSH key matching the public key in `~VM_USER/.ssh/authorized_keys` |
| `VM_APP_PATH` | Yes | Absolute path to the deployment directory on the VM (e.g., `/opt/productive-timer`) |
| `GHCR_USERNAME` | Yes | GitHub username owning or authorized to read the GHCR package |
| `GHCR_READ_TOKEN` | Yes | GitHub Personal Access Token (PAT) with **read-only** `read:packages` scope |
| `VM_SSH_KNOWN_HOSTS` | Optional | Output of `ssh-keyscan -H <VM_HOST>` for strict host key pinning (`StrictHostKeyChecking=yes`). If omitted, `accept-new` is used on ephemeral runners. |

> **Security Notes**
> - Image publishing uses GitHub's built-in `GITHUB_TOKEN` with `packages: write` scoped strictly to the `build-and-push` job.
> - Never commit `.env` files, private keys, or tokens into git.
> - Production `.env` on the VM is never overwritten by CI/CD.

---

## 3. Generate and Configure the SSH Deployment Key

Create a dedicated Ed25519 key pair for GitHub Actions (do not reuse your personal SSH key):

```bash
ssh-keygen -t ed25519 -C "github-actions-deploy-productivetimer" -f ~/.ssh/productivetimer_deploy -N ""
```

1. **Add the public key to the Oracle VM** (for your deployment user, e.g., `deploy` or `ubuntu`):

   ```bash
   # On your local machine, display the public key:
   cat ~/.ssh/productivetimer_deploy.pub
   ```

   On the Oracle VM:

   ```bash
   mkdir -p ~/.ssh && chmod 700 ~/.ssh
   echo "<PASTE_PUBLIC_KEY_HERE>" >> ~/.ssh/authorized_keys
   chmod 600 ~/.ssh/authorized_keys
   ```

2. **Add the private key to GitHub Secrets**:
   - Copy the full contents of `~/.ssh/productivetimer_deploy` (including `-----BEGIN OPENSSH PRIVATE KEY-----` and `-----END OPENSSH PRIVATE KEY-----`) into the `VM_SSH_KEY` secret.
   - Delete `~/.ssh/productivetimer_deploy` from any shared machine once stored in GitHub Secrets.

3. **Harden SSH & deployment user permissions on the Oracle VM**:
   - Ensure password authentication is disabled in `/etc/ssh/sshd_config` (after verifying key login works):
     ```text
     PasswordAuthentication no
     PubkeyAuthentication yes
     PermitRootLogin no
     ```
     Reload SSH: `sudo systemctl reload ssh` (or `sshd`).
   - Add the deployment user to the `docker` group so it can run `docker` and `docker compose` without full passwordless `sudo`:
     ```bash
     sudo usermod -aG docker <VM_USER>
     ```
   - Pin host key (recommended): run `ssh-keyscan -H <VM_HOST>` locally and store the output in `VM_SSH_KNOWN_HOSTS`.

---

## 4. Create a GHCR Read-Only Token

The Oracle VM only needs permission to **pull** images from GHCR (`read:packages`), never write/push.

1. In GitHub, go to **Settings -> Developer settings -> Personal access tokens -> Tokens (classic)** (or Fine-grained tokens if supported for GHCR packages in your account).
2. Click **Generate new token (classic)**.
3. Set a clear note (e.g., `oracle-vm-ghcr-read`) and expiration.
4. Select **only** `read:packages` (do **not** select `write:packages`, `repo`, or `admin:*` unless the repository is private and requires `repo`—note that for public/private GHCR packages associated with a repo, `read:packages` is the minimum package pull scope).
5. Save the token in GitHub Secrets as `GHCR_READ_TOKEN`, and your GitHub username as `GHCR_USERNAME`.

---

## 5. Configure Docker Login on the Oracle VM

During automated CI/CD runs, `scripts/deploy.sh` automatically authenticates using `GHCR_USERNAME` and `GHCR_READ_TOKEN` passed securely via SSH stdin.

For **manual deployments or rollbacks directly on the VM**, you can also sign in once on the VM:

```bash
echo "<YOUR_GHCR_READ_TOKEN>" | docker login ghcr.io -u <GHCR_USERNAME> --password-stdin
```

Docker stores the credential helper entry in `~/.docker/config.json` on the VM.

---

## 6. Prepare the Production Deployment Directory

On the Oracle VM, verify your deployment directory (`VM_APP_PATH`, e.g., `/opt/productive-timer` or `~/productiveTimer`):

```bash
sudo mkdir -p /opt/productive-timer/data /opt/productive-timer/scripts
sudo chown -R <VM_USER>:<VM_USER> /opt/productive-timer
```

Ensure:
1. If you already have a running SQLite database, verify `./data/productive_timer.db` is inside `${VM_APP_PATH}/data/`.
2. If you have a production `.env` file in `${VM_APP_PATH}/.env`, keep it in place—CI/CD only syncs `docker-compose.yml` and `scripts/*.sh` and never overwrites `.env` or `data/`.
3. Ensure Docker Engine and the Docker Compose v2 plugin (`docker compose version`) and `curl` are installed:
   ```bash
   docker --version
   docker compose version
   curl --version
   ```
4. Ensure port `3001` remains bound only to `127.0.0.1` (`127.0.0.1:3001:3001`) behind your host reverse proxy (Nginx/Caddy), and no Docker daemon TCP ports (`2375`/`2376`) are exposed.

---

## 7. Docker Compose Configuration

[`docker-compose.yml`](./docker-compose.yml) runs the single `app` service (`productive-timer`):

- **Image**: `${GHCR_IMAGE:-ghcr.io/saran-srinivasan/productivetimer}:${IMAGE_TAG:-latest}` (no `build:` section—the VM never compiles or builds).
- **Port binding**: `127.0.0.1:3001:3001` (localhost-only, proxied by your host reverse proxy).
- **Volume**: `./data:/app/data` (preserves SQLite database and `data/backups/`).
- **Environment**: Preserves `NODE_ENV=production`, `PORT=3001`, and `DATABASE_URL=sqlite:///app/data/productive_timer.db`.
- **Healthcheck**: Polls `http://127.0.0.1:3001/api/health` every 15s using `curl` inside the container.

Deployment state metadata is stored separately in `${VM_APP_PATH}/.deploy/`:
- `.deploy/current_tag`: Currently deployed commit SHA tag.
- `.deploy/previous_tag`: Previously deployed commit SHA tag (used for rollback).
- `.deploy/release.env`: `GHCR_IMAGE` and `IMAGE_TAG` of the active release (contains no secrets).

---

## 8. Execute the First Deployment

1. Add all required GitHub Secrets from Section 2.
2. Commit and push the CI/CD files (`Dockerfile`, `docker-compose.yml`, `.gitignore`, `.dockerignore`, `scripts/*`, `.github/workflows/*`, `DEPLOYMENT.md`) to `main` (or trigger **Actions -> Deploy to Oracle Cloud VM -> Run workflow**).
3. Watch the workflow run in the GitHub **Actions** tab:
   - `Test Backend (Node / Fastify)` and `Test Frontend (React / Vite)` run in parallel.
   - `Build & Push Docker Image to GHCR` builds `linux/amd64` and pushes `:<commit-sha>` and `:latest`.
   - `Deploy to Oracle Cloud VM` copies `docker-compose.yml` and `scripts/*.sh` to `VM_APP_PATH` and executes `scripts/deploy.sh <commit-sha>`.
4. If the VM previously ran a locally built container named `productive-timer`, `docker compose up -d --no-build --remove-orphans app` cleanly replaces the container using the GHCR image while preserving `./data/productive_timer.db`.

---

## 9. How Automatic Deployments Work

On every push to `main`:
1. GitHub Actions runs Node/Fastify (`tsc`, `vitest`) and React/Vite (`tsc -b`, `vitest`, `playwright`) tests.
2. Only if all tests pass, Docker Buildx builds the `linux/amd64` production image using GitHub Actions layer caching (`type=gha`) and pushes both `:<github.sha>` and `:latest` to `ghcr.io/saran-srinivasan/productivetimer` using `GITHUB_TOKEN`.
3. Only if the build and push succeed, the `deploy` job acquires the `production-vm-deploy` concurrency lock (`cancel-in-progress: false`) so concurrent pushes queue safely instead of racing.
4. The workflow uploads `docker-compose.yml` and `scripts/*.sh` via SCP and invokes `scripts/deploy.sh <github.sha>` over SSH.
5. `scripts/deploy.sh` logs into GHCR, pulls the exact commit SHA image, records the prior tag for rollback, recreates only the `app` container without building, waits for Docker health status `healthy`, and verifies both `http://127.0.0.1:3001/api/health` and `http://127.0.0.1:3001/`.

---

## 10. Monitor Deployment Logs

- **GitHub Actions**: Open **Actions -> Deploy to Oracle Cloud VM** to inspect job logs and the **Summary** tab (`Image`, `Commit`, `Outcome`).
- **On the Oracle VM**:
  ```bash
  cd /opt/productive-timer   # or your VM_APP_PATH
  cat .deploy/current_tag
  docker compose --env-file .deploy/release.env ps
  docker compose logs -f --tail 100 app
  curl -i http://127.0.0.1:3001/api/health
  ```

---

## 11. Troubleshoot Failed Deployments

| Symptom | Likely Cause | Fix |
|---|---|---|
| `Required GitHub secret ... is not configured` | Missing secret in GitHub repo settings | Add all 6 required secrets (`VM_HOST`, `VM_USER`, `VM_SSH_KEY`, `VM_APP_PATH`, `GHCR_USERNAME`, `GHCR_READ_TOKEN`). |
| `Permission denied (publickey)` | Wrong `VM_SSH_KEY`, wrong `VM_USER`, or missing public key in `authorized_keys` | Verify `~/.ssh/authorized_keys` permissions (`600`) and `~/.ssh` (`700`) on VM; re-paste full private key in `VM_SSH_KEY`. |
| `Host key verification failed` | `VM_SSH_KNOWN_HOSTS` is stale or malformed | Re-run `ssh-keyscan -H <VM_HOST>` and update `VM_SSH_KNOWN_HOSTS`. |
| `unauthorized` / `denied` on `docker compose pull` | Expired `GHCR_READ_TOKEN`, wrong `GHCR_USERNAME`, or private GHCR package missing read permission | Ensure `GHCR_READ_TOKEN` has `read:packages` and package visibility/access allows `GHCR_USERNAME`. |
| `Container health check failed` or timeout | App crashed on startup, port `3001` already in use, or SQLite file permissions | Run `docker logs --tail 100 productive-timer` and check ownership of `${VM_APP_PATH}/data/`. |
| Low disk space on VM | Accumulated old Docker image layers over many releases | Manually inspect `docker image ls` and remove only old unused tags (`docker image rm <old-image-id>`), keeping current and previous tags. Never run `docker compose down -v`. |

---

## 12. Roll Back to a Previous Release

Rollbacks restore a prior container image tag **without modifying or deleting `./data/`**.

### Option A: GitHub Actions Manual Rollback (Recommended)
1. Go to **Actions -> Rollback Oracle Cloud VM -> Run workflow**.
2. Leave `image_tag` empty to automatically restore `.deploy/previous_tag`, **or** enter a specific 40-character commit SHA tag.
3. Click **Run workflow** and verify the job summary reports `success`.

### Option B: Direct Rollback on the Oracle VM
SSH into the VM and run:

```bash
cd /opt/productive-timer   # or your VM_APP_PATH
./scripts/rollback.sh      # restores .deploy/previous_tag
```

Or specify an explicit commit SHA tag:

```bash
./scripts/rollback.sh <commit-sha>
```

> **Database Migration Note**: `backend/src/db.ts` runs forward-only SQL migrations on startup and automatically creates a pre-migration SQLite backup in `./data/backups/` before applying DDL changes. If a bad release introduced an incompatible schema change, stop the container (`docker compose stop app`), copy the pre-migration backup from `./data/backups/` back to `./data/productive_timer.db`, and then run `./scripts/rollback.sh`.

---

## 13. Manual Deployment (When GitHub Actions Is Unavailable)

If GitHub Actions is down or unreachable, you can deploy any already-published image tag directly from the Oracle VM:

```bash
cd /opt/productive-timer   # or your VM_APP_PATH
./scripts/deploy.sh <commit-sha-or-latest>
```

If you have not already logged into GHCR on the VM, export credentials first or run `docker login ghcr.io` as shown in Section 5:

```bash
echo "<YOUR_GHCR_READ_TOKEN>" | docker login ghcr.io -u <GHCR_USERNAME> --password-stdin
./scripts/deploy.sh latest
```

This pulls the image from GHCR, updates `.deploy/` state, restarts `app` with `--no-build`, preserves `./data/`, and runs the health checks.
