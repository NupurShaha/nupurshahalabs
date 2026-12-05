#!/usr/bin/env bash
# Generate the database passwords and seal them for the data and gateway namespaces:
#
#   scripts/seal-data-secrets.sh <sealed-secrets-cert.pem>
#
# Writes deploy/apps/data/sealedsecret.yaml (Postgres init and the PgBouncer user list) and
# deploy/apps/gateway/sealedsecret.yaml (the gateway's connection URLs). Passwords are random,
# are never printed or written to disk in plain text, and only the cluster can decrypt the output.
#
# Postgres reads the passwords only when its volume is first initialised. To rotate them later,
# change the roles in the database too (docs/runbooks/live-data.md).
set -euo pipefail

cert="${1:?usage: $0 <sealed-secrets-cert.pem>}"
root="$(git rev-parse --show-toplevel)"
command -v kubeseal >/dev/null || { echo "kubeseal is not installed" >&2; exit 1; }

gen() { openssl rand -hex 24; }
super="$(gen)"; app="$(gen)"; stats="$(gen)"

seal() { kubeseal --cert "$cert" --format yaml; }

{
  kubectl create secret generic postgres-credentials -n data \
    --from-literal=POSTGRES_PASSWORD="$super" \
    --from-literal=APP_PASSWORD="$app" \
    --from-literal=STATS_PASSWORD="$stats" \
    --dry-run=client -o yaml | seal
  echo "---"
  printf '"site_app" "%s"\n"site_stats" "%s"\n' "$app" "$stats" \
    | kubectl create secret generic pgbouncer-userlist -n data --from-file=userlist.txt=/dev/stdin \
        --dry-run=client -o yaml | seal
} > "$root/deploy/apps/data/sealedsecret.yaml"

host="pgbouncer.data.svc.cluster.local:6432"
kubectl create secret generic gateway-db -n gateway \
  --from-literal=DATABASE_URL="postgres://site_app:${app}@${host}/site?sslmode=disable" \
  --from-literal=STATS_DATABASE_URL="postgres://site_stats:${stats}@${host}/site?sslmode=disable" \
  --from-literal=PGBOUNCER_ADMIN_URL="postgres://site_stats:${stats}@${host}/pgbouncer?sslmode=disable" \
  --dry-run=client -o yaml | seal > "$root/deploy/apps/gateway/sealedsecret.yaml"

unset super app stats
echo "Sealed deploy/apps/data/sealedsecret.yaml and deploy/apps/gateway/sealedsecret.yaml"
