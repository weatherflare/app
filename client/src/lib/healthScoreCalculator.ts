import type { WeatherData, AirQualityData } from "@shared/schema";
import {
  getTemperatureSeverity,
  getHumiditySeverity,
  getPressureSeverity,
  getWindSeverity as getWindSpeedSeverity
} from "./conditionThresholds";

type SeverityLevel = 'safe' | 'moderate' | 'problematic';

export interface FactorDetail {
  name: string;
  severity: "safe" | "moderate" | "problematic";
  value?: number;
  /** Plain-English explanation of why this factor is at this level */
  reason?: string;
  /** Which EIP health index this maps to */
  eipIndex?: string;
}

export interface OverallHealthScore {
  score: number;
  level: "safe" | "moderate" | "problematic";
  color: string;
  ringColor: string;
  mainConcerns: string[];
  recommendations: string[];
  weatherCondition: string;
  summaryTitle: string;
  summaryText: string;
  factorDetails: FactorDetail[];
  /** Which specific factor(s) caused the alert level */
  triggerFactors: string[];
}

/**
 * EVIDENCE-BASED HEALTH INDICES
 * Aligned to Environmental Insight Partners (EIP) Phase 1 Report, October 2025
 * (University of Reading / Innovate UK funded research)
 *
 * EIP Indices implemented:
 *   Index 1: Heat-Related Health Risk (NOAA Heat Index) — ACTIVE
 *   Index 2: Skin/UV Index (Diffey 2018, WHO scale) — ACTIVE
 *   Index 3: Wet Day Index (precipitation probability) — ACTIVE (using mm as proxy)
 *   Index 4: Pollution Impact (DEFRA DAQI thresholds) — ACTIVE
 *   Index 5: Thunderstorm K-Index — NOT IMPLEMENTED (requires upper-air data)
 *   Index 6: Pressure Tendency — PARTIAL (category only; tendency requires hourly history)
 *   Index 7: Heat/Sweat Moisture — PHASE 2
 *   Index 8: Cloud Cover — PHASE 2 (informational only, no EIP thresholds defined)
 *   Index 9: Wind Chill — PHASE 2 (formula exists, thresholds TBD per EIP)
 *
 * Sources:
 *   - EIP supplementary tables with 41 literature references
 *   - NOAA Heat Index (Rothfusz 1990 regression)
 *   - DEFRA Daily Air Quality Index (DAQI) bands
 *   - Diffey 2018 UV/Skin type research
 *   - WHO UV Index classification
 */

// ============================================================================
// EIP INDEX 1: Heat-Related Health Risk (NOAA Heat Index)
// ============================================================================
// EIP thresholds (in Fahrenheit, from supplementary tables):
//   >124°F = Black (heatstroke imminent)
//   90-124°F = Red (heatstroke risk)
//   80-90°F = Yellow (fatigue possible)
//   <80°F = Green (no heat impact)
//
// Note: EIP says "Suggest trial with change to calibrate risk to °C rather
// than °F" — for now we use the original °F thresholds.
//
// IMPORTANT: This index measures HEAT risk only. There is NO cold threshold
// in the NOAA Heat Index. Cold risk is handled by Wind Chill (Index 9, Phase 2).
function getHeatRiskSeverity(tempC: number, humidity: number): { severity: SeverityLevel; reason: string } {
  const tempF = tempC * 9 / 5 + 32;
  let heatIndexF = tempF;

  if (tempF >= 80) {
    // Full Rothfusz 1990 regression for NOAA Heat Index
    heatIndexF = -42.379 + 2.04901523 * tempF + 10.14333127 * humidity
      - 0.22475541 * tempF * humidity - 0.00683783 * tempF * tempF
      - 0.05481717 * humidity * humidity + 0.00122874 * tempF * tempF * humidity
      + 0.00085282 * tempF * humidity * humidity - 0.00000199 * tempF * tempF * humidity * humidity;
  }

  const heatIndexC = (heatIndexF - 32) * 5 / 9;

  // EIP thresholds applied in °F, displayed in °C
  if (heatIndexF > 124) {
    return { severity: "problematic", reason: `Extreme heat risk — heat index ${Math.round(heatIndexC)}°C (>${Math.round((124 - 32) * 5 / 9)}°C), heatstroke imminent (EIP Black zone)` };
  }
  if (heatIndexF >= 90) {
    return { severity: "problematic", reason: `High heat risk — heat index ${Math.round(heatIndexC)}°C, prolonged exposure could cause heatstroke (EIP Red zone)` };
  }
  if (heatIndexF >= 80) {
    return { severity: "moderate", reason: `Elevated heat index ${Math.round(heatIndexC)}°C — prolonged activity may cause fatigue (EIP Yellow zone)` };
  }
  // <80°F = Green = no heat impact
  return { severity: "safe", reason: `Heat index ${Math.round(heatIndexC)}°C — no heat impact (EIP Green zone)` };
}

