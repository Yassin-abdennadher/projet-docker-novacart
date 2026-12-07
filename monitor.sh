#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"
INTERVAL="${INTERVAL:-5}"

command -v docker >/dev/null 2>&1 || { echo "Erreur : Docker est requis." >&2; exit 1; }

echo "Supervision NovaCart — actualisation toutes les ${INTERVAL}s (Ctrl+C pour quitter)."
while true; do
  clear
  date '+%Y-%m-%d %H:%M:%S'
  docker compose ps
  sleep "$INTERVAL"
done
