import type {
  UserProfile,
  Location,
  UserCondition,
  UserMedication,
  SymptomTrackingEntry,
  SleepEntry,
  DailySummary,
  AnalyticsData,
  SimpleSymptomEntry,
  LocationHistoryEntry,
} from "@shared/schema";

const STORAGE_KEYS = {
  USER_PROFILE: "weatherflare_user_profile",
  USER_CONDITIONS: "weatherflare_user_conditions",
  USER_MEDICATIONS: "weatherflare_user_medications",
  TRACKING_ENTRIES: "weatherflare_tracking_entries",
  SLEEP_ENTRIES: "weatherflare_sleep_entries",
  DAILY_SUMMARIES: "weatherflare_daily_summaries",
  CUSTOM_LOCATIONS: "weatherflare_custom_locations",
  PREFERENCES: "weatherflare_preferences",
  ONBOARDING_COMPLETE: "weatherflare_onboarding_complete",
  SIMPLE_SYMPTOM_ENTRIES: "weatherflare_simple_symptom_entries",
  LOCATION_HISTORY: "weatherflare_location_history",
} as const;

export class LocalStorageManager {
  static getUserProfile(): UserProfile | null {
    const data = localStorage.getItem(STORAGE_KEYS.USER_PROFILE);
    return data ? JSON.parse(data) : null;
  }

