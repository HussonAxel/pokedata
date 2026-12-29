#!/usr/bin/env bash
# Vérifie le fichier .env de production sans afficher ses valeurs.

set -euo pipefail

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
project_root="$(cd -- "${script_dir}/.." && pwd)"
env_file="${1:-${project_root}/.env}"

if [[ "${env_file}" != /* ]]; then
  env_file="${project_root}/${env_file}"
fi

if [[ ! -f "${env_file}" ]]; then
  echo "Fichier absent : ${env_file}" >&2
  echo "Lance scripts/init-production-env.sh pour le créer." >&2
  exit 1
fi

file_mode="$(stat -c '%a' "${env_file}")"
if (( 0${file_mode} & 077 )); then
  echo "Permissions trop larges pour ${env_file} (actuelles : ${file_mode}, attendu : 600)." >&2
  echo "Corrige avec : chmod 600 ${env_file}" >&2
  exit 1
fi

read_env() {
  local key="$1"
  awk -F= -v key="${key}" '
    $0 !~ /^[[:space:]]*#/ && $1 == key {
      value = substr($0, index($0, "=") + 1)
      sub(/^[[:space:]]+/, "", value)
      sub(/[[:space:]]+$/, "", value)
      if (value ~ /^".*"$/ || value ~ /^'\''.*'\''$/) {
        value = substr(value, 2, length(value) - 2)
      }
      print value
      exit
    }
  ' "${env_file}"
}

app_domain="$(read_env APP_DOMAIN)"
postgres_password="$(read_env POSTGRES_PASSWORD)"
auth_secret="$(read_env BETTER_AUTH_SECRET)"
tunnel_token="$(read_env TUNNEL_TOKEN)"

if [[ ! "${app_domain}" =~ ^[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$ ]]; then
  echo "APP_DOMAIN absent ou invalide (nom DNS sans protocole ni slash)." >&2
  exit 1
fi

if (( ${#postgres_password} < 32 )); then
  echo "POSTGRES_PASSWORD absent ou trop court (32 caractères minimum)." >&2
  exit 1
fi

if (( ${#auth_secret} < 32 )); then
  echo "BETTER_AUTH_SECRET absent ou trop court (32 caractères minimum)." >&2
  exit 1
fi

if [[ -z "${tunnel_token}" || "${tunnel_token}" =~ [[:space:]] ]]; then
  echo "TUNNEL_TOKEN absent ou invalide." >&2
  exit 1
fi

if ! docker compose \
  --project-directory "${project_root}" \
  --env-file "${env_file}" \
  -f "${project_root}/docker-compose.prod.yml" \
  config --quiet; then
  echo "La configuration Docker Compose de production est invalide." >&2
  exit 1
fi

echo "Configuration production valide (valeurs secrètes non affichées)."
