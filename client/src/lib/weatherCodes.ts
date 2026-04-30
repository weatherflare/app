/**
 * WMO Weather Interpretation Codes (WW) — used by Open-Meteo
 * Maps numeric codes to human-readable descriptions and emoji icons.
 * Reference: https://open-meteo.com/en/docs
 */

export interface WeatherCodeInfo {
  description: string;
  icon: string;      // Emoji icon for display
  iconNight?: string; // Optional night variant
  severity: "clear" | "mild" | "moderate" | "heavy";
}

const WEATHER_CODES: Record<number, WeatherCodeInfo> = {
  0:  { description: "Clear sky",              icon: "☀️", iconNight: "🌙", severity: "clear" },
  1:  { description: "Mainly clear",           icon: "🌤️", iconNight: "🌙", severity: "clear" },
  2:  { description: "Partly cloudy",          icon: "⛅",  iconNight: "☁️",  severity: "mild" },
  3:  { description: "Overcast",               icon: "☁️",  severity: "mild" },
  45: { description: "Foggy",                  icon: "🌫️", severity: "moderate" },
  48: { description: "Depositing rime fog",    icon: "🌫️", severity: "moderate" },
  51: { description: "Light drizzle",          icon: "🌦️", severity: "mild" },
  53: { description: "Moderate drizzle",       icon: "🌦️", severity: "moderate" },
  55: { description: "Dense drizzle",          icon: "🌧️", severity: "moderate" },
  56: { description: "Light freezing drizzle", icon: "🌧️", severity: "moderate" },
  57: { description: "Dense freezing drizzle", icon: "🌧️", severity: "heavy" },
  61: { description: "Slight rain",            icon: "🌦️", severity: "mild" },
  63: { description: "Moderate rain",          icon: "🌧️", severity: "moderate" },
  65: { description: "Heavy rain",             icon: "🌧️", severity: "heavy" },
  66: { description: "Light freezing rain",    icon: "🌧️", severity: "moderate" },
  67: { description: "Heavy freezing rain",    icon: "🌧️", severity: "heavy" },
  71: { description: "Slight snow",            icon: "🌨️", severity: "mild" },
  73: { description: "Moderate snow",          icon: "🌨️", severity: "moderate" },
  75: { description: "Heavy snow",             icon: "❄️",  severity: "heavy" },
  77: { description: "Snow grains",            icon: "🌨️", severity: "mild" },
  80: { description: "Slight rain showers",    icon: "🌦️", severity: "mild" },
  81: { description: "Moderate rain showers",  icon: "🌧️", severity: "moderate" },
  82: { description: "Violent rain showers",   icon: "⛈️",  severity: "heavy" },
  85: { description: "Slight snow showers",    icon: "🌨️", severity: "mild" },
  86: { description: "Heavy snow showers",     icon: "❄️",  severity: "heavy" },
  95: { description: "Thunderstorm",           icon: "⛈️",  severity: "heavy" },
  96: { description: "Thunderstorm with slight hail", icon: "⛈️", severity: "heavy" },
  99: { description: "Thunderstorm with heavy hail",  icon: "⛈️", severity: "heavy" },
};

/**
 * Get weather description and icon from WMO weather code.
 */
export function getWeatherCodeInfo(code: number | undefined, isNight = false): WeatherCodeInfo {
  if (code === undefined || code === null) {
    return { description: "Unknown", icon: "🌡️", severity: "clear" };
  }
  const info = WEATHER_CODES[code];
  if (!info) {
    return { description: `Code ${code}`, icon: "🌡️", severity: "clear" };
  }
  if (isNight && info.iconNight) {
    return { ...info, icon: info.iconNight };
  }
  return info;
}

/**
 * Get just the description string from a weather code.
 */
export function getWeatherDescription(code: number | undefined): string {
  return getWeatherCodeInfo(code).description;
}

/**
 * Get just the emoji icon from a weather code.
 */
export function getWeatherEmoji(code: number | undefined, isNight = false): string {
  return getWeatherCodeInfo(code, isNight).icon;
}

/**
 * Convert wind direction degrees to cardinal direction.
 */
export function degreesToCardinal(degrees: number | undefined): string {
  if (degrees === undefined || degrees === null) return "—";
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  const index = Math.round(degrees / 22.5) % 16;
  return dirs[index];
}

/**
 * Convert wind direction degrees to a short cardinal (8-point compass).
 */
export function degreesToCardinal8(degrees: number | undefined): string {
  if (degrees === undefined || degrees === null) return "—";
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const index = Math.round(degrees / 45) % 8;
  return dirs[index];
}

/**
 * Format visibility in a human-readable way.
 * Open-Meteo returns visibility in metres.
 */
export function formatVisibility(metres: number | undefined): { value: string; unit: string; label: string } {
  if (metres === undefined || metres === null) {
    return { value: "—", unit: "", label: "Unknown" };
  }
  if (metres >= 10000) {
    return { value: (metres / 1000).toFixed(0), unit: "km", label: "Excellent" };
  }
  if (metres >= 4000) {
    return { value: (metres / 1000).toFixed(1), unit: "km", label: "Good" };
  }
  if (metres >= 1000) {
    return { value: (metres / 1000).toFixed(1), unit: "km", label: "Moderate" };
  }
  if (metres >= 200) {
    return { value: metres.toFixed(0), unit: "m", label: "Poor" };
  }
  return { value: metres.toFixed(0), unit: "m", label: "Very Poor" };
}

/**
 * Get visibility severity for health scoring.
 */
export function getVisibilitySeverity(metres: number | undefined): "safe" | "moderate" | "problematic" {
  if (metres === undefined || metres === null) return "safe";
  if (metres >= 4000) return "safe";
  if (metres >= 1000) return "moderate";
  return "problematic";
}
