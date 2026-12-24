#!/usr/bin/env bash
# Installed on the server next to deploy-production.sh and run monthly by
# systemd: reloads the catalogue (PokéAPI) and the competitive statistics
# (Smogon) in the running production, with the code of the deployed release.
set -euo pipefail
umask 077

state="${POKEDATA_DEPLOY_DIR:-${HOME}/.local/share/pokedata-deploy}"
exec 9>"$state/deploy.lock"
# Same lock as the deployment: wait for it to finish, and hold off the next one.
flock -w 3600 9 || { echo 'A deployment is still running' >&2; exit 1; }

sha="$(cat "$state/deployed-sha")"
[[ "$sha" =~ ^[0-9a-f]{40}$ ]] || { echo 'Invalid deployed SHA' >&2; exit 1; }
[[ -s "$state/production.env" ]] || { echo 'Missing production.env' >&2; exit 1; }
compose=(docker compose --project-name pokedata --env-file "$state/production.env"
  -f "$state/releases/$sha/docker-compose.prod.yml")

mkdir -p "$state/backups"
backup="$state/backups/$(date -u +%Y%m%dT%H%M%SZ)-refresh.sql.gz"
"${compose[@]}" exec -T postgres pg_dump -U postgres --clean --if-exists pokedata | gzip > "$backup.tmp"
mv "$backup.tmp" "$backup"

# Each import replaces its tables in one transaction: a failure keeps the data
# already online. The two sources are independent, so one never blocks the other.
failed=0
ingest() {
  echo "Refreshing: $1"
  "${compose[@]}" run --rm --no-deps -T --workdir /app web sh -c "$2" ||
    { echo "Refresh failed, previous data kept: $1" >&2; failed=1; }
}
ingest catalogue 'pnpm ingest:fetch && pnpm ingest:stage && pnpm ingest:transform'
# After the catalogue: Smogon names are matched against its varieties.
ingest strategy 'pnpm ingest:strategy'

# The server keeps part of the catalogue in memory: restart it, then check that
# a page of each source renders with its data.
"${compose[@]}" restart web
page() {
  local body
  body="$(curl --fail --location --silent --max-time 20 "http://127.0.0.1:3001$1" | tr -d '\0')" || return 1
  grep -aqF -- "$2" <<<"$body"
}
ready=0
for _ in $(seq "${POKEDATA_SMOKE_ATTEMPTS:-30}"); do
  if page /pokedex/pikachu Pikachu && page /strategie/formats/gen9ou/usages Smogon; then
    ready=1
    break
  fi
  sleep 2
done
if [[ "$ready" != 1 ]]; then
  echo "The site does not render the refreshed data. Backup: $backup" >&2
  exit 1
fi
[[ "$failed" == 0 ]] || exit 1

# Keep one year of monthly backups; deployment backups are not touched.
find "$state/backups" -name '*-refresh.sql.gz' -mtime +366 -delete
echo "Data refreshed and healthy: $sha"