// ============================================================================
// EIP INDEX 2: Skin/UV Index
// ============================================================================
// EIP thresholds (from WHO UV Index scale, Diffey 2018):
//   UV 1-2 = Low (no protection needed)
//   UV 3-5 = Moderate (think about protection 11am-3pm)
//   UV 6-7 = High (protection needed most skin tones)
//   UV 8+ = Very High (protection needed all skin tones)
function getUVSeverity(uvIndex: number): { severity: SeverityLevel; reason: string } {
  if (uvIndex >= 8) return { severity: "problematic", reason: `Very high UV (${uvIndex}) — protection needed for all skin tones (EIP Index 2)` };
  if (uvIndex >= 6) return { severity: "problematic", reason: `High UV (${uvIndex}) — protection needed for most skin tones, avoid midday sun (EIP Index 2)` };
  if (uvIndex >= 3) return { severity: "moderate", reason: `Moderate UV (${uvIndex}) — consider sun protection between 11am-3pm (EIP Index 2)` };
  return { severity: "safe", reason: `Low UV (${uvIndex}) — no sun protection needed (EIP Index 2)` };
}

// ============================================================================
// EIP INDEX 3: Wet Day Index
// ============================================================================
// EIP uses precipitation PROBABILITY + whether user is outdoors:
//   0-5% = Improbable (0), 5-10% = Very Unlikely (1), 10-40% = Unlikely (2),
//   40-60% = Likely (3), 60-80% = Very Likely (4), 80-100% = Almost Certain (5)
//
// We don't have precipitation probability from the weather API, so we use
// actual precipitation amount (mm) as a proxy indicator.
function getPrecipitationSeverity(precipitation: number): { severity: SeverityLevel; reason: string } {
  if (precipitation >= 10) return { severity: "problematic", reason: `Heavy rain (${precipitation.toFixed(1)}mm) — take precautions for outdoor activity (EIP Index 3)` };
  if (precipitation >= 2) return { severity: "moderate", reason: `Moderate rain (${precipitation.toFixed(1)}mm) — dress for wet conditions (EIP Index 3)` };
  return { severity: "safe", reason: precipitation > 0 ? `Light precipitation (${precipitation.toFixed(1)}mm)` : "Dry conditions" };
}

// ============================================================================
// EIP INDEX 4: Pollution Impact (DEFRA DAQI thresholds)
// ============================================================================
// All thresholds from EIP supplementary tables / DEFRA DAQI bands.

// PM2.5 (24-hour mean): DEFRA DAQI bands
//   Low (1-3):  0-35 µg/m³
//   Moderate (4-6): 36-53 µg/m³
//   High (7-9): 54-70 µg/m³
//   Very High (10): 71+ µg/m³
function getPM25Severity(pm25: number): { severity: SeverityLevel; reason: string } {
  if (pm25 > 53) return { severity: "problematic", reason: `High PM2.5 (${pm25.toFixed(0)} µg/m³) — exceeds DEFRA DAQI band 6 (EIP Index 4)` };
  if (pm25 > 35) return { severity: "moderate", reason: `Moderate PM2.5 (${pm25.toFixed(0)} µg/m³) — DEFRA DAQI band 4-6, may affect sensitive individuals (EIP Index 4)` };
  return { severity: "safe", reason: `Low PM2.5 (${pm25.toFixed(0)} µg/m³) — DEFRA DAQI band 1-3` };
}

// PM10 (24-hour mean): DEFRA DAQI bands
//   Low (1-3):  0-50 µg/m³
//   Moderate (4-6): 51-75 µg/m³
//   High (7-9): 76-100 µg/m³
//   Very High (10): 101+ µg/m³
function getPM10Severity(pm10: number): { severity: SeverityLevel; reason: string } {
  if (pm10 > 75) return { severity: "problematic", reason: `High PM10 (${pm10.toFixed(0)} µg/m³) — exceeds DEFRA DAQI band 6 (EIP Index 4)` };
  if (pm10 > 50) return { severity: "moderate", reason: `Moderate PM10 (${pm10.toFixed(0)} µg/m³) — DEFRA DAQI band 4-6 (EIP Index 4)` };
  return { severity: "safe", reason: `Low PM10 (${pm10.toFixed(0)} µg/m³) — DEFRA DAQI band 1-3` };
}

