# WeatherFlare

A real-time health + environment alert app. Logs stay on the phone; weather
comes from Open-Meteo; air quality from PurpleAir; everything is UK-hosted.

This is the code you need to run, deploy, and wrap as a native iPhone / Android
app. Written for **Dave** — follow the steps in order.

---

## 1. What you need on your Mac

Install once:

- **Node.js 20 or newer** — https://nodejs.org (pick the LTS download)
- **Git** — already on Macs; if not, `xcode-select --install`
- A terminal — built-in "Terminal" app is fine

Nice to have once you start building native apps:

- **Xcode** (free from the Mac App Store) — for iPhone builds
- **Android Studio** (free from Google) — for Android builds

---

## 2. Run it on your Mac

Open Terminal, `cd` into this folder, then:

```bash
npm install          # downloads dependencies, ~1 minute
npm run dev          # starts the app on http://localhost:5000
```

Open `http://localhost:5000` in any browser. You'll see the consent flow on
the first visit, then the app.

To stop the server: press `Ctrl+C` in the terminal.

---

## 3. What's already done

Think of this as the **safe starting point** for launch:

**Security**
- All external APIs (Open-Meteo, PurpleAir, Nominatim) are proxied through
  our own Express server. API keys never reach the browser.
- Helmet security headers with a strict Content Security Policy.
- Rate-limited at 120 requests/minute/IP.
- Zod validation on every API input.
- Docker build runs as a non-root user with healthchecks.

**Privacy (UK GDPR)**
- Three-stream consent: Essential (always on), Anonymous analytics (opt-in),
  Research contribution (opt-in). Plus crash reports as a separate toggle.
- 18+ age gate on first run.
- All user data (symptoms, sleep, settings) lives only in the browser's
  local storage. Nothing is sent to a server.
- Consent changes are written to an append-only audit log (required for
  ICO Art. 7 accountability).
- Download-my-data and delete-everything buttons in Profile → Privacy Controls.
- Privacy Notice, Terms, Accessibility Statement pages live at `/privacy`,
  `/terms`, `/accessibility`.

**Accessibility (WCAG 2.2 AA)**
- Bottom-nav, skip-link, screen-reader announcer context.
- Respects `prefers-reduced-motion`, `prefers-contrast`, `forced-colors`.
- All touch targets ≥ 44×44 px.
- Viewport allows user-scaling (required by WCAG 1.4.4).

**PWA + Native**
- Service worker + `manifest.webmanifest` — installable as a PWA on iOS
  and Android.
- Capacitor 6 config (`capacitor.config.ts`) for native iOS + Android wrapping.

---

## 4. What's *not* done yet

You'll need to decide what to tackle next. Roughly in order of priority:

1. **Legal pack wording** — the Privacy Notice, Terms, Accessibility Statement
   pages have solid skeletons but need a final legal review.
2. **External security penetration test** (required for DTAC + DSPT v8).
3. **Accessibility external audit** by a specialist user group.
4. **Data Protection Impact Assessment (DPIA)** — template referenced in
   the master checklist.
5. **DSPT v8 submission** — deadline 30 June 2026.
6. **Finish P1 accessibility tasks** — keyboard nav for the Leaflet map,
   data-table alternatives for Recharts, BodyMap SVG aria labels.

See `../WeatherFlare-UK-health-app-compliance-master-checklist.md` for the
full list.

---

## 5. Get it on your phone — three ways

### (a) Easiest: install as a PWA (no app store, no developer accounts)

After you deploy (step 6), open the deployed URL in **Safari on iPhone** or
**Chrome on Android**, then:

- iPhone: tap the Share button → "Add to Home Screen".
- Android: tap the three-dot menu → "Install app" or "Add to Home screen".

The icon appears on the home screen and behaves like a real app. Good for
early testers. **No Apple Developer account needed. £0.**

### (b) iPhone TestFlight / App Store (native build)

Needs an Apple Developer account (~£79/year). On your Mac:

```bash
npm run build
npx cap add ios
npx cap sync
npx cap open ios       # opens Xcode
```

In Xcode: set your team, bundle ID `org.weatherflare.app`, Archive → Distribute →
TestFlight. Apple review: ~1–3 days.

### (c) Android Play Store (native build)

Needs a Google Play Console account (one-off $25). On your Mac:

```bash
npm run build
npx cap add android
npx cap sync
npx cap open android   # opens Android Studio
```

In Android Studio: Build → Generate Signed Bundle. Upload to Play Console
→ Internal testing. Google review: ~a few hours to a day.

---

## 6. Deploy the server (so people outside your home can use it)

We're using **Fly.io**, London region. Free tier will cover early testing.

One-time setup on your Mac:

```bash
brew install flyctl    # or: curl -L https://fly.io/install.sh | sh
fly auth signup        # or `fly auth login` if you have an account
```

Then from this folder:

```bash
fly launch --copy-config --no-deploy
fly secrets set OPENMETEO_API_KEY=your-key-if-you-have-one \
                PURPLEAIR_API_KEY=your-key
fly deploy
```

Fly will give you a URL like `https://weatherflare.fly.dev`. That's your
deployed app. Use it as the PWA install address in step 5(a).

To redeploy after changes:
```bash
fly deploy
```

To watch logs:
```bash
fly logs
```

---

## 7. Where things live

```
weatherflare-app/
├── client/             ← the React PWA
│   ├── src/
│   │   ├── pages/      ← route components (Home, Tracking, Profile, etc.)
│   │   ├── components/ ← ConsentGate, DataRightsPanel, etc.
│   │   ├── lib/        ← consent.ts, localStorage.ts, weatherService.ts
│   │   └── contexts/   ← LocationContext, Accessibility announcer
│   └── public/         ← manifest.webmanifest, icons, sw.js
├── server/             ← Express proxy (no database)
│   ├── index.ts        ← Helmet + rate limit + static hosting
│   └── routes.ts       ← /api/weather/*, /api/purpleair/*, /api/geocode/*
├── shared/             ← types used by both sides
├── capacitor.config.ts ← iOS + Android wrapper settings
├── Dockerfile          ← container build for Fly/Render/etc.
├── fly.toml            ← Fly.io config (London region)
├── vercel.json         ← note: Vercel won't host long-running Express
└── .env.example        ← copy to .env and fill in the keys
```

---

## 8. Environment variables

Copy `.env.example` to `.env` and fill in what you have. All of these are
optional except `PORT` for deployment:

- `PORT` — server port (Fly sets this automatically)
- `OPENMETEO_API_KEY` — only if you're using their paid customer API
- `PURPLEAIR_API_KEY` — required for real PurpleAir data
- `ALLOWED_ORIGINS` — comma-separated list for CORS (set to your Fly URL)

**Never commit `.env`.** It's already in `.gitignore`.

---

## 9. Known gotchas

- **Vercel** hosting won't work with this setup — Vercel's serverless
  functions can't keep Express running. Use Fly.io (or Render/Railway).
- **Service worker** caches aggressively in production. If you deploy new
  code and don't see it, clear site data or bump the service-worker version
  string.
- **Capacitor iOS** requires the app be built on a Mac with Xcode. You can't
  build iOS apps from Linux or Windows.

---

## 10. Contact / support

This app is for Weatherflare Limited (company no. 12063368). If anything
breaks: check `fly logs`, then Git blame. The master compliance checklist
in the parent folder is the source of truth for what still needs doing
before public launch.

Good luck, Dave. 👊
