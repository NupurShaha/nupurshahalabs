#!/usr/bin/env bash
# Seal the Cloudflare Tunnel token into deploy/apps/tunnel/sealedsecret.yaml.
#
#   scripts/seal-tunnel-token.sh <sealed-secrets-cert.pem>
#
# Paste either the token or the whole "cloudflared ... --token <token>" command the dashboard
# shows. Input is not echoed, and the plain token is never written to disk or shell history.
# Only the cluster's sealed-secrets controller can decrypt the output, so it is safe to commit.
set -euo pipefail

cert="${1:?usage: $0 <sealed-secrets-cert.pem>}"
out="$(git rev-parse --show-toplevel)/deploy/apps/tunnel/sealedsecret.yaml"
command -v kubeseal >/dev/null || { echo "kubeseal is not installed" >&2; exit 1; }

printf 'Paste the tunnel token (or the full command), then press Enter: '
IFS= read -rs input
echo
token="${input##*--token }"
token="${token%% *}"
unset input

# A tunnel token is base64 JSON with the account tag (a), tunnel ID (t) and secret (s).
tunnel_id="$(printf '%s' "$token" | base64 -d 2>/dev/null \
  | python3 -c 'import json,sys; d=json.load(sys.stdin); assert {"a","t","s"} <= d.keys(); print(d["t"])' 2>/dev/null)" \
  || { echo "That does not look like a tunnel token." >&2; exit 1; }

printf '%s' "$token" \
  | kubectl create secret generic cloudflared-token -n tunnel --from-file=token=/dev/stdin \
      --dry-run=client -o yaml \
  | kubeseal --cert "$cert" --format yaml > "$out"
unset token

echo "Sealed the token for tunnel $tunnel_id into ${out#"$(git rev-parse --show-toplevel)/"}"
