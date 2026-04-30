import { z } from "zod";

export const MoodLevel = z.enum(["poor", "fair", "good"]);
export type MoodLevel = z.infer<typeof MoodLevel>;

export const MedicalCondition = z.enum([
  // Original conditions
  "asthma",
  "migraine",
  "ehlers-danlos",
  "fibromyalgia",
  "sad",
  "pollen-allergy",
  // Musculoskeletal & Pain
  "rheumatoid-arthritis",
  "osteoarthritis",
  "gout",
  "ankylosing-spondylitis",
  "chronic-pain",
  // Respiratory
  "copd",
  "chronic-bronchitis",
  "chronic-sinusitis",
  "allergic-rhinitis",
  // Cardiovascular
  "angina",
  "heart-failure",
  "hypertension",
  "raynauds",
  // Neurological
  "multiple-sclerosis",
  "cluster-headaches",
  "trigeminal-neuralgia",
  "epilepsy",
  "peripheral-neuropathy",
  // Skin
  "eczema",
  "psoriasis",
  "rosacea",
  "cold-urticaria",
  "lupus",
  "chilblains",
  // Autonomic / Systemic
  "pots",
  "chronic-fatigue",
  "mast-cell-activation",
  // Metabolic / Other
  "diabetes",
  "sickle-cell",
  "interstitial-cystitis",
  "endometriosis",
  // Mental Health
  "anxiety",
  "depression",
  // Catch-all
  "general",
  // Custom user-defined conditions
  "custom"
]);
export type MedicalCondition = z.infer<typeof MedicalCondition>;

export const userProfileSchema = z.object({
  id: z.string(),
  yearOfBirth: z.number().min(1900).max(new Date().getFullYear()),
  gender: z.string(),
  email: z.string().email(),
  location: z.string(),
  skinTone: z.string(),
  preferredUnits: z.enum(["metric", "imperial"]).default("metric"),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type UserProfile = z.infer<typeof userProfileSchema>;

export const locationSchema = z.object({
  id: z.string(),
  name: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  isPreset: z.boolean().default(false),
});

export type Location = z.infer<typeof locationSchema>;

export const EnvironmentType = z.enum(["indoor", "outdoor", "mixed"]);
export type EnvironmentType = z.infer<typeof EnvironmentType>;

export const locationHistoryEntrySchema = z.object({
  id: z.string(),
  locationName: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  arrivedAt: z.string(),
  leftAt: z.string().optional(),
  environment: EnvironmentType.optional(),
  weatherSummary: z.object({
    temperature: z.number().optional(),
    humidity: z.number().optional(),
    pressure: z.number().optional(),
    healthLevel: z.enum(["safe", "moderate", "problematic"]).optional(),
  }).optional(),
});

export type LocationHistoryEntry = z.infer<typeof locationHistoryEntrySchema>;

export const symptomSchema = z.object({
  id: z.string(),
  name: z.string(),
  medicalConditions: z.array(MedicalCondition),
  category: z.string().optional(),
  needsLocation: z.boolean().default(false), // Indicates if this symptom requires body location tracking
});

export type Symptom = z.infer<typeof symptomSchema>;

export const bodyAreaSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string(),
});

export type BodyArea = z.infer<typeof bodyAreaSchema>;

export const medicationSchema = z.object({
  id: z.string(),
  name: z.string(),
  medicalConditions: z.array(MedicalCondition),
  dosage: z.string().optional(),
});

export type Medication = z.infer<typeof medicationSchema>;

export const userMedicationSchema = z.object({
  id: z.string(),
  userId: z.string(),
  name: z.string(),
  dosage: z.string().optional(),
  frequency: z.string().optional(),
  conditionIds: z.array(z.string()).default([]),
  photosensitivity: z.boolean().default(false),
  category: z.string().optional(),
  notes: z.string().optional(),
  createdAt: z.string(),
});

export type UserMedication = z.infer<typeof userMedicationSchema>;

export const reliefActionSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(["heat", "cold", "rest", "stretching", "medication", "breathing", "other"]),
});

export type ReliefAction = z.infer<typeof reliefActionSchema>;

export const userConditionSchema = z.object({
  id: z.string(),
  userId: z.string(),
  condition: MedicalCondition,
  symptoms: z.array(z.object({
    symptomId: z.string(),
    bodyAreas: z.array(z.string()),
  })),
  medications: z.array(z.object({
    medicationId: z.string(),
    dosage: z.string().optional(),
    frequency: z.string().optional(),
  })),
  addedAt: z.string(),
});

export type UserCondition = z.infer<typeof userConditionSchema>;

export const weatherDataSchema = z.object({
  timestamp: z.string(),
  locationId: z.string(),
  temperature: z.number(),
  feelsLike: z.number().optional(),
  humidity: z.number(),
  windSpeed: z.number(),
  windChill: z.number().optional(),
  windDirection: z.number().optional(),
  pressure: z.number(),
  uvIndex: z.number().optional(),
  /** Daily maximum UV index — peak value for this calendar day (useful at nighttime when current UV is 0) */
  uvIndexMax: z.number().optional(),
  precipitation: z.number().optional(),
  cloudCover: z.number().optional(),
  visibility: z.number().optional(),
  weatherCode: z.number().optional(),
  sunrise: z.string().optional(),
  sunset: z.string().optional(),
  daylightDuration: z.number().optional(),
  minutely15: z.array(z.object({
    time: z.string(),
    precipitation: z.number(),
    rain: z.number().optional(),
    snowfall: z.number().optional(),
    weatherCode: z.number().optional(),
  })).optional(),
  hourlyForecast: z.array(z.object({
    time: z.string(),
    temperature: z.number(),
    precipitation: z.number(),
    precipitationProbability: z.number(),
    windSpeed: z.number(),
    weatherCode: z.number().optional(),
    humidity: z.number().optional(),
    pressure: z.number().optional(),
    uvIndex: z.number().optional(),
  })).optional(),
  forecast: z.array(z.object({
    date: z.string(),
    tempMax: z.number(),
    tempMin: z.number(),
    precipitationSum: z.number().optional(),
    precipitationProbability: z.number().optional(),
    windSpeed: z.number().optional(),
    weatherCode: z.number().optional(),
  })).optional(),
});

export type WeatherData = z.infer<typeof weatherDataSchema>;

