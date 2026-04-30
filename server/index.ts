import express, { type Request, Response, NextFunction } from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";

const app = express();

// --- Simple PIN gate (private deployment) ------------------------------------
// Set APP_PIN environment variable to enable. Without it, no gate is shown.
// PIN is checked once, then stored in a cookie for 30 days.
const APP_PIN = process.env.APP_PIN;
if (APP_PIN) {
  const COOKIE_NAME = "wf_auth";
  const COOKIE_MAX_AGE = 30 * 24 * 60 * 60 * 1000; // 30 days

  app.use((req: Request, res: Response, next: NextFunction) => {
    // Allow service worker and manifest through (needed for PWA install)
    if (req.path === "/sw.js" || req.path === "/manifest.webmanifest" || req.path === "/manifest.json") {
      return next();
    }
    // Allow push subscription endpoint (service worker sends this in background)
    if (req.path === "/api/push/subscribe" || req.path === "/api/push/send") {
      return next();
    }

    // Check cookie
    const cookies = req.headers.cookie || "";
    const authCookie = cookies.split(";").map(c => c.trim()).find(c => c.startsWith(`${COOKIE_NAME}=`));
    if (authCookie && authCookie.split("=")[1] === APP_PIN) {
      return next();
    }

    // Handle PIN submission
    if (req.method === "POST" && req.path === "/__auth") {
      const pin = req.body?.pin;
      if (pin === APP_PIN) {
        res.setHeader("Set-Cookie", `${COOKIE_NAME}=${APP_PIN}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${COOKIE_MAX_AGE / 1000}`);
        return res.redirect("/");
      }
      return res.status(401).send(getLoginPage("Incorrect PIN. Try again."));
    }

    // Show login page
    return res.status(401).send(getLoginPage());
  });
}

function getLoginPage(error?: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>WeatherFlare — Sign In</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
           background: linear-gradient(135deg, #05426a 0%, #1d6a8d 50%, #42b59e 100%);
           min-height: 100vh; display: flex; align-items: center; justify-content: center; }
    .card { background: white; border-radius: 16px; padding: 2rem; width: 90%; max-width: 360px;
            box-shadow: 0 20px 60px rgba(0,0,0,0.3); text-align: center; }
    h1 { color: #05426a; font-size: 1.5rem; margin-bottom: 0.5rem; }
    p { color: #2d9abe; font-size: 0.9rem; margin-bottom: 1.5rem; }
    input { width: 100%; padding: 14px; font-size: 1.2rem; text-align: center; letter-spacing: 8px;
            border: 2px solid #cce4f0; border-radius: 12px; outline: none; font-weight: bold; }
    input:focus { border-color: #42b59e; }
    button { width: 100%; padding: 14px; font-size: 1rem; font-weight: bold; color: white;
             background: #42b59e; border: none; border-radius: 12px; cursor: pointer; margin-top: 1rem; }
    button:hover { background: #369580; }
    .error { color: #c24b4c; font-size: 0.85rem; margin-top: 0.5rem; font-weight: bold; }
  </style>
</head>
<body>
  <div class="card">
    <h1>WeatherFlare</h1>
    <p>Enter your PIN to continue</p>
    <form method="POST" action="/__auth">
      <input type="password" name="pin" inputmode="numeric" pattern="[0-9]*" autocomplete="off" autofocus placeholder="••••" maxlength="10">
      <button type="submit">Sign In</button>
      ${error ? `<div class="error">${error}</div>` : ""}
    </form>
  </div>
</body>
</html>`;
}

// --- Security headers (Helmet) ---------------------------------------------
// CSP kept deliberately tight — only the upstream hosts we actually call.
// Add more hosts ONLY after documenting them in the Privacy Notice.
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        imgSrc: [
          "'self'",
          "data:",
          "blob:",
          "https://*.tile.openstreetmap.org",
          "https://*.basemaps.cartocdn.com",
          "https://unpkg.com",
          "https://cdnjs.cloudflare.com",
        ],
        connectSrc: [
          "'self'",
          "https://customer-api.open-meteo.com",
          "https://api.open-meteo.com",
          "https://api.purpleair.com",
          "https://nominatim.openstreetmap.org",
        ],
        workerSrc: ["'self'", "blob:"],
        manifestSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: [],
      },
    },
    crossOriginEmbedderPolicy: false, // Leaflet tiles would otherwise break
    strictTransportSecurity: {
      maxAge: 31_536_000, // 1 year
      includeSubDomains: true,
      preload: true,
    },
  })
);

app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: false, limit: "100kb" }));

// --- Rate limiting ---------------------------------------------------------
const apiLimiter = rateLimit({
  windowMs: 60_000, // 1 min
  max: 120, // 120 requests per IP per minute
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please slow down." },
});
app.use("/api", apiLimiter);

// --- Request logging (PII-safe: no bodies, no response payloads) -----------
app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  if (path.startsWith("/api")) {
    // Capture duration on finish but never log bodies or query strings that
    // may contain coordinates / personal data.
    const onFinish = () => {
      const duration = Date.now() - start;
      log(`${req.method} ${path} ${duration}ms`);
    };
    res.on("finish", onFinish);
  }
  next();
});

(async () => {
  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    // Never leak error details to the client.
    res.status(status).json({ error: "Request failed" });
    // Log message only, not stack, to reduce chance of leaking PII / secrets.
    log(`ERROR ${status} ${err.message || "unknown"}`);
  });

  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = parseInt(process.env.PORT || "5000", 10);
  server.listen(
    {
      port,
      host: "0.0.0.0",
    },
    () => {
      log(`WeatherFlare serving on port ${port}`);
    }
  );
})();
