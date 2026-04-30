import { LocalStorageManager } from "./localStorage";
import type { MedicalCondition } from "@shared/schema";

/**
 * CONDITION THRESHOLDS — aligned to EIP Phase 1 Report evidence
 *
 * Key changes from previous version:
 * - REMOVED invented cold temperature thresholds. The EIP Heat-Related Health
 *   Risk index (Index 1) uses the NOAA Heat Index which only measures HEAT risk.
 *   Cold is handled by Wind Chill (Index 9, Phase 2 — thresholds TBD).
 * - REMOVED absolute pressure bands (1010-1020 "safe" etc.). The EIP Pressure
 *   Tendency index (Index 6) uses a 3-hour rolling window with Category x Tendency.
 *   With only a single pressure reading we can only determine the Category.
 * - Condition-specific sensitivities are kept as boolean flags, NOT as hard
 *   threshold numbers, because the EIP conditions table (page 11) describes
 *   qualitative triggers, not specific numeric thresholds — with ONE exception:
 *   EDS ideal range of 70-72°F (21.1-22.2°C).
 *
 * Sources:
 * - EIP Phase 1 Report, October 2025 (University of Reading / Innovate UK)
 * - EIP supplementary tables (41 literature references)
 * - EIP conditions table (page 11)
 */

// --------------------------------------------------------------------------
// Condition sensitivity flags
// --------------------------------------------------------------------------
// These describe WHICH weather factors each condition is sensitive to,
// per the EIP conditions table (page 11). They do NOT provide specific
// threshold numbers (except EDS temperature).

export interface ConditionSensitivities {
  /** Sensitive to heat (NOAA Heat Index driven) */
  heat: boolean;
  /** Sensitive to humidity */
  humidity: boolean;
  /** Sensitive to barometric pressure changes */
  pressure: boolean;
  /** Sensitive to wind (pollen dispersal, airway irritation) */
  wind: boolean;
  /** Sensitive to reduced daylight / cloud cover (SAD) */
  daylight: boolean;
  /** Sensitive to pollen */
  pollen: boolean;
  /** EDS-specific: ideal temp range 21.1-22.2°C (70-72°F) per EIP */
  edsIdealTempRange?: { min: number; max: number };
}

const CONDITION_SENSITIVITIES: Record<MedicalCondition, ConditionSensitivities> = {
  asthma: {
    // EIP: "Temperature extremes (heat/cold), high humidity"
    heat: true,
    humidity: true,
    pressure: false,
    wind: true,
    daylight: false,
    pollen: true,
  },
  migraine: {
    // EIP: "Barometric pressure changes (especially drops), temperature extremes, high humidity"
    heat: true,
    humidity: true,
    pressure: true,
    wind: false,
    daylight: false,
    pollen: false,
  },
  "ehlers-danlos": {
    // EIP: "Temperature changes, humidity fluctuations, barometric pressure drops.
    //  Ideal range 70-72°F with stable conditions"
    heat: true,
    humidity: true,
    pressure: true,
    wind: false,
    daylight: false,
    pollen: false,
    edsIdealTempRange: { min: 21.1, max: 22.2 },
  },
  fibromyalgia: {
    // EIP: "Lower barometric pressure, increased pain in 83% of patients,
    //  higher humidity and colder temperatures"
    heat: false,
    humidity: true,
    pressure: true,
    wind: false,
    daylight: false,
    pollen: false,
  },
  sad: {
    // EIP: "Reduced daylight exposure, shorter day length, overcast skies"
    heat: false,
    humidity: false,
    pressure: false,
    wind: false,
    daylight: true,
    pollen: false,
  },
  "pollen-allergy": {
    // EIP: "Warmer temperatures extend pollen seasons, high humidity and wind spread pollen"
    heat: false,
    humidity: true,
    pressure: false,
    wind: true,
    daylight: false,
    pollen: true,
  },
  general: {
    heat: false,
    humidity: false,
    pressure: false,
    wind: false,
    daylight: false,
    pollen: false,
  },
};

// --------------------------------------------------------------------------
// Threshold interfaces — simplified to match EIP evidence only
// --------------------------------------------------------------------------

