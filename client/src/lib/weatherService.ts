import type { WeatherData, AirQualityData, Location } from "@shared/schema";
import { format } from "date-fns";
import type { DailyWeatherData } from "./historicalWeatherService";

export class WeatherService {
  static calculateWindChill(temperatureCelsius: number, windSpeedKmh: number): number {
    // Wind Chill Index formula (metric)
    // WC = 13.12 + 0.6215T - 11.37(V^0.16) + 0.3965T(V^0.16)
    // T = temperature in Celsius, V = wind speed in km/h
    if (windSpeedKmh < 4.8) {
      // Wind chill only applies when wind speed is above 4.8 km/h
      return temperatureCelsius;
    }
    
    const windFactor = Math.pow(windSpeedKmh, 0.16);
    const windChill = 13.12 + (0.6215 * temperatureCelsius) - (11.37 * windFactor) + (0.3965 * temperatureCelsius * windFactor);
    return Math.round(windChill * 10) / 10; // Round to 1 decimal place
  }

  // All weather/air-quality calls go through our Express proxy so the API key
  // never reaches the browser (P0 fix, see audit §4).
  private static readonly API_BASE = "";

  static async fetchWeatherData(location: Location, date?: Date, calendarDate?: string): Promise<WeatherData> {
    try {
      // If a historical date is provided (not today), use historical API
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      if (date) {
        const targetDate = new Date(date);
        targetDate.setHours(0, 0, 0, 0);
        
        if (targetDate < today) {
          const dateStr = calendarDate || format(date, "yyyy-MM-dd");
          const historical = await this.fetchHistoricalWeather(location, dateStr);
          return historical.weather;
        }
      }

      const params = new URLSearchParams({
        latitude: location.latitude.toString(),
        longitude: location.longitude.toString(),
        days: "7",
      });

      const response = await fetch(
        `${this.API_BASE}/api/weather/forecast?${params.toString()}`
      );

      if (!response.ok) {
        throw new Error(`Weather API error: ${response.statusText}`);
      }

      const data = await response.json();
      const current = data.current;
      const hourly = data.hourly;
      const daily = data.daily;
      const minutely15Raw = data.minutely_15;

      const sunrise = daily?.sunrise?.[0];
      const sunset = daily?.sunset?.[0];
      // Use the API's own daylight_duration (in seconds) when available —
      // more accurate than recalculating from sunrise/sunset strings.
      // Fall back to manual calculation if the API field is missing.
      const apiDaylightSeconds = daily?.daylight_duration?.[0];
      const daylightDuration = apiDaylightSeconds != null
        ? apiDaylightSeconds / 3600  // Convert seconds → hours
        : (sunrise && sunset
            ? (new Date(sunset).getTime() - new Date(sunrise).getTime()) / (1000 * 60 * 60)
            : undefined);
      // Daily UV max — the peak UV for this calendar day, useful at nighttime
      // when the current/hourly UV reads 0
      const uvIndexMax = daily?.uv_index_max?.[0];

      // Build 15-minute nowcast (next 2 hours = 8 slots)
      const minutely15 = minutely15Raw?.time?.map((time: string, index: number) => ({
        time,
        precipitation: minutely15Raw.precipitation?.[index] || 0,
        rain: minutely15Raw.rain?.[index],
        snowfall: minutely15Raw.snowfall?.[index],
        weatherCode: minutely15Raw.weather_code?.[index],
      })) || [];

      // Build hourly forecast for next 24 hours with health score data
      const hourlyForecast = hourly?.time?.slice(0, 24).map((time: string, index: number) => ({
        time,
        temperature: hourly.temperature_2m?.[index] || 0,
        precipitation: hourly.precipitation?.[index] || 0,
        precipitationProbability: hourly.precipitation_probability?.[index] || 0,
        windSpeed: hourly.wind_speed_10m?.[index] || 0,
        weatherCode: hourly.weather_code?.[index],
        humidity: hourly.relative_humidity_2m?.[index] || 60,
        pressure: hourly.pressure_msl?.[index] || 1013,
        uvIndex: hourly.uv_index?.[index] || 0,
      })) || [];

      // Build forecast array from daily data
      const forecast = daily?.time?.map((date: string, index: number) => ({
        date,
        tempMax: daily.temperature_2m_max?.[index] || 20,
        tempMin: daily.temperature_2m_min?.[index] || 10,
        precipitationSum: daily.precipitation_sum?.[index],
        precipitationProbability: daily.precipitation_probability_max?.[index],
        windSpeed: daily.wind_speed_10m_max?.[index],
        weatherCode: daily.weather_code?.[index],
      })) || [];

      return {
        timestamp: new Date().toISOString(),
        locationId: location.id,
        temperature: current.temperature_2m,
        feelsLike: current.apparent_temperature,
        humidity: current.relative_humidity_2m,
        windSpeed: current.wind_speed_10m,
        windDirection: current.wind_direction_10m,
        pressure: current.pressure_msl,
        uvIndex: current.uv_index,
        uvIndexMax,
        precipitation: current.precipitation,
        cloudCover: current.cloud_cover,
        visibility: current.visibility,
        weatherCode: current.weather_code,
        sunrise,
        sunset,
        daylightDuration,
        minutely15,
        hourlyForecast,
        forecast,
      };
    } catch (error) {
      console.error("Failed to fetch weather data:", error);
      throw error;
    }
  }

