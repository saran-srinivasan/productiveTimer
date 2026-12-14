#!/usr/bin/env bash
set -Eeuo pipefail

# Roll back the ProductiveTimer application container to the previous deployed image tag
# (or an explicitly specified tag) without modifying SQLite data in ./data.
# Usage:
#   ./scripts/rollback.sh
#   ./scripts/rollback.sh <git-sha>

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=scripts/lib.sh
source "${SCRIPT_DIR}/lib.sh"

TARGET_TAG="${1:-${ROLLBACK_TAG:-}}"

if [[ -z "${TARGET_TAG}" ]]; then
  [[ -f "${PREVIOUS_TAG_FILE}" ]] || fail "No previous deployment tag recorded at ${PREVIOUS_TAG_FILE}. Provide a tag explicitly: ./scripts/rollback.sh <tag>"
  TARGET_TAG="$(tr -d '[:space:]' < "${PREVIOUS_TAG_FILE}")"
fi

[[ -n "${TARGET_TAG}" ]] || fail "Rollback tag is empty."

log "Starting rollback in ${APP_DIR} to tag '${TARGET_TAG}'..."
deploy_release_tag "${TARGET_TAG}"
