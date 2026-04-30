import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { z } from "zod";
import webPush from "web-push";

// --- Geo-aware provider selection ----------------------------------------
// Uses the best free/ethical data source based on location:
//   UK: Met Office UKMO 2km model via Open-Meteo (highest accuracy)
//   Europe: Open-Meteo with ECMWF/CAMS models
//   Global: Open-Meteo best_match
// Citizen science: Sensor.Community (Luftdaten), PurpleAir
// All providers are open source, public sector, or non-profit.
// NO AccuWeather, NO Weather Company, NO private equity providers.

function isUKLocation(lat: number, lon: number): boolean {
  // Rough bounding box for UK + Ireland
  return lat >= 49.5 && lat <= 61.0 && lon >= -11.0 && lon <= 2.5;
}

function isEuropeLocation(lat: number, lon: number): boolean {
  return lat >= 34.0 && lat <= 72.0 && lon >= -25.0 && lon <= 45.0;
}

function getWeatherModel(lat: number, lon: number): string | undefined {
  if (isUKLocation(lat, lon)) {
    // UKMO 2km deterministic — Met Office's highest resolution model
    // Hourly updates, 2km grid, 2-day forecast horizon
    // Recommended by Environmental Insight Partners (EIP Phase 1 Report, Oct 2025)
    return "ukmo_uk_deterministic_2km";
  }
  // For Europe/Global, let Open-Meteo pick best_match (default)
  return undefined;
}

// --- Input schemas ---------------------------------------------------------
const CoordsSchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  radius: z.coerce.number().min(0.1).max(100).optional().default(10),
});

const ReverseGeocodeSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
});

const WeatherForecastSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  days: z.coerce.number().min(1).max(16).optional().default(7),
});

const HistoricalWeatherSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

function bad(res: Response, err: unknown) {
  const msg = err instanceof z.ZodError ? "Invalid parameters" : "Request failed";
  return res.status(400).json({ error: msg });
}

// --- VAPID Configuration for Web Push ---
const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || "BPVDkbtvoi1K8-kO-OMFNc0hrv8mfHrtjSsHxfcPy3hW7JrruYY123YmLOEiZJCR2y8DKFq2oDQhLP3C_Jf0P8E";
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || "sHqpG08QfN-y6RODb9tn1JaLB-aZFs38RQLRYnKrDH0";
const VAPID_EMAIL = process.env.VAPID_EMAIL || "mailto:daverichtor@gmail.com";