  static async fetchAirQualityData(location: Location, date?: Date, calendarDate?: string): Promise<AirQualityData> {
    try {
      // If a historical date is provided (not today), use historical API
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      if (date) {
        const targetDate = new Date(date);
        targetDate.setHours(0, 0, 0, 0);
        
        if (targetDate < today) {
          const dateStr = calendarDate || format(date, "yyyy-MM-dd");
          const historical = await this.fetchHistoricalWeather(location, dateStr);
          return historical.airQuality;
        }
      }

      const params = new URLSearchParams({
        latitude: location.latitude.toString(),
        longitude: location.longitude.toString(),
      });

      const response = await fetch(
        `${this.API_BASE}/api/weather/air-quality?${params.toString()}`
      );

      if (!response.ok) {
        throw new Error(`Air Quality API error: ${response.statusText}`);
      }

      const data = await response.json();
      const current = data.current;

      return {
        timestamp: new Date().toISOString(),
        locationId: location.id,
        pm25: current.pm2_5,
        pm10: current.pm10,
        o3: current.ozone,
        no2: current.nitrogen_dioxide,
        so2: current.sulphur_dioxide,
        co: current.carbon_monoxide,
        aqi: current.european_aqi,
        grassPollen: current.grass_pollen,
        birchPollen: current.birch_pollen,
        alderPollen: current.alder_pollen,
        ragweedPollen: current.ragweed_pollen,
        olivePollen: current.olive_pollen,
        mugwortPollen: current.mugwort_pollen,
      };
    } catch (error) {
      console.error("Failed to fetch air quality data:", error);
      throw error;
    }
  }

  static async fetchHistoricalWeather(
    location: Location,
    date: string
  ): Promise<{ weather: WeatherData; airQuality: AirQualityData }> {
    try {
      const weatherParams = new URLSearchParams({
        latitude: location.latitude.toString(),
        longitude: location.longitude.toString(),
        start_date: date,
        end_date: date,
      });

      const weatherResponse = await fetch(
        `${this.API_BASE}/api/weather/historical?${weatherParams.toString()}`
      );

      if (!weatherResponse.ok) {
        throw new Error(`Historical Weather API error: ${weatherResponse.statusText}`);
      }

      const weatherData = await weatherResponse.json();
      
      const airQualityParams = new URLSearchParams({
        latitude: location.latitude.toString(),
        longitude: location.longitude.toString(),
        start_date: date,
        end_date: date,
      });

      const airQualityResponse = await fetch(
        `${this.API_BASE}/api/weather/air-quality?${airQualityParams.toString()}`
      );

      if (!airQualityResponse.ok) {
        throw new Error(`Historical Air Quality API error: ${airQualityResponse.statusText}`);
      }

      const airQualityData = await airQualityResponse.json();

      const hourly = weatherData.hourly;
      const aqHourly = airQualityData.hourly;
      const daily = weatherData.daily;

      const midDayIndex = Math.min(12, (hourly.temperature_2m?.length || 1) - 1);
      const aqMidDayIndex = Math.min(12, (aqHourly.pm2_5?.length || 1) - 1);

      const sunrise = daily?.sunrise?.[0];
      const sunset = daily?.sunset?.[0];
      // Use API daylight_duration (seconds) when available, fall back to manual calc
      const apiDaylightSec = daily?.daylight_duration?.[0];
      const daylightDuration = apiDaylightSec != null
        ? apiDaylightSec / 3600
        : (sunrise && sunset
            ? (new Date(sunset).getTime() - new Date(sunrise).getTime()) / (1000 * 60 * 60)
            : undefined);

      return {
        weather: {
          timestamp: date,
          locationId: location.id,
          temperature: hourly.temperature_2m?.[midDayIndex] ?? 0,
          feelsLike: hourly.apparent_temperature?.[midDayIndex],
          humidity: hourly.relative_humidity_2m?.[midDayIndex] ?? 0,
          windSpeed: hourly.wind_speed_10m?.[midDayIndex] ?? 0,
          windDirection: hourly.wind_direction_10m?.[midDayIndex] ?? 0,
          pressure: hourly.pressure_msl?.[midDayIndex] ?? 0,
          uvIndex: hourly.uv_index?.[midDayIndex] ?? 0,
          precipitation: hourly.precipitation?.[midDayIndex] ?? 0,
          cloudCover: hourly.cloud_cover?.[midDayIndex] ?? 0,
          visibility: hourly.visibility?.[midDayIndex] ?? 0,
          sunrise,
          sunset,
          daylightDuration,
        },
        airQuality: {
          timestamp: date,
          locationId: location.id,
          pm25: aqHourly.pm2_5?.[aqMidDayIndex] ?? 0,
          pm10: aqHourly.pm10?.[aqMidDayIndex] ?? 0,
          o3: aqHourly.ozone?.[aqMidDayIndex] ?? 0,
          no2: aqHourly.nitrogen_dioxide?.[aqMidDayIndex] ?? 0,
          so2: aqHourly.sulphur_dioxide?.[aqMidDayIndex] ?? 0,
          co: aqHourly.carbon_monoxide?.[aqMidDayIndex] ?? 0,
          aqi: aqHourly.european_aqi?.[aqMidDayIndex] ?? 0,
        },
      };
    } catch (error) {
      console.error("Failed to fetch historical data:", error);
      throw error;
    }
  }