/**
 * ThresholdAdjustments kept for backward compatibility with Home.tsx imports.
 *
 * IMPORTANT: Temperature no longer has cold thresholds. The EIP Heat-Related
 * Health Risk index only measures heat via NOAA Heat Index. Cold risk is
 * Phase 2 (Wind Chill).
 *
 * Pressure no longer uses absolute bands. The EIP uses Category x Tendency
 * from a 3-hour rolling window. We only store the category boundaries here.
 */
export interface ThresholdAdjustments {
  temperature: {
    /** No cold threshold — EIP Index 1 is heat-only. Set to -Infinity so nothing triggers. */
    coldThreshold: number;
    hotThreshold: number;
    coldModerateThreshold: number;
    hotModerateThreshold: number;
  };
  humidity: {
    highThreshold: number;
    moderateThreshold: number;
  };
  pressure: {
    /** EIP Category: Low < 1009 hPa */
    lowThreshold: number;
    /** EIP Category: High > 1022 hPa */
    highThreshold: number;
    lowModerateThreshold: number;
    highModerateThreshold: number;
  };
  wind: {
    highThreshold: number;
    moderateThreshold: number;
  };
}

/**
 * Base thresholds aligned to EIP evidence.
 *
 * Temperature: Only heat matters (NOAA Heat Index handles this in the
 * calculator). The raw temp thresholds here are kept for the UI metric
 * coloring but cold thresholds are disabled (set impossibly low).
 *
 * Pressure: EIP categories — Low < 1009, Normal 1009-1022, High > 1022.
 * With only one reading, Low category = moderate concern (Cat 3 x Tend 0 = 0,
 * but the category itself signals instability risk).
 */
const BASE_THRESHOLDS: ThresholdAdjustments = {
  temperature: {
    // Cold thresholds disabled — no EIP basis for cold via this index
    coldThreshold: -Infinity,
    coldModerateThreshold: -Infinity,
    // Heat: NOAA Heat Index handles the real scoring;
    // these are for UI metric dot coloring only
    hotModerateThreshold: 27,  // ~80°F, where NOAA Heat Index starts yellow
    hotThreshold: 32,          // ~90°F, where NOAA Heat Index starts red
  },
  humidity: {
    // Humidity contributes to NOAA Heat Index; standalone high humidity
    // is relevant for asthma/fibromyalgia per EIP conditions table
    moderateThreshold: 75,
    highThreshold: 90,
  },
  pressure: {
    // EIP Pressure Tendency categories (Index 6, amended)
    lowThreshold: 1009,        // Below = Low category (Cat 3)
    lowModerateThreshold: 1009, // Same boundary — no intermediate band in EIP
    highModerateThreshold: 1022, // Above = High category (Cat 1)
    highThreshold: 1022,        // Same boundary — High is generally stable
  },
  wind: {
    // Wind thresholds for pollen dispersal and airway irritation
    // Not from a specific EIP index but relevant per conditions table
    moderateThreshold: 18,
    highThreshold: 30,
  },
};

// --------------------------------------------------------------------------
// Exported functions — maintain existing signatures for compatibility
// --------------------------------------------------------------------------

function mergeThresholds(base: ThresholdAdjustments, modifier: Partial<ThresholdAdjustments>): ThresholdAdjustments {
  return {
    temperature: { ...base.temperature, ...modifier.temperature },
    humidity: { ...base.humidity, ...modifier.humidity },
    pressure: { ...base.pressure, ...modifier.pressure },
    wind: { ...base.wind, ...modifier.wind },
  };
}

