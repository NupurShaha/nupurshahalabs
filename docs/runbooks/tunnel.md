# Cloudflare Tunnel

The tunnel is remotely managed: its public hostnames live in the Cloudflare dashboard
(Zero Trust, Networks, Tunnels). The cluster runs only the connector (`deploy/apps/tunnel`).

## Public hostname

In the tunnel's Public Hostname tab, each hostname points to the site Service:

- Service type `HTTP`, URL `web.site.svc.cluster.local:80`

## Seal or rotate the token

The token is a SealedSecret, which only the cluster's sealed-secrets controller can decrypt, so
it is safe in Git. Needs `kubeseal` and the controller's public certificate.

```bash
kubeseal --fetch-cert --controller-namespace kube-system --controller-name sealed-secrets > /tmp/sealed-secrets.pem
read -s TOKEN   # paste the tunnel token; it is not echoed or saved in shell history
kubectl create secret generic cloudflared-token -n tunnel --from-literal=token="$TOKEN" \
  --dry-run=client -o yaml \
  | kubeseal --cert /tmp/sealed-secrets.pem -o yaml > deploy/apps/tunnel/sealedsecret.yaml
unset TOKEN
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
