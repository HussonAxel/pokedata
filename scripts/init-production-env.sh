#!/usr/bin/env bash
# Initialise le fichier .env de production sans afficher ni journaliser les secrets.
#
#   ./scripts/init-production-env.sh
#
# Le script refuse de remplacer un fichier existant. Pour un dépôt déjà cloné,
# renseigner le fichier existant puis lancer check-production-env.sh.

set -euo pipefail
umask 077

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
project_root="$(cd -- "${script_dir}/.." && pwd)"
env_file="${1:-${project_root}/.env}"

if [[ "${env_file}" != /* ]]; then
  env_file="${project_root}/${env_file}"
fi

if [[ -e "${env_file}" ]]; then
  echo "Refus de remplacer le fichier existant : ${env_file}" >&2
  echo "Renseigne-le manuellement puis lance scripts/check-production-env.sh." >&2
  exit 1
fi

if ! command -v openssl >/dev/null 2>&1; then
  echo "openssl est requis pour générer les secrets." >&2
  exit 1
fi

read -r -p "Domaine public (ex. pokedata.example.fr, sans https://) : " app_domain
if [[ ! "${app_domain}" =~ ^[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$ ]]; then
  echo "Domaine invalide : attendu un nom DNS sans protocole ni slash." >&2
  exit 1
fi

read -r -s -p "Jeton Cloudflare Tunnel (saisie masquée) : " tunnel_token
printf '\n'
if [[ -z "${tunnel_token}" || "${tunnel_token}" =~ [[:space:]] ]]; then
  echo "Le jeton Cloudflare est obligatoire et ne doit pas contenir d'espace." >&2
  exit 1
fi

tmp_file="$(mktemp "${env_file}.tmp.XXXXXX")"
cleanup() {
  rm -f -- "${tmp_file}"
}
trap cleanup EXIT

{
  printf '%s\n' '# Production — ne pas versionner ce fichier.'
  printf 'APP_DOMAIN=%s\n' "${app_domain}"
  printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 32)"
  printf 'BETTER_AUTH_SECRET=%s\n' "$(openssl rand -hex 32)"
  printf 'TUNNEL_TOKEN=%s\n' "${tunnel_token}"
} > "${tmp_file}"

chmod 600 "${tmp_file}"
mv -- "${tmp_file}" "${env_file}"
trap - EXIT

echo "Fichier de production créé avec les permissions 600 : ${env_file}"
echo "Lance maintenant : scripts/check-production-env.sh"