  static setUserProfile(profile: UserProfile): void {
    localStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(profile));
  }

  static getUserConditions(): UserCondition[] {
    const data = localStorage.getItem(STORAGE_KEYS.USER_CONDITIONS);
    return data ? JSON.parse(data) : [];
  }

  static setUserConditions(conditions: UserCondition[]): void {
    localStorage.setItem(STORAGE_KEYS.USER_CONDITIONS, JSON.stringify(conditions));
  }

  static addUserCondition(condition: UserCondition): void {
    const conditions = this.getUserConditions();
    conditions.push(condition);
    this.setUserConditions(conditions);
  }

  static updateUserCondition(conditionId: string, updates: Partial<UserCondition>): void {
    const conditions = this.getUserConditions();
    const index = conditions.findIndex((c) => c.id === conditionId);
    if (index !== -1) {
      conditions[index] = { ...conditions[index], ...updates };
      this.setUserConditions(conditions);
    }
  }

  static deleteUserCondition(conditionId: string): void {
    const conditions = this.getUserConditions();
    this.setUserConditions(conditions.filter((c) => c.id !== conditionId));
  }

  static getUserMedications(): UserMedication[] {
    const data = localStorage.getItem(STORAGE_KEYS.USER_MEDICATIONS);
    return data ? JSON.parse(data) : [];
  }

  static setUserMedications(medications: UserMedication[]): void {
    localStorage.setItem(STORAGE_KEYS.USER_MEDICATIONS, JSON.stringify(medications));
  }

  static addUserMedication(medication: UserMedication): void {
    const medications = this.getUserMedications();
    medications.push(medication);
    medications.sort((a, b) => a.name.localeCompare(b.name));
    this.setUserMedications(medications);
  }

  static getUserMedication(medicationId: string): UserMedication | null {
    const medications = this.getUserMedications();
    return medications.find((m) => m.id === medicationId) || null;
  }

  static updateUserMedication(medicationId: string, updates: Partial<UserMedication>): void {
    const medications = this.getUserMedications();
    const index = medications.findIndex((m) => m.id === medicationId);
    if (index !== -1) {
      medications[index] = { ...medications[index], ...updates };
      this.setUserMedications(medications);
    }
  }

  static deleteUserMedication(medicationId: string): void {
    const medications = this.getUserMedications();
    this.setUserMedications(medications.filter((m) => m.id !== medicationId));
  }

  static getTrackingEntries(): SymptomTrackingEntry[] {
    const data = localStorage.getItem(STORAGE_KEYS.TRACKING_ENTRIES);
    return data ? JSON.parse(data) : [];
  }

  static setTrackingEntries(entries: SymptomTrackingEntry[]): void {
    localStorage.setItem(STORAGE_KEYS.TRACKING_ENTRIES, JSON.stringify(entries));
  }

  static addTrackingEntry(entry: SymptomTrackingEntry): void {
    const entries = this.getTrackingEntries();
    entries.push(entry);
    entries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    this.setTrackingEntries(entries);
  }

  static getTrackingEntryByDate(date: string): SymptomTrackingEntry | null {
    const entries = this.getTrackingEntries();
    return entries.find((e) => e.date === date) || null;
  }

  static updateTrackingEntry(entryId: string, updates: SymptomTrackingEntry): void {
    const entries = this.getTrackingEntries();
    const index = entries.findIndex((e) => e.id === entryId);
    if (index !== -1) {
      entries[index] = updates;
      this.setTrackingEntries(entries);
    }
  }

  static deleteTrackingEntry(entryId: string): void {
    const entries = this.getTrackingEntries();
    this.setTrackingEntries(entries.filter((e) => e.id !== entryId));
  }

  static getSleepEntries(): SleepEntry[] {
    const data = localStorage.getItem(STORAGE_KEYS.SLEEP_ENTRIES);
    return data ? JSON.parse(data) : [];
  }

  static setSleepEntries(entries: SleepEntry[]): void {
    localStorage.setItem(STORAGE_KEYS.SLEEP_ENTRIES, JSON.stringify(entries));
  }

  static addSleepEntry(entry: SleepEntry): void {
    const entries = this.getSleepEntries();
    entries.push(entry);
    entries.sort((a, b) => new Date(b.calendarDate).getTime() - new Date(a.calendarDate).getTime());
    this.setSleepEntries(entries);
  }

  static getSleepEntryByDate(calendarDate: string): SleepEntry | null {
    const entries = this.getSleepEntries();
    return entries.find((e) => e.calendarDate === calendarDate) || null;
  }

  static updateSleepEntry(entryId: string, updates: SleepEntry): void {
    const entries = this.getSleepEntries();
    const index = entries.findIndex((e) => e.id === entryId);
    if (index !== -1) {
      entries[index] = updates;
      this.setSleepEntries(entries);
    }
  }

  static deleteSleepEntry(entryId: string): void {
    const entries = this.getSleepEntries();
    this.setSleepEntries(entries.filter((e) => e.id !== entryId));
  }

  static getDailySummaries(): DailySummary[] {
    const data = localStorage.getItem(STORAGE_KEYS.DAILY_SUMMARIES);
    return data ? JSON.parse(data) : [];
  }

  static setDailySummaries(summaries: DailySummary[]): void {
    localStorage.setItem(STORAGE_KEYS.DAILY_SUMMARIES, JSON.stringify(summaries));
  }

  static addDailySummary(summary: DailySummary): void {
    const summaries = this.getDailySummaries();
    const existingIndex = summaries.findIndex((s) => s.date === summary.date);
    if (existingIndex !== -1) {
      summaries[existingIndex] = summary;
    } else {
      summaries.push(summary);
    }
    summaries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    this.setDailySummaries(summaries);
  }

  static getCustomLocations(): Location[] {
    const data = localStorage.getItem(STORAGE_KEYS.CUSTOM_LOCATIONS);
    return data ? JSON.parse(data) : [];
  }

  static setCustomLocations(locations: Location[]): void {
    localStorage.setItem(STORAGE_KEYS.CUSTOM_LOCATIONS, JSON.stringify(locations));
  }

  static addCustomLocation(location: Location): void {
    const locations = this.getCustomLocations();
    locations.push(location);
    this.setCustomLocations(locations);
  }

  static deleteCustomLocation(locationId: string): void {
    const locations = this.getCustomLocations();
    this.setCustomLocations(locations.filter((l) => l.id !== locationId));
  }

  static getPreferences(): Record<string, any> {
    const data = localStorage.getItem(STORAGE_KEYS.PREFERENCES);
    return data ? JSON.parse(data) : {
      dailyReminderEnabled: true,
      reminderTime: "20:00",
      noTrackingReminderEnabled: true,
      preferredUnits: "metric",
    };
  }

  static setPreferences(preferences: Record<string, any>): void {
    localStorage.setItem(STORAGE_KEYS.PREFERENCES, JSON.stringify(preferences));
  }

  static updatePreference(key: string, value: any): void {
    const preferences = this.getPreferences();
    preferences[key] = value;
    this.setPreferences(preferences);
  }

  static isOnboardingComplete(): boolean {
    return localStorage.getItem(STORAGE_KEYS.ONBOARDING_COMPLETE) === "true";
  }

  static setOnboardingComplete(complete: boolean): void {
    localStorage.setItem(STORAGE_KEYS.ONBOARDING_COMPLETE, String(complete));
  }

  static exportAllData(): string {
    const data = {
      profile: this.getUserProfile(),
      conditions: this.getUserConditions(),
      medications: this.getUserMedications(),
      sleepEntries: this.getSleepEntries(),
      trackingEntries: this.getTrackingEntries(),
      dailySummaries: this.getDailySummaries(),
      customLocations: this.getCustomLocations(),
      preferences: this.getPreferences(),
      exportedAt: new Date().toISOString(),
    };
    return JSON.stringify(data, null, 2);
  }

  static exportAsCSV(): string {
    const entries = this.getTrackingEntries();
    const headers = [
      "Date",
      "Mood",
      "Location",
      "Symptoms",
      "Severity",
      "Body Areas",
      "Relief Actions",
      "Medications Taken",
      "Notes",
      "Temperature",
      "Humidity",
      "Air Quality (PM2.5)",
    ];

    const rows = entries.map((entry) => {
      const symptoms = entry.symptoms.map((s) => s.symptomId).join("; ");
      const avgSeverity = entry.symptoms.length > 0
        ? (entry.symptoms.reduce((sum, s) => sum + s.severity, 0) / entry.symptoms.length).toFixed(1)
        : "N/A";
      const bodyAreas = entry.symptoms.flatMap((s) => s.bodyAreas).join("; ");
      const reliefActions = entry.symptoms.flatMap((s) => s.reliefActions).join("; ");
      const medications = entry.medications.filter((m) => m.taken).map((m) => m.userMedicationId || m.customName || "").join("; ");

      return [
        entry.date,
        entry.mood,
        entry.locationId,
        symptoms,
        avgSeverity,
        bodyAreas,
        reliefActions,
        medications,
        entry.notes || "",
        entry.weatherData?.temperature?.toString() || "N/A",
        entry.weatherData?.humidity?.toString() || "N/A",
        entry.airQualityData?.pm25?.toString() || "N/A",
      ].map((cell) => `"${cell}"`).join(",");
    });

    return [headers.join(","), ...rows].join("\n");
  }

  // Simple Symptom Entries (body-first tracking)
  static getSimpleSymptomEntries(): SimpleSymptomEntry[] {
    const data = localStorage.getItem(STORAGE_KEYS.SIMPLE_SYMPTOM_ENTRIES);
    return data ? JSON.parse(data) : [];
  }

  static setSimpleSymptomEntries(entries: SimpleSymptomEntry[]): void {
    localStorage.setItem(STORAGE_KEYS.SIMPLE_SYMPTOM_ENTRIES, JSON.stringify(entries));
  }

  static saveSimpleSymptomEntry(entry: SimpleSymptomEntry): void {
    const entries = this.getSimpleSymptomEntries();
    const existing = entries.findIndex(e => e.calendarDate === entry.calendarDate);
    
    if (existing !== -1) {
      entries[existing] = entry;
    } else {
      entries.push(entry);
    }
    
    entries.sort((a, b) => b.calendarDate.localeCompare(a.calendarDate));
    this.setSimpleSymptomEntries(entries);
  }

  static getSimpleSymptomEntry(calendarDate: string): SimpleSymptomEntry | null {
    const entries = this.getSimpleSymptomEntries();
    return entries.find(e => e.calendarDate === calendarDate) || null;
  }

  static deleteSimpleSymptomEntry(calendarDate: string): void {
    const entries = this.getSimpleSymptomEntries();
    this.setSimpleSymptomEntries(entries.filter(e => e.calendarDate !== calendarDate));
  }

  static getLocationHistory(): LocationHistoryEntry[] {
    const data = localStorage.getItem(STORAGE_KEYS.LOCATION_HISTORY);
    return data ? JSON.parse(data) : [];
  }

  static setLocationHistory(entries: LocationHistoryEntry[]): void {
    localStorage.setItem(STORAGE_KEYS.LOCATION_HISTORY, JSON.stringify(entries));
  }

  static addLocationHistoryEntry(entry: LocationHistoryEntry): void {
    const entries = this.getLocationHistory();
    entries.unshift(entry);
    if (entries.length > 100) {
      entries.pop();
    }
    this.setLocationHistory(entries);
  }

  static updateLastLocationEntry(updates: Partial<LocationHistoryEntry>): void {
    const entries = this.getLocationHistory();
    if (entries.length > 0) {
      entries[0] = { ...entries[0], ...updates };
      this.setLocationHistory(entries);
    }
  }

  static getLastLocationEntry(): LocationHistoryEntry | null {
    const entries = this.getLocationHistory();
    return entries.length > 0 ? entries[0] : null;
  }

  static clearAllData(): void {
    Object.values(STORAGE_KEYS).forEach((key) => {
      localStorage.removeItem(key);
    });
  }

  static importData(jsonData: string): boolean {
    try {
      const data = JSON.parse(jsonData);
      if (data.profile) this.setUserProfile(data.profile);
      if (data.conditions) this.setUserConditions(data.conditions);
      if (data.medications) this.setUserMedications(data.medications);
      if (data.sleepEntries) this.setSleepEntries(data.sleepEntries);
      if (data.trackingEntries) this.setTrackingEntries(data.trackingEntries);
      if (data.dailySummaries) this.setDailySummaries(data.dailySummaries);
      if (data.customLocations) this.setCustomLocations(data.customLocations);
      if (data.preferences) this.setPreferences(data.preferences);
      return true;
    } catch (error) {
      console.error("Failed to import data:", error);
      return false;
    }
  }
}