export const airQualityDataSchema = z.object({
  timestamp: z.string(),
  locationId: z.string(),
  pm25: z.number().optional(),
  pm10: z.number().optional(),
  o3: z.number().optional(),
  no2: z.number().optional(),
  so2: z.number().optional(),
  co: z.number().optional(),
  aqi: z.number().optional(),
  grassPollen: z.number().optional(),
  birchPollen: z.number().optional(),
  alderPollen: z.number().optional(),
  ragweedPollen: z.number().optional(),
  olivePollen: z.number().optional(),
  mugwortPollen: z.number().optional(),
  // Data source attribution (for transparency)
  dataSources: z.array(z.string()).optional(),
});

export type AirQualityData = z.infer<typeof airQualityDataSchema>;

export const symptomTrackingEntrySchema = z.object({
  id: z.string(),
  userId: z.string(),
  date: z.string(),
  calendarDate: z.string().optional(),
  mood: MoodLevel,
  locationId: z.string(),
  symptoms: z.array(z.object({
    conditionId: z.string(),
    symptomId: z.string(),
    severity: z.number().min(0).max(10),
    bodyAreas: z.array(z.string()),
    reliefActions: z.array(z.string()),
    notes: z.string().optional(),
  })),
  medications: z.array(z.object({
    userMedicationId: z.string().optional(),
    customName: z.string().optional(),
    dosage: z.string().optional(),
    taken: z.boolean(),
    time: z.string().optional(),
  }).refine(
    (data) => (!!data.userMedicationId && !data.customName) || (!data.userMedicationId && !!data.customName),
    { message: "Medication must have either userMedicationId or customName, not both" }
  )),
  notes: z.string().optional(),
  weatherData: weatherDataSchema.optional(),
  airQualityData: airQualityDataSchema.optional(),
  sleepEntryId: z.string().optional(),
  createdAt: z.string(),
});

export type SymptomTrackingEntry = z.infer<typeof symptomTrackingEntrySchema>;

export const sleepEntrySchema = z.object({
  id: z.string(),
  userId: z.string(),
  calendarDate: z.string(),
  bedtime: z.string(),
  waketime: z.string(),
  sleepQuality: z.number().min(0).max(5),
  notes: z.string().optional(),
  wokeUpDuringNight: z.boolean().optional(),
  nightWakeUps: z.array(z.string()).optional(),
  weatherSummary: z.object({
    avgTemperature: z.number().optional(),
    avgHumidity: z.number().optional(),
    avgPressure: z.number().optional(),
    totalPrecipitation: z.number().optional(),
    minTemperature: z.number().optional(),
    maxTemperature: z.number().optional(),
  }).optional(),
  createdAt: z.string(),
});

export type SleepEntry = z.infer<typeof sleepEntrySchema>;

// Simple symptom validation schema (supports both body-first and condition-symptom approaches)
export const simpleSymptomEntrySchema = z.object({
  id: z.string(),
  userId: z.string(),
  calendarDate: z.string(),
  // Overall mood/wellbeing for the day
  mood: MoodLevel.optional(),
  // Body diagram data (optional, for body-first tracking)
  bodyParts: z.array(z.object({
    part: z.string(),
    type: z.enum(["pain", "stiffness", "swelling", "numbness"]),
    severity: z.enum(["good", "bearable", "tricky"]),
  })).optional(),
  // Condition-specific symptom data (optional, for symptom checklist)
  conditionSymptoms: z.array(z.object({
    symptomId: z.string(),
    severity: z.enum(["good", "bearable", "tricky"]),
    locations: z.array(z.string()).optional(), // e.g., ["Left knee", "Right wrist"]
  })).optional(),
  notes: z.string().optional(),
  weatherPredictionAccurate: z.boolean().optional(),
  // Location and environment context
  locationName: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  environment: EnvironmentType.optional(),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
});

export type SimpleSymptomEntry = z.infer<typeof simpleSymptomEntrySchema>;

export const dailySummarySchema = z.object({
  id: z.string(),
  userId: z.string(),
  date: z.string(),
  overallRating: z.number().min(0).max(10),
  mainSymptoms: z.array(z.string()),
  weatherCorrelations: z.array(z.object({
    factor: z.string(),
    impact: z.string(),
  })),
  reliefActions: z.array(z.string()),
  narrative: z.string(),
  actionTips: z.array(z.string()),
  createdAt: z.string(),
});

export type DailySummary = z.infer<typeof dailySummarySchema>;

export const analyticsDataSchema = z.object({
  userId: z.string(),
  dateRange: z.object({
    start: z.string(),
    end: z.string(),
  }),
  moodTrend: z.array(z.object({
    date: z.string(),
    mood: MoodLevel,
    score: z.number(),
  })),
  symptomTrends: z.array(z.object({
    symptomId: z.string(),
    symptomName: z.string(),
    data: z.array(z.object({
      date: z.string(),
      severity: z.number(),
    })),
  })),
  weatherCorrelations: z.array(z.object({
    factor: z.string(),
    symptom: z.string(),
    correlation: z.number(),
    significance: z.string(),
  })),
  topDrivers: z.array(z.object({
    factor: z.string(),
    impact: z.string(),
  })),
});

export type AnalyticsData = z.infer<typeof analyticsDataSchema>;

export const DEFAULT_LOCATIONS: Location[] = [
  { id: "brighton", name: "Brighton", latitude: 50.8225, longitude: -0.1372, isPreset: true },
  { id: "london-central", name: "Central London", latitude: 51.5074, longitude: -0.1278, isPreset: true },
  { id: "london-north", name: "North London", latitude: 51.5673, longitude: -0.1066, isPreset: true },
  { id: "london-south", name: "South London", latitude: 51.4260, longitude: -0.0762, isPreset: true },
  { id: "london-east", name: "East London", latitude: 51.5389, longitude: 0.0098, isPreset: true },
  { id: "london-west", name: "West London", latitude: 51.5145, longitude: -0.2340, isPreset: true },
  { id: "thundersley", name: "Thundersley", latitude: 51.5667, longitude: 0.5833, isPreset: true },
  { id: "southend", name: "Southend-on-Sea", latitude: 51.5460, longitude: 0.7075, isPreset: true },
];

