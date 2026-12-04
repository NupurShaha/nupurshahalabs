# Change the domain

Nothing in the cluster depends on the domain: nginx answers any host name, and hostnames, DNS
and TLS all live at Cloudflare. A new domain is one config edit plus Cloudflare setup.

## 1. Cloudflare

1. Add the new domain to Cloudflare and point the registrar's nameservers at it.
2. In the tunnel's Public Hostname tab, add the new hostname with the same service
   (`web.site.svc.cluster.local:80`). Keep the old one for now.
3. Optional: a redirect rule on the old domain to the new one, while you still own it, so links
   and search results carry over.

## 2. The site

Change one line in `apps/web/src/site.config.ts`:

```ts
domain: "new-domain.example",
```

That sets canonical URLs, the sitemap, robots.txt, Open Graph URLs, structured data and the
domain shown in the scroll story's terminal. If the contact email is on the old domain, change
`contact` in the same file.

Merge to main. The pipeline deploys it.

## 3. Afterwards

- Remove the old hostname from the tunnel once the old domain lapses.
- Update the README's first line and search the repo for the old name: `git grep -i old-domain`.
