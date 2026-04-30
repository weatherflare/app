/**
 * Historical Weather Service
 * Fetches past weather data from OpenMeteo Archive API
 * Based on "Cloudy with a Chance of Pain" research findings
 */

import { subMonths, subDays, startOfDay, format } from "date-fns";

export interface DailyWeatherData {
  date: string;
  temperatureMax: number;
  temperatureMin: number;
  temperatureMean: number;
  humidity: number;
  pressure: number;
  windSpeed: number;
  precipitation: number;
  cloudCover: number;
}

export interface HistoricalWeatherResponse {
  latitude: number;
  longitude: number;
  daily: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    temperature_2m_mean: number[];
    relative_humidity_2m_mean: number[];
    surface_pressure_mean: number[];
    wind_speed_10m_max: number[];
    precipitation_sum: number[];
    cloud_cover_mean: number[];
  };
}

export class HistoricalWeatherService {
  // Goes through our Express proxy — API key stays on the server.
  private static readonly ARCHIVE_API_URL = "/api/weather/historical";

  /**
   * Fetch historical weather data for a date range
   * OpenMeteo archive has a 2-day delay, so we fetch up to 3 days ago
   */
  static async fetchHistoricalWeather(
    latitude: number,
    longitude: number,
    startDate: string,
    endDate: string,
    onProgress?: (progress: number) => void
  ): Promise<DailyWeatherData[]> {
    const params = new URLSearchParams({
      latitude: latitude.toString(),
      longitude: longitude.toString(),
      start_date: startDate,
      end_date: endDate,
      daily: [
        "temperature_2m_max",
        "temperature_2m_min",
        "temperature_2m_mean",
        "relative_humidity_2m_mean",
        "surface_pressure_mean",
        "wind_speed_10m_max",
        "precipitation_sum",
        "cloud_cover_mean"
      ].join(","),
      timezone: "auto"
    });

    if (onProgress) onProgress(10);

    try {
      const response = await fetch(`${this.ARCHIVE_API_URL}?${params}`);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch historical weather: ${response.statusText}`);
      }

      if (onProgress) onProgress(50);

      const data: HistoricalWeatherResponse = await response.json();
      
      if (onProgress) onProgress(80);

      const dailyData: DailyWeatherData[] = data.daily.time.map((date, index) => ({
        date,
        temperatureMax: data.daily.temperature_2m_max[index] ?? 15,
        temperatureMin: data.daily.temperature_2m_min[index] ?? 10,
        temperatureMean: data.daily.temperature_2m_mean[index] ?? 12,
        humidity: data.daily.relative_humidity_2m_mean[index] ?? 60,
        pressure: data.daily.surface_pressure_mean[index] ?? 1013,
        windSpeed: data.daily.wind_speed_10m_max[index] ?? 10,
        precipitation: data.daily.precipitation_sum[index] ?? 0,
        cloudCover: data.daily.cloud_cover_mean[index] ?? 50
      }));

      if (onProgress) onProgress(100);

      return dailyData;
    } catch (error) {
      console.error("Error fetching historical weather:", error);
      throw error;
    }
  }

  /**
   * Get date range for the past N months
   * Uses date-fns for reliable month subtraction
   * Ensures at least the requested number of days are fetched
   */
  static getDateRange(months: number = 12): { startDate: string; endDate: string } {
    const today = startOfDay(new Date());
    
    // Calculate the theoretical end (today) and start (N months ago)
    const theoreticalStart = subMonths(today, months);
    
    // End date must be at least 3 days ago due to OpenMeteo archive delay
    const endDateRaw = subDays(today, 3);
    
    // Add a few extra days to start to ensure we get enough data
    // even after the archive trims the recent days
    const startDateRaw = subDays(theoreticalStart, 3);

    return {
      startDate: format(startDateRaw, "yyyy-MM-dd"),
      endDate: format(endDateRaw, "yyyy-MM-dd")
    };
  }
}
