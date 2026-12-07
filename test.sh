#!/usr/bin/env bash
set -Eeuo pipefail

# Smoke test for the local Compose stack, including PostgreSQL volume persistence.
# Run from anywhere inside the repository after creating .env.
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

BASE_URL="${BASE_URL:-http://localhost}"
WAIT_SECONDS="${WAIT_SECONDS:-90}"
ITEM_NAME="persistance-test-$(date +%s)-$$"

command -v docker >/dev/null 2>&1 || { echo "Erreur : Docker est requis." >&2; exit 1; }
command -v curl >/dev/null 2>&1 || { echo "Erreur : curl est requis." >&2; exit 1; }

fail() { echo "ÉCHEC : $*" >&2; exit 1; }
cleanup() { docker compose down >/dev/null; }
trap cleanup EXIT

echo "==> Démarrage de la pile Compose"
docker compose up -d --build

echo "==> Attente de l'API ($BASE_URL/health)"
ready=0
for ((i = 1; i <= WAIT_SECONDS; i++)); do
  if curl --silent --show-error --fail "$BASE_URL/health" >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 1
done
(( ready == 1 )) || fail "API indisponible après ${WAIT_SECONDS}s. Consultez : docker compose logs"

health="$(curl --silent --show-error --fail "$BASE_URL/health")"
echo "$health"
[[ "$health" == *'"status":"ok"'* ]] || fail "PostgreSQL ou Redis n'est pas sain."

echo "==> Vérification lecture et cache des articles"
first_items="$(curl --silent --show-error --fail "$BASE_URL/items")"
second_items="$(curl --silent --show-error --fail "$BASE_URL/items")"
[[ "$first_items" == *'"items":['* ]] || fail "Réponse inattendue de GET /items."
[[ "$second_items" == *'"source":"cache"'* ]] || fail "La seconde lecture n'a pas utilisé Redis."

echo "==> Création d'un article de test"
status="$(curl --silent --show-error -o /dev/null -w '%{http_code}' \
  -H 'Content-Type: application/json' -d "{\"name\":\"$ITEM_NAME\"}" \
  "$BASE_URL/items")"
[[ "$status" == "201" ]] || fail "POST /items a répondu HTTP $status (attendu : 201)."

echo "==> Suppression des conteneurs (le volume nommé est conservé)"
docker compose down

echo "==> Recréation de toute la pile"
docker compose up -d
ready=0
for ((i = 1; i <= WAIT_SECONDS; i++)); do
  if curl --silent --show-error --fail "$BASE_URL/health" >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 1
done
(( ready == 1 )) || fail "L'API n'est pas redevenue saine après la recréation de la pile."

after_restart="$(curl --silent --show-error --fail "$BASE_URL/items")"
[[ "$after_restart" == *"$ITEM_NAME"* ]] || fail "L'article de test a disparu après la recréation de la pile."

echo "==> Vérification du compteur Redis"
visits="$(curl --silent --show-error --fail "$BASE_URL/visits")"
[[ "$visits" == *'"visits":'* ]] || fail "Réponse inattendue de GET /visits."

docker compose down
trap - EXIT

echo "SUCCÈS : API, cache Redis, compteur et persistance PostgreSQL vérifiés."
echo "La pile a été arrêtée ; le volume PostgreSQL est conservé."
echo "Article de preuve conservé en base : $ITEM_NAME"