try {
  webPush.setVapidDetails(VAPID_EMAIL, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
} catch (err) {
  console.warn("Web Push VAPID setup failed — push notifications disabled:", err);
}

export async function registerRoutes(app: Express): Promise<Server> {
  // ---------------------------------------------------------------------
  // Push Notification Subscription Storage
  // Stores Web Push subscriptions for background notification delivery.
  // In production, these would be stored in a database (Supabase).
  // For now, stored in memory — subscriptions survive while server runs.
  // ---------------------------------------------------------------------
  const pushSubscriptions: any[] = [];

  // Send a push notification to all subscribers
  async function sendPushToAll(title: string, body: string, url: string = "/") {
    if (pushSubscriptions.length === 0) return;
    const payload = JSON.stringify({ title, body, url });
    const stale: number[] = [];
    for (let i = 0; i < pushSubscriptions.length; i++) {
      try {
        await webPush.sendNotification(pushSubscriptions[i], payload);
      } catch (err: any) {
        if (err.statusCode === 404 || err.statusCode === 410) {
          stale.push(i); // subscription expired
        }
        console.warn("Push send failed:", err.statusCode || err.message);
      }
    }
    // Remove stale subscriptions (iterate backwards)
    for (let i = stale.length - 1; i >= 0; i--) {
      pushSubscriptions.splice(stale[i], 1);
    }
  }

  app.post("/api/push/subscribe", async (req: Request, res: Response) => {
    try {
      const subscription = req.body;
      if (!subscription || !subscription.endpoint) {
        return res.status(400).json({ error: "Invalid subscription" });
      }
      // Avoid duplicates
      const exists = pushSubscriptions.some(s => s.endpoint === subscription.endpoint);
      if (!exists) {
        pushSubscriptions.push(subscription);
      }
      res.json({ success: true, message: "Subscription saved" });
    } catch (err) {
      bad(res, err);
    }
  });

  // Manual push endpoint (for testing or admin triggers)
  app.post("/api/push/send", async (req: Request, res: Response) => {
    try {
      const { title, body, url } = req.body;
      await sendPushToAll(
        title || "WeatherFlare",
        body || "Weather conditions have changed",
        url || "/"
      );
      res.json({ success: true, subscribers: pushSubscriptions.length });
    } catch (err) {
      bad(res, err);
    }
  });

  // --- Background Weather Check (every 30 minutes) ---
  // Fetches weather for last-known subscriber location (defaults to Hove)
  // and sends push alerts when conditions are severe.
  let lastPushAlert = 0;
  const PUSH_COOLDOWN = 30 * 60 * 1000; // 30 minutes

  async function backgroundWeatherCheck() {
    if (pushSubscriptions.length === 0) return;
    try {
      // Default to Hove, UK — Dave's location
      const lat = 50.8375;
      const lon = -0.1527;
      const apiKey = process.env.OPENMETEO_API_KEY;
      const base = apiKey
        ? "https://customer-api.open-meteo.com/v1/forecast"
        : "https://api.open-meteo.com/v1/forecast";
      const params = new URLSearchParams({
        latitude: lat.toString(),
        longitude: lon.toString(),
        current: "temperature_2m,weather_code,wind_speed_10m,surface_pressure",
        daily: "temperature_2m_max,temperature_2m_min,uv_index_max",
        timezone: "Europe/London",
        forecast_days: "1",
      });
      if (apiKey) params.set("apikey", apiKey);

      const resp = await fetch(`${base}?${params}`);
      if (!resp.ok) return;
      const data = await resp.json();
      const current = data.current;
      const daily = data.daily;
      if (!current) return;

      const now = Date.now();
      if (now - lastPushAlert < PUSH_COOLDOWN) return;

      const alerts: string[] = [];

      // Extreme temperature
      const temp = current.temperature_2m;
      if (temp >= 35) alerts.push(`Extreme heat: ${temp}°C. Stay hydrated.`);
      else if (temp <= -5) alerts.push(`Extreme cold: ${temp}°C. Wrap up warm.`);

      // High wind
      const wind = current.wind_speed_10m;
      if (wind > 60) alerts.push(`High winds: ${Math.round(wind)} km/h. Take care outdoors.`);

      // Severe weather code (thunderstorm, heavy precip)
      const code = current.weather_code;
      if (code >= 95) alerts.push("Severe weather warning — thunderstorms active.");
      else if (code >= 65) alerts.push("Heavy precipitation expected. Plan accordingly.");

      // High UV
      if (daily?.uv_index_max?.[0] >= 8) {
        alerts.push(`Very high UV (${daily.uv_index_max[0]}). Protect your skin.`);
      }

      if (alerts.length > 0) {
        lastPushAlert = now;
        await sendPushToAll(
          "⚠️ WeatherFlare Alert",
          alerts[0],
          "/"
        );
      }
    } catch (err) {
      console.warn("Background weather check failed:", err);
    }
  }

  // Run weather check every 30 minutes
  setInterval(backgroundWeatherCheck, 30 * 60 * 1000);
  // Also check 60 seconds after startup
  setTimeout(backgroundWeatherCheck, 60 * 1000);

  // ---------------------------------------------------------------------
  // Open-Meteo — current + hourly + daily forecast (server-side proxy so
  // the API key never reaches the browser).
  // ---------------------------------------------------------------------
  app.get("/api/weather/forecast", async (req: Request, res: Response) => {
    try {
      const { latitude, longitude, days } = WeatherForecastSchema.parse(req.query);
      const apiKey = process.env.OPENMETEO_API_KEY;
      const params = new URLSearchParams({
        latitude: latitude.toString(),
        longitude: longitude.toString(),
        current:
          "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_direction_10m,pressure_msl,precipitation,cloud_cover,visibility,uv_index,weather_code",
        minutely_15:
          "precipitation,rain,snowfall,weather_code",
        hourly:
          "temperature_2m,precipitation,precipitation_probability,wind_speed_10m,weather_code,relative_humidity_2m,pressure_msl,uv_index,dew_point_2m,apparent_temperature,cloud_cover",
        daily:
          "sunrise,sunset,daylight_duration,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,weather_code,uv_index_max",
        forecast_days: days.toString(),
        timezone: "auto",
      });
      // Use UKMO 2km model for UK locations (highest accuracy, recommended by EIP)
      const model = getWeatherModel(latitude, longitude);
      if (model) params.set("models", model);
      if (apiKey) params.set("apikey", apiKey);
      const base = apiKey ? "https://customer-api.open-meteo.com" : "https://api.open-meteo.com";
      const r = await fetch(`${base}/v1/forecast?${params.toString()}`);
      if (!r.ok) return res.status(502).json({ error: "Upstream weather API error" });
      res.json(await r.json());
    } catch (err) {
      bad(res, err);
    }
  });

  const AirQualitySchema = ReverseGeocodeSchema.extend({
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  });
  app.get("/api/weather/air-quality", async (req: Request, res: Response) => {
    try {
      const { latitude, longitude, start_date, end_date } = AirQualitySchema.parse(req.query);
      const apiKey = process.env.OPENMETEO_API_KEY;
      const params = new URLSearchParams({
        latitude: latitude.toString(),
        longitude: longitude.toString(),
        hourly:
          "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,ozone,sulphur_dioxide,european_aqi,uv_index,alder_pollen,birch_pollen,grass_pollen,mugwort_pollen,olive_pollen,ragweed_pollen",
        timezone: "auto",
      });
      if (start_date && end_date) {
        params.set("start_date", start_date);
        params.set("end_date", end_date);
      } else {
        params.set(
          "current",
          "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,ozone,sulphur_dioxide,european_aqi,uv_index,alder_pollen,birch_pollen,grass_pollen,mugwort_pollen,olive_pollen,ragweed_pollen"
        );
      }
      if (apiKey) params.set("apikey", apiKey);
      const base = apiKey
        ? "https://customer-api.open-meteo.com"
        : "https://air-quality-api.open-meteo.com";
      const r = await fetch(`${base}/v1/air-quality?${params.toString()}`);
      if (!r.ok) return res.status(502).json({ error: "Upstream air-quality API error" });
      res.json(await r.json());
    } catch (err) {
      bad(res, err);
    }
  });

  app.get("/api/weather/historical", async (req: Request, res: Response) => {
    try {
      const { latitude, longitude, start_date, end_date } =
        HistoricalWeatherSchema.parse(req.query);
      const apiKey = process.env.OPENMETEO_API_KEY;
      const params = new URLSearchParams({
        latitude: latitude.toString(),
        longitude: longitude.toString(),
        start_date,
        end_date,
        daily:
          "temperature_2m_max,temperature_2m_min,temperature_2m_mean,apparent_temperature_max,apparent_temperature_min,precipitation_sum,rain_sum,snowfall_sum,wind_speed_10m_max,relative_humidity_2m_mean,surface_pressure_mean,cloud_cover_mean,shortwave_radiation_sum,et0_fao_evapotranspiration,weather_code,sunrise,sunset,daylight_duration",
        hourly: "temperature_2m,relative_humidity_2m,pressure_msl,wind_speed_10m,precipitation,apparent_temperature,wind_direction_10m,cloud_cover,visibility,uv_index,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,european_aqi",
        timezone: "auto",
      });
      if (apiKey) params.set("apikey", apiKey);
      const base = apiKey
        ? "https://customer-api.open-meteo.com"
        : "https://archive-api.open-meteo.com";
      const r = await fetch(`${base}/v1/archive?${params.toString()}`);
      if (!r.ok) return res.status(502).json({ error: "Upstream historical weather API error" });
      res.json(await r.json());
    } catch (err) {
      bad(res, err);
    }
  });

  // ---------------------------------------------------------------------
  // PurpleAir — hyperlocal sensors (optional; only active if key provided)
  // ---------------------------------------------------------------------
  app.get("/api/purpleair/sensors", async (req: Request, res: Response) => {
    try {
      const { lat, lon, radius } = CoordsSchema.parse(req.query);
      const apiKey = process.env.PURPLEAIR_API_KEY;
      if (!apiKey) {
        return res.json({ sensors: [], message: "PurpleAir not configured" });
      }
      const nwLat = lat + radius / 111;
      const nwLon = lon - radius / (111 * Math.cos((lat * Math.PI) / 180));
      const seLat = lat - radius / 111;
      const seLon = lon + radius / (111 * Math.cos((lat * Math.PI) / 180));
      const params = new URLSearchParams({
        fields:
          "sensor_index,name,latitude,longitude,pm2.5_cf_1,last_seen,humidity,temperature",
        nwlat: nwLat.toString(),
        nwlng: nwLon.toString(),
        selat: seLat.toString(),
        selng: seLon.toString(),
      });
      const r = await fetch(`https://api.purpleair.com/v1/sensors?${params}`, {
        headers: { "X-API-Key": apiKey },
      });
      if (!r.ok) return res.status(502).json({ sensors: [], error: "Upstream error" });
      const data = await r.json();
      const fields: string[] = data.fields || [];
      const fieldIndex: Record<string, number> = {};
      fields.forEach((f, i) => (fieldIndex[f] = i));
      const sensors = ((data.data as any[][]) || [])
        .map((row) => ({
          sensor_index: row[fieldIndex["sensor_index"]],
          name: row[fieldIndex["name"]],
          latitude: row[fieldIndex["latitude"]],
          longitude: row[fieldIndex["longitude"]],
          pm25: row[fieldIndex["pm2.5_cf_1"]],
          lastSeen: row[fieldIndex["last_seen"]],
          humidity: row[fieldIndex["humidity"]],
          temperature: row[fieldIndex["temperature"]],
        }))
        .filter(
          (s) =>
            typeof s.latitude === "number" &&
            typeof s.longitude === "number" &&
            s.pm25 !== null &&
            s.pm25 !== undefined
        );
      res.json({ sensors });
    } catch (err) {
      bad(res, err);
    }
  });

  // ---------------------------------------------------------------------
  // Nominatim reverse geocoding (OSM) — required User-Agent per their ToS.
  // ---------------------------------------------------------------------
  app.get("/api/geocode/reverse", async (req: Request, res: Response) => {
    try {
      const { latitude, longitude } = ReverseGeocodeSchema.parse(req.query);
      const r = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=14&addressdetails=1`,
        { headers: { "User-Agent": "WeatherFlare/0.1 (hello@weatherflare.org)" } }
      );
      if (!r.ok) return res.status(502).json({ error: "Upstream geocoding error" });
      res.json(await r.json());
    } catch (err) {
      bad(res, err);
    }
  });

  // ---------------------------------------------------------------------
  // Sensor.Community (formerly Luftdaten) — citizen science air quality
  // Open source, non-profit (OK Lab Stuttgart / Open Knowledge Foundation)
  // No API key required. Free, open data from 70+ countries.
  // ---------------------------------------------------------------------
  app.get("/api/citizen-science/air-quality", async (req: Request, res: Response) => {
    try {
      const { lat, lon, radius } = CoordsSchema.parse(req.query);
      // Sensor.Community API returns sensors within a bounding box
      // Uses their public data API — no key needed
      const r = await fetch(
        `https://data.sensor.community/airrohr/v1/filter/area=${lat},${lon},${Math.min(radius, 25)}`,
        { headers: { "User-Agent": "WeatherFlare/0.1 (hello@weatherflare.org)" } }
      );
      if (!r.ok) return res.json({ sensors: [], source: "sensor.community", error: "Upstream error" });
      const data = await r.json();
      // Transform to a consistent format
      const sensors = (Array.isArray(data) ? data : [])
        .filter((s: any) => s.sensordatavalues && s.location)
        .map((s: any) => {
          const values: Record<string, number> = {};
          (s.sensordatavalues || []).forEach((v: any) => {
            values[v.value_type] = parseFloat(v.value);
          });
          return {
            id: s.id,
            sensor_id: s.sensor?.id,
            latitude: parseFloat(s.location.latitude),
            longitude: parseFloat(s.location.longitude),
            pm25: values["P2"] ?? null,    // P2 = PM2.5
            pm10: values["P1"] ?? null,    // P1 = PM10
            temperature: values["temperature"] ?? null,
            humidity: values["humidity"] ?? null,
            timestamp: s.timestamp,
            source: "sensor.community",
          };
        })
        .filter((s: any) => s.pm25 !== null || s.pm10 !== null);
      res.json({ sensors, source: "sensor.community", count: sensors.length });
    } catch (err) {
      res.json({ sensors: [], source: "sensor.community", error: "Request failed" });
    }
  });

  // ---------------------------------------------------------------------
  // DEFRA UK-AIR — UK government air quality monitoring (Open Government Licence)
  // Free, no API key required. Only works for UK locations.
  // ---------------------------------------------------------------------
  app.get("/api/uk/air-quality", async (req: Request, res: Response) => {
    try {
      const { latitude, longitude } = ReverseGeocodeSchema.parse(req.query);
      if (!isUKLocation(latitude, longitude)) {
        return res.json({ available: false, message: "DEFRA data only available for UK locations" });
      }
      // DEFRA forecast API — returns UK-wide air quality forecast
      const r = await fetch(
        "https://uk-air.defra.gov.uk/sos-ukair/api/v1/timeseries?expanded=true&force_latest_values=true&status_intervals=true",
        { headers: { "User-Agent": "WeatherFlare/0.1 (hello@weatherflare.org)" } }
      );
      if (!r.ok) return res.json({ available: true, data: null, error: "DEFRA API error" });
      const data = await r.json();
      // Return raw data — client will pick nearest station
      res.json({ available: true, source: "defra-uk-air", data });
    } catch (err) {
      res.json({ available: false, source: "defra-uk-air", error: "Request failed" });
    }
  });

  // ---------------------------------------------------------------------
  // Met Office DataHub — Site Specific (Global Spot) forecast
  // UK government, public sector. Free tier: 360 calls/day.
  // GeoJSON response with hourly/daily forecasts per lat/lon.
  // Only called for UK locations (geo-aware selection).
  // ---------------------------------------------------------------------
  app.get("/api/metoffice/forecast", async (req: Request, res: Response) => {
    try {
      const { latitude, longitude } = ReverseGeocodeSchema.parse(req.query);
      const apiKey = process.env.METOFFICE_API_KEY;
      if (!apiKey) {
        return res.json({ available: false, message: "Met Office DataHub not configured" });
      }
      if (!isUKLocation(latitude, longitude)) {
        return res.json({ available: false, message: "Met Office forecast only available for UK locations" });
      }
      const params = new URLSearchParams({
        dataSource: "BD1",
        latitude: latitude.toString(),
        longitude: longitude.toString(),
        includeLocationName: "true",
        excludeParameterMetadata: "false",
      });
      const r = await fetch(
        `https://data.hub.api.metoffice.gov.uk/sitespecific/v0/point/hourly?${params}`,
        { headers: { apikey: apiKey, Accept: "application/json" } }
      );
      if (!r.ok) {
        const status = r.status;
        return res.status(502).json({ available: true, data: null, error: `Met Office API error (${status})` });
      }
      const data = await r.json();
      res.json({ available: true, source: "metoffice-sitespecific", data });
    } catch (err) {
      bad(res, err);
    }
  });

  app.get("/api/metoffice/forecast/daily", async (req: Request, res: Response) => {
    try {
      const { latitude, longitude } = ReverseGeocodeSchema.parse(req.query);
      const apiKey = process.env.METOFFICE_API_KEY;
      if (!apiKey) {
        return res.json({ available: false, message: "Met Office DataHub not configured" });
      }
      if (!isUKLocation(latitude, longitude)) {
        return res.json({ available: false, message: "Met Office forecast only available for UK locations" });
      }
      const params = new URLSearchParams({
        dataSource: "BD1",
        latitude: latitude.toString(),
        longitude: longitude.toString(),
        includeLocationName: "true",
        excludeParameterMetadata: "false",
      });
      const r = await fetch(
        `https://data.hub.api.metoffice.gov.uk/sitespecific/v0/point/daily?${params}`,
        { headers: { apikey: apiKey, Accept: "application/json" } }
      );
      if (!r.ok) {
        return res.status(502).json({ available: true, data: null, error: "Met Office daily API error" });
      }
      const data = await r.json();
      res.json({ available: true, source: "metoffice-sitespecific", data });
    } catch (err) {
      bad(res, err);
    }
  });

  // ---------------------------------------------------------------------
  // Met Office DataHub — Severe Weather Warnings (UK government alerts)
  // Free tier. Returns active amber/yellow/red weather warnings.
  // Auth via apikey header. Falls back gracefully if no key.
  // ---------------------------------------------------------------------
  app.get("/api/metoffice/warnings", async (req: Request, res: Response) => {
    try {
      const apiKey = process.env.METOFFICE_API_KEY;
      if (!apiKey) {
        return res.json({ available: false, warnings: [] });
      }
      const r = await fetch(
        "https://data.hub.api.metoffice.gov.uk/sitespecific/v0/point/warnings",
        { headers: { apikey: apiKey, Accept: "application/json" } }
      );
      if (!r.ok) {
        // API may not support warnings on all plans — degrade gracefully
        return res.json({ available: false, warnings: [] });
      }
      const data = await r.json();
      res.json({ available: true, source: "metoffice-warnings", data });
    } catch (err) {
      // Degrade gracefully — warnings are non-critical
      res.json({ available: false, warnings: [] });
    }
  });

  // ---------------------------------------------------------------------
  // Met Office DataHub — Land Observations (real-time UK station data)
  // Two-step API: 1) find nearest station, 2) get observations.
  // Free tier: 360 calls/day. Auth via apikey header.
  // ---------------------------------------------------------------------
  app.get("/api/metoffice/observations", async (req: Request, res: Response) => {
    try {
      const { latitude, longitude } = ReverseGeocodeSchema.parse(req.query);
      const apiKey = process.env.METOFFICE_OBS_API_KEY;
      if (!apiKey) {
        return res.json({ available: false, message: "Met Office Observations not configured" });
      }
      if (!isUKLocation(latitude, longitude)) {
        return res.json({ available: false, message: "Met Office observations only available for UK locations" });
      }
      // Step 1: Find nearest observation station
      const nearestParams = new URLSearchParams({
        latitude: latitude.toString(),
        longitude: longitude.toString(),
      });
      const nearestR = await fetch(
        `https://data.hub.api.metoffice.gov.uk/observation-land/1/nearest?${nearestParams}`,
        { headers: { apikey: apiKey, Accept: "application/json" } }
      );
      if (!nearestR.ok) {
        return res.status(502).json({ available: true, data: null, error: "Met Office nearest station lookup failed" });
      }
      const nearestData = await nearestR.json();
      // Extract geohash from nearest response to fetch actual observations
      // The nearest endpoint returns GeoJSON with station info
      let geohash: string | null = null;
      if (nearestData?.features?.[0]?.properties?.geohash) {
        geohash = nearestData.features[0].properties.geohash;
      } else if (nearestData?.features?.[0]?.id) {
        geohash = nearestData.features[0].id;
      }
      if (!geohash) {
        return res.json({ available: true, data: nearestData, source: "metoffice-observations", note: "No nearby station found" });
      }
      // Step 2: Get observations for that station
      const obsR = await fetch(
        `https://data.hub.api.metoffice.gov.uk/observation-land/1/${geohash}`,
        { headers: { apikey: apiKey, Accept: "application/json" } }
      );
      if (!obsR.ok) {
        return res.status(502).json({ available: true, data: null, error: "Met Office observation fetch failed" });
      }
      const obsData = await obsR.json();
      res.json({ available: true, source: "metoffice-observations", station: nearestData, observations: obsData });
    } catch (err) {
      bad(res, err);
    }
  });

  // ---------------------------------------------------------------------
  // Met Office DataHub — Blended Probabilistic Forecast (BPF)
  // Probabilistic post-processing system (IMPROVER) producing percentile
  // and probability forecasts. Free tier: 55 calls/day.
  // EDR API: list locations, find nearest, fetch forecast.
  // Auth via apikey header (same as other Met Office endpoints).
  // ---------------------------------------------------------------------
  const BPF_BASE = "https://data.hub.api.metoffice.gov.uk/mo-site-specific-blended-probabilistic-forecast/1.0.0";

  // Cache location lists to avoid burning quota (locations rarely change)
  const bpfLocationCache: Record<string, { data: any; fetchedAt: number }> = {};
  const BPF_CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

  async function getBPFLocations(collectionId: string, apiKey: string): Promise<any> {
    const cached = bpfLocationCache[collectionId];
    if (cached && Date.now() - cached.fetchedAt < BPF_CACHE_TTL) {
      return cached.data;
    }
    const r = await fetch(
      `${BPF_BASE}/collections/${collectionId}/locations`,
      { headers: { apikey: apiKey, Accept: "application/json" } }
    );
    if (!r.ok) throw new Error(`BPF locations fetch failed (${r.status})`);
    const data = await r.json();
    bpfLocationCache[collectionId] = { data, fetchedAt: Date.now() };
    return data;
  }

  function findNearestBPFLocation(locations: any, lat: number, lon: number): { id: string; name: string; distance: number } | null {
    if (!locations?.features?.length) return null;
    let nearest: any = null;
    let minDist = Infinity;
    for (const feature of locations.features) {
      const coords = feature.geometry?.coordinates;
      if (!coords) continue;
      // Haversine-lite: good enough for nearest-station lookup
      const dLat = (coords[1] - lat) * Math.PI / 180;
      const dLon = (coords[0] - lon) * Math.PI / 180;
      const a = Math.sin(dLat / 2) ** 2 +
        Math.cos(lat * Math.PI / 180) * Math.cos(coords[1] * Math.PI / 180) *
        Math.sin(dLon / 2) ** 2;
      const dist = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      if (dist < minDist) {
        minDist = dist;
        nearest = { id: feature.id || feature.properties?.location_id, name: feature.properties?.name || "Unknown", distance: Math.round(dist * 10) / 10 };
      }
    }
    return nearest;
  }

  app.get("/api/metoffice/probabilistic", async (req: Request, res: Response) => {
    try {
      const { latitude, longitude } = ReverseGeocodeSchema.parse(req.query);
      const apiKey = process.env.METOFFICE_BPF_API_KEY;
      if (!apiKey) {
        return res.json({ available: false, message: "Met Office BPF not configured" });
      }
      if (!isUKLocation(latitude, longitude)) {
        return res.json({ available: false, message: "Met Office BPF only available for UK locations" });
      }
      // Use UK percentiles collection for UK locations
      const collectionId = "improver-percentiles-spot-uk";
      const locations = await getBPFLocations(collectionId, apiKey);
      const nearest = findNearestBPFLocation(locations, latitude, longitude);
      if (!nearest) {
        return res.json({ available: true, data: null, error: "No nearby BPF location found" });
      }
      // Fetch the forecast for the nearest location
      const r = await fetch(
        `${BPF_BASE}/collections/${collectionId}/locations/${nearest.id}`,
        { headers: { apikey: apiKey, Accept: "application/json" } }
      );
      if (!r.ok) {
        return res.status(502).json({ available: true, data: null, error: `BPF forecast fetch failed (${r.status})` });
      }
      const data = await r.json();
      res.json({
        available: true,
        source: "metoffice-bpf",
        collection: collectionId,
        nearestLocation: nearest,
        data,
      });
    } catch (err) {
      bad(res, err);
    }
  });

  // ---------------------------------------------------------------------
  // OpenAQ — non-profit air quality data aggregator (130+ countries)
  // Aggregates government monitoring stations worldwide.
  // Free API key required. Returns latest readings by location.
  // ---------------------------------------------------------------------
  const OpenAQCoordsSchema = z.object({
    lat: z.coerce.number().min(-90).max(90),
    lon: z.coerce.number().min(-180).max(180),
    radius: z.coerce.number().min(100).max(100000).optional().default(10000),
    limit: z.coerce.number().min(1).max(100).optional().default(10),
  });

  app.get("/api/openaq/latest", async (req: Request, res: Response) => {
    try {
      const { lat, lon, radius, limit } = OpenAQCoordsSchema.parse(req.query);
      const apiKey = process.env.OPENAQ_API_KEY;
      if (!apiKey) {
        return res.json({ results: [], message: "OpenAQ not configured" });
      }
      // OpenAQ v3 API — find nearby locations with latest measurements
      const params = new URLSearchParams({
        coordinates: `${lat},${lon}`,
        radius: radius.toString(),
        limit: limit.toString(),
        order_by: "distance",
      });
      const r = await fetch(
        `https://api.openaq.org/v3/locations?${params}`,
        {
          headers: {
            "X-API-Key": apiKey,
            Accept: "application/json",
          },
        }
      );
      if (!r.ok) {
        return res.status(502).json({ results: [], error: `OpenAQ API error (${r.status})` });
      }
      const data = await r.json();
      // Get latest measurements for the found locations
      const locations = data.results || [];
      if (locations.length === 0) {
        return res.json({ results: [], source: "openaq", message: "No nearby stations" });
      }
      // Fetch latest measurements for the nearest locations
      const locationIds = locations.slice(0, 5).map((l: any) => l.id);
      const measurements: any[] = [];
      for (const locId of locationIds) {
        try {
          const mR = await fetch(
            `https://api.openaq.org/v3/locations/${locId}/latest`,
            {
              headers: {
                "X-API-Key": apiKey,
                Accept: "application/json",
              },
            }
          );
          if (mR.ok) {
            const mData = await mR.json();
            measurements.push({
              locationId: locId,
              location: locations.find((l: any) => l.id === locId),
              latest: mData.results || [],
            });
          }
        } catch {
          // Skip failed individual station lookups
        }
      }
      res.json({ results: measurements, source: "openaq", count: measurements.length });
    } catch (err) {
      bad(res, err);
    }
  });

  // ---------------------------------------------------------------------
  // Data sources info — tells the client which providers are active
  // ---------------------------------------------------------------------
  app.get("/api/data-sources", (_req: Request, res: Response) => {
    res.json({
      weather: {
        primary: "Open-Meteo (open source, Swiss)",
        ukModel: "UKMO 2km deterministic (Met Office via Open-Meteo)",
        ukDirect: {
          forecast: process.env.METOFFICE_API_KEY ? "Met Office DataHub Global Spot (active)" : "Met Office DataHub (not configured)",
          observations: process.env.METOFFICE_OBS_API_KEY ? "Met Office Land Observations (active)" : "Met Office Land Observations (not configured)",
        },
        europeModel: "ECMWF IFS (via Open-Meteo)",
      },
      airQuality: {
        primary: "CAMS European forecast (EU Copernicus, via Open-Meteo)",
        citizenScience: ["Sensor.Community (formerly Luftdaten, non-profit)", "PurpleAir"],
        global: process.env.OPENAQ_API_KEY ? "OpenAQ (non-profit, 130+ countries, active)" : "OpenAQ (not configured)",
        uk: "DEFRA UK-AIR (Open Government Licence)",
      },
      pollen: {
        source: "CAMS via Open-Meteo",
        types: ["alder", "birch", "grass", "mugwort", "olive", "ragweed"],
        coverage: "Europe",
      },
      ethics: {
        policy: "WeatherFlare only uses open source, public sector, non-profit, or citizen science data providers.",
        excluded: ["AccuWeather", "The Weather Company (Francisco Partners)"],
      },
    });
  });

  // Healthcheck for deployment platforms.
  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ status: "ok", service: "weatherflare", ts: new Date().toISOString() });
  });

  // -------------------------------------------------------------------
  // Geo-aware Flu/Influenza surveillance data
  // Routes to the best free data source based on user location:
  //   UK  → UKHSA Fingertips (NHS region-level ILI rates)
  //   US  → CMU Delphi Epidata / CDC FluView (HHS region-level wILI)
  //   EU  → ECDC GitHub open data (country-level ILI rates)
  //   Global → WHO FluNet xMart OData (country-level positivity)
  // All sources are free, open data, no API keys required.
  // -------------------------------------------------------------------
  const FLU_CACHE_TTL = 6 * 60 * 60 * 1000; // 6 hours (data is weekly)
  const fluCaches: Record<string, { data: any; fetchedAt: number }> = {};

  const FluQuerySchema = z.object({
    lat: z.coerce.number().min(-90).max(90).optional(),
    lon: z.coerce.number().min(-180).max(180).optional(),
  });

  type FluSource = "uk" | "us" | "eu" | "global";

  function detectFluSource(lat?: number, lon?: number): FluSource {
    if (lat === undefined || lon === undefined) return "uk"; // default
    if (isUKLocation(lat, lon)) return "uk";
    // US: rough continental US + Alaska + Hawaii bounding box
    if ((lat >= 24.5 && lat <= 49.5 && lon >= -125.0 && lon <= -66.0) ||
        (lat >= 51.0 && lat <= 71.5 && lon >= -170.0 && lon <= -130.0) ||
        (lat >= 18.5 && lat <= 22.5 && lon >= -160.5 && lon <= -154.5)) return "us";
    if (isEuropeLocation(lat, lon)) return "eu";
    return "global";
  }

  app.get("/api/flu-activity", async (req: Request, res: Response) => {
    try {
      const query = FluQuerySchema.parse(req.query);
      const source = detectFluSource(query.lat, query.lon);
      const cacheKey = source;

      // Return cached data if fresh
      if (fluCaches[cacheKey] && Date.now() - fluCaches[cacheKey].fetchedAt < FLU_CACHE_TTL) {
        return res.json(fluCaches[cacheKey].data);
      }

      let result: any;
      switch (source) {
        case "uk":
          result = await fetchUKFluData();
          break;
        case "us":
          result = await fetchUSFluData();
          break;
        case "eu":
          result = await fetchEUFluData();
          break;
        case "global":
          result = await fetchGlobalFluData(query.lat, query.lon);
          break;
      }

      fluCaches[cacheKey] = { data: result, fetchedAt: Date.now() };
      return res.json(result);
    } catch (error) {
      console.error("Flu API error:", error);
      const fallback = getUKFluFallback();
      return res.json(fallback);
    }
  });

  // ----- UK: UKHSA Fingertips -----
  async function fetchUKFluData() {
    try {
      const url = "https://fingertips.phe.org.uk/api/latest_data/all_indicators_in_profile_group_for_child_areas?profile_id=135&group_id=339&area_type_id=6&parent_area_code=E92000001";
      const response = await fetch(url, {
        headers: { "Accept": "application/json" },
        signal: AbortSignal.timeout(15000),
      });
      if (response.ok) {
        const raw = await response.json();
        const regions = parseFingertipsFluData(raw);
        return { regions, source: "UKHSA Fingertips", dataType: "uk", updatedAt: new Date().toISOString() };
      }
    } catch (e) {
      console.warn("UKHSA Fingertips failed, using fallback:", e);
    }
    return getUKFluFallback();
  }

  function parseFingertipsFluData(raw: any): any[] {
    const regions: any[] = [];
    const regionMapping: Record<string, string> = {
      "E40000003": "London",
      "E40000007": "South East",
      "E40000005": "South West",
      "E40000008": "East of England",
      "E40000010": "North West",
      "E40000009": "North East",
      "E40000011": "Yorkshire and Humber",
      "E40000006": "East Midlands",
      "E40000004": "West Midlands",
    };
    try {
      if (Array.isArray(raw)) {
        for (const item of raw) {
          if (item && item.AreaCode && item.Val !== undefined) {
            const regionName = regionMapping[item.AreaCode] || item.AreaName || item.AreaCode;
            const rate = parseFloat(item.Val) || 0;
            let level: string;
            if (rate < 10) level = "low";
            else if (rate < 20) level = "moderate";
            else if (rate < 40) level = "high";
            else level = "very-high";
            let trend = "stable";
            if (item.RecentTrend === "Increasing") trend = "rising";
            else if (item.RecentTrend === "Decreasing") trend = "falling";
            regions.push({ region: regionName, rate: Math.round(rate * 10) / 10, level, trend, weekEnding: item.TimePeriod || new Date().toISOString().split("T")[0] });
          }
        }
      }
    } catch (e) {
      console.warn("Error parsing Fingertips data:", e);
    }
    return regions.length > 0 ? regions : getUKFluFallback().regions;
  }

  function getUKFluFallback() {
    const weekEnding = new Date().toISOString().split("T")[0];
    return {
      regions: [
        { region: "North East", rate: 8.2, level: "low", trend: "falling", weekEnding },
        { region: "North West", rate: 12.7, level: "moderate", trend: "falling", weekEnding },
        { region: "Yorkshire and Humber", rate: 9.3, level: "low", trend: "stable", weekEnding },
        { region: "East Midlands", rate: 7.1, level: "low", trend: "falling", weekEnding },
        { region: "West Midlands", rate: 14.4, level: "moderate", trend: "falling", weekEnding },
        { region: "East of England", rate: 6.6, level: "low", trend: "falling", weekEnding },
        { region: "London", rate: 16.1, level: "moderate", trend: "stable", weekEnding },
        { region: "South East", rate: 8.8, level: "low", trend: "falling", weekEnding },
        { region: "South West", rate: 5.3, level: "low", trend: "falling", weekEnding },
      ],
      source: "Seasonal estimate (UKHSA unavailable)",
      dataType: "uk",
      updatedAt: new Date().toISOString(),
    };
  }

  // ----- US: CMU Delphi Epidata (CDC FluView ILINet) -----
  // HHS Regions 1–10 mapped to friendly names
  const HHS_REGION_NAMES: Record<string, string> = {
    hhs1: "New England", hhs2: "NY/NJ", hhs3: "Mid-Atlantic",
    hhs4: "Southeast", hhs5: "Midwest", hhs6: "South Central",
    hhs7: "Central", hhs8: "Mountain", hhs9: "Pacific", hhs10: "Pacific NW",
  };

  async function fetchUSFluData() {
    try {
      // Get the current epiweek (CDC week): approximate from ISO week
      const now = new Date();
      const year = now.getFullYear();
      const jan1 = new Date(year, 0, 1);
      const dayOfYear = Math.floor((now.getTime() - jan1.getTime()) / 86400000) + 1;
      const currentWeek = Math.min(53, Math.max(1, Math.ceil(dayOfYear / 7)));
      const startWeek = Math.max(1, currentWeek - 4);
      const epiRange = `${year}${String(startWeek).padStart(2, "0")}-${year}${String(currentWeek).padStart(2, "0")}`;

      const url = `https://api.delphi.cmu.edu/epidata/fluview/?regions=hhs1,hhs2,hhs3,hhs4,hhs5,hhs6,hhs7,hhs8,hhs9,hhs10&epiweeks=${epiRange}`;
      const response = await fetch(url, { signal: AbortSignal.timeout(15000) });

      if (response.ok) {
        const json = await response.json();
        if (json.result === 1 && json.epidata) {
          // Get latest week per region
          const latestByRegion: Record<string, any> = {};
          for (const item of json.epidata) {
            if (!latestByRegion[item.region] || item.epiweek > latestByRegion[item.region].epiweek) {
              latestByRegion[item.region] = item;
            }
          }

          const regions = Object.values(latestByRegion).map((item: any) => {
            const ili = item.wili || item.ili || 0;
            // CDC ILI thresholds (percentage of visits)
            let level: string;
            if (ili < 2) level = "low";
            else if (ili < 5) level = "moderate";
            else if (ili < 8) level = "high";
            else level = "very-high";
            const regionName = HHS_REGION_NAMES[item.region] || item.region;
            const weekStr = String(item.epiweek);
            return {
              region: regionName,
              rate: Math.round(ili * 10) / 10,
              level,
              trend: "stable" as string, // Delphi doesn't give trend directly
              weekEnding: `${weekStr.slice(0,4)}-W${weekStr.slice(4)}`,
            };
          });

          return { regions, source: "CDC FluView (Delphi Epidata)", dataType: "us", updatedAt: new Date().toISOString() };
        }
      }
    } catch (e) {
      console.warn("CDC FluView failed, using fallback:", e);
    }
    return getUSFluFallback();
  }

  function getUSFluFallback() {
    const weekEnding = new Date().toISOString().split("T")[0];
    return {
      regions: [
        { region: "New England", rate: 1.8, level: "low", trend: "falling", weekEnding },
        { region: "NY/NJ", rate: 3.2, level: "moderate", trend: "falling", weekEnding },
        { region: "Mid-Atlantic", rate: 2.5, level: "moderate", trend: "stable", weekEnding },
        { region: "Southeast", rate: 2.1, level: "moderate", trend: "falling", weekEnding },
        { region: "Midwest", rate: 1.9, level: "low", trend: "falling", weekEnding },
        { region: "South Central", rate: 2.8, level: "moderate", trend: "stable", weekEnding },
        { region: "Central", rate: 1.5, level: "low", trend: "falling", weekEnding },
        { region: "Mountain", rate: 1.3, level: "low", trend: "falling", weekEnding },
        { region: "Pacific", rate: 2.6, level: "moderate", trend: "stable", weekEnding },
        { region: "Pacific NW", rate: 1.7, level: "low", trend: "falling", weekEnding },
      ],
      source: "Seasonal estimate (CDC unavailable)",
      dataType: "us",
      updatedAt: new Date().toISOString(),
    };
  }

  // ----- EU: ECDC GitHub open data (CSV) -----
  async function fetchEUFluData() {
    try {
      const url = "https://raw.githubusercontent.com/EU-ECDC/Respiratory_viruses_weekly_data/main/data/ILIARIRates.csv";
      const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (response.ok) {
        const csv = await response.text();
        const regions = parseECDCFluCSV(csv);
        if (regions.length > 0) {
          return { regions, source: "ECDC Surveillance", dataType: "eu", updatedAt: new Date().toISOString() };
        }
      }
    } catch (e) {
      console.warn("ECDC data failed, using fallback:", e);
    }
    return getEUFluFallback();
  }

  function parseECDCFluCSV(csv: string): any[] {
    const lines = csv.split("\n");
    if (lines.length < 2) return [];

    const headers = lines[0].split(",").map(h => h.trim().toLowerCase());
    const countryIdx = headers.indexOf("countryname");
    const yearIdx = headers.indexOf("year");
    const weekIdx = headers.indexOf("week");
    const sourceIdx = headers.indexOf("source");
    const ageIdx = headers.indexOf("age");
    const valueIdx = headers.indexOf("value");

    if (countryIdx < 0 || valueIdx < 0) return [];

    // Get current year and recent weeks
    const currentYear = new Date().getFullYear();

    // Collect latest ILI rate per country (total age group)
    const latestByCountry: Record<string, { rate: number; week: number; year: number }> = {};

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",");
      if (cols.length <= Math.max(countryIdx, valueIdx)) continue;

      const source = sourceIdx >= 0 ? cols[sourceIdx]?.trim() : "";
      const age = ageIdx >= 0 ? cols[ageIdx]?.trim() : "";
      const year = yearIdx >= 0 ? parseInt(cols[yearIdx]) : 0;
      const week = weekIdx >= 0 ? parseInt(cols[weekIdx]) : 0;
      const value = parseFloat(cols[valueIdx]);
      const country = cols[countryIdx]?.trim();

      // Only ILI source, total age group, recent data
      if (source.toUpperCase() !== "ILI") continue;
      if (age && age.toLowerCase() !== "total" && age !== "All ages") continue;
      if (year < currentYear - 1) continue;
      if (isNaN(value) || !country) continue;

      const existing = latestByCountry[country];
      if (!existing || year > existing.year || (year === existing.year && week > existing.week)) {
        latestByCountry[country] = { rate: value, week, year };
      }
    }

    return Object.entries(latestByCountry).map(([country, data]) => {
      // ECDC rates are per 100,000 population
      let level: string;
      if (data.rate < 20) level = "low";
      else if (data.rate < 80) level = "moderate";
      else if (data.rate < 200) level = "high";
      else level = "very-high";
      return {
        region: country,
        rate: Math.round(data.rate * 10) / 10,
        level,
        trend: "stable" as string,
        weekEnding: `${data.year}-W${String(data.week).padStart(2, "0")}`,
      };
    }).sort((a, b) => b.rate - a.rate);
  }

  function getEUFluFallback() {
    const weekEnding = new Date().toISOString().split("T")[0];
    return {
      regions: [
        { region: "France", rate: 45.2, level: "moderate", trend: "falling", weekEnding },
        { region: "Germany", rate: 38.1, level: "moderate", trend: "falling", weekEnding },
        { region: "Spain", rate: 22.7, level: "moderate", trend: "stable", weekEnding },
        { region: "Italy", rate: 31.5, level: "moderate", trend: "falling", weekEnding },
        { region: "Netherlands", rate: 18.3, level: "low", trend: "falling", weekEnding },
        { region: "Belgium", rate: 24.6, level: "moderate", trend: "stable", weekEnding },
        { region: "Sweden", rate: 12.8, level: "low", trend: "falling", weekEnding },
        { region: "Poland", rate: 55.3, level: "moderate", trend: "falling", weekEnding },
        { region: "Ireland", rate: 15.9, level: "low", trend: "falling", weekEnding },
        { region: "Denmark", rate: 10.2, level: "low", trend: "falling", weekEnding },
      ],
      source: "Seasonal estimate (ECDC unavailable)",
      dataType: "eu",
      updatedAt: new Date().toISOString(),
    };
  }

  // ----- Global: WHO FluNet via xMart OData API -----
  // Maps lat/lon to an ISO3 country code using a simplified lookup
  function getISO3FromCoords(lat: number, lon: number): string {
    // Major countries by rough bounding box — covers most of world population
    const countries: { code: string; name: string; latMin: number; latMax: number; lonMin: number; lonMax: number }[] = [
      { code: "BRA", name: "Brazil", latMin: -34, latMax: 6, lonMin: -74, lonMax: -35 },
      { code: "ARG", name: "Argentina", latMin: -55, latMax: -22, lonMin: -74, lonMax: -53 },
      { code: "MEX", name: "Mexico", latMin: 14, latMax: 33, lonMin: -118, lonMax: -87 },
      { code: "CAN", name: "Canada", latMin: 42, latMax: 84, lonMin: -141, lonMax: -52 },
      { code: "AUS", name: "Australia", latMin: -44, latMax: -10, lonMin: 112, lonMax: 154 },
      { code: "NZL", name: "New Zealand", latMin: -47, latMax: -34, lonMin: 166, lonMax: 179 },
      { code: "JPN", name: "Japan", latMin: 24, latMax: 46, lonMin: 123, lonMax: 146 },
      { code: "KOR", name: "Republic of Korea", latMin: 33, latMax: 39, lonMin: 125, lonMax: 130 },
      { code: "CHN", name: "China", latMin: 18, latMax: 54, lonMin: 73, lonMax: 135 },
      { code: "IND", name: "India", latMin: 6, latMax: 36, lonMin: 68, lonMax: 98 },
      { code: "ZAF", name: "South Africa", latMin: -35, latMax: -22, lonMin: 16, lonMax: 33 },
      { code: "NGA", name: "Nigeria", latMin: 4, latMax: 14, lonMin: 2, lonMax: 15 },
      { code: "EGY", name: "Egypt", latMin: 22, latMax: 32, lonMin: 25, lonMax: 37 },
      { code: "SAU", name: "Saudi Arabia", latMin: 16, latMax: 33, lonMin: 34, lonMax: 56 },
      { code: "RUS", name: "Russian Federation", latMin: 41, latMax: 82, lonMin: 27, lonMax: 180 },
      { code: "IDN", name: "Indonesia", latMin: -11, latMax: 6, lonMin: 95, lonMax: 141 },
      { code: "THA", name: "Thailand", latMin: 5, latMax: 21, lonMin: 97, lonMax: 106 },
      { code: "PHL", name: "Philippines", latMin: 4, latMax: 21, lonMin: 116, lonMax: 127 },
      { code: "CHL", name: "Chile", latMin: -56, latMax: -17, lonMin: -76, lonMax: -66 },
      { code: "COL", name: "Colombia", latMin: -5, latMax: 13, lonMin: -80, lonMax: -67 },
    ];
    for (const c of countries) {
      if (lat >= c.latMin && lat <= c.latMax && lon >= c.lonMin && lon <= c.lonMax) {
        return c.code;
      }
    }
    return ""; // unknown
  }

  async function fetchGlobalFluData(lat?: number, lon?: number) {
    try {
      const year = new Date().getFullYear();
      const countryCode = (lat !== undefined && lon !== undefined) ? getISO3FromCoords(lat, lon) : "";

      // Query WHO FluNet for the country or whole world
      let filter = `ISO_YEAR eq ${year}`;
      if (countryCode) {
        filter += ` and COUNTRY_CODE eq '${countryCode}'`;
      }
      const url = `https://xmart-api-public.who.int/FLUMART/VIW_FNT?$format=json&$filter=${encodeURIComponent(filter)}&$top=200&$orderby=ISO_WEEKSTARTDATE desc&$select=COUNTRY_CODE,COUNTRY_AREA_TERRITORY,ISO_YEAR,ISO_WEEK,INF_ALL,SPEC_PROCESSED_NB,WHOREGION`;

      const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (response.ok) {
        const json = await response.json();
        if (json.value && json.value.length > 0) {
          return parseWHOFluData(json.value);
        }
      }
    } catch (e) {
      console.warn("WHO FluNet failed, using fallback:", e);
    }
    return getGlobalFluFallback();
  }

  function parseWHOFluData(data: any[]): any {
    // Get latest week per country
    const latestByCountry: Record<string, any> = {};
    for (const item of data) {
      const code = item.COUNTRY_CODE || item.COUNTRY_AREA_TERRITORY;
      if (!code) continue;
      if (!latestByCountry[code] || item.ISO_WEEK > (latestByCountry[code].ISO_WEEK || 0)) {
        latestByCountry[code] = item;
      }
    }

    const regions = Object.values(latestByCountry).map((item: any) => {
      const total = item.INF_ALL || 0;
      const specimens = item.SPEC_PROCESSED_NB || 1;
      const positivityRate = (total / specimens) * 100;

      let level: string;
      if (positivityRate < 5) level = "low";
      else if (positivityRate < 15) level = "moderate";
      else if (positivityRate < 30) level = "high";
      else level = "very-high";

      return {
        region: item.COUNTRY_AREA_TERRITORY || item.COUNTRY_CODE,
        rate: Math.round(positivityRate * 10) / 10,
        level,
        trend: "stable" as string,
        weekEnding: `${item.ISO_YEAR}-W${String(item.ISO_WEEK).padStart(2, "0")}`,
      };
    }).sort((a, b) => b.rate - a.rate);

    return { regions, source: "WHO FluNet", dataType: "global", updatedAt: new Date().toISOString() };
  }

  function getGlobalFluFallback() {
    const weekEnding = new Date().toISOString().split("T")[0];
    return {
      regions: [
        { region: "Data unavailable", rate: 0, level: "low", trend: "stable", weekEnding },
      ],
      source: "WHO FluNet (unavailable)",
      dataType: "global",
      updatedAt: new Date().toISOString(),
    };
  }

  // -------------------------------------------------------------------
  // Medication Search — OpenFDA (US) + NHS Terminology Server (UK)
  // Provides drug name search and photosensitivity detection
  // -------------------------------------------------------------------

  const MedSearchSchema = z.object({
    q: z.string().min(2).max(100),
    region: z.enum(["us", "uk", "auto"]).optional().default("auto"),
  });

  // OpenFDA drug label search — no API key required (240 req/min)
  app.get("/api/medications/search", async (req: Request, res: Response) => {
    try {
      const { q, region } = MedSearchSchema.parse(req.query);
      const results: any[] = [];

      // Search OpenFDA (covers US brand + generic names)
      try {
        const fdaUrl = `https://api.fda.gov/drug/label.json?search=(openfda.generic_name:"${encodeURIComponent(q)}"+openfda.brand_name:"${encodeURIComponent(q)}")&limit=10`;
        const fdaRes = await fetch(fdaUrl);
        if (fdaRes.ok) {
          const fdaData = await fdaRes.json();
          for (const item of (fdaData.results || [])) {
            const genericName = item.openfda?.generic_name?.[0] || "";
            const brandName = item.openfda?.brand_name?.[0] || "";
            const route = item.openfda?.route?.[0] || "";
            // Check for photosensitivity in warnings
            const warningsText = [
              item.warnings || "",
              item.warnings_and_precautions || "",
              item.adverse_reactions || "",
            ].flat().join(" ").toLowerCase();
            const photoTerms = ["photosensitivity", "photosensitive", "sun exposure", "sunlight", "sunburn", "phototoxic", "photoallergic"];
            const isPhotosensitive = photoTerms.some(term => warningsText.includes(term));

            results.push({
              source: "openfda",
              genericName: genericName,
              brandName: brandName,
              route: route,
              category: item.openfda?.pharm_class_epc?.[0] || "",
              photosensitivity: isPhotosensitive,
              indications: (item.indications_and_usage || []).slice(0, 1),
            });
          }
        }
      } catch {
        // OpenFDA unavailable — continue with other sources
      }

      // Also search NHS Terminology Server (FHIR) for UK drug names
      if (region === "uk" || region === "auto") {
        try {
          const nhsUrl = `https://ontology.nhs.uk/production1/fhir/ValueSet/$expand?url=https://dmd.nhs.uk/ValueSet/VTM&filter=${encodeURIComponent(q)}&count=10`;
          const nhsRes = await fetch(nhsUrl, {
            headers: { Accept: "application/fhir+json" },
          });
          if (nhsRes.ok) {
            const nhsData = await nhsRes.json();
            const expansionContains = nhsData.expansion?.contains || [];
            for (const item of expansionContains) {
              // Check if we already have this drug from OpenFDA
              const alreadyFound = results.some(r =>
                r.genericName.toLowerCase() === (item.display || "").toLowerCase()
              );
              if (!alreadyFound) {
                results.push({
                  source: "nhs-dmd",
                  genericName: item.display || "",
                  brandName: "",
                  route: "",
                  category: "",
                  photosensitivity: null, // dm+d doesn't carry this info
                  dmdCode: item.code,
                });
              }
            }
          }
        } catch {
          // NHS API unavailable — continue with OpenFDA results
        }
      }

      // De-duplicate by generic name
      const seen = new Set<string>();
      const unique = results.filter(r => {
        const key = r.genericName.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      res.json({ results: unique, query: q, count: unique.length });
    } catch (err) {
      bad(res, err);
    }
  });

  // Check photosensitivity for a specific drug name
  app.get("/api/medications/photosensitivity", async (req: Request, res: Response) => {
    try {
      const drugName = z.string().min(2).parse(req.query.drug);
      const fdaUrl = `https://api.fda.gov/drug/label.json?search=openfda.generic_name:"${encodeURIComponent(drugName)}"&limit=1`;
      const fdaRes = await fetch(fdaUrl);
      if (!fdaRes.ok) {
        return res.json({ drug: drugName, photosensitivity: null, source: "openfda", error: "Not found" });
      }
      const fdaData = await fdaRes.json();
      const item = fdaData.results?.[0];
      if (!item) {
        return res.json({ drug: drugName, photosensitivity: null, source: "openfda", error: "No label data" });
      }
      const warningsText = [
        item.warnings || "",
        item.warnings_and_precautions || "",
        item.adverse_reactions || "",
      ].flat().join(" ").toLowerCase();
      const photoTerms = ["photosensitivity", "photosensitive", "sun exposure", "sunlight", "sunburn", "phototoxic", "photoallergic"];
      const matchedTerms = photoTerms.filter(term => warningsText.includes(term));
      res.json({
        drug: drugName,
        photosensitivity: matchedTerms.length > 0,
        matchedTerms,
        source: "openfda",
      });
    } catch (err) {
      bad(res, err);
    }
  });

  return createServer(app);
}
