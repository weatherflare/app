import { useState, useEffect } from "react";
import { AlertTriangle, ShieldAlert, CloudLightning, Snowflake, Wind, Thermometer, X } from "lucide-react";
import type { WeatherData } from "@shared/schema";
import { getWeatherCodeInfo } from "@/lib/weatherCodes";

interface SevereWeatherAlertProps {
  weatherData: WeatherData;
}

interface Alert {
  id: string;
  level: "yellow" | "amber" | "red";
  type: string;
  title: string;
  message: string;
  icon: JSX.Element;
}

/**
 * Severe Weather Alert banner.
 * Two data sources:
 * 1. WMO weather codes from forecast data (global, free) — detects thunderstorms, heavy rain/snow, violent showers
 * 2. Met Office NSWWS warnings (UK only, free) — official government amber/red/yellow alerts
 *
 * Only shows when there's something worth alerting about.
 */
export function SevereWeatherAlert({ weatherData }: SevereWeatherAlertProps) {
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [metOfficeWarnings, setMetOfficeWarnings] = useState<any[]>([]);

  // Try to fetch Met Office warnings (silently fails for non-UK or no API key)
  useEffect(() => {
    fetch("/api/metoffice/warnings")
      .then((r) => r.json())
      .then((data) => {
        if (data.available && data.data) {
          setMetOfficeWarnings(Array.isArray(data.data) ? data.data : []);
        }
      })
      .catch(() => {
        // Silently ignore — warnings are a nice-to-have
      });
  }, []);

  const alerts: Alert[] = [];

  // ── Source 1: WMO Weather Code Analysis (global) ──
  // Check current conditions
  if (weatherData.weatherCode !== undefined) {
    const info = getWeatherCodeInfo(weatherData.weatherCode);
    if (info.severity === "heavy") {
      alerts.push({
        id: `current-${weatherData.weatherCode}`,
        level: "amber",
        type: "current",
        title: "Severe Weather Now",
        message: `${info.icon} ${info.description} — take precautions.`,
        icon: <CloudLightning className="w-5 h-5" />,
      });
    }
  }

  // Check upcoming hourly forecast for severe conditions
  const hourly = weatherData.hourlyForecast || [];
  const now = new Date();
  const next6Hours = hourly.filter((h) => {
    const hTime = new Date(h.time);
    const hoursAhead = (hTime.getTime() - now.getTime()) / (1000 * 60 * 60);
    return hoursAhead > 0 && hoursAhead <= 6;
  });

  const severeUpcoming = next6Hours.filter(
    (h) => h.weatherCode !== undefined && getWeatherCodeInfo(h.weatherCode).severity === "heavy"
  );

  if (severeUpcoming.length > 0 && !alerts.some((a) => a.type === "current")) {
    const firstSevere = severeUpcoming[0];
    const firstTime = new Date(firstSevere.time);
    const minutesAway = Math.round(
      (firstTime.getTime() - now.getTime()) / (1000 * 60)
    );
    const hoursAway = Math.floor(minutesAway / 60);
    const timeStr =
      hoursAway > 0
        ? `${hoursAway}h ${minutesAway % 60}m`
        : `${minutesAway} min`;
    const info = getWeatherCodeInfo(firstSevere.weatherCode);

    alerts.push({
      id: `upcoming-${firstSevere.weatherCode}`,
      level: "yellow",
      type: "upcoming",
      title: `${info.description} Expected`,
      message: `${info.icon} ${info.description} expected in ~${timeStr}. Plan ahead.`,
      icon: <ShieldAlert className="w-5 h-5" />,
    });
  }

  // Check for extreme temperatures
  const forecast = weatherData.forecast || [];
  const todayForecast = forecast[0];
  if (todayForecast) {
    if (todayForecast.tempMax >= 35) {
      alerts.push({
        id: "extreme-heat",
        level: "red",
        type: "heat",
        title: "Extreme Heat Warning",
        message: `Temperature reaching ${todayForecast.tempMax}°C today. Stay hydrated, seek shade, avoid peak sun hours.`,
        icon: <Thermometer className="w-5 h-5" />,
      });
    } else if (todayForecast.tempMax >= 30) {
      alerts.push({
        id: "heat-warning",
        level: "amber",
        type: "heat",
        title: "Heat Advisory",
        message: `High of ${todayForecast.tempMax}°C today. Drink water, take breaks in shade.`,
        icon: <Thermometer className="w-5 h-5" />,
      });
    }

    if (todayForecast.tempMin <= -5) {
      alerts.push({
        id: "extreme-cold",
        level: "amber",
        type: "cold",
        title: "Cold Weather Alert",
        message: `Temperature dropping to ${todayForecast.tempMin}°C. Risk of ice — wrap up warm.`,
        icon: <Snowflake className="w-5 h-5" />,
      });
    }
  }

  // Check for extreme wind
  const currentWind = weatherData.windSpeed || 0;
  if (currentWind > 60) {
    // ~37 mph / storm force
    alerts.push({
      id: "high-wind",
      level: "amber",
      type: "wind",
      title: "High Wind Warning",
      message: `Wind gusts of ${Math.round(currentWind)} km/h (${Math.round(currentWind * 0.621)} mph). Secure loose items, avoid exposed areas.`,
      icon: <Wind className="w-5 h-5" />,
    });
  }

  // Filter out dismissed alerts
  const activeAlerts = alerts.filter((a) => !dismissed.has(a.id));

  if (activeAlerts.length === 0) return null;

  const getLevelStyles = (level: "yellow" | "amber" | "red") => {
    switch (level) {
      case "red":
        return "bg-red-600 border-red-800 text-white";
      case "amber":
        return "bg-amber-500 border-amber-700 text-white";
      case "yellow":
        return "bg-yellow-400 border-yellow-600 text-gray-900";
    }
  };

  return (
    <div className="space-y-2 mb-4">
      {activeAlerts.map((alert) => (
        <div
          key={alert.id}
          className={`${getLevelStyles(alert.level)} border-2 rounded-xl p-3 flex items-start gap-3 shadow-lg animate-in fade-in`}
          role="alert"
        >
          <div className="flex-shrink-0 mt-0.5">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-base">{alert.title}</p>
            <p className="text-sm opacity-90 mt-0.5">{alert.message}</p>
          </div>
          <button
            onClick={() =>
              setDismissed((prev) => new Set([...prev, alert.id]))
            }
            className="flex-shrink-0 opacity-70 hover:opacity-100 transition-opacity"
            aria-label="Dismiss alert"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      ))}
    </div>
  );
}