// NO2 (1-hour mean): DEFRA DAQI bands
//   Low (1-3):  0-200 µg/m³
//   Moderate (4-6): 201-400 µg/m³
//   High (7-9): 401-600 µg/m³
//   Very High (10): 601+ µg/m³
function getNO2Severity(no2: number): { severity: SeverityLevel; reason: string } {
  if (no2 > 400) return { severity: "problematic", reason: `High NO2 (${no2.toFixed(0)} µg/m³) — exceeds DEFRA DAQI band 6 (EIP Index 4)` };
  if (no2 > 200) return { severity: "moderate", reason: `Moderate NO2 (${no2.toFixed(0)} µg/m³) — DEFRA DAQI band 4-6, reduce prolonged outdoor exertion near traffic (EIP Index 4)` };
  return { severity: "safe", reason: `Low NO2 (${no2.toFixed(0)} µg/m³) — DEFRA DAQI band 1-3` };
}

// O3 (Ozone, 8-hour running mean): DEFRA DAQI bands
//   Low (1-3):  0-100 µg/m³
//   Moderate (4-6): 101-160 µg/m³
//   High (7-9): 161-240 µg/m³
//   Very High (10): 241+ µg/m³
function getOzoneSeverity(ozone: number): { severity: SeverityLevel; reason: string } {
  if (ozone > 160) return { severity: "problematic", reason: `High ozone (${ozone.toFixed(0)} µg/m³) — exceeds DEFRA DAQI band 6 (EIP Index 4)` };
  if (ozone > 100) return { severity: "moderate", reason: `Moderate ozone (${ozone.toFixed(0)} µg/m³) — DEFRA DAQI band 4-6, reduce strenuous outdoor activity (EIP Index 4)` };
  return { severity: "safe", reason: `Low ozone (${ozone.toFixed(0)} µg/m³) — DEFRA DAQI band 1-3` };
}

// SO2 (15-minute mean): DEFRA DAQI bands
//   Low (1-3):  0-266 µg/m³
//   Moderate (4-6): 267-532 µg/m³
//   High (7-9): 533-1064 µg/m³
//   Very High (10): 1065+ µg/m³
function getSO2Severity(so2: number): { severity: SeverityLevel; reason: string } {
  if (so2 > 532) return { severity: "problematic", reason: `High SO2 (${so2.toFixed(0)} µg/m³) — exceeds DEFRA DAQI band 6 (EIP Index 4)` };
  if (so2 > 266) return { severity: "moderate", reason: `Moderate SO2 (${so2.toFixed(0)} µg/m³) — DEFRA DAQI band 4-6 (EIP Index 4)` };
  return { severity: "safe", reason: `Low SO2 (${so2.toFixed(0)} µg/m³) — DEFRA DAQI band 1-3` };
}

// European AQI (composite) — used when individual pollutants aren't available
function getAQISeverity(aqi: number): { severity: SeverityLevel; reason: string } {
  if (aqi > 60) return { severity: "problematic", reason: `Poor air quality (AQI ${aqi}) — limit outdoor exposure (EIP Index 4)` };
  if (aqi > 40) return { severity: "moderate", reason: `Moderate air quality (AQI ${aqi}) — reduce prolonged outdoor exertion if sensitive (EIP Index 4)` };
  return { severity: "safe", reason: `Good air quality (AQI ${aqi})` };
}