export const DEFAULT_SYMPTOMS: Symptom[] = [
  // ── Body-located symptoms (needsLocation: true) ──
  // Musculoskeletal / Pain
  { id: "pain", name: "Pain", medicalConditions: ["ehlers-danlos", "fibromyalgia", "migraine", "chronic-pain", "sickle-cell", "general"], needsLocation: true },
  { id: "stiffness", name: "Stiffness", medicalConditions: ["ehlers-danlos", "fibromyalgia", "rheumatoid-arthritis", "osteoarthritis", "ankylosing-spondylitis", "general"], needsLocation: true },
  { id: "swelling", name: "Swelling", medicalConditions: ["ehlers-danlos", "rheumatoid-arthritis", "gout", "chilblains", "general"], needsLocation: true },
  { id: "joint-pain", name: "Joint Pain", medicalConditions: ["ehlers-danlos", "fibromyalgia", "rheumatoid-arthritis", "osteoarthritis", "gout", "chronic-pain", "general"], needsLocation: true },
  { id: "muscle-pain", name: "Muscle Pain", medicalConditions: ["fibromyalgia", "chronic-pain", "general"], needsLocation: true },
  { id: "reduced-range-motion", name: "Reduced Range of Motion", medicalConditions: ["ehlers-danlos", "rheumatoid-arthritis", "osteoarthritis", "ankylosing-spondylitis", "general"], needsLocation: true },
  { id: "warmth-redness", name: "Warmth/Redness", medicalConditions: ["ehlers-danlos", "rheumatoid-arthritis", "gout", "rosacea", "general"], needsLocation: true },
  { id: "tenderness", name: "Tenderness", medicalConditions: ["ehlers-danlos", "fibromyalgia", "chronic-pain", "general"], needsLocation: true },
  { id: "numbness", name: "Numbness", medicalConditions: ["ehlers-danlos", "fibromyalgia", "raynauds", "peripheral-neuropathy", "multiple-sclerosis", "general"], needsLocation: true },
  { id: "tingling", name: "Tingling", medicalConditions: ["ehlers-danlos", "fibromyalgia", "raynauds", "peripheral-neuropathy", "multiple-sclerosis", "general"], needsLocation: true },
  { id: "burning", name: "Burning", medicalConditions: ["fibromyalgia", "peripheral-neuropathy", "general"], needsLocation: true },
  { id: "weakness", name: "Weakness", medicalConditions: ["ehlers-danlos", "fibromyalgia", "multiple-sclerosis", "general"], needsLocation: true },
  { id: "aching", name: "Aching", medicalConditions: ["ehlers-danlos", "fibromyalgia", "chronic-pain", "osteoarthritis", "general"], needsLocation: true },
  { id: "throbbing", name: "Throbbing", medicalConditions: ["migraine", "gout", "general"], needsLocation: true },
  { id: "sharp-pain", name: "Sharp Pain", medicalConditions: ["ehlers-danlos", "fibromyalgia", "trigeminal-neuralgia", "sickle-cell", "general"], needsLocation: true },
  { id: "dull-pain", name: "Dull Pain", medicalConditions: ["ehlers-danlos", "fibromyalgia", "chronic-pain", "general"], needsLocation: true },
  { id: "cramping", name: "Cramping", medicalConditions: ["fibromyalgia", "endometriosis", "sickle-cell", "general"], needsLocation: true },
  { id: "spasm", name: "Spasm", medicalConditions: ["fibromyalgia", "multiple-sclerosis", "general"], needsLocation: true },
  // Head / Neurological (body-located)
  { id: "headache", name: "Headache", medicalConditions: ["migraine", "cluster-headaches", "chronic-sinusitis", "general"], needsLocation: true },
  { id: "migraine", name: "Migraine", medicalConditions: ["migraine", "general"], needsLocation: true },
  { id: "aura", name: "Aura", medicalConditions: ["migraine", "epilepsy", "general"], needsLocation: true },
  { id: "pressure", name: "Pressure", medicalConditions: ["migraine", "chronic-sinusitis", "general"], needsLocation: true },
  { id: "facial-pain", name: "Facial Pain", medicalConditions: ["trigeminal-neuralgia", "chronic-sinusitis", "cluster-headaches", "general"], needsLocation: true },
  // Chest (body-located)
  { id: "breathing-difficulty", name: "Shortness of Breath", medicalConditions: ["asthma", "copd", "chronic-bronchitis", "angina", "heart-failure", "sickle-cell", "general"], needsLocation: true },
  { id: "wheezing", name: "Wheezing", medicalConditions: ["asthma", "copd", "chronic-bronchitis", "general"], needsLocation: true },
  { id: "chest-tightness", name: "Chest Tightness", medicalConditions: ["asthma", "angina", "copd", "general"], needsLocation: true },
  { id: "chest-pain", name: "Chest Pain", medicalConditions: ["angina", "sickle-cell", "general"], needsLocation: true },
  // Skin (body-located)
  { id: "rash", name: "Rash", medicalConditions: ["eczema", "psoriasis", "lupus", "cold-urticaria", "mast-cell-activation", "general"], needsLocation: true },
  { id: "itching-skin", name: "Itching (Skin)", medicalConditions: ["eczema", "psoriasis", "cold-urticaria", "chilblains", "general"], needsLocation: true },
  { id: "dry-skin", name: "Dry/Cracked Skin", medicalConditions: ["eczema", "psoriasis", "general"], needsLocation: true },
  { id: "hives", name: "Hives/Welts", medicalConditions: ["cold-urticaria", "mast-cell-activation", "general"], needsLocation: true },
  { id: "flushing", name: "Flushing/Redness", medicalConditions: ["rosacea", "mast-cell-activation", "lupus", "pots", "general"], needsLocation: true },
  { id: "sun-rash", name: "Sun Sensitivity Rash", medicalConditions: ["lupus", "general"], needsLocation: true },
  { id: "skin-plaques", name: "Plaques/Scaling", medicalConditions: ["psoriasis", "general"], needsLocation: true },
  // Abdomen (body-located)
  { id: "abdominal-pain", name: "Abdominal Pain", medicalConditions: ["endometriosis", "interstitial-cystitis", "mast-cell-activation", "sickle-cell", "general"], needsLocation: true },
  { id: "pelvic-pain", name: "Pelvic Pain", medicalConditions: ["endometriosis", "interstitial-cystitis", "general"], needsLocation: true },
  // Extremities (body-located)
  { id: "blanching", name: "Finger/Toe Blanching", medicalConditions: ["raynauds", "general"], needsLocation: true },
  { id: "cold-extremities", name: "Cold Hands/Feet", medicalConditions: ["raynauds", "peripheral-neuropathy", "general"], needsLocation: true },

  // ── General symptoms (needsLocation: false) ──
  // Respiratory / Allergy
  { id: "cough", name: "Cough", medicalConditions: ["asthma", "copd", "chronic-bronchitis", "general"], needsLocation: false },
  { id: "rapid-breathing", name: "Rapid Breathing", medicalConditions: ["asthma", "copd", "general"], needsLocation: false },
  { id: "sneezing", name: "Sneezing", medicalConditions: ["pollen-allergy", "allergic-rhinitis", "asthma", "general"], needsLocation: false },
  { id: "itchy-eyes", name: "Itchy/Watery Eyes", medicalConditions: ["pollen-allergy", "allergic-rhinitis", "general"], needsLocation: false },
  { id: "blocked-nose", name: "Blocked/Runny Nose", medicalConditions: ["pollen-allergy", "allergic-rhinitis", "chronic-sinusitis", "general"], needsLocation: false },
  { id: "sinus-congestion", name: "Sinus Congestion", medicalConditions: ["chronic-sinusitis", "allergic-rhinitis", "general"], needsLocation: false },
  { id: "mucus-production", name: "Excess Mucus", medicalConditions: ["copd", "chronic-bronchitis", "chronic-sinusitis", "general"], needsLocation: false },
  // Neurological / Cognitive
  { id: "nausea", name: "Nausea", medicalConditions: ["migraine", "pots", "mast-cell-activation", "general"], needsLocation: false },
  { id: "sensitivity-light", name: "Light Sensitivity", medicalConditions: ["migraine", "cluster-headaches", "lupus", "general"], needsLocation: false },
  { id: "sensitivity-sound", name: "Sound Sensitivity", medicalConditions: ["migraine", "cluster-headaches", "general"], needsLocation: false },
  { id: "dizziness", name: "Dizziness", medicalConditions: ["ehlers-danlos", "migraine", "pots", "general"], needsLocation: false },
  { id: "brain-fog", name: "Brain Fog", medicalConditions: ["fibromyalgia", "chronic-fatigue", "multiple-sclerosis", "pots", "general"], needsLocation: false },
  { id: "vision-changes", name: "Vision Changes", medicalConditions: ["migraine", "multiple-sclerosis", "diabetes", "general"], needsLocation: false },
  { id: "seizure", name: "Seizure", medicalConditions: ["epilepsy", "general"], needsLocation: false },
  { id: "fainting", name: "Fainting/Near-Faint", medicalConditions: ["pots", "general"], needsLocation: false },
  { id: "rapid-heartbeat", name: "Rapid Heartbeat", medicalConditions: ["pots", "anxiety", "general"], needsLocation: false },
  // Fatigue / Energy
  { id: "fatigue", name: "Fatigue", medicalConditions: ["ehlers-danlos", "fibromyalgia", "chronic-fatigue", "multiple-sclerosis", "lupus", "depression", "sad", "general"], needsLocation: false },
  { id: "low-energy", name: "Low Energy", medicalConditions: ["sad", "fibromyalgia", "chronic-fatigue", "depression", "general"], needsLocation: false },
  { id: "exhaustion-after-activity", name: "Post-Exertion Crash", medicalConditions: ["chronic-fatigue", "fibromyalgia", "general"], needsLocation: false },
  // Mood / Mental Health
  { id: "low-mood", name: "Low Mood", medicalConditions: ["sad", "depression", "general"], needsLocation: false },
  { id: "oversleeping", name: "Oversleeping", medicalConditions: ["sad", "depression", "general"], needsLocation: false },
  { id: "anxiety-feeling", name: "Anxiety/Worry", medicalConditions: ["anxiety", "general"], needsLocation: false },
  { id: "panic-attack", name: "Panic Attack", medicalConditions: ["anxiety", "general"], needsLocation: false },
  { id: "irritability", name: "Irritability", medicalConditions: ["sad", "depression", "anxiety", "general"], needsLocation: false },
  { id: "difficulty-concentrating", name: "Difficulty Concentrating", medicalConditions: ["depression", "anxiety", "fibromyalgia", "chronic-fatigue", "general"], needsLocation: false },
  // Cardiovascular
  { id: "blood-pressure-change", name: "Blood Pressure Change", medicalConditions: ["hypertension", "pots", "general"], needsLocation: false },
  { id: "fluid-retention", name: "Fluid Retention", medicalConditions: ["heart-failure", "general"], needsLocation: false },
  // Diabetes-specific
  { id: "blood-sugar-change", name: "Blood Sugar Changes", medicalConditions: ["diabetes", "general"], needsLocation: false },
  { id: "increased-thirst", name: "Increased Thirst", medicalConditions: ["diabetes", "general"], needsLocation: false },
  { id: "dehydration", name: "Dehydration", medicalConditions: ["diabetes", "sickle-cell", "general"], needsLocation: false },
  // Sickle cell
  { id: "pain-crisis", name: "Pain Crisis", medicalConditions: ["sickle-cell", "general"], needsLocation: false },
  // Bladder
  { id: "bladder-urgency", name: "Bladder Urgency/Pain", medicalConditions: ["interstitial-cystitis", "general"], needsLocation: false },
  // Temperature regulation
  { id: "heat-intolerance", name: "Heat Intolerance", medicalConditions: ["multiple-sclerosis", "pots", "mast-cell-activation", "general"], needsLocation: false },
  { id: "cold-intolerance", name: "Cold Intolerance", medicalConditions: ["raynauds", "general"], needsLocation: false },
  { id: "temperature-sensitivity", name: "Temperature Sensitivity", medicalConditions: ["multiple-sclerosis", "pots", "general"], needsLocation: false },
  // Other
  { id: "other", name: "Other", medicalConditions: ["general", "custom"], needsLocation: true },
];

