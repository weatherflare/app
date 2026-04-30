/**
 * Symptom Predictor
 * Generates realistic symptom predictions based on weather data and user conditions
 * 
 * Based on "Cloudy with a Chance of Pain" research findings:
 * - Humidity: STRONGEST factor - higher humidity = more pain
 * - Pressure: Low pressure = more pain (especially for RA, fibro)
 * - Wind speed: Higher = more pain
 * - Temperature: U-shaped for RA (below 10°C AND above 20°C = worse)
 * - "Worst" weather combination (humid, low pressure, windy) increased chance of pain flare by ~20%
 * 
 * CALIBRATION NOTES:
 * - Baseline risk should be ~10-15% (most days are "good")
 * - Worst days should see ~20-35% increased risk, not guaranteed "tricky"
 * - About 60-70% of days should be "good", 20-25% "bearable", 10-15% "tricky"
 * 
 * Sources:
 * [1] "How the weather affects the pain of citizen scientists" (npj Digital Medicine, 2019)
 * [2] "Heterogeneity in the association between weather and pain severity" (PMC, 2022)
 */

import type { DailyWeatherData } from "./historicalWeatherService";
import type { MedicalCondition, SimpleSymptomEntry } from "@shared/schema";
import { DEFAULT_SYMPTOMS } from "@shared/schema";
import { nanoid } from "nanoid";

type SeverityLevel = "good" | "bearable" | "tricky";

interface WeatherRiskScore {
  overall: number;
  humidity: number;
  pressure: number;
  wind: number;
  temperature: number;
  precipitation: number;
  isCold: boolean;
  isDamp: boolean;
  isWindy: boolean;
  isLowPressure: boolean;
}

interface ConditionModifiers {
  humidityMod: number;
  pressureMod: number;
  windMod: number;
  coldMod: number;
  heatMod: number;
}

// Body location mapping by condition
// Primary: most commonly affected areas
// Secondary: less common but possible areas
interface BodyLocationMapping {
  primary: string[];
  secondary: string[];
}

const CONDITION_BODY_MAP: Record<MedicalCondition, BodyLocationMapping> = {
  "ehlers-danlos": {
    primary: ["left-hip", "right-hip", "left-knee", "right-knee", "left-shoulder", "right-shoulder"],
    secondary: ["left-wrist", "right-wrist", "left-ankle", "right-ankle", "lower-back", "neck"]
  },
  fibromyalgia: {
    primary: ["left-hip", "right-hip", "lower-back", "neck", "left-shoulder", "right-shoulder"],
    secondary: ["left-knee", "right-knee", "upper-back", "left-wrist", "right-wrist", "chest"]
  },
  migraine: {
    primary: ["neck"],
    secondary: ["upper-back", "left-shoulder", "right-shoulder"]
  },
  asthma: {
    primary: ["chest"],
    secondary: ["upper-back"]
  },
  sad: {
    // SAD is mood/energy based — body map used for fatigue-related aches
    primary: ["neck", "upper-back"],
    secondary: ["lower-back", "left-shoulder", "right-shoulder"]
  },
  "pollen-allergy": {
    // Pollen doesn't cause musculoskeletal pain; chest tightness if severe
    primary: ["chest"],
    secondary: ["neck"]
  },
  general: {
    primary: ["lower-back", "neck"],
    secondary: ["left-knee", "right-knee", "left-shoulder", "right-shoulder"]
  }
};

// Weather-to-location influence
// Certain weather patterns affect specific body areas more
interface WeatherLocationInfluence {
  coldDamp: string[];    // Cold + damp affects larger weight-bearing joints
  lowPressure: string[]; // Low pressure affects axial/spine areas
  windy: string[];       // Wind affects exposed joints
  heat: string[];        // Heat affects upper body/fatigue areas
}

const WEATHER_LOCATION_INFLUENCE: WeatherLocationInfluence = {
  coldDamp: ["left-hip", "right-hip", "left-knee", "right-knee", "left-shoulder", "right-shoulder", "lower-back"],
  lowPressure: ["lower-back", "upper-back", "neck", "left-hip", "right-hip"],
  windy: ["left-shoulder", "right-shoulder", "neck", "left-wrist", "right-wrist"],
  heat: ["neck", "upper-back", "chest"]
};