// ============================================================================
// EIP INDEX 6: Pressure Tendency (AMENDED version)
// ============================================================================
// Full EIP method requires 3-hour rolling window of 4 pressure readings:
//   Category: High(1) >1022, Normal(2) 1009-1022, Low(3) <1009 hPa
//   Tendency: Stable(0) = <1mb fluctuation, Mildly Unstable(1) = >=1mb,
//             Very Unstable(2) = >=2mb/hr rate AND >=6mb net 3hr change
//   Risk = Category × Tendency
//   0=Zero, 1=Low, 2=Moderately Low, 3=Moderate, 4=High, >=5=Extremely High
//
// LIMITATION: We only have the CURRENT pressure reading (not hourly history).
// With one reading, Tendency defaults to 0 (Stable), so Risk = Cat × 0 = 0.
// We report the category for informational purposes only.
//
// TODO: Implement full pressure tendency when hourly pressure history is
// available. Store 4 readings at hourly intervals and calculate:
//   - Max fluctuation within the 3-hour window
//   - Rate of change (mb/hr)
//   - Net change over 3 hours
function getPressureCategoryAndReason(pressure: number): { severity: SeverityLevel; reason: string } {
  // Pressure Tendency requires hourly history — with a single reading,
  // tendency = 0 (Stable), so Risk = Category × 0 = 0 for all categories.
  //
  // However, we flag Low pressure (<1009) as "moderate" because the Low
  // category itself (Cat 3) indicates weather system activity that often
  // coincides with symptom triggers even before tendency is measured.
  if (pressure < 1009) {
    return {
      severity: "moderate",
      reason: `Low pressure category (${pressure.toFixed(0)} hPa, <1009) — EIP Cat 3. Pressure tendency requires hourly history for full risk calculation (EIP Index 6)`
    };
  }
  if (pressure > 1022) {
    return {
      severity: "safe",
      reason: `High pressure category (${pressure.toFixed(0)} hPa, >1022) — EIP Cat 1, generally stable (EIP Index 6)`
    };
  }
  return {
    severity: "safe",
    reason: `Normal pressure category (${pressure.toFixed(0)} hPa, 1009-1022) — EIP Cat 2 (EIP Index 6)`
  };
}

// ============================================================================
// PHASE 2 INDICES — informational only, do NOT drive main score
// ============================================================================

// EIP Index 8: Cloud Cover — Phase 2
// EIP describes cloud cover impact on SAD but does not define severity thresholds.
// Kept as informational detail.
function getCloudCoverInfo(cloudCover: number): { severity: SeverityLevel; reason: string } {
  // Phase 2: severity capped at "safe" so it cannot drive the main score.
  // Cloud cover impact on SAD is noted but thresholds are not defined in EIP.
  if (cloudCover > 80) return { severity: "safe", reason: `Overcast (${Math.round(cloudCover)}% cloud) — Phase 2: may affect mood/daylight exposure (EIP Index 8, thresholds TBD)` };
  if (cloudCover > 50) return { severity: "safe", reason: `Partly cloudy (${Math.round(cloudCover)}%)` };
  return { severity: "safe", reason: `Clear skies (${Math.round(cloudCover)}% cloud)` };
}

// EIP Index 9: Wind Chill — Phase 2
// Formula from EIP supplementary tables, but severity thresholds TBD per EIP.
// Kept as informational detail; severity capped at "safe" for main score.
function getWindChillInfo(tempC: number, windSpeedKmh: number): { severity: SeverityLevel; reason: string; windChill?: number } {
  if (windSpeedKmh < 4.8) {
    return { severity: "safe", reason: "Calm winds — no wind chill effect" };
  }
  const windFactor = Math.pow(windSpeedKmh, 0.16);
  const windChill = 13.12 + (0.6215 * tempC) - (11.37 * windFactor) + (0.3965 * tempC * windFactor);
  const diff = tempC - windChill;

  // Phase 2: severity capped at "safe" — Wind Chill thresholds TBD per EIP
  return {
    severity: "safe",
    reason: `Wind chill ${Math.round(windChill)}°C (${Math.round(diff)}°C below actual) — Phase 2: severity thresholds TBD (EIP Index 9)`,
    windChill
  };
}

// Daylight Duration — related to SAD (EIP conditions table)
// Not a standalone EIP index with defined thresholds. Informational only.
function getDaylightInfo(daylightHours: number): { severity: SeverityLevel; reason: string } {
  // Phase 2: severity capped at "safe" — not a standalone EIP index
  if (daylightHours < 6) return { severity: "safe", reason: `Very low daylight (${daylightHours.toFixed(1)}h) — Phase 2: may affect SAD-sensitive individuals` };
  if (daylightHours <= 10) return { severity: "safe", reason: `Limited daylight (${daylightHours.toFixed(1)}h) — Phase 2: consider light exposure` };
  return { severity: "safe", reason: `Good daylight (${daylightHours.toFixed(1)}h)` };
}


// ============================================================================
// MAIN CALCULATOR
// ============================================================================

