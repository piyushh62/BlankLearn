# Azure Static Web Apps

`npm run build:azure` writes `dist-azure/`: the static site with the study
engine in the browser (`VITE_STATIC_ENGINE`), plus `staticwebapp.config.json`
and the 404 page. No server, secrets or database, so it fits the Free plan,
which has no overage billing.

The config mirrors `cloudflare/_headers` and `src/server/http-policy.ts`:
shell files are revalidated on every load, hashed assets are immutable, and
the same security headers apply. There is deliberately no navigation
fallback: the app routes by hash, and a missing script must 404 rather than
come back as HTML. The schema allows no comment fields, so notes live here.

Deploy (the token is read into the command and never saved):

```sh
npm run build:azure
TOKEN=$(az staticwebapp secrets list -n blanklearn -g blanklearn-rg --query properties.apiKey -o tsv)
npx -y @azure/static-web-apps-cli@2 deploy ./dist-azure --deployment-token "$TOKEN" --env production
unset TOKEN
```

Notes are saved per web address, so pick the address you will keep before
sharing it; moving later means a backup and restore.