  static async fetchWeatherRange(
    location: Location,
    startTime: Date,
    endTime: Date
  ): Promise<{
    avgTemperature?: number;
    avgHumidity?: number;
    avgPressure?: number;
    totalPrecipitation?: number;
    minTemperature?: number;
    maxTemperature?: number;
  }> {
    try {
      // Validate time range
      if (endTime <= startTime) {
        console.error("Invalid time range: end time must be after start time");
        return {};
      }
      
      const startDate = format(startTime, "yyyy-MM-dd");
      const endDate = format(endTime, "yyyy-MM-dd");

      const params = new URLSearchParams({
        latitude: location.latitude.toString(),
        longitude: location.longitude.toString(),
        start_date: startDate,
        end_date: endDate,
      });

      const response = await fetch(
        `${this.API_BASE}/api/weather/historical?${params.toString()}`
      );

      if (!response.ok) {
        throw new Error(`Weather Range API error: ${response.statusText}`);
      }

      const data = await response.json();
      const hourly = data.hourly;
      
      if (!hourly || !hourly.time) {
        throw new Error("No hourly data available");
      }

      // Filter to only include hours within the sleep period
      const filteredData = {
        temperature: [] as number[],
        humidity: [] as number[],
        pressure: [] as number[],
        precipitation: [] as number[],
      };

      hourly.time.forEach((time: string, index: number) => {
        const hourTime = new Date(time);
        if (hourTime >= startTime && hourTime <= endTime) {
          if (hourly.temperature_2m[index] != null) filteredData.temperature.push(hourly.temperature_2m[index]);
          if (hourly.relative_humidity_2m[index] != null) filteredData.humidity.push(hourly.relative_humidity_2m[index]);
          if (hourly.pressure_msl[index] != null) filteredData.pressure.push(hourly.pressure_msl[index]);
          if (hourly.precipitation[index] != null) filteredData.precipitation.push(hourly.precipitation[index]);
        }
      });

      const avg = (arr: number[]) => arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : undefined;
      const sum = (arr: number[]) => arr.length > 0 ? arr.reduce((a, b) => a + b, 0) : undefined;
      const min = (arr: number[]) => arr.length > 0 ? Math.min(...arr) : undefined;
      const max = (arr: number[]) => arr.length > 0 ? Math.max(...arr) : undefined;

      return {
        avgTemperature: avg(filteredData.temperature),
        avgHumidity: avg(filteredData.humidity),
        avgPressure: avg(filteredData.pressure),
        totalPrecipitation: sum(filteredData.precipitation),
        minTemperature: min(filteredData.temperature),
        maxTemperature: max(filteredData.temperature),
      };
    } catch (error) {
      console.error("Failed to fetch weather range data:", error);
      throw error;
    }
  }

  static formatDaylightDuration(hours: number | undefined): string {
    if (!hours) return "N/A";
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    return `${h}h ${m}m`;
  }

  static getAQILabel(aqi: number | undefined): string {
    if (!aqi) return "Unknown";
    if (aqi <= 20) return "Good";
    if (aqi <= 40) return "Fair";
    if (aqi <= 60) return "Moderate";
    if (aqi <= 80) return "Poor";
    if (aqi <= 100) return "Very Poor";
    return "Extremely Poor";
  }

  static getAQIColor(aqi: number | undefined): string {
    if (!aqi) return "gray";
    if (aqi <= 20) return "green";
    if (aqi <= 40) return "yellow";
    if (aqi <= 60) return "orange";
    if (aqi <= 80) return "red";
    return "purple";
  }