function getMostRestrictiveThresholds(thresholdsList: ThresholdAdjustments[]): ThresholdAdjustments {
  if (thresholdsList.length === 0) return BASE_THRESHOLDS;
  if (thresholdsList.length === 1) return thresholdsList[0];

  return thresholdsList.reduce((mostRestrictive, current) => ({
    temperature: {
      coldThreshold: Math.max(mostRestrictive.temperature.coldThreshold, current.temperature.coldThreshold),
      hotThreshold: Math.min(mostRestrictive.temperature.hotThreshold, current.temperature.hotThreshold),
      coldModerateThreshold: Math.max(mostRestrictive.temperature.coldModerateThreshold, current.temperature.coldModerateThreshold),
      hotModerateThreshold: Math.min(mostRestrictive.temperature.hotModerateThreshold, current.temperature.hotModerateThreshold),
    },
    humidity: {
      highThreshold: Math.min(mostRestrictive.humidity.highThreshold, current.humidity.highThreshold),
      moderateThreshold: Math.min(mostRestrictive.humidity.moderateThreshold, current.humidity.moderateThreshold),
    },
    pressure: {
      lowThreshold: Math.max(mostRestrictive.pressure.lowThreshold, current.pressure.lowThreshold),
      highThreshold: Math.min(mostRestrictive.pressure.highThreshold, current.pressure.highThreshold),
      lowModerateThreshold: Math.max(mostRestrictive.pressure.lowModerateThreshold, current.pressure.lowModerateThreshold),
      highModerateThreshold: Math.min(mostRestrictive.pressure.highModerateThreshold, current.pressure.highModerateThreshold),
    },
    wind: {
      highThreshold: Math.min(mostRestrictive.wind.highThreshold, current.wind.highThreshold),
      moderateThreshold: Math.min(mostRestrictive.wind.moderateThreshold, current.wind.moderateThreshold),
    },
  }));
}

/**
 * Condition-specific threshold adjustments.
 *
 * Per EIP conditions table (page 11), conditions have qualitative sensitivities.
 * The only condition-specific NUMERIC threshold from the EIP is:
 * - EDS: ideal range 70-72°F (21.1-22.2°C)
 *
 * Pressure-sensitive conditions (migraine, fibromyalgia, EDS) don't get
 * different pressure BANDS — they should get pressure TENDENCY alerts
 * when that data becomes available (Phase 2 of pressure history).
 */
const CONDITION_MODIFIERS: Record<MedicalCondition, Partial<ThresholdAdjustments>> = {
  fibromyalgia: {
    // EIP: "higher humidity" — lower humidity threshold for sensitivity
    humidity: {
      highThreshold: 70,
      moderateThreshold: 50,
    },
    // Wind thresholds unchanged from base
  },
  "ehlers-danlos": {
    // EIP: "humidity fluctuations" — lower humidity threshold
    humidity: {
      highThreshold: 75,
      moderateThreshold: 55,
    },
    // Note: EDS ideal temp 21.1-22.2°C is handled in the calculator
    // as informational, not as a hard severity threshold
  },
  migraine: {
    // EIP: "high humidity"
    humidity: {
      highThreshold: 75,
      moderateThreshold: 55,
    },
  },
  asthma: {
    // EIP: "high humidity", wind spreads pollen/irritants
    humidity: {
      highThreshold: 70,
      moderateThreshold: 50,
    },
    wind: {
      highThreshold: 25,
      moderateThreshold: 15,
    },
  },
  sad: {
    // SAD is driven by daylight/cloud cover, handled in calculator
    // No threshold modifications needed
  },
  "pollen-allergy": {
    // EIP: "high humidity and wind spread pollen"
    humidity: {
      highThreshold: 75,
      moderateThreshold: 55,
    },
    wind: {
      highThreshold: 25,
      moderateThreshold: 15,
    },
  },
  general: {},
};

export function getAdjustedThresholds(): ThresholdAdjustments {
  const userConditions = LocalStorageManager.getUserConditions();

  if (userConditions.length === 0) {
    return BASE_THRESHOLDS;
  }

  const conditionTypes = userConditions.map(uc => uc.condition);
  const adjustedThresholdsList = conditionTypes.map(condition => {
    const modifier = CONDITION_MODIFIERS[condition] || {};
    return mergeThresholds(BASE_THRESHOLDS, modifier);
  });

  return getMostRestrictiveThresholds(adjustedThresholdsList);
}

/**
 * Temperature severity for UI metric coloring.
 *
 * IMPORTANT: This does NOT assess cold risk. The EIP Heat-Related Health Risk
 * index (Index 1) only measures heat via the NOAA Heat Index. Cold risk is
 * Phase 2 (Wind Chill, Index 9 — thresholds TBD).
 *
 * With cold thresholds set to -Infinity, only heat triggers moderate/problematic.
 */
export function getTemperatureSeverity(temp: number): "safe" | "moderate" | "problematic" {
  const thresholds = getAdjustedThresholds();
  // Cold thresholds are -Infinity, so cold temps always pass as "safe"
  if (temp <= thresholds.temperature.hotModerateThreshold) {
    return "safe";
  }
  if (temp <= thresholds.temperature.hotThreshold) {
    return "moderate";
  }
  return "problematic";
}

