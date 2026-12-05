#!/usr/bin/env bash
# Seal the Cloudflare Turnstile secret key into deploy/apps/gateway/turnstile-sealedsecret.yaml:
#
#   scripts/seal-turnstile-secret.sh <sealed-secrets-cert.pem>
#
# Paste the secret key from the Turnstile widget page. Input is not echoed and the key is never
# written to disk in plain text. The site key is public: it goes in apps/web/src/site.config.ts.
set -euo pipefail

cert="${1:?usage: $0 <sealed-secrets-cert.pem>}"
root="$(git rev-parse --show-toplevel)"
out="$root/deploy/apps/gateway/turnstile-sealedsecret.yaml"
command -v kubeseal >/dev/null || { echo "kubeseal is not installed" >&2; exit 1; }

printf 'Paste the Turnstile secret key, then press Enter: '
IFS= read -rs key
echo
[[ "$key" =~ ^0x[A-Za-z0-9_-]{20,}$ ]] || { echo "That does not look like a Turnstile secret key." >&2; exit 1; }

printf '%s' "$key" \
  | kubectl create secret generic turnstile -n gateway --from-file=secret=/dev/stdin \
      --dry-run=client -o yaml \
  | kubeseal --cert "$cert" --format yaml > "$out"
unset key

echo "Sealed into ${out#"$root/"}. Add turnstile-sealedsecret.yaml to deploy/apps/gateway/kustomization.yaml."