export class HealthScoreCalculator {
  static calculateOverallScore(
    weatherData: WeatherData | null,
    airQualityData: AirQualityData | null
  ): OverallHealthScore {
    if (!weatherData) {
      return {
        score: 0,
        level: "safe",
        color: "#10b981",
        ringColor: "#fbbf24",
        mainConcerns: [],
        recommendations: ["Loading weather data..."],
        weatherCondition: "unknown",
        summaryTitle: "Loading",
        summaryText: "Fetching weather data...",
        factorDetails: [],
        triggerFactors: [],
      };
    }

    const concerns: string[] = [];
    const recommendations: string[] = [];
    const factorDetails: FactorDetail[] = [];
    const triggerFactors: string[] = [];

    // ----- EIP INDEX 1: Heat-Related Health Risk (NOAA Heat Index) -----
    // Temperature assessment: HEAT ONLY. No cold threshold per EIP.
    // The NOAA Heat Index requires humidity; if unavailable, use temp alone.
    const heatRisk = weatherData.humidity !== undefined
      ? getHeatRiskSeverity(weatherData.temperature, weatherData.humidity)
      : getHeatRiskSeverity(weatherData.temperature, 50); // assume moderate humidity

    factorDetails.push({
      name: "temperature",
      severity: heatRisk.severity,
      value: weatherData.temperature,
      reason: heatRisk.reason,
      eipIndex: "EIP Index 1: NOAA Heat Index"
    });

    if (heatRisk.severity === "problematic") {
      triggerFactors.push(`Heat: ${heatRisk.reason}`);
      concerns.push("Heat risk");
      recommendations.push("Stay cool, drink water, avoid strenuous activity during peak heat");
    } else if (heatRisk.severity === "moderate") {
      recommendations.push("Stay hydrated; take breaks from prolonged outdoor activity in heat");
    }

    // Also push heat index as separate detail when humidity is available
    // (so UI can show both raw temp and computed heat index)
    if (weatherData.humidity !== undefined && heatRisk.severity !== "safe") {
      factorDetails.push({
        name: "heatIndex",
        severity: heatRisk.severity,
        reason: heatRisk.reason,
        eipIndex: "EIP Index 1: NOAA Heat Index"
      });
    }

    // ----- EIP INDEX 6: Pressure Tendency -----
    if (weatherData.pressure) {
      const pressureResult = getPressureCategoryAndReason(weatherData.pressure);
      factorDetails.push({
        name: "pressure",
        severity: pressureResult.severity,
        value: weatherData.pressure,
        reason: pressureResult.reason,
        eipIndex: "EIP Index 6: Pressure Tendency"
      });
      if (pressureResult.severity !== "safe") {
        triggerFactors.push(`Pressure: ${pressureResult.reason}`);
        concerns.push("Low atmospheric pressure");
        recommendations.push("Monitor for pressure-related symptoms (migraine, joint pain)");
      }
    }

    // ----- Humidity (condition-aware, from conditionThresholds.ts) -----
    // Humidity is a factor in NOAA Heat Index AND a standalone trigger per
    // EIP conditions table for asthma, fibromyalgia, EDS, migraine, pollen.
    if (weatherData.humidity !== undefined) {
      const humiditySeverity = getHumiditySeverity(weatherData.humidity);
      const humidityReason = weatherData.humidity > 80
        ? `High humidity (${Math.round(weatherData.humidity)}%) — may worsen respiratory and pain conditions`
        : weatherData.humidity > 60
        ? `Elevated humidity (${Math.round(weatherData.humidity)}%)`
        : `Comfortable humidity (${Math.round(weatherData.humidity)}%)`;
      factorDetails.push({ name: "humidity", severity: humiditySeverity, value: weatherData.humidity, reason: humidityReason });
      if (humiditySeverity === "problematic") {
        triggerFactors.push(`Humidity: ${humidityReason}`);
        concerns.push("Very high humidity");
        recommendations.push("Use dehumidifier indoors, seek air-conditioned spaces");
      }
    }

    // ----- EIP INDEX 2: UV/Skin Risk -----
    // At nighttime the current UV index is 0, which is accurate but unhelpful.
    // If we have the daily maximum UV (uvIndexMax), use it for the assessment
    // so users still get meaningful UV advice for the coming/recent day.
    const effectiveUV = (weatherData.uvIndex !== undefined && weatherData.uvIndex > 0)
      ? weatherData.uvIndex
      : (weatherData as any).uvIndexMax;  // daily peak UV from the forecast
    if (effectiveUV !== undefined && effectiveUV !== null) {
      const isNighttime = weatherData.uvIndex !== undefined && weatherData.uvIndex === 0 && effectiveUV > 0;
      const uvResult = getUVSeverity(effectiveUV);
      const uvReason = isNighttime
        ? uvResult.reason.replace(/\)$/, `, today's peak — currently nighttime)`)
        : uvResult.reason;
      factorDetails.push({ name: "uv", severity: uvResult.severity, value: effectiveUV, reason: uvReason, eipIndex: "EIP Index 2: UV/Skin Risk" });
      if (uvResult.severity === "problematic") {
        triggerFactors.push(`UV: ${uvReason}`);
        concerns.push("High UV radiation");
        recommendations.push("Wear SPF 30+, sunglasses, hat; seek shade 11am-3pm");
      } else if (uvResult.severity === "moderate") {
        recommendations.push("Apply sunscreen if outdoors for extended periods");
      }
    }