const CONDITION_MODIFIERS: Record<MedicalCondition, ConditionModifiers> = {
  "ehlers-danlos": {
    humidityMod: 3,
    pressureMod: 5,
    windMod: 2,
    coldMod: 3,
    heatMod: 2
  },
  fibromyalgia: {
    humidityMod: 5,
    pressureMod: 4,
    windMod: 3,
    coldMod: 6,
    heatMod: 2
  },
  migraine: {
    humidityMod: 2,
    pressureMod: 6,
    windMod: 2,
    coldMod: 2,
    heatMod: 4
  },
  asthma: {
    humidityMod: 4,
    pressureMod: 2,
    windMod: 4,
    coldMod: 5,
    heatMod: 3
  },
  sad: {
    // SAD is mainly daylight/cloud-driven but cold amplifies low mood
    humidityMod: 2,
    pressureMod: 2,
    windMod: 1,
    coldMod: 5,
    heatMod: 0
  },
  "pollen-allergy": {
    // Wind disperses pollen; humidity can trap or release it
    humidityMod: 3,
    pressureMod: 1,
    windMod: 5,
    coldMod: 0,
    heatMod: 2
  },
  general: {
    humidityMod: 2,
    pressureMod: 2,
    windMod: 2,
    coldMod: 2,
    heatMod: 2
  }
};

export class SymptomPredictor {
  /**
   * Calculate weather risk score (0-100) based on research thresholds
   * CALIBRATED: baseline ~10-15, worst days ~35-50
   */
  static calculateWeatherRisk(
    weather: DailyWeatherData,
    conditions: MedicalCondition[]
  ): WeatherRiskScore {
    const mods = this.getAggregatedModifiers(conditions);

    const humidityRisk = this.calculateHumidityRisk(weather.humidity, mods.humidityMod);
    const pressureRisk = this.calculatePressureRisk(weather.pressure, mods.pressureMod);
    const windRisk = this.calculateWindRisk(weather.windSpeed, mods.windMod);
    const tempRisk = this.calculateTemperatureRisk(
      weather.temperatureMean,
      weather.temperatureMin,
      weather.temperatureMax,
      mods.coldMod,
      mods.heatMod
    );
    const precipRisk = weather.precipitation > 5 ? 5 : (weather.precipitation > 0 ? 2 : 0);

    let baseRisk = 8 + Math.random() * 7;

    const weatherContribution = (
      humidityRisk * 0.30 +
      pressureRisk * 0.25 +
      tempRisk * 0.25 +
      windRisk * 0.12 +
      precipRisk * 0.08
    );

    const dampColdWindyBonus = this.calculateDampColdWindyBonus(weather);

    const overall = Math.min(100, baseRisk + weatherContribution + dampColdWindyBonus);

    // Weather condition flags for location determination
    const isDamp = weather.humidity > 80 || weather.precipitation > 2;
    const isCold = weather.temperatureMean < 10 || weather.temperatureMin < 5;
    const isWindy = weather.windSpeed > 30;
    const isLowPressure = weather.pressure < 1005;

    return {
      overall,
      humidity: humidityRisk,
      pressure: pressureRisk,
      wind: windRisk,
      temperature: tempRisk,
      precipitation: precipRisk,
      isCold,
      isDamp,
      isWindy,
      isLowPressure
    };
  }

  private static getAggregatedModifiers(conditions: MedicalCondition[]): ConditionModifiers {
    if (conditions.length === 0) {
      return CONDITION_MODIFIERS.general;
    }

    const aggregated: ConditionModifiers = {
      humidityMod: 0,
      pressureMod: 0,
      windMod: 0,
      coldMod: 0,
      heatMod: 0
    };

    conditions.forEach(condition => {
      const m = CONDITION_MODIFIERS[condition] || CONDITION_MODIFIERS.general;
      aggregated.humidityMod = Math.max(aggregated.humidityMod, m.humidityMod);
      aggregated.pressureMod = Math.max(aggregated.pressureMod, m.pressureMod);
      aggregated.windMod = Math.max(aggregated.windMod, m.windMod);
      aggregated.coldMod = Math.max(aggregated.coldMod, m.coldMod);
      aggregated.heatMod = Math.max(aggregated.heatMod, m.heatMod);
    });

    return aggregated;
  }