export const DEFAULT_BODY_AREAS: BodyArea[] = [
  { id: "head", name: "Head", category: "upper" },
  { id: "jaw", name: "Jaw", category: "upper" },
  { id: "neck", name: "Neck", category: "upper" },
  { id: "shoulders", name: "Shoulders", category: "upper" },
  { id: "upper-back", name: "Upper Back", category: "upper" },
  { id: "lower-back", name: "Lower Back", category: "lower" },
  { id: "chest", name: "Chest", category: "upper" },
  { id: "abdomen", name: "Abdomen", category: "core" },
  { id: "hips", name: "Hips", category: "lower" },
  { id: "left-shoulder", name: "Left Shoulder", category: "upper" },
  { id: "right-shoulder", name: "Right Shoulder", category: "upper" },
  { id: "left-arm", name: "Left Arm", category: "upper" },
  { id: "right-arm", name: "Right Arm", category: "upper" },
  { id: "left-elbow", name: "Left Elbow", category: "upper" },
  { id: "right-elbow", name: "Right Elbow", category: "upper" },
  { id: "left-wrist", name: "Left Wrist", category: "upper" },
  { id: "right-wrist", name: "Right Wrist", category: "upper" },
  { id: "left-hand", name: "Left Hand", category: "upper" },
  { id: "right-hand", name: "Right Hand", category: "upper" },
  { id: "left-fingers", name: "Left Fingers", category: "upper" },
  { id: "right-fingers", name: "Right Fingers", category: "upper" },
  { id: "left-leg", name: "Left Leg", category: "lower" },
  { id: "right-leg", name: "Right Leg", category: "lower" },
  { id: "left-knee", name: "Left Knee", category: "lower" },
  { id: "right-knee", name: "Right Knee", category: "lower" },
  { id: "left-ankle", name: "Left Ankle", category: "lower" },
  { id: "right-ankle", name: "Right Ankle", category: "lower" },
  { id: "left-foot", name: "Left Foot", category: "lower" },
  { id: "right-foot", name: "Right Foot", category: "lower" },
  { id: "left-toes", name: "Left Toes", category: "lower" },
  { id: "right-toes", name: "Right Toes", category: "lower" },
];