    // ----- Wind Speed (condition-aware, from conditionThresholds.ts) -----
    // Not a standalone EIP index but relevant per conditions table
    if (weatherData.windSpeed !== undefined) {
      const windSeverity = getWindSpeedSeverity(weatherData.windSpeed);
      const windMph = Math.round(weatherData.windSpeed * 0.621371);
      const windReason = windSeverity === "problematic"
        ? `Strong winds (${windMph} mph) — may aggravate asthma and spread pollen`
        : windSeverity === "moderate"
        ? `Moderate winds (${windMph} mph)`
        : `Light winds (${windMph} mph)`;
      factorDetails.push({ name: "wind", severity: windSeverity, value: weatherData.windSpeed, reason: windReason });
      if (windSeverity === "problematic") {
        triggerFactors.push(`Wind: ${windReason}`);
        concerns.push("Strong winds");
        recommendations.push("Protect airways if asthmatic; pollen will be spread widely");
      }
    }

    // ----- EIP INDEX 9: Wind Chill — PHASE 2 (informational only) -----
    if (weatherData.windSpeed !== undefined && weatherData.temperature < 15) {
      const windChillResult = getWindChillInfo(weatherData.temperature, weatherData.windSpeed);
      // Phase 2: always severity "safe" so it cannot drive the main score
      factorDetails.push({
        name: "windChill",
        severity: windChillResult.severity,
        reason: windChillResult.reason,
        eipIndex: "EIP Index 9: Wind Chill (Phase 2)"
      });
    }

    // ----- EIP INDEX 8: Cloud Cover — PHASE 2 (informational only) -----
    if (weatherData.cloudCover !== undefined) {
      const cloudResult = getCloudCoverInfo(weatherData.cloudCover);
      // Phase 2: always severity "safe" so it cannot drive the main score
      factorDetails.push({
        name: "cloudCover",
        severity: cloudResult.severity,
        value: weatherData.cloudCover,
        reason: cloudResult.reason,
        eipIndex: "EIP Index 8: Cloud Cover (Phase 2)"
      });
    }

    // ----- Daylight Duration — PHASE 2 (informational only) -----
    // weatherService.ts always converts to hours before storing, so the
    // value here should be in hours (typically 0-24). Guard against legacy
    // data that might still be in seconds (>100 is impossible for hours).
    if (weatherData.daylightDuration !== undefined) {
      const daylightHours = weatherData.daylightDuration > 48
        ? weatherData.daylightDuration / 3600  // Legacy: still in seconds
        : weatherData.daylightDuration;          // Already in hours
      const daylightResult = getDaylightInfo(daylightHours);
      // Phase 2: always severity "safe" so it cannot drive the main score
      factorDetails.push({
        name: "daylight",
        severity: daylightResult.severity,
        value: daylightHours,
        reason: daylightResult.reason,
        eipIndex: "SAD/Daylight (Phase 2)"
      });
    }

    // ----- EIP INDEX 3: Wet Day -----
    if (weatherData.precipitation !== undefined && weatherData.precipitation > 0) {
      const precipResult = getPrecipitationSeverity(weatherData.precipitation);
      factorDetails.push({
        name: "precipitation",
        severity: precipResult.severity,
        value: weatherData.precipitation,
        reason: precipResult.reason,
        eipIndex: "EIP Index 3: Wet Day"
      });
      if (precipResult.severity === "problematic") {
        triggerFactors.push(`Rain: ${precipResult.reason}`);
        concerns.push("Heavy rainfall");
        recommendations.push("Plan for wet conditions; monitor for pressure-related symptoms");
      }
    }

