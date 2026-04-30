import type { AirQualityData, Location } from "@shared/schema";
import { WeatherService } from "./weatherService";

interface CacheEntry {
  data: AirQualityData;
  timestamp: number;
  tileKey: string;
}

interface PurpleAirSensor {
  sensor_index: number;
  name: string;
  latitude: number;
  longitude: number;
  pm25: number;
  lastSeen: number;
  humidity?: number;
  temperature?: number;
}

const CACHE_TTL_MS = 10 * 60 * 1000;
const TILE_SIZE = 0.01;

class AirQualityCacheManager {
  private cache: Map<string, CacheEntry> = new Map();
  private purpleAirSensors: Map<string, PurpleAirSensor[]> = new Map();
  private purpleAirCacheTime: Map<string, number> = new Map();
  private pendingRequests: Map<string, Promise<AirQualityData>> = new Map();

  private getTileKey(lat: number, lon: number): string {
    const tileLat = Math.floor(lat / TILE_SIZE) * TILE_SIZE;
    const tileLon = Math.floor(lon / TILE_SIZE) * TILE_SIZE;
    return `${tileLat.toFixed(2)},${tileLon.toFixed(2)}`;
  }

  private isCacheValid(entry: CacheEntry): boolean {
    return Date.now() - entry.timestamp < CACHE_TTL_MS;
  }

  async fetchAirQuality(lat: number, lon: number, locationName?: string): Promise<AirQualityData> {
    const tileKey = this.getTileKey(lat, lon);
    
    const cached = this.cache.get(tileKey);
    if (cached && this.isCacheValid(cached)) {
      return cached.data;
    }

    const pending = this.pendingRequests.get(tileKey);
    if (pending) {
      return pending;
    }
    
    const fetchPromise = this.doFetch(lat, lon, tileKey, locationName);
    this.pendingRequests.set(tileKey, fetchPromise);
    
    try {
      const result = await fetchPromise;
      return result;
    } finally {
      this.pendingRequests.delete(tileKey);
    }
  }

  private async doFetch(lat: number, lon: number, tileKey: string, locationName?: string): Promise<AirQualityData> {
    const location: Location = {
      id: `tile-${tileKey}`,
      name: locationName || `Location ${tileKey}`,
      latitude: lat,
      longitude: lon,
      isPreset: false,
    };

    const data = await WeatherService.fetchAirQualityData(location);
    
    this.cache.set(tileKey, {
      data,
      timestamp: Date.now(),
      tileKey,
    });

    return data;
  }

  async fetchPurpleAirSensors(lat: number, lon: number, radiusKm: number = 10): Promise<PurpleAirSensor[]> {
    const tileKey = this.getTileKey(lat, lon);
    const cachedTime = this.purpleAirCacheTime.get(tileKey);

    if (cachedTime && Date.now() - cachedTime < CACHE_TTL_MS) {
      const cached = this.purpleAirSensors.get(tileKey);
      if (cached) {
        return cached;
      }
    }

    try {
      const params = new URLSearchParams({
        lat: lat.toString(),
        lon: lon.toString(),
        radius: radiusKm.toString(),
      });

      const response = await fetch(`/api/purpleair/sensors?${params}`);

      if (!response.ok) {
        console.error("[AirQualityCache] PurpleAir API error:", response.statusText);
        return [];
      }

      const data = await response.json();

      const sensors: PurpleAirSensor[] = data.sensors || [];

      this.purpleAirSensors.set(tileKey, sensors);
      this.purpleAirCacheTime.set(tileKey, Date.now());
      return sensors;
    } catch (error) {
      console.error("[AirQualityCache] Failed to fetch PurpleAir sensors:", error);
      return [];
    }
  }