  static getUVIndexLabel(uvIndex: number | undefined): string {
    if (!uvIndex) return "Unknown";
    if (uvIndex < 3) return "Low";
    if (uvIndex < 6) return "Moderate";
    if (uvIndex < 8) return "High";
    if (uvIndex < 11) return "Very High";
    return "Extreme";
  }

  static getPollenLevel(pollen: number | undefined): { label: string; color: string } {
    if (!pollen || pollen === 0) return { label: "None", color: "#10b981" };
    if (pollen < 20) return { label: "Low", color: "#10b981" };
    if (pollen < 50) return { label: "Moderate", color: "#f59e0b" };
    if (pollen < 100) return { label: "High", color: "#ef4444" };
    return { label: "Very High", color: "#991b1b" };
  }

  static calculatePressureTrend(currentPressure: number, previousPressure: number | null): string {
    if (!previousPressure) return "—";
    const diff = currentPressure - previousPressure;
    if (Math.abs(diff) < 1) return "Stable →";
    if (diff > 0) return `Rising ↑ (+${diff.toFixed(1)} hPa)`;
    return `Falling ↓ (${diff.toFixed(1)} hPa)`;
  }

  static isPressureChangeSignificant(currentPressure: number, previousPressure: number | null): boolean {
    if (!previousPressure) return false;
    const diff = Math.abs(currentPressure - previousPressure);
    return diff >= 3;
  }

  /**
   * Fetch Met Office Blended Probabilistic Forecast for UK locations.
   * Returns percentile-based forecast with confidence ranges.
   * Silently returns null for non-UK or unconfigured setups (55 calls/day).
   */
  static async fetchProbabilisticForecast(location: Location): Promise<{
    available: boolean;
    source?: string;
    nearestLocation?: { id: string; name: string; distance: number };
    data?: any;
  } | null> {
    try {
      const params = new URLSearchParams({
        latitude: location.latitude.toString(),
        longitude: location.longitude.toString(),
      });
      const response = await fetch(
        `${this.API_BASE}/api/metoffice/probabilistic?${params.toString()}`
      );
      if (!response.ok) return null;
      const result = await response.json();
      if (!result.available) return null;
      return result;
    } catch {
      return null;
    }
  }

  /**
   * Fetch 7-day forecast data in DailyWeatherData format for symptom prediction
   */
  static async fetchForecastForPrediction(location: Location): Promise<DailyWeatherData[]> {
    try {
      const dailyParams = new URLSearchParams({
        latitude: location.latitude.toString(),
        longitude: location.longitude.toString(),
        days: "7",
      });

      const response = await fetch(
        `${this.API_BASE}/api/weather/forecast?${dailyParams.toString()}`
      );

      if (!response.ok) {
        throw new Error(`Forecast API error: ${response.statusText}`);
      }

      const data = await response.json();
      const daily = data.daily;
      const hourly = data.hourly;

      if (!daily || !daily.time) {
        return [];
      }

      // Calculate daily averages from hourly data by matching calendar dates
      // OpenMeteo returns timestamps like "2024-11-26T14:00" (ISO format with timezone="auto")
      const getDailyAverageByDate = (
        hourlyTimes: string[],
        hourlyData: number[],
        targetDate: string
      ): number => {
        if (!hourlyTimes || !hourlyData) return 0;
        
        const values: number[] = [];
        hourlyTimes.forEach((time, idx) => {
          // Extract date portion from ISO timestamp
          // Format is "YYYY-MM-DDTHH:MM" - take first 10 chars for date
          // This works regardless of timezone suffix since we use timezone="auto"
          const hourDate = time.substring(0, 10);
          
          if (hourDate === targetDate && hourlyData[idx] != null) {
            values.push(hourlyData[idx]);
          }
        });
        
        if (values.length === 0) return 0;
        return values.reduce((a, b) => a + b, 0) / values.length;
      };

      return daily.time.map((date: string, index: number) => {
        const tempMax = daily.temperature_2m_max?.[index] ?? 20;
        const tempMin = daily.temperature_2m_min?.[index] ?? 10;
        const tempMean = (tempMax + tempMin) / 2;
        
        const avgHumidity = getDailyAverageByDate(hourly?.time, hourly?.relative_humidity_2m, date);
        const avgPressure = getDailyAverageByDate(hourly?.time, hourly?.pressure_msl, date);
        
        return {
          date,
          temperatureMax: tempMax,
          temperatureMin: tempMin,
          temperatureMean: tempMean,
          humidity: avgHumidity > 0 ? Math.round(avgHumidity) : 60,
          pressure: avgPressure > 0 ? Math.round(avgPressure) : 1013,
          windSpeed: daily.wind_speed_10m_max?.[index] ?? 10,
          precipitation: daily.precipitation_sum?.[index] ?? 0,
        };
      });
    } catch (error) {
      console.error("Failed to fetch forecast for prediction:", error);
      return [];
    }
  }
}
