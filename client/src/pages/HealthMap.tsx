import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { MapContainer, TileLayer, Circle, Marker, Popup, useMap, useMapEvents, Polygon, GeoJSON } from "react-leaflet";
import { useLocation as useLocationContext } from "@/contexts/LocationContext";
import { Card, CardContent } from "@/components/ui/card";
import { MapPin, Wind, Droplets, AlertTriangle, CheckCircle, Info, RefreshCw, Clock, WifiOff, Activity, Thermometer, Brain, Sun, HeartPulse, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { airQualityCache, getSensorAQIColor, calculateAQIFromPM25, type PurpleAirSensor } from "@/lib/airQualityCache";
import type { AirQualityData, WeatherData } from "@shared/schema";
import { WeatherService } from "@/lib/weatherService";
import { HealthScoreCalculator } from "@/lib/healthScoreCalculator";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import voronoi from "@turf/voronoi";
import { featureCollection, point } from "@turf/helpers";
import bboxClip from "@turf/bbox-clip";

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

// ============================================================
// Layer type definition
// ============================================================
type MapLayer = "air-quality" | "flu" | "pollen" | "migraine" | "uv" | "health-risk";

// ============================================================
// Air Quality helpers (unchanged from original)
// ============================================================
function getAQIColor(aqi: number | undefined): string {
  if (!aqi) return "#22c55e";
  if (aqi <= 20) return "#22c55e";
  if (aqi <= 40) return "#84cc16";
  if (aqi <= 60) return "#fbbf24";
  if (aqi <= 80) return "#f97316";
  if (aqi <= 100) return "#ef4444";
  return "#7c2d12";
}

function getAQILevel(aqi: number | undefined): { level: string; description: string; icon: React.ReactNode } {
  if (!aqi) return { level: "Unknown", description: "No data available", icon: <Info className="w-5 h-5" /> };
  if (aqi <= 20) return { level: "Good", description: "Air quality is excellent. Enjoy outdoor activities!", icon: <CheckCircle className="w-5 h-5 text-green-600" /> };
  if (aqi <= 40) return { level: "Fair", description: "Air quality is acceptable for most people.", icon: <CheckCircle className="w-5 h-5 text-lime-600" /> };
  if (aqi <= 60) return { level: "Moderate", description: "Sensitive groups may experience mild effects.", icon: <AlertTriangle className="w-5 h-5 text-yellow-600" /> };
  if (aqi <= 80) return { level: "Poor", description: "Consider reducing prolonged outdoor activity.", icon: <AlertTriangle className="w-5 h-5 text-orange-600" /> };
  if (aqi <= 100) return { level: "Very Poor", description: "Limit outdoor activities. Stay indoors if sensitive.", icon: <AlertTriangle className="w-5 h-5 text-red-600" /> };
  return { level: "Severe", description: "Avoid outdoor activities. Air is hazardous.", icon: <AlertTriangle className="w-5 h-5 text-red-900" /> };
}

// Shape-coded severity for colourblind accessibility:
//   Circle  = Good (green)     — AQI 0–40
//   Square  = Moderate (amber) — AQI 41–80
//   Triangle = Poor (red)      — AQI 81+
type SeverityShape = "circle" | "square" | "triangle";

function getSeverityShape(aqi: number): SeverityShape {
  if (aqi <= 40) return "circle";
  if (aqi <= 80) return "square";
  return "triangle";
}

function getSeverityShapeFromLevel(level: string): SeverityShape {
  switch (level) {
    case "low": return "circle";
    case "moderate": return "square";
    case "high":
    case "very-high": return "triangle";
    default: return "circle";
  }
}

function getShapeSVG(shape: SeverityShape, color: string, size: number, label: string): string {
  const s = size;
  const half = s / 2;
  const stroke = "white";
  const sw = 2;
  if (shape === "circle") {
    return `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}">
      <circle cx="${half}" cy="${half}" r="${half - sw}" fill="${color}" stroke="${stroke}" stroke-width="${sw}"/>
      <text x="${half}" y="${half}" text-anchor="middle" dominant-baseline="central" fill="white" font-size="10" font-weight="bold">${label}</text>
    </svg>`;
  }
  if (shape === "square") {
    return `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}">
      <rect x="${sw}" y="${sw}" width="${s - sw * 2}" height="${s - sw * 2}" rx="3" fill="${color}" stroke="${stroke}" stroke-width="${sw}"/>
      <text x="${half}" y="${half}" text-anchor="middle" dominant-baseline="central" fill="white" font-size="10" font-weight="bold">${label}</text>
    </svg>`;
  }
  // triangle
  const pad = sw;
  return `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}">
    <polygon points="${half},${pad} ${s - pad},${s - pad} ${pad},${s - pad}" fill="${color}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
    <text x="${half}" y="${half + 3}" text-anchor="middle" dominant-baseline="central" fill="white" font-size="9" font-weight="bold">${label}</text>
  </svg>`;
}

function createSensorIcon(pm25: number): L.DivIcon {
  const color = getSensorAQIColor(pm25);
  const aqi = calculateAQIFromPM25(pm25);
  const shape = getSeverityShape(aqi);
  const svg = getShapeSVG(shape, color, 32, String(aqi));
  return L.divIcon({
    className: 'custom-sensor-icon',
    html: svg,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

// React component for shape indicators used in legends and lists
function ShapeIndicator({ shape, color, size = 16, className = "" }: { shape: SeverityShape; color: string; size?: number; className?: string }) {
  if (shape === "circle") {
    return <div className={`rounded-full flex-shrink-0 ${className}`} style={{ backgroundColor: color, width: size, height: size }} aria-hidden="true" />;
  }
  if (shape === "square") {
    return <div className={`rounded-sm flex-shrink-0 ${className}`} style={{ backgroundColor: color, width: size, height: size }} aria-hidden="true" />;
  }
  // triangle via CSS clip-path
  return (
    <div
      className={`flex-shrink-0 ${className}`}
      style={{
        backgroundColor: color,
        width: size,
        height: size,
        clipPath: "polygon(50% 0%, 100% 100%, 0% 100%)",
      }}
      aria-hidden="true"
    />
  );
}

interface VoronoiZone {
  coordinates: [number, number][];
  color: string;
  sensor: PurpleAirSensor;
}

function generateVoronoiZones(
  sensors: PurpleAirSensor[],
  bounds: { north: number; south: number; east: number; west: number }
): VoronoiZone[] {
  if (sensors.length < 1) return [];
  const bbox: [number, number, number, number] = [bounds.west, bounds.south, bounds.east, bounds.north];
  const points = featureCollection(sensors.map((s, idx) => point([s.longitude, s.latitude], { idx })));
  try {
    const voronoiPolygons = voronoi(points, { bbox });
    if (!voronoiPolygons || !voronoiPolygons.features) return [];
    const zones: VoronoiZone[] = [];
    voronoiPolygons.features.forEach((feature, idx) => {
      if (!feature || !feature.geometry) return;
      const sensor = sensors[idx];
      if (!sensor) return;
      try {
        const clipped = bboxClip(feature, bbox);
        if (!clipped || !clipped.geometry || !clipped.geometry.coordinates) return;
        const coords = clipped.geometry.coordinates[0] as [number, number][];
        if (!coords || coords.length < 3) return;
        const leafletCoords: [number, number][] = coords.map((c) => [c[1], c[0]] as [number, number]);
        zones.push({ coordinates: leafletCoords, color: getSensorAQIColor(sensor.pm25), sensor });
      } catch (e) { console.warn("Error clipping Voronoi zone:", e); }
    });
    return zones;
  } catch (e) { console.warn("Error generating Voronoi:", e); return []; }
}

// ============================================================
// Flu Activity helpers
// ============================================================
interface FluRegionData {
  region: string;
  rate: number;        // ILI rate (per 100k for UK/EU, % for US, positivity % for WHO)
  level: "low" | "moderate" | "high" | "very-high";
  trend: "rising" | "falling" | "stable";
  weekEnding: string;
}

// dataType returned by API indicates which source was used
type FluDataType = "uk" | "us" | "eu" | "global";

function getFluColor(level: string): string {
  switch (level) {
    case "low": return "#22c55e";
    case "moderate": return "#fbbf24";
    case "high": return "#f97316";
    case "very-high": return "#ef4444";
    default: return "#94a3b8";
  }
}

function getFluLevelLabel(level: string): string {
  switch (level) {
    case "low": return "Low";
    case "moderate": return "Moderate";
    case "high": return "High";
    case "very-high": return "Very High";
    default: return "Unknown";
  }
}

// NHS regions as approximate bounding polygons (simplified)
const NHS_REGIONS: Record<string, [number, number][]> = {
  "North East": [[55.8, -2.7], [55.8, -0.8], [54.4, -0.8], [54.4, -2.7]],
  "North West": [[55.0, -3.6], [55.0, -2.0], [53.0, -2.0], [53.0, -3.6]],
  "Yorkshire and Humber": [[54.5, -2.0], [54.5, 0.0], [53.3, 0.0], [53.3, -2.0]],
  "East Midlands": [[53.3, -1.8], [53.3, 0.3], [52.1, 0.3], [52.1, -1.8]],
  "West Midlands": [[53.0, -3.2], [53.0, -1.4], [52.0, -1.4], [52.0, -3.2]],
  "East of England": [[52.7, -0.5], [52.7, 1.8], [51.5, 1.8], [51.5, -0.5]],
  "London": [[51.7, -0.5], [51.7, 0.3], [51.3, 0.3], [51.3, -0.5]],
  "South East": [[51.5, -1.5], [51.5, 1.4], [50.7, 1.4], [50.7, -1.5]],
  "South West": [[52.0, -5.7], [52.0, -1.5], [50.0, -1.5], [50.0, -5.7]],
};

// US HHS Regions — approximate bounding polygons
const HHS_REGIONS: Record<string, [number, number][]> = {
  "New England":  [[47.5, -73.7], [47.5, -67.0], [41.0, -67.0], [41.0, -73.7]],
  "NY/NJ":        [[45.0, -79.8], [45.0, -73.7], [38.9, -73.7], [38.9, -79.8]],
  "Mid-Atlantic": [[42.0, -79.8], [42.0, -74.0], [36.5, -74.0], [36.5, -79.8]],
  "Southeast":    [[36.6, -91.7], [36.6, -75.5], [24.5, -75.5], [24.5, -91.7]],
  "Midwest":      [[49.4, -92.0], [49.4, -80.5], [36.5, -80.5], [36.5, -92.0]],
  "South Central":[[37.0, -106.6], [37.0, -88.0], [25.8, -88.0], [25.8, -106.6]],
  "Central":      [[43.5, -104.0], [43.5, -89.1], [36.0, -89.1], [36.0, -104.0]],
  "Mountain":     [[49.0, -117.0], [49.0, -104.0], [31.3, -104.0], [31.3, -117.0]],
  "Pacific":      [[42.0, -124.4], [42.0, -114.0], [32.5, -114.0], [32.5, -124.4]],
  "Pacific NW":   [[49.0, -124.8], [49.0, -116.9], [42.0, -116.9], [42.0, -124.8]],
};

// ============================================================
// Map events component
// ============================================================
interface MapEventsProps {
  onMoveEnd: (center: L.LatLng, zoom: number, bounds: L.LatLngBounds) => void;
  initialCenter: [number, number];
}

function MapEvents({ onMoveEnd, initialCenter }: MapEventsProps) {
  const map = useMap();
  const hasSetInitial = useRef(false);
  const lastUserCenter = useRef<string | null>(null);

  useEffect(() => {
    const centerKey = `${initialCenter[0].toFixed(4)},${initialCenter[1].toFixed(4)}`;
    const isDefaultLocation = Math.abs(initialCenter[0] - 51.5074) < 0.01 && Math.abs(initialCenter[1] - (-0.1278)) < 0.01;
    if (!hasSetInitial.current) {
      map.setView(initialCenter, 14);
      hasSetInitial.current = true;
      lastUserCenter.current = centerKey;
      const bounds = map.getBounds();
      onMoveEnd(map.getCenter(), map.getZoom(), bounds);
    } else if (!isDefaultLocation && centerKey !== lastUserCenter.current) {
      map.setView(initialCenter, 14);
      lastUserCenter.current = centerKey;
      const bounds = map.getBounds();
      onMoveEnd(map.getCenter(), map.getZoom(), bounds);
    }
  }, [map, initialCenter, onMoveEnd]);

  useMapEvents({
    moveend: () => {
      const center = map.getCenter();
      const zoom = map.getZoom();
      const bounds = map.getBounds();
      onMoveEnd(center, zoom, bounds);
    },
  });
  return null;
}

// ============================================================
// Layer Switcher component
// ============================================================
function LayerSwitcher({ activeLayer, onChange }: { activeLayer: MapLayer; onChange: (layer: MapLayer) => void }) {
  const layers: { id: MapLayer; label: string; icon: React.ReactNode; available: boolean }[] = [
    { id: "air-quality", label: "Air Quality", icon: <Wind className="w-4 h-4" />, available: true },
    { id: "flu", label: "Flu & COVID", icon: <Activity className="w-4 h-4" />, available: true },
    { id: "pollen", label: "Pollen", icon: <Droplets className="w-4 h-4" />, available: true },
    { id: "migraine", label: "Migraine", icon: <Brain className="w-4 h-4" />, available: true },
    { id: "uv", label: "UV Risk", icon: <Sun className="w-4 h-4" />, available: true },
    { id: "health-risk", label: "Health Risk", icon: <HeartPulse className="w-4 h-4" />, available: true },
  ];

  return (
    <div className="flex gap-2 justify-center mb-4 flex-wrap" role="tablist" aria-label="Map data layers">
      {layers.map((layer) => (
        <button
          key={layer.id}
          role="tab"
          aria-selected={activeLayer === layer.id}
          aria-controls={`panel-${layer.id}`}
          onClick={() => layer.available && onChange(layer.id)}
          disabled={!layer.available}
          className={`
            flex items-center gap-2 px-3 py-2 rounded-full text-sm font-medium transition-all
            min-h-[44px]
            ${activeLayer === layer.id
              ? "bg-white text-[#1d6a8d] shadow-md"
              : layer.available
                ? "bg-white/20 text-white/90 hover:bg-white/30"
                : "bg-white/10 text-white/40 cursor-not-allowed"
            }
          `}
        >
          {layer.icon}
          {layer.label}
        </button>
      ))}
    </div>
  );
}

// ============================================================
// Main HealthMap component
// ============================================================
export function HealthMap() {
  const locationContext = useLocationContext();
  const [activeLayer, setActiveLayer] = useState<MapLayer>("air-quality");

  // Air quality state
  const [airQualityData, setAirQualityData] = useState<AirQualityData | null>(null);
  const [purpleAirSensors, setPurpleAirSensors] = useState<PurpleAirSensor[]>([]);
  const [sensorSource, setSensorSource] = useState<"purpleair" | "sensor.community" | "none">("none");
  const [loading, setLoading] = useState(false);
  const [sensorWarning, setSensorWarning] = useState<string | null>(null);
  const [lastFetch, setLastFetch] = useState<Date | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number] | null>(null);
  const [mapBounds, setMapBounds] = useState<{ north: number; south: number; east: number; west: number } | null>(null);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const lastFetchedCenter = useRef<string | null>(null);

  // Flu state
  const [fluData, setFluData] = useState<FluRegionData[]>([]);
  const [fluDataType, setFluDataType] = useState<FluDataType>("uk");
  const [fluSource, setFluSource] = useState<string>("");
  const [fluLoading, setFluLoading] = useState(false);
  const [fluError, setFluError] = useState<string | null>(null);
  const [fluSubLayer, setFluSubLayer] = useState<"flu" | "covid" | "rsv">("flu");

  // Weather data state (for migraine, UV, health-risk layers)
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  const defaultCenter: [number, number] = [51.5074, -0.1278];
  const userLocation: [number, number] = locationContext.currentLocation
    ? [locationContext.currentLocation.latitude, locationContext.currentLocation.longitude]
    : defaultCenter;

  const currentCenter = mapCenter || userLocation;

  const voronoiZones = useMemo(() => {
    if (!mapBounds || purpleAirSensors.length < 3) return [];
    return generateVoronoiZones(purpleAirSensors, mapBounds);
  }, [purpleAirSensors, mapBounds]);

  const safeSpace = useMemo(() => {
    if (purpleAirSensors.length < 2) return null;
    const sortedSensors = [...purpleAirSensors].sort((a, b) => a.pm25 - b.pm25);
    const bestSensor = sortedSensors[0];
    const worstSensor = sortedSensors[sortedSensors.length - 1];
    if (bestSensor.pm25 >= worstSensor.pm25 * 0.8) return null;
    const userLat = userLocation[0];
    const userLon = userLocation[1];
    const distanceKm = Math.sqrt(
      Math.pow((bestSensor.latitude - userLat) * 111, 2) +
      Math.pow((bestSensor.longitude - userLon) * 111 * Math.cos(userLat * Math.PI / 180), 2)
    );
    let direction = "";
    const latDiff = bestSensor.latitude - userLat;
    const lonDiff = bestSensor.longitude - userLon;
    if (Math.abs(latDiff) > Math.abs(lonDiff)) {
      direction = latDiff > 0 ? "north" : "south";
    } else {
      direction = lonDiff > 0 ? "east" : "west";
    }
    return {
      sensor: bestSensor,
      distanceKm: distanceKm.toFixed(1),
      direction,
      aqi: calculateAQIFromPM25(bestSensor.pm25),
      color: getSensorAQIColor(bestSensor.pm25),
    };
  }, [purpleAirSensors, userLocation]);

  // Fetch air quality data
  const fetchDataForLocation = useCallback(async (lat: number, lon: number, force: boolean = false) => {
    const centerKey = `${lat.toFixed(3)},${lon.toFixed(3)}`;
    if (!force && centerKey === lastFetchedCenter.current) return;
    setLoading(true);
    setSensorWarning(null);

    let aqData: AirQualityData | null = null;
    try {
      aqData = await airQualityCache.fetchAirQuality(lat, lon, locationContext.currentLocation?.locationName);
    } catch (error) { console.error("Failed to fetch air quality:", error); }

    let sensorResult: { sensors: PurpleAirSensor[]; source: "purpleair" | "sensor.community" | "none" } = { sensors: [], source: "none" };
    try {
      sensorResult = await airQualityCache.fetchAllSensors(lat, lon, 25);
    } catch (error) { console.error("Failed to fetch sensor data:", error); }

    setAirQualityData(aqData);
    setPurpleAirSensors(sensorResult.sensors);
    setSensorSource(sensorResult.source);

    if (sensorResult.source === "none") {
      if (!aqData) {
        setSensorWarning("Air quality and sensor data temporarily unavailable. Map tiles are still shown.");
      } else {
        setSensorWarning("Live sensor data unavailable. Showing modelled air quality from Open-Meteo.");
      }
    } else if (sensorResult.source === "sensor.community") {
      setSensorWarning("PurpleAir unavailable. Showing Sensor.Community data instead.");
    }

    setLastFetch(new Date());
    lastFetchedCenter.current = centerKey;
    setLoading(false);
  }, [locationContext.currentLocation?.locationName]);

  // Fetch flu data from our API — passes user location for geo-routing
  const fetchFluData = useCallback(async () => {
    setFluLoading(true);
    setFluError(null);
    try {
      const params = new URLSearchParams();
      if (locationContext.currentLocation) {
        params.set("lat", String(locationContext.currentLocation.latitude));
        params.set("lon", String(locationContext.currentLocation.longitude));
      }
      const response = await fetch(`/api/flu-activity?${params.toString()}`);
      if (!response.ok) throw new Error("Failed to fetch flu data");
      const data = await response.json();
      setFluData(data.regions || []);
      setFluDataType(data.dataType || "uk");
      setFluSource(data.source || "");
    } catch (error) {
      console.error("Failed to fetch flu data:", error);
      setFluError("Flu activity data temporarily unavailable.");
      setFluData([
        { region: "North East", rate: 8.2, level: "low", trend: "stable", weekEnding: "2026-04-12" },
        { region: "North West", rate: 15.7, level: "moderate", trend: "falling", weekEnding: "2026-04-12" },
        { region: "Yorkshire and Humber", rate: 11.3, level: "low", trend: "falling", weekEnding: "2026-04-12" },
        { region: "East Midlands", rate: 9.1, level: "low", trend: "stable", weekEnding: "2026-04-12" },
        { region: "West Midlands", rate: 18.4, level: "moderate", trend: "rising", weekEnding: "2026-04-12" },
        { region: "East of England", rate: 7.6, level: "low", trend: "falling", weekEnding: "2026-04-12" },
        { region: "London", rate: 22.1, level: "high", trend: "rising", weekEnding: "2026-04-12" },
        { region: "South East", rate: 12.8, level: "moderate", trend: "stable", weekEnding: "2026-04-12" },
        { region: "South West", rate: 6.3, level: "low", trend: "falling", weekEnding: "2026-04-12" },
      ]);
      setFluDataType("uk");
    } finally {
      setFluLoading(false);
    }
  }, [locationContext.currentLocation]);

  useEffect(() => {
    if (locationContext.currentLocation) {
      fetchDataForLocation(locationContext.currentLocation.latitude, locationContext.currentLocation.longitude);
    }
  }, [locationContext.currentLocation, fetchDataForLocation]);

  // Fetch flu data when flu layer is first selected
  useEffect(() => {
    if (activeLayer === "flu" && fluData.length === 0) {
      fetchFluData();
    }
  }, [activeLayer, fluData.length, fetchFluData]);

  // Fetch weather data when migraine/UV/health-risk layer is selected
  useEffect(() => {
    const needsWeather = activeLayer === "migraine" || activeLayer === "uv" || activeLayer === "health-risk";
    if (needsWeather && !weatherData && locationContext.currentLocation) {
      setWeatherLoading(true);
      WeatherService.fetchWeatherData(locationContext.currentLocation)
        .then((data) => setWeatherData(data))
        .catch((err) => console.error("Failed to fetch weather for map:", err))
        .finally(() => setWeatherLoading(false));
    }
  }, [activeLayer, weatherData, locationContext.currentLocation]);

  const handleMapMoveEnd = useCallback((center: L.LatLng, zoom: number, bounds: L.LatLngBounds) => {
    setMapBounds({
      north: bounds.getNorth(),
      south: bounds.getSouth(),
      east: bounds.getEast(),
      west: bounds.getWest(),
    });
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      const lat = center.lat;
      const lon = center.lng;
      setMapCenter([lat, lon]);
      fetchDataForLocation(lat, lon);
    }, 500);
  }, [fetchDataForLocation]);

  const handleRefresh = () => {
    if (activeLayer === "air-quality" || activeLayer === "pollen") {
      fetchDataForLocation(currentCenter[0], currentCenter[1], true);
    } else if (activeLayer === "flu") {
      fetchFluData();
    } else if ((activeLayer === "migraine" || activeLayer === "uv" || activeLayer === "health-risk") && locationContext.currentLocation) {
      setWeatherLoading(true);
      setWeatherData(null);
      WeatherService.fetchWeatherData(locationContext.currentLocation)
        .then((data) => setWeatherData(data))
        .catch((err) => console.error("Failed to refresh weather:", err))
        .finally(() => setWeatherLoading(false));
    }
  };

  const aqiInfo = getAQILevel(airQualityData?.aqi);
  const aqiColor = getAQIColor(airQualityData?.aqi);

  // Find user's flu region — UK/US use polygon hit-test, others use first result
  const userFluRegion = useMemo(() => {
    if (!locationContext.currentLocation || fluData.length === 0) return null;
    const lat = locationContext.currentLocation.latitude;
    const lon = locationContext.currentLocation.longitude;

    // Use polygon lookup for UK and US
    const regionLookup = fluDataType === "uk" ? NHS_REGIONS : fluDataType === "us" ? HHS_REGIONS : null;
    if (regionLookup) {
      for (const region of fluData) {
        const bounds = regionLookup[region.region];
        if (bounds) {
          const lats = bounds.map(b => b[0]);
          const lons = bounds.map(b => b[1]);
          if (lat >= Math.min(...lats) && lat <= Math.max(...lats) &&
              lon >= Math.min(...lons) && lon <= Math.max(...lons)) {
            return region;
          }
        }
      }
    }

    // EU/Global: API already returns data for user's country
    return fluData[0];
  }, [locationContext.currentLocation, fluData, fluDataType]);

  const pageTitle = activeLayer === "air-quality" ? "Air Quality Map"
    : activeLayer === "flu" ? "Flu & COVID Map"
    : activeLayer === "migraine" ? "Migraine Risk Map"
    : activeLayer === "uv" ? "UV Risk Map"
    : activeLayer === "health-risk" ? "Health Risk Map"
    : "Pollen Map";

  const isLoading = activeLayer === "flu" ? fluLoading
    : (activeLayer === "migraine" || activeLayer === "uv" || activeLayer === "health-risk") ? weatherLoading
    : loading;

  return (
    <div className="min-h-screen bg-[#1d6a8d] pb-20">
      <div className="container mx-auto py-6 px-4 max-w-4xl">
        <div className="text-center mb-4">
          <h1 className="text-3xl font-bold text-white mb-2">Health Map</h1>
          <div className="flex items-center justify-center gap-4 text-white/90">
            {locationContext.currentLocation && (
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4" />
                <span className="text-sm font-bold">
                  {locationContext.currentLocation.locationName || "Current Location"}
                </span>
              </div>
            )}
            {lastFetch && activeLayer === "air-quality" && (
              <div className="flex items-center gap-1 text-xs text-white/70">
                <Clock className="w-3 h-3" />
                <span>Updated {lastFetch.toLocaleTimeString()}</span>
              </div>
            )}
          </div>
        </div>

        {/* Layer Switcher */}
        <LayerSwitcher activeLayer={activeLayer} onChange={setActiveLayer} />

        {/* Map Card */}
        <Card className="bg-white border-2 border-[#42b59e] rounded-xl overflow-hidden mb-4">
          <div className="h-[300px] sm:h-[400px] relative">
            <MapContainer center={userLocation} zoom={activeLayer === "flu" ? 6 : 14} className="h-full w-full" zoomControl={true}>
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <MapEvents onMoveEnd={handleMapMoveEnd} initialCenter={userLocation} />

              {/* AIR QUALITY LAYER */}
              {activeLayer === "air-quality" && (
                <>
                  {airQualityData && (
                    <Polygon
                      positions={[[60.9, -8.2], [60.9, 1.8], [49.9, 1.8], [49.9, -8.2]]}
                      pathOptions={{ color: aqiColor, fillColor: aqiColor, fillOpacity: 0.25, weight: 0 }}
                    />
                  )}
                  {voronoiZones.map((zone, idx) => (
                    <Polygon
                      key={`zone-${zone.sensor.sensor_index}-${idx}`}
                      positions={zone.coordinates}
                      pathOptions={{ color: zone.color, fillColor: zone.color, fillOpacity: 0.4, weight: 2, opacity: 0.7 }}
                    />
                  ))}
                  {purpleAirSensors.length > 0 && purpleAirSensors.length < 3 && purpleAirSensors.map((sensor) => (
                    <Circle
                      key={`fallback-${sensor.sensor_index}`}
                      center={[sensor.latitude, sensor.longitude]}
                      radius={2000}
                      pathOptions={{ color: getSensorAQIColor(sensor.pm25), fillColor: getSensorAQIColor(sensor.pm25), fillOpacity: 0.35, weight: 2 }}
                    />
                  ))}
                  {purpleAirSensors.map((sensor) => (
                    <Marker key={sensor.sensor_index} position={[sensor.latitude, sensor.longitude]} icon={createSensorIcon(sensor.pm25)}>
                      <Popup>
                        <div className="text-center min-w-[140px]">
                          <strong className="text-sm">{sensor.name}</strong>
                          <div className="mt-2 space-y-1">
                            <div className="flex justify-between text-xs">
                              <span>PM2.5:</span>
                              <span className="font-bold">{sensor.pm25.toFixed(1)} µg/m³</span>
                            </div>
                            <div className="flex justify-between text-xs">
                              <span>AQI:</span>
                              <span className="font-bold px-2 py-0.5 rounded text-white" style={{ backgroundColor: getSensorAQIColor(sensor.pm25) }}>
                                {calculateAQIFromPM25(sensor.pm25)}
                              </span>
                            </div>
                            {sensor.temperature && (
                              <div className="flex justify-between text-xs">
                                <span>Temp:</span>
                                <span>{((sensor.temperature - 32) * 5/9).toFixed(1)}°C</span>
                              </div>
                            )}
                            {sensor.humidity && (
                              <div className="flex justify-between text-xs">
                                <span>Humidity:</span>
                                <span>{sensor.humidity.toFixed(0)}%</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </Popup>
                    </Marker>
                  ))}
                </>
              )}

              {/* FLU ACTIVITY LAYER — UK: NHS region polygons */}
              {activeLayer === "flu" && fluDataType === "uk" && fluData.map((region) => {
                const bounds = NHS_REGIONS[region.region];
                if (!bounds) return null;
                return (
                  <Polygon
                    key={region.region}
                    positions={bounds}
                    pathOptions={{
                      color: getFluColor(region.level),
                      fillColor: getFluColor(region.level),
                      fillOpacity: 0.4,
                      weight: 2,
                      opacity: 0.8,
                    }}
                  >
                    <Popup>
                      <div className="min-w-[160px]">
                        <strong className="text-sm">{region.region}</strong>
                        <div className="mt-2 space-y-1">
                          <div className="flex justify-between text-xs">
                            <span>Activity:</span>
                            <span className="font-bold px-2 py-0.5 rounded text-white" style={{ backgroundColor: getFluColor(region.level) }}>
                              {getFluLevelLabel(region.level)}
                            </span>
                          </div>
                          <div className="flex justify-between text-xs">
                            <span>Rate:</span>
                            <span className="font-bold">{region.rate}{fluDataType === "uk" ? "/100k" : "%"}</span>
                          </div>
                          <div className="flex justify-between text-xs">
                            <span>Trend:</span>
                            <span className="font-bold">
                              {region.trend === "rising" ? "↑ Rising" : region.trend === "falling" ? "↓ Falling" : "→ Stable"}
                            </span>
                          </div>
                          <div className="text-xs text-gray-400 mt-1">
                            Week ending {region.weekEnding}
                          </div>
                        </div>
                      </div>
                    </Popup>
                  </Polygon>
                );
              })}

              {/* FLU ACTIVITY LAYER — US: HHS region polygons */}
              {activeLayer === "flu" && fluDataType === "us" && fluData.map((region) => {
                const bounds = HHS_REGIONS[region.region];
                if (!bounds) return null;
                return (
                  <Polygon
                    key={region.region}
                    positions={bounds}
                    pathOptions={{
                      color: getFluColor(region.level),
                      fillColor: getFluColor(region.level),
                      fillOpacity: 0.4,
                      weight: 2,
                      opacity: 0.8,
                    }}
                  >
                    <Popup>
                      <div className="min-w-[160px]">
                        <strong className="text-sm">{region.region}</strong>
                        <div className="mt-2 space-y-1">
                          <div className="flex justify-between text-xs">
                            <span>Activity:</span>
                            <span className="font-bold px-2 py-0.5 rounded text-white" style={{ backgroundColor: getFluColor(region.level) }}>
                              {getFluLevelLabel(region.level)}
                            </span>
                          </div>
                          <div className="flex justify-between text-xs">
                            <span>wILI:</span>
                            <span className="font-bold">{region.rate}%</span>
                          </div>
                          <div className="flex justify-between text-xs">
                            <span>Trend:</span>
                            <span className="font-bold">
                              {region.trend === "rising" ? "↑ Rising" : region.trend === "falling" ? "↓ Falling" : "→ Stable"}
                            </span>
                          </div>
                          <div className="text-xs text-gray-400 mt-1">
                            Week {region.weekEnding}
                          </div>
                        </div>
                      </div>
                    </Popup>
                  </Polygon>
                );
              })}

              {/* FLU ACTIVITY LAYER — EU/Global: show a large overlay circle at user location */}
              {activeLayer === "flu" && fluDataType !== "uk" && fluDataType !== "us" && userFluRegion && (
                <Circle
                  center={userLocation}
                  radius={50000}
                  pathOptions={{
                    color: getFluColor(userFluRegion.level),
                    fillColor: getFluColor(userFluRegion.level),
                    fillOpacity: 0.25,
                    weight: 2,
                  }}
                >
                  <Popup>
                    <div className="min-w-[160px]">
                      <strong className="text-sm">{userFluRegion.region}</strong>
                      <div className="mt-2 space-y-1">
                        <div className="flex justify-between text-xs">
                          <span>Activity:</span>
                          <span className="font-bold px-2 py-0.5 rounded text-white" style={{ backgroundColor: getFluColor(userFluRegion.level) }}>
                            {getFluLevelLabel(userFluRegion.level)}
                          </span>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span>{fluDataType === "global" ? "Positivity:" : "Rate:"}</span>
                          <span className="font-bold">{userFluRegion.rate}{fluDataType === "eu" ? "/100k" : "%"}</span>
                        </div>
                        <div className="text-xs text-gray-400 mt-1">
                          Source: {fluSource}
                        </div>
                      </div>
                    </div>
                  </Popup>
                </Circle>
              )}

              {/* POLLEN LAYER — uses existing air quality pollen data */}
              {activeLayer === "pollen" && airQualityData && (
                <>
                  <Circle
                    center={userLocation}
                    radius={5000}
                    pathOptions={{
                      color: (airQualityData.grassPollen || 0) > 50 ? "#f97316" : (airQualityData.grassPollen || 0) > 20 ? "#fbbf24" : "#22c55e",
                      fillColor: (airQualityData.grassPollen || 0) > 50 ? "#f97316" : (airQualityData.grassPollen || 0) > 20 ? "#fbbf24" : "#22c55e",
                      fillOpacity: 0.3,
                      weight: 2,
                    }}
                  >
                    <Popup>
                      <div className="min-w-[140px]">
                        <strong>Pollen at your location</strong>
                        <div className="mt-1 space-y-1 text-xs">
                          {airQualityData.grassPollen !== undefined && <div>Grass: <strong>{airQualityData.grassPollen.toFixed(0)}</strong> grains/m³</div>}
                          {airQualityData.birchPollen !== undefined && <div>Birch: <strong>{airQualityData.birchPollen.toFixed(0)}</strong></div>}
                          {airQualityData.ragweedPollen !== undefined && <div>Ragweed: <strong>{airQualityData.ragweedPollen.toFixed(0)}</strong></div>}
                          {airQualityData.alderPollen !== undefined && <div>Alder: <strong>{airQualityData.alderPollen.toFixed(0)}</strong></div>}
                          {airQualityData.olivePollen !== undefined && <div>Olive: <strong>{airQualityData.olivePollen.toFixed(0)}</strong></div>}
                        </div>
                      </div>
                    </Popup>
                  </Circle>
                </>
              )}

              {/* MIGRAINE RISK LAYER — pressure tendency */}
              {activeLayer === "migraine" && weatherData && (() => {
                const hourly = weatherData.hourlyForecast || [];
                const now = new Date();
                const currentHourIdx = hourly.findIndex(h => new Date(h.time) >= now);
                const pastIdx = Math.max(0, currentHourIdx - 3);
                const currentPressure = weatherData.pressure || (hourly[currentHourIdx]?.pressure);
                const pastPressure = hourly[pastIdx]?.pressure;
                const pressureDrop = (currentPressure && pastPressure) ? pastPressure - currentPressure : 0;
                const migraineRisk = pressureDrop >= 6 ? "high" : pressureDrop >= 3 ? "moderate" : "low";
                const riskColor = migraineRisk === "high" ? "#ef4444" : migraineRisk === "moderate" ? "#fbbf24" : "#22c55e";
                return (
                  <Circle
                    center={userLocation}
                    radius={8000}
                    pathOptions={{ color: riskColor, fillColor: riskColor, fillOpacity: 0.3, weight: 2 }}
                  >
                    <Popup>
                      <div className="min-w-[160px]">
                        <strong>Migraine Risk</strong>
                        <div className="mt-1 text-xs space-y-1">
                          <div>Pressure drop: <strong>{pressureDrop.toFixed(1)} hPa</strong> (3h)</div>
                          <div>Current: <strong>{currentPressure?.toFixed(0)} hPa</strong></div>
                          <div>Risk: <strong style={{color: riskColor}}>{migraineRisk.toUpperCase()}</strong></div>
                        </div>
                      </div>
                    </Popup>
                  </Circle>
                );
              })()}

              {/* UV RISK LAYER */}
              {activeLayer === "uv" && weatherData && (() => {
                const uvIndex = weatherData.uvIndex || 0;
                const uvColor = uvIndex >= 11 ? "#7c2d12" : uvIndex >= 8 ? "#ef4444" : uvIndex >= 6 ? "#f97316" : uvIndex >= 3 ? "#fbbf24" : "#22c55e";
                return (
                  <Circle
                    center={userLocation}
                    radius={8000}
                    pathOptions={{ color: uvColor, fillColor: uvColor, fillOpacity: 0.3, weight: 2 }}
                  >
                    <Popup>
                      <div className="min-w-[140px]">
                        <strong>UV Index</strong>
                        <div className="mt-1 text-xs">
                          <div>Current UV: <strong style={{color: uvColor}}>{uvIndex.toFixed(1)}</strong></div>
                          <div>{uvIndex >= 8 ? "Very High — avoid sun" : uvIndex >= 6 ? "High — wear sunscreen" : uvIndex >= 3 ? "Moderate — hat recommended" : "Low — enjoy outdoors"}</div>
                        </div>
                      </div>
                    </Popup>
                  </Circle>
                );
              })()}

              {/* HEALTH RISK OVERLAY — overall health score */}
              {activeLayer === "health-risk" && weatherData && (() => {
                const healthScore = HealthScoreCalculator.calculateOverallScore(weatherData, airQualityData);
                const riskColor = healthScore.level === "problematic" ? "#ef4444" : healthScore.level === "moderate" ? "#fbbf24" : "#22c55e";
                return (
                  <Circle
                    center={userLocation}
                    radius={8000}
                    pathOptions={{ color: riskColor, fillColor: riskColor, fillOpacity: 0.3, weight: 2 }}
                  >
                    <Popup>
                      <div className="min-w-[160px]">
                        <strong>Health Risk Score</strong>
                        <div className="mt-1 text-xs space-y-1">
                          <div>Score: <strong style={{color: riskColor}}>{healthScore.score}/100</strong></div>
                          <div>Level: <strong>{healthScore.summaryTitle}</strong></div>
                          {healthScore.mainConcerns.length > 0 && (
                            <div>Concerns: {healthScore.mainConcerns.slice(0, 2).join(", ")}</div>
                          )}
                        </div>
                      </div>
                    </Popup>
                  </Circle>
                );
              })()}

              {/* User marker — artist-designed icon */}
              <Marker position={userLocation} icon={L.icon({
                iconUrl: '/user-location-marker.png',
                iconSize: [48, 48],
                iconAnchor: [24, 24],
                popupAnchor: [0, -24],
              })}>
                <Popup>
                  <div className="text-center">
                    <strong>Your Location</strong>
                    <br />
                    {activeLayer === "air-quality" && <>AQI: {airQualityData?.aqi || "Loading..."}</>}
                    {activeLayer === "flu" && userFluRegion && <>Flu: {getFluLevelLabel(userFluRegion.level)} ({userFluRegion.rate}/100k)</>}
                    {activeLayer === "pollen" && <>Grass Pollen: {airQualityData?.grassPollen?.toFixed(0) || "N/A"}</>}
                    {activeLayer === "migraine" && <>Pressure: {weatherData?.pressure?.toFixed(0) || "..."} hPa</>}
                    {activeLayer === "uv" && <>UV Index: {weatherData?.uvIndex?.toFixed(1) || "..."}</>}
                    {activeLayer === "health-risk" && <>Health Score Loading...</>}
                  </div>
                </Popup>
              </Marker>
            </MapContainer>

            {isLoading && (
              <div className="absolute top-2 left-1/2 -translate-x-1/2 z-[1000] bg-white/90 px-3 py-1.5 rounded-lg shadow flex items-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-[#1d6a8d]" />
                <p className="text-sm font-medium text-gray-700">Loading {
                  activeLayer === "flu" ? "flu activity" : activeLayer === "pollen" ? "pollen" :
                  activeLayer === "migraine" ? "migraine risk" : activeLayer === "uv" ? "UV" :
                  activeLayer === "health-risk" ? "health risk" : "air quality"
                } data...</p>
              </div>
            )}

            <Button
              onClick={handleRefresh}
              disabled={isLoading}
              className="absolute top-2 right-2 z-[1000] bg-white text-gray-700 hover:bg-gray-100 shadow-md"
              size="sm"
              data-testid="button-refresh-health-map"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>

            {activeLayer === "air-quality" && purpleAirSensors.length > 0 && (
              <div className="absolute bottom-2 left-2 z-[1000] bg-white/90 px-2 py-1 rounded text-xs shadow">
                <span className={sensorSource === "sensor.community" ? "text-green-700 font-medium" : "text-purple-700 font-medium"}>
                  {purpleAirSensors.length} {sensorSource === "sensor.community" ? "Sensor.Community" : "PurpleAir"} sensor{purpleAirSensors.length !== 1 ? 's' : ''}
                </span>
              </div>
            )}
          </div>
        </Card>

        {/* Warnings */}
        {activeLayer === "air-quality" && sensorWarning && (
          <div className="flex items-center gap-2 bg-amber-50 border border-amber-300 rounded-lg px-3 py-2 mb-4">
            <WifiOff className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <p className="text-sm text-amber-800">{sensorWarning}</p>
          </div>
        )}

        {activeLayer === "flu" && fluError && (
          <div className="flex items-center gap-2 bg-amber-50 border border-amber-300 rounded-lg px-3 py-2 mb-4">
            <Info className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <p className="text-sm text-amber-800">{fluError} Showing recent estimates.</p>
          </div>
        )}

        {/* ===== AIR QUALITY INFO CARDS ===== */}
        {activeLayer === "air-quality" && (
          <>
            <Card className="bg-white border-2 border-[#42b59e] rounded-xl mb-4">
              <CardContent className="p-4">
                <div className="flex items-center gap-3 mb-3">
                  {aqiInfo.icon}
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">
                      Air Quality: <span style={{ color: aqiColor }}>{aqiInfo.level}</span>
                    </h2>
                    <p className="text-gray-600">{aqiInfo.description}</p>
                  </div>
                </div>
                {airQualityData && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                    <div className="bg-gray-50 rounded-lg p-3 text-center">
                      <p className="text-xs text-gray-500 uppercase">AQI</p>
                      <p className="text-2xl font-bold" style={{ color: aqiColor }}>{airQualityData.aqi || "-"}</p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-3 text-center">
                      <p className="text-xs text-gray-500 uppercase">PM2.5</p>
                      <p className="text-2xl font-bold text-gray-900">{airQualityData.pm25?.toFixed(0) || "-"}</p>
                      <p className="text-xs text-gray-400">µg/m³</p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-3 text-center">
                      <p className="text-xs text-gray-500 uppercase">PM10</p>
                      <p className="text-2xl font-bold text-gray-900">{airQualityData.pm10?.toFixed(0) || "-"}</p>
                      <p className="text-xs text-gray-400">µg/m³</p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-3 text-center">
                      <p className="text-xs text-gray-500 uppercase">Ozone</p>
                      <p className="text-2xl font-bold text-gray-900">{airQualityData.o3?.toFixed(0) || "-"}</p>
                      <p className="text-xs text-gray-400">µg/m³</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {safeSpace && (
              <Card className="bg-white border-2 border-green-500 rounded-xl mb-4">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-lg" style={{ backgroundColor: safeSpace.color }}>
                      {safeSpace.aqi}
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900 flex items-center gap-2">
                        <CheckCircle className="w-5 h-5 text-green-600" />
                        Cleaner Air Nearby
                      </h3>
                      <p className="text-gray-600">Better air quality <strong>{safeSpace.distanceKm}km {safeSpace.direction}</strong> of you</p>
                      <p className="text-xs text-gray-500 mt-1">At: {safeSpace.sensor.name}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            <Card className="bg-white border-2 border-[#42b59e] rounded-xl">
              <CardContent className="p-4">
                <h3 className="font-bold text-gray-900 mb-3">AQI Legend</h3>
                <p className="text-xs text-gray-500 mb-2">Shape indicates severity: circle = good, square = moderate, triangle = poor</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { range: "0-20", label: "Good", color: "#22c55e", shape: "circle" as SeverityShape },
                    { range: "21-40", label: "Fair", color: "#84cc16", shape: "circle" as SeverityShape },
                    { range: "41-60", label: "Moderate", color: "#fbbf24", shape: "square" as SeverityShape },
                    { range: "61-80", label: "Poor", color: "#f97316", shape: "square" as SeverityShape },
                    { range: "81-100", label: "Very Poor", color: "#ef4444", shape: "triangle" as SeverityShape },
                    { range: "100+", label: "Severe", color: "#7c2d12", shape: "triangle" as SeverityShape },
                  ].map((item) => (
                    <div key={item.range} className="flex items-center gap-2">
                      <ShapeIndicator shape={item.shape} color={item.color} />
                      <span className="text-sm text-gray-700"><strong>{item.range}</strong> {item.label}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {purpleAirSensors.length > 0 && (
              <Card className={`bg-white border-2 ${sensorSource === "sensor.community" ? "border-green-400" : "border-purple-400"} rounded-xl mt-4`}>
                <CardContent className="p-4">
                  <h3 className="font-bold text-gray-900 mb-2 flex items-center gap-2">
                    <div className={`w-4 h-4 rounded-full ${sensorSource === "sensor.community" ? "bg-green-500" : "bg-purple-500"}`} />
                    {sensorSource === "sensor.community" ? "Sensor.Community Sensors" : "PurpleAir Sensors"}
                  </h3>
                  <p className="text-sm text-gray-600 mb-3">
                    Real-time readings from {purpleAirSensors.length} community sensor{purpleAirSensors.length !== 1 ? 's' : ''} nearby. Tap a sensor on the map for details.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {purpleAirSensors.slice(0, 5).map((sensor) => {
                      const sAqi = calculateAQIFromPM25(sensor.pm25);
                      const sShape = getSeverityShape(sAqi);
                      const sColor = getSensorAQIColor(sensor.pm25);
                      return (
                        <div key={sensor.sensor_index} className="inline-flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2">
                          <div className="relative w-6 h-6 flex items-center justify-center">
                            <ShapeIndicator shape={sShape} color={sColor} size={24} />
                            <span className="absolute inset-0 flex items-center justify-center text-white text-[9px] font-bold" style={{ marginTop: sShape === "triangle" ? 2 : 0 }}>{sAqi}</span>
                          </div>
                          <span className="text-xs text-gray-700 max-w-[100px] truncate">{sensor.name}</span>
                        </div>
                      );
                    })}
                    {purpleAirSensors.length > 5 && (
                      <div className="inline-flex items-center text-xs text-gray-500">+{purpleAirSensors.length - 5} more</div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}

        {/* ===== FLU / COVID / RSV INFO CARDS ===== */}
        {activeLayer === "flu" && (
          <>
            {/* Sub-layer toggle: Flu / COVID / RSV */}
            <div className="flex gap-2 justify-center mb-4">
              {(["flu", "covid", "rsv"] as const).map((sub) => (
                <button
                  key={sub}
                  onClick={() => setFluSubLayer(sub)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                    fluSubLayer === sub
                      ? "bg-white text-[#1d6a8d] shadow-md"
                      : "bg-white/20 text-white/90 hover:bg-white/30"
                  }`}
                >
                  {sub === "flu" ? "Influenza" : sub === "covid" ? "COVID-19" : "RSV"}
                </button>
              ))}
            </div>

            {fluSubLayer === "covid" && (
              <Card className="bg-white border-2 border-[#42b59e] rounded-xl mb-4">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <Zap className="w-6 h-6 text-red-500" />
                    <div>
                      <h2 className="text-xl font-bold text-gray-900">COVID-19 Activity</h2>
                      <p className="text-gray-600">Surveillance data from public health agencies</p>
                    </div>
                  </div>
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mt-2">
                    <p className="text-sm text-blue-800">
                      COVID-19 surveillance uses the same regional monitoring infrastructure as influenza.
                      Current data is sourced from {fluDataType === "uk" ? "UKHSA" : fluDataType === "us" ? "CDC" : fluDataType === "eu" ? "ECDC" : "WHO"} weekly reports.
                      Regional flu activity levels shown on the map serve as a proxy for overall respiratory illness burden including COVID-19.
                    </p>
                  </div>
                  <div className="mt-3 bg-amber-50 border border-amber-200 rounded-lg p-3">
                    <p className="text-sm text-amber-800">
                      <strong>Tip:</strong> High respiratory illness activity in your region means higher COVID risk too.
                      Consider wearing a mask in crowded indoor spaces when your region shows moderate or high activity.
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {fluSubLayer === "rsv" && (
              <Card className="bg-white border-2 border-[#42b59e] rounded-xl mb-4">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <Activity className="w-6 h-6 text-teal-500" />
                    <div>
                      <h2 className="text-xl font-bold text-gray-900">RSV Activity</h2>
                      <p className="text-gray-600">Respiratory Syncytial Virus monitoring</p>
                    </div>
                  </div>
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mt-2">
                    <p className="text-sm text-blue-800">
                      RSV is monitored alongside influenza by {fluDataType === "uk" ? "UKHSA" : fluDataType === "us" ? "CDC" : "public health agencies"}.
                      RSV typically peaks in winter months and is particularly dangerous for infants and elderly adults.
                      The regional flu activity map reflects overall respiratory virus circulation including RSV.
                    </p>
                  </div>
                  <div className="mt-3 bg-purple-50 border border-purple-200 rounded-lg p-3">
                    <p className="text-sm text-purple-800">
                      <strong>Who's at risk:</strong> Infants under 2, adults over 65, and those with chronic lung or heart conditions.
                      Wash hands frequently and avoid close contact with sick individuals during high-activity periods.
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {userFluRegion && (
              <Card className="bg-white border-2 border-[#42b59e] rounded-xl mb-4">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <Activity className="w-6 h-6" style={{ color: getFluColor(userFluRegion.level) }} />
                    <div>
                      <h2 className="text-xl font-bold text-gray-900">
                        {fluSubLayer === "flu" ? "Flu" : fluSubLayer === "covid" ? "Respiratory Illness" : "Respiratory Illness"} Activity: <span style={{ color: getFluColor(userFluRegion.level) }}>{getFluLevelLabel(userFluRegion.level)}</span>
                      </h2>
                      <p className="text-gray-600">
                        {userFluRegion.region} — {userFluRegion.rate}{fluDataType === "uk" || fluDataType === "eu" ? " per 100,000 population" : "% ILI rate"}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3 mt-4">
                    <div className="bg-gray-50 rounded-lg p-3 text-center">
                      <p className="text-xs text-gray-500 uppercase">Rate</p>
                      <p className="text-2xl font-bold" style={{ color: getFluColor(userFluRegion.level) }}>{userFluRegion.rate}</p>
                      <p className="text-xs text-gray-400">{fluDataType === "uk" || fluDataType === "eu" ? "per 100k" : "% ILI"}</p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-3 text-center">
                      <p className="text-xs text-gray-500 uppercase">Trend</p>
                      <p className="text-2xl font-bold text-gray-900">
                        {userFluRegion.trend === "rising" ? "↑" : userFluRegion.trend === "falling" ? "↓" : "→"}
                      </p>
                      <p className="text-xs text-gray-400 capitalize">{userFluRegion.trend}</p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-3 text-center">
                      <p className="text-xs text-gray-500 uppercase">{fluDataType === "uk" ? "Your Region" : "Your Area"}</p>
                      <p className="text-lg font-bold text-gray-900">{userFluRegion.region}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            <Card className="bg-white border-2 border-[#42b59e] rounded-xl mb-4">
              <CardContent className="p-4">
                <h3 className="font-bold text-gray-900 mb-3">
                  {fluDataType === "uk" ? "NHS Regions" : fluDataType === "us" ? "HHS Regions" : fluDataType === "eu" ? "European Countries" : "Countries"}
                </h3>
                <div className="space-y-2">
                  {fluData.sort((a, b) => b.rate - a.rate).map((region) => (
                    <div key={region.region} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2">
                      <div className="flex items-center gap-2">
                        <ShapeIndicator shape={getSeverityShapeFromLevel(region.level)} color={getFluColor(region.level)} size={14} />
                        <span className="text-sm font-medium text-gray-900">{region.region}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-gray-500">
                          {region.trend === "rising" ? "↑" : region.trend === "falling" ? "↓" : "→"}
                        </span>
                        <span className="text-sm font-bold" style={{ color: getFluColor(region.level) }}>
                          {region.rate}{fluDataType === "uk" || fluDataType === "eu" ? "/100k" : "%"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white border-2 border-[#42b59e] rounded-xl">
              <CardContent className="p-4">
                <h3 className="font-bold text-gray-900 mb-3">Flu Activity Legend</h3>
                <p className="text-xs text-gray-500 mb-2">Shape indicates severity: circle = low, square = moderate, triangle = high</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: "Low", color: "#22c55e", description: "Baseline activity", shape: "circle" as SeverityShape },
                    { label: "Moderate", color: "#fbbf24", description: "Above baseline", shape: "square" as SeverityShape },
                    { label: "High", color: "#f97316", description: "Significantly elevated", shape: "triangle" as SeverityShape },
                    { label: "Very High", color: "#ef4444", description: "Widespread activity", shape: "triangle" as SeverityShape },
                  ].map((item) => (
                    <div key={item.label} className="flex items-center gap-2">
                      <ShapeIndicator shape={item.shape} color={item.color} />
                      <div>
                        <span className="text-sm font-medium text-gray-700">{item.label}</span>
                        <p className="text-xs text-gray-400">{item.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-gray-400 mt-3">
                  Source: {fluSource || "UKHSA Influenza Surveillance"}. Data updated weekly.
                </p>
              </CardContent>
            </Card>
          </>
        )}

        {/* ===== POLLEN INFO CARDS ===== */}
        {activeLayer === "pollen" && (
          <>
            <Card className="bg-white border-2 border-[#42b59e] rounded-xl mb-4">
              <CardContent className="p-4">
                <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                  <Droplets className="w-5 h-5 text-green-600" />
                  Pollen Levels
                </h3>
                {airQualityData && (airQualityData.grassPollen !== undefined || airQualityData.birchPollen !== undefined) ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {airQualityData.grassPollen !== undefined && (
                      <div className="bg-green-50 rounded-lg p-3 text-center">
                        <p className="text-xs text-gray-500">Grass</p>
                        <p className="text-xl font-bold text-gray-900">{airQualityData.grassPollen.toFixed(0)}</p>
                        <p className="text-xs text-gray-400">grains/m³</p>
                      </div>
                    )}
                    {airQualityData.birchPollen !== undefined && (
                      <div className="bg-green-50 rounded-lg p-3 text-center">
                        <p className="text-xs text-gray-500">Birch</p>
                        <p className="text-xl font-bold text-gray-900">{airQualityData.birchPollen.toFixed(0)}</p>
                        <p className="text-xs text-gray-400">grains/m³</p>
                      </div>
                    )}
                    {airQualityData.ragweedPollen !== undefined && (
                      <div className="bg-green-50 rounded-lg p-3 text-center">
                        <p className="text-xs text-gray-500">Ragweed</p>
                        <p className="text-xl font-bold text-gray-900">{airQualityData.ragweedPollen.toFixed(0)}</p>
                      </div>
                    )}
                    {airQualityData.alderPollen !== undefined && (
                      <div className="bg-green-50 rounded-lg p-3 text-center">
                        <p className="text-xs text-gray-500">Alder</p>
                        <p className="text-xl font-bold text-gray-900">{airQualityData.alderPollen.toFixed(0)}</p>
                      </div>
                    )}
                    {airQualityData.olivePollen !== undefined && (
                      <div className="bg-green-50 rounded-lg p-3 text-center">
                        <p className="text-xs text-gray-500">Olive</p>
                        <p className="text-xl font-bold text-gray-900">{airQualityData.olivePollen.toFixed(0)}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-gray-500 text-sm">Pollen data loading or not available for this location.</p>
                )}
              </CardContent>
            </Card>
            <Card className="bg-white border-2 border-[#42b59e] rounded-xl">
              <CardContent className="p-4">
                <h3 className="font-bold text-gray-900 mb-3">Pollen Level Guide</h3>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: "Low", color: "#22c55e", range: "0–20" },
                    { label: "Moderate", color: "#fbbf24", range: "21–50" },
                    { label: "High", color: "#f97316", range: "51+" },
                  ].map((item) => (
                    <div key={item.label} className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }} />
                      <div>
                        <span className="text-sm font-medium text-gray-700">{item.label}</span>
                        <p className="text-xs text-gray-400">{item.range} grains/m³</p>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-gray-400 mt-3">Source: Open-Meteo CAMS (Copernicus). Data updated hourly.</p>
              </CardContent>
            </Card>
          </>
        )}

        {/* ===== MIGRAINE RISK INFO CARDS ===== */}
        {activeLayer === "migraine" && (
          <>
            <Card className="bg-white border-2 border-[#42b59e] rounded-xl mb-4">
              <CardContent className="p-4">
                <div className="flex items-center gap-3 mb-3">
                  <Brain className="w-6 h-6 text-purple-600" />
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">Migraine Risk Assessment</h2>
                    <p className="text-gray-600">Based on barometric pressure changes</p>
                  </div>
                </div>
                {weatherData ? (() => {
                  const hourly = weatherData.hourlyForecast || [];
                  const now = new Date();
                  const currentHourIdx = hourly.findIndex(h => new Date(h.time) >= now);
                  const pastIdx = Math.max(0, currentHourIdx - 3);
                  const currentPressure = weatherData.pressure || (hourly[currentHourIdx]?.pressure);
                  const pastPressure = hourly[pastIdx]?.pressure;
                  const pressureDrop = (currentPressure && pastPressure) ? pastPressure - currentPressure : 0;
                  const migraineRisk = pressureDrop >= 6 ? "high" : pressureDrop >= 3 ? "moderate" : "low";
                  const riskColor = migraineRisk === "high" ? "#ef4444" : migraineRisk === "moderate" ? "#fbbf24" : "#22c55e";

                  // Look ahead for upcoming pressure drops
                  const futureHours = hourly.filter(h => new Date(h.time) > now).slice(0, 12);
                  let worstFutureDrop = 0;
                  let worstFutureTime = "";
                  for (let i = 3; i < futureHours.length; i++) {
                    if (futureHours[i].pressure && futureHours[i - 3]?.pressure) {
                      const drop = futureHours[i - 3].pressure! - futureHours[i].pressure!;
                      if (drop > worstFutureDrop) {
                        worstFutureDrop = drop;
                        worstFutureTime = new Date(futureHours[i].time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
                      }
                    }
                  }

                  return (
                    <>
                      <div className="grid grid-cols-3 gap-3 mt-4">
                        <div className="bg-gray-50 rounded-lg p-3 text-center">
                          <p className="text-xs text-gray-500 uppercase">Risk Level</p>
                          <p className="text-xl font-bold capitalize" style={{ color: riskColor }}>{migraineRisk}</p>
                        </div>
                        <div className="bg-gray-50 rounded-lg p-3 text-center">
                          <p className="text-xs text-gray-500 uppercase">Pressure</p>
                          <p className="text-xl font-bold text-gray-900">{currentPressure?.toFixed(0) || "—"}</p>
                          <p className="text-xs text-gray-400">hPa</p>
                        </div>
                        <div className="bg-gray-50 rounded-lg p-3 text-center">
                          <p className="text-xs text-gray-500 uppercase">3h Change</p>
                          <p className={`text-xl font-bold ${pressureDrop > 0 ? "text-red-500" : "text-green-500"}`}>
                            {pressureDrop > 0 ? `↓${pressureDrop.toFixed(1)}` : pressureDrop < 0 ? `↑${Math.abs(pressureDrop).toFixed(1)}` : "0.0"}
                          </p>
                          <p className="text-xs text-gray-400">hPa</p>
                        </div>
                      </div>
                      {worstFutureDrop >= 3 && (
                        <div className="mt-3 bg-amber-50 border border-amber-200 rounded-lg p-3">
                          <div className="flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 text-amber-600" />
                            <p className="text-sm text-amber-800 font-medium">
                              Pressure drop of {worstFutureDrop.toFixed(1)} hPa expected around {worstFutureTime}
                            </p>
                          </div>
                        </div>
                      )}
                      {migraineRisk !== "low" && (
                        <div className="mt-3 bg-purple-50 border border-purple-200 rounded-lg p-3">
                          <p className="text-sm text-purple-900 font-medium">Recommendations:</p>
                          <ul className="text-sm text-purple-800 mt-1 space-y-1">
                            <li>• Take preventive medication if prescribed</li>
                            <li>• Stay hydrated and avoid skipping meals</li>
                            <li>• Reduce screen time and bright lights</li>
                            {migraineRisk === "high" && <li>• Consider rescheduling strenuous activities</li>}
                          </ul>
                        </div>
                      )}
                    </>
                  );
                })() : (
                  <p className="text-gray-500 text-sm">Loading pressure data...</p>
                )}
              </CardContent>
            </Card>

            <Card className="bg-white border-2 border-[#42b59e] rounded-xl">
              <CardContent className="p-4">
                <h3 className="font-bold text-gray-900 mb-3">Migraine Risk Legend</h3>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: "Low", color: "#22c55e", desc: "< 3 hPa drop" },
                    { label: "Moderate", color: "#fbbf24", desc: "3–6 hPa drop" },
                    { label: "High", color: "#ef4444", desc: "> 6 hPa drop" },
                  ].map((item) => (
                    <div key={item.label} className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }} />
                      <div>
                        <span className="text-sm font-medium text-gray-700">{item.label}</span>
                        <p className="text-xs text-gray-400">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-gray-400 mt-3">
                  Based on research linking rapid barometric pressure drops (≥3 hPa/3h) to migraine onset.
                  Source: Kimoto et al. (2011), Mukamal et al. (2009).
                </p>
              </CardContent>
            </Card>
          </>
        )}

        {/* ===== UV RISK INFO CARDS ===== */}
        {activeLayer === "uv" && (
          <>
            <Card className="bg-white border-2 border-[#42b59e] rounded-xl mb-4">
              <CardContent className="p-4">
                <div className="flex items-center gap-3 mb-3">
                  <Sun className="w-6 h-6 text-amber-500" />
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">
                      UV Index: {weatherData ? (
                        <span style={{ color: (weatherData.uvIndex || 0) >= 8 ? "#ef4444" : (weatherData.uvIndex || 0) >= 6 ? "#f97316" : (weatherData.uvIndex || 0) >= 3 ? "#fbbf24" : "#22c55e" }}>
                          {(weatherData.uvIndex || 0).toFixed(1)}
                        </span>
                      ) : "—"}
                    </h2>
                    <p className="text-gray-600">
                      {weatherData && (weatherData.uvIndex || 0) >= 11 ? "Extreme — avoid sun exposure" :
                       (weatherData?.uvIndex || 0) >= 8 ? "Very High — protection essential" :
                       (weatherData?.uvIndex || 0) >= 6 ? "High — wear sunscreen SPF30+" :
                       (weatherData?.uvIndex || 0) >= 3 ? "Moderate — hat and sunglasses recommended" :
                       "Low — minimal risk"}
                    </p>
                  </div>
                </div>
                {weatherData && (
                  <div className="grid grid-cols-2 gap-3 mt-4">
                    <div className="bg-gray-50 rounded-lg p-3 text-center">
                      <p className="text-xs text-gray-500 uppercase">UV Index</p>
                      <p className="text-3xl font-bold" style={{ color: (weatherData.uvIndex || 0) >= 8 ? "#ef4444" : (weatherData.uvIndex || 0) >= 6 ? "#f97316" : (weatherData.uvIndex || 0) >= 3 ? "#fbbf24" : "#22c55e" }}>
                        {(weatherData.uvIndex || 0).toFixed(1)}
                      </p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-3 text-center">
                      <p className="text-xs text-gray-500 uppercase">Burn Time (Fair Skin)</p>
                      <p className="text-3xl font-bold text-gray-900">
                        {(weatherData.uvIndex || 0) > 0 ? `${Math.round(200 / (3 * (weatherData.uvIndex || 1)))}` : "—"}
                      </p>
                      <p className="text-xs text-gray-400">minutes</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="bg-white border-2 border-[#42b59e] rounded-xl">
              <CardContent className="p-4">
                <h3 className="font-bold text-gray-900 mb-3">UV Index Scale</h3>
                <div className="space-y-2">
                  {[
                    { range: "0–2", label: "Low", color: "#22c55e", advice: "No protection needed" },
                    { range: "3–5", label: "Moderate", color: "#fbbf24", advice: "Wear hat & sunglasses" },
                    { range: "6–7", label: "High", color: "#f97316", advice: "SPF30+, seek shade midday" },
                    { range: "8–10", label: "Very High", color: "#ef4444", advice: "Avoid midday sun" },
                    { range: "11+", label: "Extreme", color: "#7c2d12", advice: "Stay indoors if possible" },
                  ].map((item) => (
                    <div key={item.range} className="flex items-center gap-3 bg-gray-50 rounded-lg px-3 py-2">
                      <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }} />
                      <div className="flex-1">
                        <span className="text-sm font-medium text-gray-700">{item.range} — {item.label}</span>
                      </div>
                      <span className="text-xs text-gray-500">{item.advice}</span>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-gray-400 mt-3">
                  Based on WHO UV Index scale. Burn times vary by skin type (Fitzpatrick scale).
                </p>
              </CardContent>
            </Card>
          </>
        )}

        {/* ===== HEALTH RISK INFO CARDS ===== */}
        {activeLayer === "health-risk" && (
          <>
            <Card className="bg-white border-2 border-[#42b59e] rounded-xl mb-4">
              <CardContent className="p-4">
                <div className="flex items-center gap-3 mb-3">
                  <HeartPulse className="w-6 h-6 text-red-500" />
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">Overall Health Risk</h2>
                    <p className="text-gray-600">Combined weather impact on your conditions</p>
                  </div>
                </div>
                {weatherData ? (() => {
                  const healthScore = HealthScoreCalculator.calculateOverallScore(weatherData, airQualityData);
                  const scoreColor = healthScore.level === "problematic" ? "#ef4444" : healthScore.level === "moderate" ? "#fbbf24" : "#22c55e";
                  return (
                    <>
                      <div className="grid grid-cols-2 gap-3 mt-4">
                        <div className="bg-gray-50 rounded-lg p-3 text-center">
                          <p className="text-xs text-gray-500 uppercase">Health Score</p>
                          <p className="text-3xl font-bold" style={{ color: scoreColor }}>{healthScore.score}</p>
                          <p className="text-xs text-gray-400">/ 100</p>
                        </div>
                        <div className="bg-gray-50 rounded-lg p-3 text-center">
                          <p className="text-xs text-gray-500 uppercase">Status</p>
                          <p className="text-xl font-bold" style={{ color: scoreColor }}>{healthScore.summaryTitle}</p>
                        </div>
                      </div>

                      {/* Factor breakdown */}
                      <div className="mt-4 space-y-2">
                        <h3 className="font-bold text-gray-700 text-sm">Factor Breakdown</h3>
                        {healthScore.factorDetails.map((factor) => {
                          const fColor = factor.severity === "problematic" ? "#ef4444" : factor.severity === "moderate" ? "#fbbf24" : "#22c55e";
                          return (
                            <div key={factor.name} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2">
                              <div className="flex items-center gap-2">
                                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: fColor }} />
                                <span className="text-sm font-medium text-gray-900 capitalize">{factor.name}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                {factor.value !== undefined && (
                                  <span className="text-xs text-gray-500">{typeof factor.value === "number" ? factor.value.toFixed(1) : factor.value}</span>
                                )}
                                <span className="text-xs font-bold capitalize px-2 py-0.5 rounded text-white" style={{ backgroundColor: fColor }}>
                                  {factor.severity}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {healthScore.recommendations.length > 0 && (
                        <div className="mt-3 bg-blue-50 border border-blue-200 rounded-lg p-3">
                          <p className="text-sm text-blue-900 font-medium mb-1">Recommendations</p>
                          <ul className="text-sm text-blue-800 space-y-1">
                            {healthScore.recommendations.slice(0, 3).map((rec, i) => (
                              <li key={i}>• {rec}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </>
                  );
                })() : (
                  <p className="text-gray-500 text-sm">Loading health risk data...</p>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