  async fetchSensorCommunitySensors(lat: number, lon: number, radiusKm: number = 10): Promise<PurpleAirSensor[]> {
    try {
      const params = new URLSearchParams({
        lat: lat.toString(),
        lon: lon.toString(),
        radius: radiusKm.toString(),
      });

      const response = await fetch(`/api/citizen-science/air-quality?${params}`);

      if (!response.ok) {
        console.error("[AirQualityCache] Sensor.Community API error:", response.statusText);
        return [];
      }

      const data = await response.json();
      const rawSensors: Array<{
        id?: number;
        sensor_id?: number;
        latitude: number;
        longitude: number;
        pm25: number | null;
        pm10?: number | null;
        temperature?: number | null;
        humidity?: number | null;
        timestamp?: string;
      }> = data.sensors || [];

      // Convert Sensor.Community format to PurpleAirSensor format for map compatibility
      const sensors: PurpleAirSensor[] = rawSensors
        .filter((s) => s.pm25 !== null && s.pm25 !== undefined)
        .map((s) => ({
          sensor_index: s.sensor_id || s.id || Math.random() * 100000,
          name: `Sensor.Community #${s.sensor_id || s.id || "?"}`,
          latitude: s.latitude,
          longitude: s.longitude,
          pm25: s.pm25 as number,
          lastSeen: s.timestamp ? new Date(s.timestamp).getTime() / 1000 : Date.now() / 1000,
          humidity: s.humidity ?? undefined,
          temperature: s.temperature ?? undefined,
        }));

      return sensors;
    } catch (error) {
      console.error("[AirQualityCache] Failed to fetch Sensor.Community sensors:", error);
      return [];
    }
  }

  /**
   * Fetch sensors from PurpleAir first; if that returns nothing, fall back
   * to Sensor.Community (free, no key required).
   * Returns { sensors, source } so the UI can show which provider is active.
   */
  async fetchAllSensors(
    lat: number,
    lon: number,
    radiusKm: number = 25
  ): Promise<{ sensors: PurpleAirSensor[]; source: "purpleair" | "sensor.community" | "none" }> {
    const purpleAirSensors = await this.fetchPurpleAirSensors(lat, lon, radiusKm);
    if (purpleAirSensors.length > 0) {
      return { sensors: purpleAirSensors, source: "purpleair" };
    }

    const communitySensors = await this.fetchSensorCommunitySensors(lat, lon, radiusKm);
    if (communitySensors.length > 0) {
      return { sensors: communitySensors, source: "sensor.community" };
    }

    return { sensors: [], source: "none" };
  }

  getCacheStats(): { entries: number; oldestAge: number; newestAge: number } {
    const now = Date.now();
    let oldestAge = 0;
    let newestAge = Infinity;

    this.cache.forEach((entry) => {
      const age = now - entry.timestamp;
      if (age > oldestAge) oldestAge = age;
      if (age < newestAge) newestAge = age;
    });

    return {
      entries: this.cache.size,
      oldestAge: oldestAge / 1000,
      newestAge: newestAge === Infinity ? 0 : newestAge / 1000,
    };
  }

  clearCache(): void {
    this.cache.clear();
    this.purpleAirSensors.clear();
    this.purpleAirCacheTime.clear();
  }
}

export const airQualityCache = new AirQualityCacheManager();
export type { PurpleAirSensor };

export function calculateAQIFromPM25(pm25: number): number {
  if (pm25 <= 12) return Math.round((pm25 / 12) * 20);
  if (pm25 <= 35.4) return Math.round(20 + ((pm25 - 12) / 23.4) * 20);
  if (pm25 <= 55.4) return Math.round(40 + ((pm25 - 35.4) / 20) * 20);
  if (pm25 <= 150.4) return Math.round(60 + ((pm25 - 55.4) / 95) * 20);
  if (pm25 <= 250.4) return Math.round(80 + ((pm25 - 150.4) / 100) * 20);
  return Math.min(100, Math.round(100 + ((pm25 - 250.4) / 100) * 20));
}

export function getSensorAQIColor(pm25: number): string {
  const aqi = calculateAQIFromPM25(pm25);
  if (aqi <= 20) return "#22c55e";
  if (aqi <= 40) return "#84cc16";
  if (aqi <= 60) return "#fbbf24";
  if (aqi <= 80) return "#f97316";
  if (aqi <= 100) return "#ef4444";
  return "#7c2d12";
}
