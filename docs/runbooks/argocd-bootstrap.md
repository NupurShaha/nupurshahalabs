# Bootstrap Argo CD (once)

Argo CD is already installed on the cluster. This registers this repository with it.
The repository is public, so Argo CD reads it over HTTPS with no credentials.

```bash
kubectl apply -k deploy/argocd/bootstrap
```

That creates the two AppProjects and the root Application `nupurshahalabs-root`. The root app
then creates, from `deploy/argocd/apps`:

| Application | Namespace | What |
|---|---|---|
| `policy-controller` | `cosign-system` | Sigstore admission webhook (Helm) |
| `image-policy` | cluster-wide | The signed-images policy |
| `site` | `site` | nginx serving the site |
| `tunnel` | `tunnel` | cloudflared |

From then on, change things only through Git. The root app also manages itself and the projects,
so edits to `deploy/argocd/bootstrap` apply on the next sync.

## Resource cost

| Component | CPU request | Memory request |
|---|---|---|
| site, 2 nginx pods | 20m | 32Mi |
| cloudflared, 2 pods | 20m | 64Mi |
| policy-controller, 1 pod | 25m | 64Mi |
| **Total** | **65m** | **160Mi** |

A rollout briefly adds one surge pod (10m).