export const DEFAULT_RELIEF_ACTIONS: ReliefAction[] = [
  { id: "heat", name: "Heat Pack", type: "heat" },
  { id: "cold", name: "Cold Pack", type: "cold" },
  { id: "rest", name: "Rest", type: "rest" },
  { id: "stretching", name: "Stretching", type: "stretching" },
  { id: "medication", name: "Pain Medication", type: "medication" },
  { id: "breathing", name: "Breathing Exercises", type: "breathing" },
  { id: "hydration", name: "Hydration", type: "other" },
  { id: "gentle-movement", name: "Gentle Movement", type: "other" },
];

export interface MedicationReference {
  name: string;
  category: string;
  commonUses: string[];
  sideEffects: string[];
  photosensitivity: boolean;
}

export const MEDICATION_REFERENCE: MedicationReference[] = [
  // NSAIDs - Pain/Anti-inflammatory
  { name: "Ibuprofen", category: "NSAID", commonUses: ["Pain", "Inflammation", "Fever"], sideEffects: ["Stomach upset", "Nausea", "Headache"], photosensitivity: false },
  { name: "Naproxen", category: "NSAID", commonUses: ["Pain", "Inflammation", "Arthritis"], sideEffects: ["Stomach upset", "Dizziness", "Photosensitivity"], photosensitivity: true },
  { name: "Ketoprofen", category: "NSAID", commonUses: ["Pain", "Arthritis"], sideEffects: ["Stomach upset", "Photosensitivity"], photosensitivity: true },
  { name: "Diclofenac", category: "NSAID", commonUses: ["Pain", "Arthritis"], sideEffects: ["Nausea", "Photosensitivity"], photosensitivity: true },
  { name: "Celecoxib", category: "NSAID", commonUses: ["Arthritis", "Pain"], sideEffects: ["Stomach upset", "Photosensitivity"], photosensitivity: true },
  
  // Antibiotics - Fluoroquinolones
  { name: "Ciprofloxacin", category: "Antibiotic", commonUses: ["Bacterial infections", "UTI"], sideEffects: ["Nausea", "Diarrhea", "Photosensitivity"], photosensitivity: true },
  { name: "Levofloxacin", category: "Antibiotic", commonUses: ["Bacterial infections", "Pneumonia"], sideEffects: ["Nausea", "Headache", "Photosensitivity"], photosensitivity: true },
  
  // Antibiotics - Tetracyclines
  { name: "Doxycycline", category: "Antibiotic", commonUses: ["Bacterial infections", "Acne"], sideEffects: ["Nausea", "Photosensitivity", "Stomach upset"], photosensitivity: true },
  { name: "Tetracycline", category: "Antibiotic", commonUses: ["Bacterial infections", "Acne"], sideEffects: ["Nausea", "Photosensitivity"], photosensitivity: true },
  { name: "Minocycline", category: "Antibiotic", commonUses: ["Acne", "Bacterial infections"], sideEffects: ["Dizziness", "Photosensitivity"], photosensitivity: true },
  
  // Antibiotics - Sulfonamides
  { name: "Sulfamethoxazole", category: "Antibiotic", commonUses: ["Bacterial infections", "UTI"], sideEffects: ["Nausea", "Rash", "Photosensitivity"], photosensitivity: true },
  { name: "Trimethoprim", category: "Antibiotic", commonUses: ["UTI", "Bacterial infections"], sideEffects: ["Nausea", "Photosensitivity"], photosensitivity: true },
  
  // Asthma Medications
  { name: "Salbutamol", category: "Bronchodilator", commonUses: ["Asthma", "COPD"], sideEffects: ["Tremor", "Headache", "Rapid heartbeat"], photosensitivity: false },
  { name: "Beclometasone", category: "Corticosteroid Inhaler", commonUses: ["Asthma", "COPD"], sideEffects: ["Throat irritation", "Hoarseness"], photosensitivity: false },
  { name: "Montelukast", category: "Leukotriene Inhibitor", commonUses: ["Asthma", "Allergies"], sideEffects: ["Headache", "Stomach upset"], photosensitivity: false },
  
  // Diuretics
  { name: "Hydrochlorothiazide", category: "Diuretic", commonUses: ["High blood pressure", "Fluid retention"], sideEffects: ["Dizziness", "Photosensitivity", "Dehydration"], photosensitivity: true },
  { name: "Furosemide", category: "Diuretic", commonUses: ["Fluid retention", "Heart failure"], sideEffects: ["Dizziness", "Photosensitivity"], photosensitivity: true },
  
  // Pain Medications
  { name: "Paracetamol", category: "Analgesic", commonUses: ["Pain", "Fever"], sideEffects: ["Rare at normal doses"], photosensitivity: false },
  { name: "Codeine", category: "Opioid", commonUses: ["Pain", "Cough"], sideEffects: ["Drowsiness", "Constipation", "Nausea"], photosensitivity: false },
  { name: "Tramadol", category: "Opioid", commonUses: ["Moderate to severe pain"], sideEffects: ["Dizziness", "Nausea", "Drowsiness"], photosensitivity: false },
  
  // Migraine Medications
  { name: "Sumatriptan", category: "Triptan", commonUses: ["Migraine"], sideEffects: ["Tingling", "Dizziness", "Drowsiness"], photosensitivity: false },
  { name: "Propranolol", category: "Beta-blocker", commonUses: ["Migraine prevention", "High blood pressure"], sideEffects: ["Fatigue", "Cold hands"], photosensitivity: false },
  
  // Arthritis/Autoimmune
  { name: "Methotrexate", category: "DMARD", commonUses: ["Rheumatoid arthritis", "Psoriasis"], sideEffects: ["Nausea", "Fatigue", "Photosensitivity"], photosensitivity: true },
  { name: "Prednisolone", category: "Corticosteroid", commonUses: ["Inflammation", "Autoimmune conditions"], sideEffects: ["Weight gain", "Mood changes", "Increased appetite"], photosensitivity: false },
  
  // Antidepressants
  { name: "Amitriptyline", category: "Tricyclic Antidepressant", commonUses: ["Depression", "Neuropathic pain", "Migraine prevention"], sideEffects: ["Drowsiness", "Dry mouth", "Photosensitivity"], photosensitivity: true },
  { name: "Sertraline", category: "SSRI", commonUses: ["Depression", "Anxiety"], sideEffects: ["Nausea", "Insomnia", "Headache"], photosensitivity: false },
  
  // Acne/Dermatology
  { name: "Isotretinoin", category: "Retinoid", commonUses: ["Severe acne"], sideEffects: ["Dry skin", "Photosensitivity", "Dry lips"], photosensitivity: true },

  // Antihistamines
  { name: "Cetirizine", category: "Antihistamine", commonUses: ["Allergies", "Hay fever", "Urticaria"], sideEffects: ["Drowsiness", "Dry mouth"], photosensitivity: false },
  { name: "Loratadine", category: "Antihistamine", commonUses: ["Allergies", "Hay fever"], sideEffects: ["Headache", "Dry mouth"], photosensitivity: false },
  { name: "Fexofenadine", category: "Antihistamine", commonUses: ["Allergies", "Hay fever", "Urticaria"], sideEffects: ["Headache", "Nausea"], photosensitivity: false },
  { name: "Chlorphenamine", category: "Antihistamine", commonUses: ["Allergies", "Hay fever"], sideEffects: ["Drowsiness", "Dry mouth"], photosensitivity: false },

  // Diabetes medications
  { name: "Metformin", category: "Antidiabetic", commonUses: ["Type 2 diabetes"], sideEffects: ["Nausea", "Diarrhea", "Stomach upset"], photosensitivity: false },
  { name: "Insulin", category: "Hormone", commonUses: ["Type 1 diabetes", "Type 2 diabetes"], sideEffects: ["Hypoglycemia", "Weight gain"], photosensitivity: false },
  { name: "Gliclazide", category: "Sulfonylurea", commonUses: ["Type 2 diabetes"], sideEffects: ["Hypoglycemia", "Weight gain"], photosensitivity: false },

  // Sickle cell
  { name: "Hydroxyurea", category: "Antineoplastic", commonUses: ["Sickle cell disease"], sideEffects: ["Low blood counts", "Nausea", "Photosensitivity"], photosensitivity: true },

  // Epilepsy
  { name: "Carbamazepine", category: "Anticonvulsant", commonUses: ["Epilepsy", "Trigeminal neuralgia"], sideEffects: ["Dizziness", "Drowsiness", "Photosensitivity"], photosensitivity: true },
  { name: "Lamotrigine", category: "Anticonvulsant", commonUses: ["Epilepsy", "Bipolar disorder"], sideEffects: ["Rash", "Headache", "Photosensitivity"], photosensitivity: true },
  { name: "Sodium Valproate", category: "Anticonvulsant", commonUses: ["Epilepsy", "Migraine prevention"], sideEffects: ["Nausea", "Weight gain", "Tremor"], photosensitivity: false },

  // Dermatology
  { name: "Tacrolimus (topical)", category: "Immunosuppressant", commonUses: ["Eczema", "Atopic dermatitis"], sideEffects: ["Burning sensation", "Photosensitivity"], photosensitivity: true },
  { name: "Calcipotriol", category: "Vitamin D Analogue", commonUses: ["Psoriasis"], sideEffects: ["Skin irritation", "Photosensitivity"], photosensitivity: true },

  // MS
  { name: "Dimethyl Fumarate", category: "DMT", commonUses: ["Multiple sclerosis"], sideEffects: ["Flushing", "GI upset"], photosensitivity: false },

  // POTS / Autonomic
  { name: "Fludrocortisone", category: "Mineralocorticoid", commonUses: ["POTS", "Orthostatic hypotension"], sideEffects: ["Fluid retention", "Headache"], photosensitivity: false },
  { name: "Midodrine", category: "Alpha agonist", commonUses: ["POTS", "Orthostatic hypotension"], sideEffects: ["Tingling", "Goosebumps", "Urinary retention"], photosensitivity: false },

  // Cardiovascular
  { name: "Amlodipine", category: "Calcium Channel Blocker", commonUses: ["Hypertension", "Angina", "Raynaud's"], sideEffects: ["Swelling", "Dizziness", "Flushing"], photosensitivity: false },
  { name: "Nifedipine", category: "Calcium Channel Blocker", commonUses: ["Raynaud's", "Hypertension"], sideEffects: ["Headache", "Flushing", "Dizziness"], photosensitivity: false },
  { name: "GTN Spray", category: "Nitrate", commonUses: ["Angina"], sideEffects: ["Headache", "Flushing", "Dizziness"], photosensitivity: false },
  { name: "Ramipril", category: "ACE Inhibitor", commonUses: ["Hypertension", "Heart failure"], sideEffects: ["Cough", "Dizziness", "Photosensitivity"], photosensitivity: true },
  { name: "Bisoprolol", category: "Beta-blocker", commonUses: ["Heart failure", "Hypertension"], sideEffects: ["Fatigue", "Cold extremities", "Dizziness"], photosensitivity: false },

  // Gout
  { name: "Allopurinol", category: "Xanthine Oxidase Inhibitor", commonUses: ["Gout"], sideEffects: ["Rash", "Photosensitivity"], photosensitivity: true },
  { name: "Colchicine", category: "Anti-inflammatory", commonUses: ["Gout"], sideEffects: ["Diarrhea", "Nausea"], photosensitivity: false },

  // Anxiety
  { name: "Diazepam", category: "Benzodiazepine", commonUses: ["Anxiety", "Muscle spasm", "Seizures"], sideEffects: ["Drowsiness", "Dependence"], photosensitivity: false },
  { name: "Pregabalin", category: "Gabapentinoid", commonUses: ["Anxiety", "Neuropathic pain", "Epilepsy"], sideEffects: ["Drowsiness", "Dizziness", "Weight gain"], photosensitivity: false },
  { name: "Gabapentin", category: "Gabapentinoid", commonUses: ["Neuropathic pain", "Epilepsy"], sideEffects: ["Drowsiness", "Dizziness"], photosensitivity: false },

  // Autoimmune / Lupus
  { name: "Hydroxychloroquine", category: "DMARD", commonUses: ["Lupus", "Rheumatoid arthritis"], sideEffects: ["Nausea", "Headache", "Photosensitivity"], photosensitivity: true },
  { name: "Azathioprine", category: "Immunosuppressant", commonUses: ["Lupus", "Autoimmune conditions"], sideEffects: ["Nausea", "Photosensitivity", "Low blood counts"], photosensitivity: true },
  { name: "Mycophenolate", category: "Immunosuppressant", commonUses: ["Lupus", "Organ transplant"], sideEffects: ["Nausea", "Diarrhea", "Photosensitivity"], photosensitivity: true },

  // Endometriosis
  { name: "Norethisterone", category: "Progestogen", commonUses: ["Endometriosis", "Period delay"], sideEffects: ["Bloating", "Breast tenderness"], photosensitivity: false },

  // Respiratory (additional)
  { name: "Tiotropium", category: "Anticholinergic Inhaler", commonUses: ["COPD", "Asthma"], sideEffects: ["Dry mouth", "Throat irritation"], photosensitivity: false },
  { name: "Fluticasone", category: "Corticosteroid Inhaler", commonUses: ["Asthma", "COPD", "Allergic rhinitis"], sideEffects: ["Throat irritation", "Hoarseness"], photosensitivity: false },
  { name: "Theophylline", category: "Bronchodilator", commonUses: ["Asthma", "COPD"], sideEffects: ["Nausea", "Headache", "Rapid heartbeat"], photosensitivity: false },
];