    // ----- EIP INDEX 4: Pollution Impact (DEFRA DAQI) -----
    if (airQualityData) {
      if (airQualityData.aqi !== undefined) {
        const aqiResult = getAQISeverity(airQualityData.aqi);
        factorDetails.push({ name: "aqi", severity: aqiResult.severity, value: airQualityData.aqi, reason: aqiResult.reason, eipIndex: "EIP Index 4: DEFRA DAQI" });
        if (aqiResult.severity === "problematic") {
          triggerFactors.push(`Air Quality: ${aqiResult.reason}`);
          concerns.push("Poor air quality");
          recommendations.push("Limit outdoor exposure, use air purifier indoors");
        }
      }

      if (airQualityData.pm25 !== undefined) {
        const pm25Result = getPM25Severity(airQualityData.pm25);
        factorDetails.push({ name: "pm25", severity: pm25Result.severity, value: airQualityData.pm25, reason: pm25Result.reason, eipIndex: "EIP Index 4: PM2.5" });
        if (pm25Result.severity === "problematic") {
          triggerFactors.push(`PM2.5: ${pm25Result.reason}`);
          if (!concerns.some(c => c.includes("air quality"))) concerns.push("High particulate matter");
          recommendations.push("Close windows, use HEPA air purifier");
        }
      }

      if (airQualityData.pm10 !== undefined) {
        const pm10Result = getPM10Severity(airQualityData.pm10);
        factorDetails.push({ name: "pm10", severity: pm10Result.severity, value: airQualityData.pm10, reason: pm10Result.reason, eipIndex: "EIP Index 4: PM10" });
        if (pm10Result.severity === "problematic") {
          triggerFactors.push(`PM10: ${pm10Result.reason}`);
        }
      }

      if (airQualityData.o3 !== undefined) {
        const o3Result = getOzoneSeverity(airQualityData.o3);
        factorDetails.push({ name: "ozone", severity: o3Result.severity, value: airQualityData.o3, reason: o3Result.reason, eipIndex: "EIP Index 4: Ozone" });
        if (o3Result.severity === "problematic") {
          triggerFactors.push(`Ozone: ${o3Result.reason}`);
          concerns.push("High ozone");
          recommendations.push("Avoid outdoor exercise in afternoon — ozone peaks in warm, sunny weather");
        }
      }

      if (airQualityData.no2 !== undefined) {
        const no2Result = getNO2Severity(airQualityData.no2);
        factorDetails.push({ name: "no2", severity: no2Result.severity, value: airQualityData.no2, reason: no2Result.reason, eipIndex: "EIP Index 4: NO2" });
        if (no2Result.severity === "problematic") {
          triggerFactors.push(`NO2: ${no2Result.reason}`);
          concerns.push("High nitrogen dioxide");
          recommendations.push("Avoid busy roads and traffic, stay indoors during rush hour");
        }
      }

      if (airQualityData.so2 !== undefined) {
        const so2Result = getSO2Severity(airQualityData.so2);
        factorDetails.push({ name: "so2", severity: so2Result.severity, value: airQualityData.so2, reason: so2Result.reason, eipIndex: "EIP Index 4: SO2" });
        if (so2Result.severity === "problematic") {
          triggerFactors.push(`SO2: ${so2Result.reason}`);
        }
      }
    }

    // ----- SCORING: Category-based majority scoring -----
    // Group factors into independent categories to avoid double-counting
    // (e.g. AQI + PM2.5 + NO2 are all "Air Quality", not 3 separate votes).
    // Phase 2 factors (wind chill, cloud cover, daylight) are always "safe"
    // so they naturally don't affect the score.
    //
    // Categories:
    //   Heat       — temperature, heatIndex (EIP Index 1)
    //   Pressure   — pressure (EIP Index 6)
    //   Humidity   — humidity
    //   UV         — uv (EIP Index 2)
    //   Wind       — wind
    //   Rain       — precipitation (EIP Index 3)
    //   AirQuality — aqi, pm25, pm10, no2, ozone, so2 (EIP Index 4)
    //
    // Rules:
    //   - ANY category "problematic" → overall "problematic"
    //     (a genuinely dangerous factor must not be hidden)
    //   - 2+ categories "moderate" → overall "moderate"
    //     (multiple moderate concerns = meaningful combined risk)
    //   - 0–1 categories "moderate" → overall "safe"
    //     (one slightly elevated reading alone is not alarming)

    const categoryMap: Record<string, string> = {
      temperature: "Heat",
      heatIndex: "Heat",
      pressure: "Pressure",
      humidity: "Humidity",
      uv: "UV",
      wind: "Wind",
      windChill: "Phase2",   // Phase 2 — excluded from scoring
      cloudCover: "Phase2",  // Phase 2 — excluded from scoring
      daylight: "Phase2",    // Phase 2 — excluded from scoring
      precipitation: "Rain",
      aqi: "AirQuality",
      pm25: "AirQuality",
      pm10: "AirQuality",
      no2: "AirQuality",
      ozone: "AirQuality",
      so2: "AirQuality",
    };

