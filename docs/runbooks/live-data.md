# Live data: gateway, database and sandbox

The console's data comes from the gateway (`apps/gateway`, `deploy/apps/gateway`), which reads the
cluster, Postgres (`deploy/apps/data`) and GitHub. Decisions: ADR 0004 and 0005.

## Cloudflare setup (once, in the dashboard)

Do these in order. Nothing here costs money on the Free plan.

1. **Tunnel route for the API.** Networking, Tunnels, `nupurshahalabs-k3s`, Routes, Add route,
   Published application:
   - No subdomain (the apex), domain `nupurshahalabs.work`, path `^/api/`
   - Service `HTTP`, URL `gateway.gateway.svc.cluster.local:80`
   - Move it **above** the existing route for the same hostname: the first match wins.
2. **Cache rule.** Caching, Cache Rules, Create rule, name `api-live-10s`:
   - When: hostname equals `nupurshahalabs.work` and URI path starts with `/api/live/`
     and request method equals `GET`
   - Then: Eligible for cache; Edge TTL "Use cache-control header if present"; Browser TTL
     "Respect origin". The gateway sends `s-maxage=10`, so the edge keeps each answer 10 seconds.
   - Cache key: ignore the query string, so made-up query strings cannot bypass the cache.
3. **Rate limiting rule.** Security, WAF, Rate limiting rules, Create rule, name `api-limit`:
   - When: URI path starts with `/api/`
   - Same characteristics: IP. Period: 10 seconds. Requests: 60.
   - Action: Block, for 10 seconds. (The Free plan allows one rule with a 10 second period.)
4. **Turnstile widget.** Turnstile, Add widget, name `nupurshahalabs chaos`, hostname
   `nupurshahalabs.work`, mode Managed. It must match `SITE_HOSTNAME` in
   `deploy/apps/gateway/config.yaml`, which the gateway checks on every chaos request.
   - Put the **site key** (public) in `apps/web/src/site.config.ts`, `features.turnstileSiteKey`.
   - Seal the **secret key** without it touching disk or chat:

     ```bash
     kubectl get --raw /api/v1/namespaces/kube-system/services/http:sealed-secrets:8080/proxy/v1/cert.pem > /tmp/sealed-secrets.pem
     scripts/seal-turnstile-secret.sh /tmp/sealed-secrets.pem
     ```

     Add `turnstile-sealedsecret.yaml` to `deploy/apps/gateway/kustomization.yaml`, commit both
     changes, and restart the gateway once Argo CD has synced (it reads the secret at start).
   - Until both are in place the chaos button stays off; everything else is live.

## GHCR packages

The first `main` runs of `gateway.yml` and `pgbouncer.yml` create the packages
`nupurshahalabs-gateway`, `nupurshahalabs-sandbox` and `nupurshahalabs-pgbouncer`. New packages
are private. Make each one public (Package settings, Danger zone, Change visibility): the cluster
pulls without credentials, and the gateway reads SBOMs anonymously.

## Health

```bash
kubectl -n gateway get pods
kubectl -n gateway logs deploy/gateway | grep -v '"level":"INFO"' | tail
kubectl -n data get pods,pvc
curl -s https://nupurshahalabs.work/api/live/health
```

Metrics (port 9090, scraped by Prometheus through the pod annotations):
`gateway_cache_results_total{result="miss"}` counts upstream refreshes per endpoint,
`gateway_upstream_calls_total` calls per source, `gateway_leader` which replica leads.

## Rotate the database passwords

Postgres reads `POSTGRES_PASSWORD`, `APP_PASSWORD` and `STATS_PASSWORD` only when its volume is
first initialised. To rotate:

1. `scripts/seal-data-secrets.sh /tmp/sealed-secrets.pem`, commit, let Argo CD sync.
2. Set the new passwords on the roles (they are in the new Secret, which only the cluster can
   read):

   ```bash
   kubectl -n data exec postgres-0 -- sh -c 'psql -U postgres -d site -v a="$APP_PASSWORD" -v s="$STATS_PASSWORD" -c "ALTER ROLE site_app PASSWORD :'"'"'a'"'"'" -c "ALTER ROLE site_stats PASSWORD :'"'"'s'"'"'"'
   ```

   The container's environment still holds the old values until it restarts, so restart
   Postgres first (`kubectl -n data delete pod postgres-0`), then run the command.
3. Restart PgBouncer and the gateway: `kubectl -n data rollout restart deploy/pgbouncer` and
   `kubectl -n gateway rollout restart deploy/gateway`.

## Reset the chaos lock

The lock clears itself after 10 minutes. To clear it at once:

```bash
kubectl -n data exec postgres-0 -- psql -U postgres -d site -c "UPDATE chaos_lock SET next_allowed = now()"
```

## Integration test

`apps/gateway/internal/store/integration_test.go` runs against Postgres and PgBouncer started
from the files in `deploy/apps/data`. See the comment at its top.