// ── Condition display names and weather factors ──
export interface ConditionInfo {
  id: MedicalCondition;
  name: string;
  category: string;
  weatherFactors: string[];
  description: string;
}

export const CONDITION_INFO: ConditionInfo[] = [
  // Original conditions
  { id: "asthma", name: "Asthma", category: "Respiratory", weatherFactors: ["cold", "humidity", "air-quality", "pollen"], description: "Airway inflammation worsened by cold air, pollution, and allergens" },
  { id: "migraine", name: "Migraine", category: "Neurological", weatherFactors: ["pressure", "temperature", "humidity", "light"], description: "Severe headaches triggered by barometric pressure changes and weather shifts" },
  { id: "ehlers-danlos", name: "Ehlers-Danlos Syndrome", category: "Musculoskeletal", weatherFactors: ["pressure", "temperature", "humidity"], description: "Connective tissue disorder with weather-sensitive joint pain and fatigue" },
  { id: "fibromyalgia", name: "Fibromyalgia", category: "Musculoskeletal", weatherFactors: ["pressure", "temperature", "humidity", "cold"], description: "Chronic widespread pain amplified by weather changes" },
  { id: "sad", name: "Seasonal Affective Disorder", category: "Mental Health", weatherFactors: ["daylight", "temperature"], description: "Depression linked to reduced daylight and seasonal changes" },
  { id: "pollen-allergy", name: "Pollen Allergy / Hay Fever", category: "Respiratory", weatherFactors: ["pollen", "humidity", "wind"], description: "Allergic reaction to airborne pollen causing sneezing, itchy eyes, and congestion" },
  // Musculoskeletal & Pain
  { id: "rheumatoid-arthritis", name: "Rheumatoid Arthritis", category: "Musculoskeletal", weatherFactors: ["pressure", "temperature", "humidity", "cold"], description: "Autoimmune joint inflammation worsened by cold, damp, and pressure drops" },
  { id: "osteoarthritis", name: "Osteoarthritis", category: "Musculoskeletal", weatherFactors: ["pressure", "humidity", "cold"], description: "Degenerative joint disease with weather-sensitive pain and stiffness" },
  { id: "gout", name: "Gout", category: "Musculoskeletal", weatherFactors: ["temperature", "humidity"], description: "Inflammatory arthritis with flares triggered by temperature extremes and dehydration" },
  { id: "ankylosing-spondylitis", name: "Ankylosing Spondylitis", category: "Musculoskeletal", weatherFactors: ["cold", "pressure", "humidity"], description: "Spinal inflammatory arthritis worsened by cold and damp conditions" },
  { id: "chronic-pain", name: "Chronic Pain Syndrome", category: "Musculoskeletal", weatherFactors: ["pressure", "cold", "humidity"], description: "Persistent pain amplified by barometric pressure changes and cold" },
  // Respiratory
  { id: "copd", name: "COPD", category: "Respiratory", weatherFactors: ["cold", "humidity", "air-quality", "temperature"], description: "Chronic lung disease with breathing worsened by cold air, heat, and pollution" },
  { id: "chronic-bronchitis", name: "Chronic Bronchitis", category: "Respiratory", weatherFactors: ["cold", "humidity", "air-quality"], description: "Persistent airway inflammation worsened by cold and poor air quality" },
  { id: "chronic-sinusitis", name: "Chronic Sinusitis", category: "Respiratory", weatherFactors: ["pressure", "humidity", "pollen"], description: "Sinus inflammation with pain triggered by pressure and humidity changes" },
  { id: "allergic-rhinitis", name: "Allergic Rhinitis", category: "Respiratory", weatherFactors: ["pollen", "humidity", "temperature"], description: "Nasal allergy causing congestion and sneezing, worsened by high pollen counts" },
  // Cardiovascular
  { id: "angina", name: "Angina", category: "Cardiovascular", weatherFactors: ["cold", "temperature", "humidity"], description: "Chest pain from reduced blood flow, triggered by cold air and temperature extremes" },
  { id: "heart-failure", name: "Heart Failure", category: "Cardiovascular", weatherFactors: ["temperature", "humidity"], description: "Heart condition worsened by heat and humidity causing fluid retention" },
  { id: "hypertension", name: "Hypertension", category: "Cardiovascular", weatherFactors: ["cold", "temperature"], description: "High blood pressure that fluctuates with temperature changes" },
  { id: "raynauds", name: "Raynaud's Disease", category: "Cardiovascular", weatherFactors: ["cold", "wind"], description: "Blood vessel spasm in extremities triggered by cold and wind exposure" },
  // Neurological
  { id: "multiple-sclerosis", name: "Multiple Sclerosis", category: "Neurological", weatherFactors: ["temperature", "humidity"], description: "Autoimmune nerve condition with symptoms worsened by heat (Uhthoff's phenomenon)" },
  { id: "cluster-headaches", name: "Cluster Headaches", category: "Neurological", weatherFactors: ["pressure", "daylight"], description: "Severe one-sided headaches triggered by barometric pressure and seasonal shifts" },
  { id: "trigeminal-neuralgia", name: "Trigeminal Neuralgia", category: "Neurological", weatherFactors: ["cold", "wind"], description: "Intense facial pain triggered by cold wind on the face" },
  { id: "epilepsy", name: "Epilepsy", category: "Neurological", weatherFactors: ["temperature", "pressure"], description: "Seizure disorder with increased frequency during temperature extremes and pressure changes" },
  { id: "peripheral-neuropathy", name: "Peripheral Neuropathy", category: "Neurological", weatherFactors: ["cold", "temperature"], description: "Nerve damage causing numbness and pain, worsened by cold and temperature shifts" },
  // Skin
  { id: "eczema", name: "Eczema / Atopic Dermatitis", category: "Skin", weatherFactors: ["humidity", "cold", "temperature"], description: "Skin condition with flares in cold, dry weather and when sweating in heat" },
  { id: "psoriasis", name: "Psoriasis", category: "Skin", weatherFactors: ["humidity", "cold", "uv"], description: "Skin plaques that worsen in cold, dry air but may improve with moderate UV" },
  { id: "rosacea", name: "Rosacea", category: "Skin", weatherFactors: ["temperature", "uv", "wind", "cold"], description: "Facial redness and flushing triggered by heat, sun, wind, and cold" },
  { id: "cold-urticaria", name: "Cold Urticaria", category: "Skin", weatherFactors: ["cold", "wind"], description: "Hives and swelling triggered by cold temperatures and cold wind" },
  { id: "lupus", name: "Lupus (SLE)", category: "Skin", weatherFactors: ["uv", "temperature"], description: "Autoimmune condition with UV-triggered rashes and heat-related flares" },
  { id: "chilblains", name: "Chilblains", category: "Skin", weatherFactors: ["cold", "humidity"], description: "Painful swellings on fingers and toes caused by cold, damp conditions" },
  // Autonomic / Systemic
  { id: "pots", name: "POTS", category: "Autonomic", weatherFactors: ["temperature", "humidity", "pressure"], description: "Rapid heart rate on standing, worsened by heat, humidity, and pressure drops" },
  { id: "chronic-fatigue", name: "Chronic Fatigue Syndrome (ME/CFS)", category: "Autonomic", weatherFactors: ["temperature", "humidity", "pressure"], description: "Severe fatigue and post-exertion crash worsened by heat and weather changes" },
  { id: "mast-cell-activation", name: "Mast Cell Activation Syndrome", category: "Autonomic", weatherFactors: ["temperature", "cold"], description: "Immune overreaction causing flushing and hives from temperature swings" },
  // Metabolic / Other
  { id: "diabetes", name: "Diabetes", category: "Metabolic", weatherFactors: ["temperature", "humidity"], description: "Blood sugar management affected by heat (insulin absorption) and dehydration risk" },
  { id: "sickle-cell", name: "Sickle Cell Disease", category: "Metabolic", weatherFactors: ["cold", "temperature", "wind"], description: "Pain crises triggered by cold, dehydration, and temperature changes" },
  { id: "interstitial-cystitis", name: "Interstitial Cystitis", category: "Other", weatherFactors: ["cold", "pressure"], description: "Bladder pain condition with flares in cold weather and pressure changes" },
  { id: "endometriosis", name: "Endometriosis", category: "Other", weatherFactors: ["cold", "pressure"], description: "Pelvic pain condition with weather-sensitive pain intensification" },
  // Mental Health
  { id: "anxiety", name: "Anxiety Disorder", category: "Mental Health", weatherFactors: ["temperature", "humidity", "pressure"], description: "Anxiety and panic attacks increased by heat, humidity, and pressure changes" },
  { id: "depression", name: "Depression", category: "Mental Health", weatherFactors: ["daylight", "temperature"], description: "Mood disorder affected by prolonged heat waves and reduced sunlight" },
  // Catch-all
  { id: "general", name: "General / Other", category: "General", weatherFactors: ["temperature", "pressure", "humidity", "wind", "uv", "pollen", "air-quality"], description: "Track any weather-related symptoms without a specific diagnosis" },
  { id: "custom", name: "Custom Condition", category: "Custom", weatherFactors: ["temperature", "pressure", "humidity", "wind", "uv", "pollen", "air-quality"], description: "A condition you've added yourself" },
];
