#!/usr/bin/env bash
set -Eeuo pipefail

# Shared deployment helpers for ProductiveTimer on the Oracle Cloud VM.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="${VM_APP_PATH:-$(cd "${SCRIPT_DIR}/.." && pwd)}"

DEPLOY_STATE_DIR="${APP_DIR}/.deploy"
CURRENT_TAG_FILE="${DEPLOY_STATE_DIR}/current_tag"
PREVIOUS_TAG_FILE="${DEPLOY_STATE_DIR}/previous_tag"
RELEASE_ENV_FILE="${DEPLOY_STATE_DIR}/release.env"

DEFAULT_GHCR_IMAGE="ghcr.io/saran-srinivasan/productivetimer"
CONTAINER_NAME="productive-timer"
APP_HEALTH_URL="http://127.0.0.1:3001/api/health"
APP_FRONTEND_URL="http://127.0.0.1:3001/"
HEALTH_TIMEOUT_SECONDS="${HEALTH_TIMEOUT_SECONDS:-90}"

log() {
  printf '[%s] %s\n' "$(date -u +'%Y-%m-%dT%H:%M:%SZ')" "$*"
}

fail() {
  printf '[%s] ERROR: %s\n' "$(date -u +'%Y-%m-%dT%H:%M:%SZ')" "$*" >&2
  exit 1
}

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || fail "Required command not found: $1"
}

validate_tag() {
  local tag="$1"
  [[ -n "${tag}" ]] || fail "Image tag must not be empty."
  [[ "${tag}" =~ ^[A-Za-z0-9._-]+$ ]] || fail "Invalid image tag format: ${tag}"
}

ensure_compose_prereqs() {
  require_cmd docker
  require_cmd curl
  docker compose version >/dev/null 2>&1 || fail "Docker Compose v2 plugin ('docker compose') is required."
  [[ -f "${APP_DIR}/docker-compose.yml" ]] || fail "Missing ${APP_DIR}/docker-compose.yml"
}

ghcr_login() {
  local username="${GHCR_USERNAME:-}"
  local token="${GHCR_READ_TOKEN:-}"

  if [[ -n "${username}" && -n "${token}" ]]; then
    log "Authenticating with GHCR as ${username}..."
    printf '%s\n' "${token}" | docker login ghcr.io -u "${username}" --password-stdin >/dev/null
    log "GHCR authentication succeeded."
  else
    log "GHCR_USERNAME/GHCR_READ_TOKEN not provided; using existing Docker registry credentials on VM."
  fi
}

wait_for_health() {
  local elapsed=0
  local interval=3
  local status=""

  log "Waiting up to ${HEALTH_TIMEOUT_SECONDS}s for container '${CONTAINER_NAME}' to become healthy..."

  while (( elapsed < HEALTH_TIMEOUT_SECONDS )); do
    status="$(docker inspect --format='{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "${CONTAINER_NAME}" 2>/dev/null || echo "missing")"

    case "${status}" in
      healthy)
        log "Container '${CONTAINER_NAME}' reported healthy."
        break
        ;;
      unhealthy|exited|dead)
        log "Container '${CONTAINER_NAME}' entered '${status}' state. Recent logs:"
        docker logs --tail 50 "${CONTAINER_NAME}" || true
        fail "Container health check failed (state: ${status})."
        ;;
      *)
        sleep "${interval}"
        elapsed=$((elapsed + interval))
        ;;
    esac
  done

  if [[ "${status}" != "healthy" ]]; then
    log "Timed out waiting for container '${CONTAINER_NAME}' (last state: ${status}). Recent logs:"
    docker logs --tail 50 "${CONTAINER_NAME}" || true
    fail "Timed out waiting for healthy container."
  fi

  log "Verifying backend health endpoint (${APP_HEALTH_URL})..."
  local health_body
  health_body="$(curl -fsS --max-time 5 "${APP_HEALTH_URL}")" || fail "Backend health endpoint check failed."
  [[ "${health_body}" == *'"ok"'* ]] || fail "Unexpected health endpoint response: ${health_body}"

  log "Verifying frontend SPA endpoint (${APP_FRONTEND_URL})..."
  curl -fsS --max-time 5 -o /dev/null "${APP_FRONTEND_URL}" || fail "Frontend endpoint check failed."

  log "Backend and frontend health checks passed."
}

deploy_release_tag() {
  local target_tag="$1"
  validate_tag "${target_tag}"
  ensure_compose_prereqs

  cd "${APP_DIR}"
  mkdir -p "${APP_DIR}/data" "${DEPLOY_STATE_DIR}"

  local image_repo="${GHCR_IMAGE:-${DEFAULT_GHCR_IMAGE}}"
  # GHCR requires lowercase repository names
  image_repo="$(printf '%s' "${image_repo}" | tr '[:upper:]' '[:lower:]')"

  export GHCR_IMAGE="${image_repo}"
  export IMAGE_TAG="${target_tag}"

  local previous_recorded=""
  if [[ -f "${CURRENT_TAG_FILE}" ]]; then
    previous_recorded="$(tr -d '[:space:]' < "${CURRENT_TAG_FILE}")"
  fi

  ghcr_login

  log "Pulling image ${GHCR_IMAGE}:${IMAGE_TAG}..."
  docker compose pull app

  if [[ -n "${previous_recorded}" && "${previous_recorded}" != "${target_tag}" ]]; then
    printf '%s\n' "${previous_recorded}" > "${PREVIOUS_TAG_FILE}"
    log "Recorded previous tag '${previous_recorded}' for rollback."
  fi

  printf '%s\n' "${target_tag}" > "${CURRENT_TAG_FILE}"
  {
    printf 'GHCR_IMAGE=%s\n' "${GHCR_IMAGE}"
    printf 'IMAGE_TAG=%s\n' "${IMAGE_TAG}"
  } > "${RELEASE_ENV_FILE}"

  log "Starting service 'app' with image ${GHCR_IMAGE}:${IMAGE_TAG} (no local build, SQLite volume preserved)..."
  docker compose up -d --no-build --remove-orphans app

  wait_for_health

  log "Deployment complete. Current service status:"
  docker compose ps
}
