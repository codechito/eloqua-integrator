# Local development setup (EQ-20, EQ-21)

Run the Eloqua integrator on a Mac with a public HTTPS address, so Eloqua (AppCloud lifecycle,
service and configure calls) and Kudosity (delivery receipts, replies, link hits) can reach it.

**Never point the production AppCloud app at a development machine.** Development uses its own
app registration with its own client ID and secret.

## 1. Public HTTPS: Tailscale Funnel

Tailscale Funnel gives the Mac a permanent address such as `https://<mac>.<tailnet>.ts.net`.
It doesn't change between runs and shows no warning page, which would otherwise break the
configure screen that Eloqua opens in an iframe.

```bash
brew install --cask tailscale-app      # needs your Mac password; run in your own Terminal
open -a Tailscale                      # sign in, allow the VPN configuration
tailscale funnel --bg 3000             # first time: follow the link to enable HTTPS + Funnel
tailscale funnel status                # shows the public URL
```

To stop exposing the Mac: `tailscale funnel --https=443 off`.

## 2. Database: local MongoDB

```bash
brew tap mongodb/brew && brew install mongodb-community
brew services start mongodb-community
```

`MONGODB_URI=mongodb://127.0.0.1:27017/eloqua-integrator-dev`. Never use the production Atlas URI locally.

## 3. `.env`

Copy `.env.example` to `.env` and set:

| Variable | Development value |
|---|---|
| `APP_BASE_URL` | the Funnel URL, e.g. `https://<mac>.<tailnet>.ts.net` |
| `ELOQUA_REDIRECT_URI` | `<Funnel URL>/eloqua/app/oauth/callback` |
| `ELOQUA_CLIENT_ID`, `ELOQUA_CLIENT_SECRET` | from the **dev** app registration (step 4) |
| `MONGODB_URI` | the local database above |
| `SESSION_SECRET` | random, e.g. `openssl rand -hex 32` |
| `SLACK_WEBHOOK_URL` | empty |

Run the web server and the SMS worker in two terminals:

```bash
npm run dev          # web, port 3000
npm run dev:worker   # SMS worker
```

## 4. Dev app registration in Eloqua (AppCloud Developer)

In Eloqua: **Settings → AppCloud Developer → Create App** (name it e.g. *Kudosity SMS (DEV)*).
Replace `{BASE}` with the Funnel URL. Eloqua fills the `{…}` placeholders.

**App**

| Field | URL |
|---|---|
| Enable (install) URL | `{BASE}/eloqua/app/install?installId={InstallId}&siteId={SiteId}&siteName={SiteName}&callback={CallbackUrl}` |
| Status URL | `{BASE}/eloqua/app/status?installId={InstallId}&SiteId={SiteId}` |
| Configure URL | `{BASE}/eloqua/app/config?installId={InstallId}&SiteId={SiteId}` |
| Uninstall URL | `{BASE}/eloqua/app/uninstall?installId={InstallId}&SiteId={SiteId}` |
| OAuth callback URL | `{BASE}/eloqua/app/oauth/callback` |

**Action service** (send SMS), and the same pattern for the **decision** service (`/eloqua/decision/…`) and the **feeder** (`/eloqua/feeder/…`):

| Field | URL |
|---|---|
| Create URL | `{BASE}/eloqua/action/create?instanceId={InstanceId}&installId={InstallId}&siteId={SiteId}` |
| Configure URL | `{BASE}/eloqua/action/configure?instanceId={InstanceId}&installId={InstallId}&siteId={SiteId}` |
| Notification URL | `{BASE}/eloqua/action/notify?instanceId={InstanceId}&installId={InstallId}&siteId={SiteId}&executionId={ExecutionId}&assetId={AssetId}` |
| Copy URL | `{BASE}/eloqua/action/copy?instanceId={InstanceId}&installId={InstallId}&siteId={SiteId}` |
| Delete URL | `{BASE}/eloqua/action/delete?instanceId={InstanceId}&installId={InstallId}&siteId={SiteId}` |

Copy the production app's other settings (records per notification, status, field selection)
so dev behaves like production. Check the production registration and adjust any URL above
that differs from it before relying on it.

## 5. Smoke test

1. Install the dev app in the Eloqua instance and complete OAuth on the configure page.
2. Enter the Kudosity API credentials on the configure page.
3. Build a test campaign: segment with one contact whose mobile is **our own test number** → *Send SMS (DEV)*.
4. Check the SMS arrives, then that the delivery receipt, a reply and a link hit reach the local server (`logs/`).
5. Uninstall and reinstall the dev app (the legacy app's reinstall bug must not exist here).
