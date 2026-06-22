# Wind Turbine Dashboard — Planet Material Labs

A real-time monitoring dashboard for the wind turbine, with a shared cut-off
offset that synchronizes across all viewers.

## Project structure

```
turbine-dashboard/
├── index.html         The dashboard (single-file, with embedded logo)
├── api/
│   └── offset.js      Vercel serverless function — shared offset (Vercel KV)
├── package.json       Declares @vercel/kv dependency
├── vercel.json        Vercel runtime config
└── README.md          This file
```

## Deployment to Vercel

### 1. One-time: Set up Vercel KV

The shared offset needs Vercel KV (a hosted Redis-compatible store).

1. Push this project to Vercel first (see step 2)
2. Open your project in the Vercel dashboard
3. Go to the **Storage** tab → **Create Database** → **KV**
4. Name it `turbine-kv` (or anything you like) → **Create**
5. Click **Connect to Project** → select the dashboard project → choose **All
   environments** (Production, Preview, Development)
6. Vercel automatically injects the `KV_REST_API_URL` and `KV_REST_API_TOKEN`
   environment variables — no code changes needed

After connecting, **redeploy** the project once so it picks up the env vars:
```bash
vercel --prod
```

### 2. Deploy from your local machine

```bash
# In this folder
cd turbine-dashboard

# First time: install Vercel CLI globally
npm install -g vercel

# Log in (email-based, no GitHub needed)
vercel login

# Deploy
vercel --prod
```

When prompted:
- Set up project? **Y**
- Project name? `wind-turbine-dashboard` (lowercase, hyphens only)
- Directory? `./`
- Override settings? **N**

### 3. Update later

After any change to `index.html` or `api/offset.js`:
```bash
vercel --prod
```

Same URL, new code, ~30 seconds to live.

## How the shared offset works

```
User A types +0.5 m/s in the offset field
      ↓ (debounced 700ms, then POST /api/offset)
Vercel serverless function → writes to Vercel KV
      ↓
All other dashboards: every 30 seconds, GET /api/offset
      ↓
User B's dashboard auto-updates within 30 seconds
```

The offset is preserved across:
- Browser refreshes
- Closing and reopening
- Server restarts (Vercel KV is persistent)

## Local development

```bash
# Run with Vercel's local dev server (needed for /api routes to work)
vercel dev
```

This starts a server at `http://localhost:3000` that runs the serverless functions
locally too.

For testing **without** the API (no shared offset), you can also just open
`index.html` in a static server like `python -m http.server 8000` — but the
shared offset feature won't work, and the Apps Script CORS may still hit you.

## Config

Edit `index.html` near the top of the inline `<script>` to change:

```javascript
const CONFIG = {
  API_URL: '...',              // your Apps Script /exec URL
  USE_MOCK_DATA: false,        // true = use fake data for offline testing
  DEFAULT_VOLTAGE: 48,         // 48 or 24
  REFRESH_INTERVAL_MS: 60000,  // data poll interval
};
```
