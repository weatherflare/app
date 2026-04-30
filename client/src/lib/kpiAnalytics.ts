import { LocalStorageManager } from "./localStorage";
import type { SimpleSymptomEntry } from "@shared/schema";
import { parse, subDays, isSameDay, format } from "date-fns";

export type KpiStatus = "good" | "warning" | "alert" | "neutral";

export interface TrickyDaysKpi {
  trickyDays: number;
  totalDays: number;
  trickyRate: number;
  topSymptom: string | null;
  status: KpiStatus;
}

export interface SuccessStreakKpi {
  currentStreak: number;
  longestStreak: number;
  improvementPercent: number | null;
  status: KpiStatus;
}

export interface IdealWeatherKpi {
  temperature: { min: number; max: number } | null;
  humidity: { min: number; max: number } | null;
  pressure: { min: number; max: number } | null;
  goodDaysCount: number;
  status: KpiStatus;
}

export interface WhatHelpedKpi {
  topHelper: string | null;
  helpRate: number | null;
  actionsFound: number;
  status: KpiStatus;
}

export interface LocationEnvironmentKpi {
  bestEnvironment: "indoor" | "outdoor" | "mixed" | null;
  bestEnvironmentGoodRate: number | null;
  worstEnvironment: "indoor" | "outdoor" | "mixed" | null;
  worstEnvironmentTrickyRate: number | null;
  topLocation: string | null;
  topLocationGoodRate: number | null;
  entriesWithLocation: number;
  status: KpiStatus;
}

const RELIEF_ACTIONS: Record<string, string[]> = {
  "rest": ["rest", "rested", "relaxed", "break", "nap", "slept"],
  "heat": ["heat", "heating pad", "hot bath", "warm", "heated"],
  "cold": ["ice", "cold pack", "cooling", "cold compress"],
  "medication": ["painkiller", "ibuprofen", "paracetamol", "medication", "meds", "pills", "inhaler"],
  "movement": ["walk", "exercise", "yoga", "stretch", "stretching", "physio"],
  "hydration": ["water", "hydrated", "drink", "fluids"],
  "diet": ["food", "ate well", "healthy eating", "avoided"],
  "supplements": ["magnesium", "vitamin", "supplement", "turmeric"],
};

function getEntriesForPeriod(entries: SimpleSymptomEntry[], days: number): SimpleSymptomEntry[] {
  const cutoffDate = subDays(new Date(), days);
  const today = new Date();
  return entries.filter(entry => {
    const entryDate = parse(entry.calendarDate, "yyyy-MM-dd", new Date());
    return entryDate >= cutoffDate && entryDate <= today;
  });
}

function getSeverityFromEntry(entry: SimpleSymptomEntry): "good" | "bearable" | "tricky" | "none" {
  const hasConditionSymptoms = entry.conditionSymptoms && entry.conditionSymptoms.length > 0;
  const hasBodyParts = entry.bodyParts && entry.bodyParts.length > 0;
  
  if (!hasConditionSymptoms && !hasBodyParts) {
    return "none";
  }
  
  const hasTricky = 
    (entry.conditionSymptoms?.some(s => s.severity === "tricky") ?? false) ||
    (entry.bodyParts?.some(bp => bp.severity === "tricky") ?? false);
  if (hasTricky) return "tricky";
  
  const hasBearable = 
    (entry.conditionSymptoms?.some(s => s.severity === "bearable") ?? false) ||
    (entry.bodyParts?.some(bp => bp.severity === "bearable") ?? false);
  if (hasBearable) return "bearable";
  
  return "good";
}

