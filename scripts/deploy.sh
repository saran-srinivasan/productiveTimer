#!/usr/bin/env bash
set -Eeuo pipefail

# Deploy a specific GHCR image tag to the Oracle Cloud VM without rebuilding locally.
# Usage:
#   IMAGE_TAG=<git-sha> ./scripts/deploy.sh
#   ./scripts/deploy.sh <git-sha>

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=scripts/lib.sh
source "${SCRIPT_DIR}/lib.sh"

TARGET_TAG="${1:-${IMAGE_TAG:-latest}}"

log "Starting deployment in ${APP_DIR} for tag '${TARGET_TAG}'..."
deploy_release_tag "${TARGET_TAG}"