  private static calculateHumidityRisk(humidity: number, mod: number): number {
    if (humidity < 55) return 0;
    if (humidity < 65) return 2 + mod * 0.5;
    if (humidity < 75) return 5 + mod * 0.8;
    if (humidity < 85) return 10 + mod * 1.2;
    if (humidity < 92) return 18 + mod * 1.5;
    return 25 + mod * 2;
  }

  /**
   * Pressure risk — EIP Category system.
   * Normal: 1009-1022 hPa = zero risk.
   * Low: <1009 = moderate risk (frontal systems, instability).
   * High: >1022 = minimal risk (generally stable).
   * TODO: Add tendency-based risk when hourly pressure history is available.
   */
  private static calculatePressureRisk(pressure: number, mod: number): number {
    if (pressure >= 1009 && pressure <= 1022) return 0;
    if (pressure < 985) return 20 + mod * 2;
    if (pressure < 995) return 12 + mod * 1.5;
    if (pressure < 1005) return 6 + mod;
    if (pressure < 1009) return 3 + mod * 0.5;
    // High pressure (>1022) is generally stable/benign per EIP
    if (pressure > 1035) return 4 + mod * 0.5;
    return 1;
  }

  private static calculateWindRisk(windSpeed: number, mod: number): number {
    if (windSpeed < 15) return 0;
    if (windSpeed < 25) return 3 + mod * 0.5;
    if (windSpeed < 35) return 8 + mod;
    if (windSpeed < 50) return 15 + mod * 1.5;
    return 25 + mod * 2;
  }

  private static calculateTemperatureRisk(
    tempMean: number,
    tempMin: number,
    tempMax: number,
    coldMod: number,
    heatMod: number
  ): number {
    if (tempMean >= 14 && tempMean <= 22 && tempMin >= 8 && tempMax <= 28) {
      return 0;
    }
    
    let risk = 0;
    
    if (tempMin < 0) {
      risk += 15 + coldMod * 2;
    } else if (tempMin < 5) {
      risk += 10 + coldMod * 1.5;
    } else if (tempMean < 10) {
      risk += 6 + coldMod;
    } else if (tempMean < 14) {
      risk += 3 + coldMod * 0.5;
    }
    
    if (tempMax > 32) {
      risk += 12 + heatMod * 1.5;
    } else if (tempMax > 28) {
      risk += 6 + heatMod;
    } else if (tempMean > 25) {
      risk += 3 + heatMod * 0.5;
    }

    return risk;
  }

  private static calculateDampColdWindyBonus(weather: DailyWeatherData): number {
    const isDamp = weather.humidity > 80 || weather.precipitation > 2;
    const isCold = weather.temperatureMean < 10 || weather.temperatureMin < 5;
    const isWindy = weather.windSpeed > 30;

    let bonus = 0;
    
    if (isDamp && isCold && isWindy) {
      bonus = 8 + Math.random() * 4;
    } else if ((isDamp && isCold) || (isDamp && isWindy) || (isCold && isWindy)) {
      bonus = 4 + Math.random() * 3;
    } else if (isDamp || isCold || isWindy) {
      bonus = 1 + Math.random() * 2;
    }

    return bonus;
  }

  static riskToSeverity(risk: number): SeverityLevel {
    if (risk < 28) return "good";
    if (risk < 48) return "bearable";
    return "tricky";
  }