export function calculateTrickyDaysKpi(periodDays: number): TrickyDaysKpi {
  const entries = LocalStorageManager.getSimpleSymptomEntries();
  const periodEntries = getEntriesForPeriod(entries, periodDays);
  
  if (periodEntries.length === 0) {
    return {
      trickyDays: 0,
      totalDays: 0,
      trickyRate: 0,
      topSymptom: null,
      status: "neutral",
    };
  }

  let trickyDays = 0;
  const symptomTrickyCounts: Record<string, number> = {};

  periodEntries.forEach(entry => {
    const severity = getSeverityFromEntry(entry);
    if (severity === "tricky") {
      trickyDays++;
      entry.conditionSymptoms?.forEach(s => {
        if (s.severity === "tricky") {
          symptomTrickyCounts[s.symptomId] = (symptomTrickyCounts[s.symptomId] || 0) + 1;
        }
      });
      entry.bodyParts?.forEach(bp => {
        if (bp.severity === "tricky") {
          symptomTrickyCounts[bp.part] = (symptomTrickyCounts[bp.part] || 0) + 1;
        }
      });
    }
  });

  const trickyRate = (trickyDays / periodEntries.length) * 100;
  
  let topSymptom: string | null = null;
  let maxCount = 0;
  Object.entries(symptomTrickyCounts).forEach(([symptomId, count]) => {
    if (count > maxCount) {
      maxCount = count;
      topSymptom = getSymptomName(symptomId);
    }
  });

  let status: KpiStatus = "good";
  if (trickyRate > 20) status = "alert";
  else if (trickyRate > 10) status = "warning";
  else if (periodEntries.length === 0) status = "neutral";

  return {
    trickyDays,
    totalDays: periodEntries.length,
    trickyRate: Math.round(trickyRate),
    topSymptom,
    status,
  };
}

export function calculateSuccessStreakKpi(periodDays: number): SuccessStreakKpi {
  const entries = LocalStorageManager.getSimpleSymptomEntries();
  const periodEntries = getEntriesForPeriod(entries, periodDays);
  
  if (periodEntries.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      improvementPercent: null,
      status: "neutral",
    };
  }

  const sortedEntries = [...periodEntries].sort((a, b) => 
    new Date(b.calendarDate).getTime() - new Date(a.calendarDate).getTime()
  );

  let currentStreak = 0;
  for (const entry of sortedEntries) {
    const severity = getSeverityFromEntry(entry);
    if (severity === "good" || severity === "bearable") {
      currentStreak++;
    } else if (severity === "tricky") {
      break;
    }
  }

  let longestStreak = 0;
  let tempStreak = 0;
  const chronologicalEntries = [...periodEntries].sort((a, b) => 
    new Date(a.calendarDate).getTime() - new Date(b.calendarDate).getTime()
  );
  
  for (const entry of chronologicalEntries) {
    const severity = getSeverityFromEntry(entry);
    if (severity === "good" || severity === "bearable") {
      tempStreak++;
      longestStreak = Math.max(longestStreak, tempStreak);
    } else if (severity === "tricky") {
      tempStreak = 0;
    }
  }

  const halfPeriod = Math.floor(periodDays / 2);
  const recentEntries = getEntriesForPeriod(entries, halfPeriod);
  const olderEntries = periodEntries.filter(e => !recentEntries.some(r => r.calendarDate === e.calendarDate));

  let improvementPercent: number | null = null;
  if (recentEntries.length > 0 && olderEntries.length > 0) {
    const recentTrickyRate = recentEntries.filter(e => getSeverityFromEntry(e) === "tricky").length / recentEntries.length;
    const olderTrickyRate = olderEntries.filter(e => getSeverityFromEntry(e) === "tricky").length / olderEntries.length;
    
    if (olderTrickyRate > 0) {
      improvementPercent = Math.round(((olderTrickyRate - recentTrickyRate) / olderTrickyRate) * 100);
    }
  }

  let status: KpiStatus = "neutral";
  if (currentStreak >= 7) status = "good";
  else if (currentStreak >= 3) status = "warning";

  return {
    currentStreak,
    longestStreak,
    improvementPercent,
    status,
  };
}

export function calculateIdealWeather(periodDays: number): IdealWeatherKpi {
  const entries = LocalStorageManager.getSimpleSymptomEntries();
  const periodEntries = getEntriesForPeriod(entries, periodDays);
  
  const goodEntries = periodEntries.filter(e => getSeverityFromEntry(e) === "good");
  const totalEntries = periodEntries.length;
  
  if (goodEntries.length < 3) {
    return {
      temperature: null,
      humidity: null,
      pressure: null,
      goodDaysCount: goodEntries.length,
      status: "neutral",
    };
  }

  const goodRate = totalEntries > 0 ? (goodEntries.length / totalEntries) * 100 : 0;

  return {
    temperature: { min: 15, max: 22 },
    humidity: { min: 40, max: 60 },
    pressure: { min: 1009, max: 1022 },
    goodDaysCount: goodEntries.length,
    status: goodRate >= 50 ? "good" : "neutral",
  };
}

