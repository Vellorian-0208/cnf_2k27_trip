# CnF 2027 Expedition Atlas — Setup & Operations

## 1. Syncing Updated Google Sheet Data
Run anytime to re-parse the public Google Sheet into `src/data/tripData.json`:
```bash
npm run sync
```

## 2. Connecting Shared Group Comments & Votes (Option A — Google Apps Script)
1. Open the master Google Sheet → **Extensions → Apps Script**.
2. Paste the contents of [`apps-script/Code.gs`](apps-script/Code.gs) and save.
3. Click **Deploy → New deployment → Web app**:
   - **Execute as:** Me
   - **Who has access:** Anyone
4. Copy the generated Web App URL (`https://script.google.com/macros/s/.../exec`) and either:
   - Paste it into `defaultAppsScriptUrl` inside [`src/config.ts`](src/config.ts) before pushing, **OR**
   - Paste it inside the **Connect Sync** drawer in the app and copy the shareable `?api=...` URL for your friends.

## 3. Deploying to GitHub Pages
1. Push to `main` on `Vellorian-0208/cnf_2k27_trip`.
2. In the GitHub repo: **Settings → Pages → Source: GitHub Actions**.
3. The included [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) automatically builds and publishes the site to `https://vellorian-0208.github.io/cnf_2k27_trip/`.