  /**
   * Predict likely affected body locations based on conditions and weather
   */
  static predictBodyLocations(
    conditions: MedicalCondition[],
    risk: WeatherRiskScore,
    severity: SeverityLevel
  ): string[] {
    if (severity === "good") {
      return [];
    }

    const locations = new Set<string>();

    // Get condition-based locations
    conditions.forEach(condition => {
      const mapping = CONDITION_BODY_MAP[condition] || CONDITION_BODY_MAP.general;
      
      // Always include some primary locations for non-good days
      const numPrimary = severity === "tricky" ? 2 : 1;
      const shuffledPrimary = [...mapping.primary].sort(() => Math.random() - 0.5);
      for (let i = 0; i < numPrimary && i < shuffledPrimary.length; i++) {
        locations.add(shuffledPrimary[i]);
      }

      // For tricky days, also consider secondary locations
      if (severity === "tricky" && Math.random() > 0.5) {
        const shuffledSecondary = [...mapping.secondary].sort(() => Math.random() - 0.5);
        if (shuffledSecondary.length > 0) {
          locations.add(shuffledSecondary[0]);
        }
      }
    });

    // Add weather-influenced locations
    if (risk.isCold && risk.isDamp) {
      const coldDampLocs = WEATHER_LOCATION_INFLUENCE.coldDamp;
      const shuffled = [...coldDampLocs].sort(() => Math.random() - 0.5);
      if (shuffled.length > 0 && Math.random() > 0.4) {
        locations.add(shuffled[0]);
      }
    }

    if (risk.isLowPressure) {
      const pressureLocs = WEATHER_LOCATION_INFLUENCE.lowPressure;
      const shuffled = [...pressureLocs].sort(() => Math.random() - 0.5);
      if (shuffled.length > 0 && Math.random() > 0.5) {
        locations.add(shuffled[0]);
      }
    }

    if (risk.isWindy) {
      const windyLocs = WEATHER_LOCATION_INFLUENCE.windy;
      const shuffled = [...windyLocs].sort(() => Math.random() - 0.5);
      if (shuffled.length > 0 && Math.random() > 0.6) {
        locations.add(shuffled[0]);
      }
    }

    // Cap at reasonable number
    const locArray = Array.from(locations);
    const maxLocations = severity === "tricky" ? 4 : 2;
    return locArray.slice(0, maxLocations);
  }

  static generateSymptomEntry(
    date: string,
    weather: DailyWeatherData,
    conditions: MedicalCondition[]
  ): SimpleSymptomEntry {
    const risk = this.calculateWeatherRisk(weather, conditions);
    const baseSeverity = this.riskToSeverity(risk.overall);

    const relevantSymptoms = DEFAULT_SYMPTOMS.filter(symptom =>
      symptom.medicalConditions.some(mc => conditions.includes(mc))
    );

    const limitedSymptoms = relevantSymptoms.slice(0, 8);

    const conditionSymptoms = limitedSymptoms.map(symptom => {
      let symptomRisk = risk.overall;
      const randomVariation = 0.7 + Math.random() * 0.6;

      if (symptom.id === "stiffness" || symptom.id === "joint-pain") {
        symptomRisk = risk.overall * 0.9 + risk.humidity * 0.05 + risk.pressure * 0.05;
      } else if (symptom.id === "fatigue") {
        symptomRisk = risk.overall * 0.85 + risk.temperature * 0.1;
      } else if (symptom.id === "headache") {
        symptomRisk = risk.overall * 0.8 + risk.pressure * 0.15;
      } else if (symptom.id === "breathing-difficulty" || symptom.id === "wheezing") {
        symptomRisk = risk.overall * 0.85 + risk.humidity * 0.1;
      }

      symptomRisk = symptomRisk * randomVariation;

      const severity = this.riskToSeverity(Math.min(100, symptomRisk));

      // Use condition-aware body location prediction
      let locations: string[] = [];
      if (symptom.needsLocation && severity !== "good") {
        locations = this.predictBodyLocations(conditions, risk, severity);
      }

      return {
        symptomId: symptom.id,
        severity,
        locations
      };
    });

    const filteredSymptoms = conditionSymptoms.filter(s => {
      if (baseSeverity === "good") {
        return s.severity !== "good" || Math.random() > 0.6;
      }
      return true;
    });

    const finalSymptoms = filteredSymptoms.length > 0 ? filteredSymptoms : conditionSymptoms.slice(0, 3);

    return {
      id: `generated-${nanoid(10)}`,
      userId: "user-1",
      calendarDate: date,
      conditionSymptoms: finalSymptoms,
      notes: this.generateNote(baseSeverity, weather),
      weatherPredictionAccurate: true,
      createdAt: new Date(date).toISOString()
    };
  }