export function calculateWhatHelped(periodDays: number): WhatHelpedKpi {
  const entries = LocalStorageManager.getSimpleSymptomEntries();
  const periodEntries = getEntriesForPeriod(entries, periodDays);
  
  if (periodEntries.length < 3) {
    return {
      topHelper: null,
      helpRate: null,
      actionsFound: 0,
      status: "neutral",
    };
  }

  const actionStats: Record<string, { mentioned: number; followedByGood: number }> = {};
  
  const sortedEntries = [...periodEntries].sort((a, b) => 
    new Date(a.calendarDate).getTime() - new Date(b.calendarDate).getTime()
  );

  for (let i = 0; i < sortedEntries.length - 1; i++) {
    const todayEntry = sortedEntries[i];
    const tomorrowEntry = sortedEntries[i + 1];
    
    if (!todayEntry.notes) continue;
    
    const notesLower = todayEntry.notes.toLowerCase();
    const tomorrowSeverity = getSeverityFromEntry(tomorrowEntry);
    const isNextDayGood = tomorrowSeverity === "good" || tomorrowSeverity === "bearable";
    
    for (const [action, keywords] of Object.entries(RELIEF_ACTIONS)) {
      const mentioned = keywords.some(keyword => notesLower.includes(keyword));
      if (mentioned) {
        if (!actionStats[action]) {
          actionStats[action] = { mentioned: 0, followedByGood: 0 };
        }
        actionStats[action].mentioned++;
        if (isNextDayGood) {
          actionStats[action].followedByGood++;
        }
      }
    }
  }

  let topHelper: string | null = null;
  let helpRate: number | null = null;
  let actionsFound = 0;
  
  const actionLabels: Record<string, string> = {
    "rest": "Rest",
    "heat": "Heat therapy",
    "cold": "Cold therapy",
    "medication": "Medication",
    "movement": "Movement",
    "hydration": "Hydration",
    "diet": "Diet changes",
    "supplements": "Supplements",
  };

  let bestRate = 0;
  for (const [action, stats] of Object.entries(actionStats)) {
    if (stats.mentioned >= 2) {
      actionsFound++;
      const rate = (stats.followedByGood / stats.mentioned) * 100;
      if (rate > bestRate) {
        bestRate = rate;
        topHelper = actionLabels[action] || action;
        helpRate = rate;
      }
    }
  }

  let status: KpiStatus = "neutral";
  if (helpRate !== null && helpRate >= 60) status = "good";
  else if (helpRate !== null && helpRate >= 40) status = "warning";

  return {
    topHelper,
    helpRate,
    actionsFound,
    status,
  };
}

export function getSymptomName(symptomId: string): string {
  const symptomNames: Record<string, string> = {
    "joint-pain": "Joint Pain",
    "muscle-pain": "Muscle Pain",
    "fatigue": "Fatigue",
    "headache": "Headache",
    "migraine": "Migraine",
    "brain-fog": "Brain Fog",
    "stiffness": "Stiffness",
    "swelling": "Swelling",
    "shortness-of-breath": "Breathing",
    "wheezing": "Wheezing",
    "coughing": "Coughing",
    "chest-tightness": "Chest Tightness",
    "dizziness": "Dizziness",
    "nausea": "Nausea",
    "sensitivity-light": "Light Sensitivity",
    "sensitivity-sound": "Sound Sensitivity",
    "subluxation": "Subluxation",
    "skin-fragility": "Skin Issues",
    "anxiety": "Anxiety",
    "depression": "Low Mood",
    "sleep-issues": "Sleep Issues",
  };
  return symptomNames[symptomId] || symptomId;
}