    // Find worst severity per category
    const categorySeverity: Record<string, SeverityLevel> = {};
    factorDetails.forEach(factor => {
      const category = categoryMap[factor.name] || "Other";
      if (category === "Phase2") return; // Phase 2 factors never drive the score
      const current = categorySeverity[category] || "safe";
      const currentScore = this.severityToScore(current);
      const factorScore = this.severityToScore(factor.severity);
      if (factorScore > currentScore) {
        categorySeverity[category] = factor.severity;
      }
    });

    // Count categories at each severity level
    let hasProblematic = false;
    let moderateCount = 0;
    Object.values(categorySeverity).forEach(severity => {
      if (severity === "problematic") hasProblematic = true;
      if (severity === "moderate") moderateCount++;
    });

    // Apply the rules
    let worstSeverity: SeverityLevel;
    if (hasProblematic) {
      worstSeverity = "problematic";
    } else if (moderateCount >= 2) {
      worstSeverity = "moderate";
    } else {
      worstSeverity = "safe";
    }

    const level = worstSeverity;
    const score = this.severityToScore(level);
    const { color, ringColor } = this.getLevelColors(level);
    const weatherCondition = this.determineWeatherCondition(weatherData);
    const { summaryTitle, summaryText } = this.generateSummary(
      level, concerns, recommendations, weatherData, triggerFactors
    );

    return {
      score,
      level,
      color,
      ringColor,
      mainConcerns: concerns.slice(0, 5),
      recommendations: recommendations.length > 0
        ? recommendations.slice(0, 3)
        : ["Conditions look favorable! Enjoy your day."],
      weatherCondition,
      summaryTitle,
      summaryText,
      factorDetails,
      triggerFactors,
    };
  }

  private static severityToScore(severity: SeverityLevel): number {
    switch (severity) {
      case "safe": return 1;
      case "moderate": return 2;
      case "problematic": return 3;
    }
  }

  private static getLevelColors(level: "safe" | "moderate" | "problematic"): {
    color: string;
    ringColor: string;
  } {
    switch (level) {
      case "safe": return { color: "#22c55e", ringColor: "#22c55e" };
      case "moderate": return { color: "#facc15", ringColor: "#facc15" };
      case "problematic": return { color: "#ef4444", ringColor: "#ef4444" };
    }
  }

  private static determineWeatherCondition(weatherData: WeatherData): string {
    if (weatherData.precipitation && weatherData.precipitation > 5) {
      return weatherData.precipitation > 20 ? "heavy-rain" : "rain";
    }
    if (weatherData.cloudCover !== undefined) {
      if (weatherData.cloudCover > 80) return "cloudy";
      if (weatherData.cloudCover > 50) return "partly-cloudy";
    }
    return "clear";
  }

  private static generateSummary(
    level: "safe" | "moderate" | "problematic",
    concerns: string[],
    recommendations: string[],
    weatherData: WeatherData,
    triggerFactors: string[]
  ): { summaryTitle: string; summaryText: string } {
    let summaryTitle = "";
    let summaryText = "";

    switch (level) {
      case "safe":
        summaryTitle = "Favorable conditions";
        summaryText = `${Math.round(weatherData.temperature)}°C with comfortable conditions. ${
          recommendations.length > 0 && !recommendations[0].includes("Conditions look")
            ? recommendations[0]
            : "Great day for outdoor activities."
        }`;
        break;
      case "moderate":
        summaryTitle = "Moderate — some factors to watch";
        summaryText = triggerFactors.length > 0
          ? triggerFactors[0]
          : `Some factors may affect sensitive individuals${
              concerns.length > 0 ? `: ${concerns.slice(0, 2).join(", ").toLowerCase()}` : ""
            }.`;
        break;
      case "problematic":
        summaryTitle = "Alert — take precautions";
        summaryText = triggerFactors.length > 0
          ? `Triggered by: ${triggerFactors.slice(0, 2).join("; ")}`
          : `Multiple environmental factors may trigger symptoms${
              concerns.length > 0 ? `: ${concerns.slice(0, 3).join(", ").toLowerCase()}` : ""
            }.`;
        break;
    }

    return { summaryTitle, summaryText };
  }
}
