import { LocalStorageManager } from "./localStorage";

export type UnitSystem = "metric" | "imperial";

export interface UnitPreferences {
  system: UnitSystem;
  windSpeed: "km/h" | "mph";
  temperature: "°C" | "°F";
  pressure: "hPa" | "inHg";
  distance: "km" | "mi";
}

export class Units {
  static getPreferences(): UnitPreferences {
    const profile = LocalStorageManager.getUserProfile();
    const system = profile?.preferredUnits || "metric";
    
    if (system === "imperial") {
      return {
        system: "imperial",
        windSpeed: "mph",
        temperature: "°F",
        pressure: "inHg",
        distance: "mi",
      };
    }
    
    return {
      system: "metric",
      windSpeed: "km/h",
      temperature: "°C",
      pressure: "hPa",
      distance: "km",
    };
  }

  static convertWindSpeed(kmh: number, toUnit: "km/h" | "mph"): number {
    if (toUnit === "mph") {
      return Math.round(kmh * 0.621371);
    }
    return Math.round(kmh);
  }

  static convertTemperature(celsius: number, toUnit: "°C" | "°F"): number {
    if (toUnit === "°F") {
      return Math.round((celsius * 9/5) + 32);
    }
    return Math.round(celsius * 10) / 10;
  }

  static convertPressure(hpa: number, toUnit: "hPa" | "inHg"): number {
    if (toUnit === "inHg") {
      return Math.round((hpa * 0.02953) * 100) / 100;
    }
    return Math.round(hpa);
  }

  static convertDistance(km: number, toUnit: "km" | "mi"): number {
    if (toUnit === "mi") {
      return Math.round(km * 0.621371 * 10) / 10;
    }
    return Math.round(km * 10) / 10;
  }

  static formatWindSpeed(kmh: number): { value: number; unit: string } {
    // Always display wind speed in mph regardless of user preferences
    return {
      value: this.convertWindSpeed(kmh, "mph"),
      unit: "mph",
    };
  }

  static formatTemperature(celsius: number): { value: number; unit: string } {
    const prefs = this.getPreferences();
    return {
      value: this.convertTemperature(celsius, prefs.temperature),
      unit: prefs.temperature,
    };
  }

  static formatPressure(hpa: number): { value: number; unit: string } {
    const prefs = this.getPreferences();
    return {
      value: this.convertPressure(hpa, prefs.pressure),
      unit: prefs.pressure,
    };
  }

  static getWindSpeedThresholds(): { safe: number; moderate: number; problematic: number } {
    const prefs = this.getPreferences();
    if (prefs.windSpeed === "mph") {
      return { safe: 11, moderate: 19, problematic: 19 };
    }
    return { safe: 18, moderate: 30, problematic: 30 };
  }
}
