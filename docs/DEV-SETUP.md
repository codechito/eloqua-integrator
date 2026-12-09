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

In Eloqua: **Settings → AppCloud Developer**. The dev app is **Kudosity** (allowlisted to our instance);
the production apps are *Burst SMS* (legacy) and *Burst SMS v2* (this integrator) — never repoint those.
The values below are copied from *Burst SMS v2* with only the host changed (`{BASE}` = Funnel URL).
Name and icons stay Kudosity (`https://kudosity.com/favicon/favicon-96x96.png`, small `favicon-16x16.png`).

**App lifecycle**

| Field | URL |
|---|---|
| Enable URL | `{BASE}/eloqua/app/install?appId={appId}&installId={installId}&callback={CallbackUrl}&UserName={UserName}&UserId={UserId}&siteId={SiteId}&siteName={SiteName}` |
| Configure URL | `{BASE}/eloqua/app/config?installId={installId}&SiteId={SiteId}` |
| Status URL | `{BASE}/eloqua/app/status?appId={appId}&installId={installId}&UserName={UserName}&UserId={UserId}&siteId={SiteId}&siteName={SiteName}` |
| Uninstall URL | `{BASE}/eloqua/app/uninstall?installId={installId}&SiteId={SiteId}&appId={appId}` |
| OAuth Callback URL | `{BASE}/eloqua/app/oauth/callback` |

**Action service — *Kudosity Send SMS*** (production: *Send SMS v2*)

| Field | Value |
|---|---|
| Create | `{BASE}/eloqua/action/create?appId={appId}&installId={InstallId}&instanceId={InstanceId}&siteId={SiteId}&EntityType={EntityType}&CustomObjectId={CustomObjectId}` |
| Configure | `{BASE}/eloqua/action/configure?appId={appId}&installId={InstallId}&instanceId={InstanceId}&siteId={SiteId}&CustomObjectId={CustomObjectId}&AssetType={AssetType}` |
| Delete | `{BASE}/eloqua/action/remove?appId={appId}&installId={InstallId}&instanceId={InstanceId}&siteId={SiteId}` |
| Copy | `{BASE}/eloqua/action/create?appId={appId}&installId={InstallId}&instanceId={InstanceId}&siteId={SiteId}` |
| Notification | `{BASE}/eloqua/action/notify?appId={appId}&installId={InstallId}&instanceId={InstanceId}&AssetId={AssetId}&ExecutionId={ExecutionId}&siteId={SiteId}&CustomObjectId={CustomObjectId}` |
| Settings | Large configure window; campaign canvas: Contacts; program canvas: Contacts + Custom Data Objects; notify on; max 100 records per notification; status on notification: Active |

**Decision service — *Kudosity Received SMS?*** (production: *Received SMS? v2*)

| Field | Value |
|---|---|
| Create | `{BASE}/eloqua/decision/create?appId={appId}&installId={InstallId}&instanceId={InstanceId}&siteId={SiteId}` |
| Configure | `{BASE}/eloqua/decision/configure?appId={appId}&installId={InstallId}&instanceId={InstanceId}&siteId={SiteId}` |
| Delete | `{BASE}/eloqua/decision/remove?appId={appId}&installId={InstallId}&instanceId={InstanceId}&siteId={SiteId}` |
| Copy | `{BASE}/eloqua/decision/create?appId={appId}&installId={InstallId}&instanceId={InstanceId}&siteId={SiteId}` |
| Notification | `{BASE}/eloqua/decision/notify?appId={appId}&installId={InstallId}&instanceId={InstanceId}&siteId={SiteId}&assetId={AssetId}&ExecutionId={ExecutionId}` |
| Settings | as the action service; max 100 records per notification |

Production has no feeder service, so the dev app has none.

**CSP settings:** allow the Funnel host and kudosity.com (Eloqua adds the Funnel host when the services are saved).

## 5. Smoke test

1. Install the dev app in the Eloqua instance and complete OAuth on the configure page.
2. On the app configure page (*Application Configuration*) enter the Kudosity API key and secret, keep the default country and rate limit, and press **Update**. Check: `GET /eloqua/action/ajax/sender-ids/<installId>/<siteId>` returns the account's senders.
3. Build a test campaign: segment with one contact whose mobile is **our own test number** → *Send SMS (DEV)*.
4. Check the SMS arrives, then that the delivery receipt, a reply and a link hit reach the local server (`logs/`).
5. Uninstall and reinstall the dev app (the legacy app's reinstall bug must not exist here).