  private static generateNote(severity: SeverityLevel, weather: DailyWeatherData): string {
    const notes: Record<SeverityLevel, string[]> = {
      good: [
        "Feeling well today",
        "Good day overall",
        "No major issues",
        "Manageable day",
        "Pretty good energy",
        "Normal day"
      ],
      bearable: [
        "Some discomfort but managing",
        "Noticed some symptoms but coping",
        "Moderate day, took it easy",
        "Some flare-up but manageable",
        "Not my best but okay",
        "Mildly affected today"
      ],
      tricky: [
        "Difficult day, symptoms flared",
        "Challenging day, needed rest",
        "Significant symptoms today",
        "High impact day, limited activities",
        "Struggled today",
        "Tough day overall"
      ]
    };

    const randomNote = notes[severity][Math.floor(Math.random() * notes[severity].length)];
    
    if (Math.random() > 0.7 && severity !== "good") {
      if (weather.humidity > 85) {
        return `${randomNote}. Very humid.`;
      }
      if (weather.pressure < 1000) {
        return `${randomNote}. Low pressure front.`;
      }
      if (weather.temperatureMin < 3) {
        return `${randomNote}. Cold snap.`;
      }
    }

    return randomNote;
  }

  static generateHistoricalEntries(
    weatherData: DailyWeatherData[],
    conditions: MedicalCondition[],
    onProgress?: (progress: number) => void
  ): SimpleSymptomEntry[] {
    const entries: SimpleSymptomEntry[] = [];
    const total = weatherData.length;

    weatherData.forEach((weather, index) => {
      const entry = this.generateSymptomEntry(weather.date, weather, conditions);
      entries.push(entry);

      if (onProgress) {
        onProgress(Math.round((index + 1) / total * 100));
      }
    });

    return entries;
  }

  private static getDistributionStats(entries: SimpleSymptomEntry[]): { good: number; bearable: number; tricky: number } {
    const stats = { good: 0, bearable: 0, tricky: 0 };
    
    entries.forEach(entry => {
      if (!entry.conditionSymptoms || entry.conditionSymptoms.length === 0) {
        stats.good++;
        return;
      }
      
      const hasTricky = entry.conditionSymptoms.some(s => s.severity === "tricky");
      const hasBearable = entry.conditionSymptoms.some(s => s.severity === "bearable");
      
      if (hasTricky) stats.tricky++;
      else if (hasBearable) stats.bearable++;
      else stats.good++;
    });

    return stats;
  }

  /**
   * Generate a prediction for a specific date using forecast weather data
   * Used for Today and This Week views
   */
  static generateForecastPrediction(
    date: string,
    weather: DailyWeatherData,
    conditions: MedicalCondition[]
  ): {
    severity: SeverityLevel;
    risk: WeatherRiskScore;
    affectedLocations: string[];
    symptoms: Array<{ symptomId: string; name: string; severity: SeverityLevel }>;
  } {
    const risk = this.calculateWeatherRisk(weather, conditions);
    const severity = this.riskToSeverity(risk.overall);
    const affectedLocations = this.predictBodyLocations(conditions, risk, severity);

    const relevantSymptoms = DEFAULT_SYMPTOMS.filter(symptom =>
      symptom.medicalConditions.some(mc => conditions.includes(mc))
    ).slice(0, 5);

    const symptoms = relevantSymptoms.map(symptom => {
      let symptomRisk = risk.overall;
      
      if (symptom.id === "stiffness" || symptom.id === "joint-pain") {
        symptomRisk = risk.overall * 0.9 + risk.humidity * 0.05 + risk.pressure * 0.05;
      } else if (symptom.id === "fatigue") {
        symptomRisk = risk.overall * 0.85 + risk.temperature * 0.1;
      } else if (symptom.id === "headache") {
        symptomRisk = risk.overall * 0.8 + risk.pressure * 0.15;
      }

      return {
        symptomId: symptom.id,
        name: symptom.name,
        severity: this.riskToSeverity(symptomRisk)
      };
    });

    return {
      severity,
      risk,
      affectedLocations,
      symptoms
    };
  }
}

// Export body location labels for UI display
export const BODY_LOCATION_LABELS: Record<string, string> = {
  "left-hip": "L Hip",
  "right-hip": "R Hip",
  "left-knee": "L Knee",
  "right-knee": "R Knee",
  "left-wrist": "L Wrist",
  "right-wrist": "R Wrist",
  "left-shoulder": "L Shoulder",
  "right-shoulder": "R Shoulder",
  "left-ankle": "L Ankle",
  "right-ankle": "R Ankle",
  "neck": "Neck",
  "lower-back": "Lower Back",
  "upper-back": "Upper Back",
  "chest": "Chest"
};
