# Cloudflare Tunnel

The tunnel is remotely managed: its public hostnames live in the Cloudflare dashboard
(Zero Trust, Networks, Tunnels). The cluster runs only the connector (`deploy/apps/tunnel`).

## Public hostname

In the tunnel's routes, each hostname points to the site Service, with one more route above it
for the API (docs/runbooks/live-data.md):

- Path `^/api/`: service type `HTTP`, URL `gateway.gateway.svc.cluster.local:80`
- Everything else: service type `HTTP`, URL `web.site.svc.cluster.local:80`

## Seal or rotate the token

The token is a SealedSecret, which only the cluster's sealed-secrets controller can decrypt, so
it is safe in Git. Needs `kubeseal` and the controller's public certificate.

Fetch the controller's public certificate (it can only encrypt), then run the script. It reads
the token without echoing it and writes `deploy/apps/tunnel/sealedsecret.yaml`. You can paste
the whole `cloudflared ... --token ...` command from the dashboard.

```bash
kubectl get --raw /api/v1/namespaces/kube-system/services/http:sealed-secrets:8080/proxy/v1/cert.pem > /tmp/sealed-secrets.pem
scripts/seal-tunnel-token.sh /tmp/sealed-secrets.pem
```

Commit the file. To rotate, refresh the token in the dashboard and repeat. cloudflared reads the
token at start, so restart it after the new secret syncs:

```bash
kubectl -n tunnel rollout restart deploy/cloudflared
```

## Health

```bash
kubectl -n tunnel get pods
kubectl -n tunnel logs deploy/cloudflared | grep -i registered
```

The dashboard shows the tunnel as Healthy with two connectors.