export function calculateLocationEnvironmentKpi(periodDays: number, allEntries?: SimpleSymptomEntry[]): LocationEnvironmentKpi {
  const entries = allEntries ?? LocalStorageManager.getSimpleSymptomEntries();
  const periodEntries = getEntriesForPeriod(entries, periodDays);
  
  // Filter entries that have location/environment data
  const entriesWithLocation = periodEntries.filter(e => e.environment || e.locationName);
  
  if (entriesWithLocation.length < 3) {
    return {
      bestEnvironment: null,
      bestEnvironmentGoodRate: null,
      worstEnvironment: null,
      worstEnvironmentTrickyRate: null,
      topLocation: null,
      topLocationGoodRate: null,
      entriesWithLocation: entriesWithLocation.length,
      status: "neutral",
    };
  }

  // Analyze environment patterns
  const environmentStats: Record<string, { total: number; good: number; tricky: number }> = {
    indoor: { total: 0, good: 0, tricky: 0 },
    outdoor: { total: 0, good: 0, tricky: 0 },
    mixed: { total: 0, good: 0, tricky: 0 },
  };

  const locationStats: Record<string, { total: number; good: number; tricky: number }> = {};

  entriesWithLocation.forEach(entry => {
    const severity = getSeverityFromEntry(entry);
    // Treat "none" (no symptoms logged) as a good day - user felt fine enough not to log symptoms
    const isGood = severity === "good" || severity === "none" || severity === "bearable";
    const isTricky = severity === "tricky";

    // Track environment
    if (entry.environment) {
      environmentStats[entry.environment].total++;
      if (isGood) environmentStats[entry.environment].good++;
      if (isTricky) environmentStats[entry.environment].tricky++;
    }

    // Track location
    if (entry.locationName) {
      if (!locationStats[entry.locationName]) {
        locationStats[entry.locationName] = { total: 0, good: 0, tricky: 0 };
      }
      locationStats[entry.locationName].total++;
      if (isGood) locationStats[entry.locationName].good++;
      if (isTricky) locationStats[entry.locationName].tricky++;
    }
  });

  // Find best/worst environment
  let bestEnvironment: "indoor" | "outdoor" | "mixed" | null = null;
  let bestEnvironmentGoodRate: number | null = null;
  let worstEnvironment: "indoor" | "outdoor" | "mixed" | null = null;
  let worstEnvironmentTrickyRate: number | null = null;

  for (const [env, stats] of Object.entries(environmentStats)) {
    if (stats.total >= 2) {
      const goodRate = (stats.good / stats.total) * 100;
      const trickyRate = (stats.tricky / stats.total) * 100;

      if (bestEnvironmentGoodRate === null || goodRate > bestEnvironmentGoodRate) {
        bestEnvironmentGoodRate = goodRate;
        bestEnvironment = env as "indoor" | "outdoor" | "mixed";
      }

      if (worstEnvironmentTrickyRate === null || trickyRate > worstEnvironmentTrickyRate) {
        worstEnvironmentTrickyRate = trickyRate;
        worstEnvironment = env as "indoor" | "outdoor" | "mixed";
      }
    }
  }

  // Find best location (highest good rate with at least 2 entries)
  let topLocation: string | null = null;
  let topLocationGoodRate: number | null = null;

  for (const [loc, stats] of Object.entries(locationStats)) {
    if (stats.total >= 2) {
      const goodRate = (stats.good / stats.total) * 100;
      if (topLocationGoodRate === null || goodRate > topLocationGoodRate) {
        topLocationGoodRate = goodRate;
        topLocation = loc;
      }
    }
  }

  // Determine status
  let status: KpiStatus = "neutral";
  if (bestEnvironmentGoodRate !== null && bestEnvironmentGoodRate >= 70) {
    status = "good";
  } else if (worstEnvironmentTrickyRate !== null && worstEnvironmentTrickyRate >= 40) {
    status = "warning";
  }

  return {
    bestEnvironment,
    bestEnvironmentGoodRate: bestEnvironmentGoodRate !== null ? Math.round(bestEnvironmentGoodRate) : null,
    worstEnvironment,
    worstEnvironmentTrickyRate: worstEnvironmentTrickyRate !== null ? Math.round(worstEnvironmentTrickyRate) : null,
    topLocation,
    topLocationGoodRate: topLocationGoodRate !== null ? Math.round(topLocationGoodRate) : null,
    entriesWithLocation: entriesWithLocation.length,
    status,
  };
}