/**
 * Humidity severity — EIP conditions table notes humidity sensitivity for
 * asthma, fibromyalgia, EDS, migraine, pollen allergy.
 */
export function getHumiditySeverity(humidity: number): "safe" | "moderate" | "problematic" {
  const thresholds = getAdjustedThresholds();
  if (humidity < thresholds.humidity.moderateThreshold) return "safe";
  if (humidity >= thresholds.humidity.moderateThreshold && humidity <= thresholds.humidity.highThreshold) return "moderate";
  return "problematic";
}

/**
 * Pressure severity — EIP Pressure Tendency (Index 6, amended).
 *
 * The EIP method requires a 3-hour rolling window of 4 readings to calculate
 * Tendency. With only a single reading, we can determine Category:
 *   High (>1022) = Cat 1, Normal (1009-1022) = Cat 2, Low (<1009) = Cat 3
 *
 * Without tendency data, we default tendency to 0 (Stable), so:
 *   Risk = Category x 0 = 0 for all categories.
 *
 * However, Low pressure category (<1009) itself indicates conditions that
 * correlate with symptoms (frontal systems, storms), so we flag it as moderate.
 * High pressure (>1022) is generally stable/benign = safe.
 * Normal pressure (1009-1022) = safe.
 *
 * TODO: When hourly pressure history is available, implement full
 * Category x Tendency calculation per EIP Index 6.
 */
export function getPressureSeverity(pressure: number): "safe" | "moderate" | "problematic" {
  // EIP Category: Low < 1009 hPa
  if (pressure < 1009) return "moderate";
  // EIP Category: Normal 1009-1022, High > 1022 — both safe with stable tendency
  return "safe";
}

/**
 * Wind severity — not a standalone EIP index but relevant for pollen
 * dispersal and airway irritation per EIP conditions table.
 */
export function getWindSeverity(windKmh: number): "safe" | "moderate" | "problematic" {
  const thresholds = getAdjustedThresholds();
  if (windKmh < thresholds.wind.moderateThreshold) return "safe";
  if (windKmh >= thresholds.wind.moderateThreshold && windKmh <= thresholds.wind.highThreshold) return "moderate";
  return "problematic";
}

export function getActiveConditionNames(): string[] {
  const userConditions = LocalStorageManager.getUserConditions();
  return userConditions.map(uc => {
    switch (uc.condition) {
      case "fibromyalgia": return "Fibromyalgia";
      case "ehlers-danlos": return "EDS";
      case "migraine": return "Migraine";
      case "asthma": return "Asthma";
      case "sad": return "SAD";
      case "pollen-allergy": return "Pollen Allergy";
      case "general": return "General";
      default: return uc.condition;
    }
  });
}

/**
 * Check if user has a condition sensitive to a given factor.
 * Based on EIP conditions table (page 11).
 */
export function hasConditionSensitivity(factor: "cold" | "heat" | "humidity" | "pressure" | "wind"): boolean {
  const userConditions = LocalStorageManager.getUserConditions();
  const conditionTypes = userConditions.map(uc => uc.condition);

  switch (factor) {
    case "cold":
      // EIP: cold is Phase 2 (Wind Chill). Fibromyalgia mentions "colder temperatures"
      // but no threshold defined. Keep sensitivity flag for future use.
      return conditionTypes.some(c => ["fibromyalgia"].includes(c));
    case "heat":
      return conditionTypes.some(c => ["asthma", "migraine", "ehlers-danlos"].includes(c));
    case "humidity":
      return conditionTypes.some(c => ["fibromyalgia", "ehlers-danlos", "migraine", "asthma", "pollen-allergy"].includes(c));
    case "pressure":
      return conditionTypes.some(c => ["fibromyalgia", "ehlers-danlos", "migraine"].includes(c));
    case "wind":
      return conditionTypes.some(c => ["asthma", "pollen-allergy"].includes(c));
    default:
      return false;
  }
}

/**
 * Get condition sensitivities for a specific condition.
 * Used for informational display and future Phase 2 features.
 */
export function getConditionSensitivities(condition: MedicalCondition): ConditionSensitivities {
  return CONDITION_SENSITIVITIES[condition] || CONDITION_SENSITIVITIES.general;
}
