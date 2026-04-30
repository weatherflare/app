import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import type { MoodLevel, SymptomTrackingEntry, SleepEntry, WeatherData, AirQualityData } from "@shared/schema";
import { LocalStorageManager } from "@/lib/localStorage";
import { WeatherService } from "@/lib/weatherService";
import { format, parseISO } from "date-fns";

interface TrackingWorkflowState {
  currentStep: number;
  mood: MoodLevel | null;
  locationId: string | null;
  dateTime: string;
  calendarDate: string;
  symptoms: SymptomTrackingEntry["symptoms"];
  medications: SymptomTrackingEntry["medications"];
  notes: string;
  weatherData: WeatherData | null;
  airQualityData: AirQualityData | null;
  editingEntryId: string | null;
  sleepBedtime: string | null;
  sleepWaketime: string | null;
  sleepQuality: number;
  sleepNotes: string;
  sleepEntryId: string | null;
  nightWakeUps: string[];
  wokeUpDuringNight: boolean;
}

interface TrackingWorkflowContextType {
  state: TrackingWorkflowState;
  getDate: () => Date;
  getDateString: () => string;
  getTimeString: () => string;
  setMood: (mood: MoodLevel) => void;
  setLocation: (locationId: string) => Promise<void>;
  setDateTime: (date: Date, time: string) => void;
  setSymptoms: (symptoms: SymptomTrackingEntry["symptoms"]) => void;
  addSymptom: (symptom: SymptomTrackingEntry["symptoms"][0]) => void;
  removeSymptom: (index: number) => void;
  updateSymptom: (index: number, symptom: Partial<SymptomTrackingEntry["symptoms"][0]>) => void;
  setMedications: (medications: SymptomTrackingEntry["medications"]) => void;
  setNotes: (notes: string) => void;
  setSleepBedtime: (bedtime: string | null) => void;
  setSleepWaketime: (waketime: string | null) => void;
  setSleepQuality: (quality: number) => void;
  setSleepNotes: (notes: string) => void;
  setWokeUpDuringNight: (woke: boolean) => void;
  addNightWakeUp: (time: string) => void;
  removeNightWakeUp: (index: number) => void;
  nextStep: () => void;
  previousStep: () => void;
  goToStep: (step: number) => void;
  saveEntry: () => void;
  saveSleepEntry: () => Promise<void>;
  resetWorkflow: () => void;
  loadEntry: (entryId: string) => void;
  isLoading: boolean;
  isEditing: boolean;
}

const TrackingWorkflowContext = createContext<TrackingWorkflowContextType | undefined>(undefined);

export function TrackingWorkflowProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(false);
  const [state, setState] = useState<TrackingWorkflowState>(() => {
    const now = new Date();
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const defaultBedtime = new Date(yesterday);
    defaultBedtime.setHours(23, 0, 0, 0);
    const defaultWaketime = new Date(now);
    defaultWaketime.setHours(7, 0, 0, 0);
    
    return {
      currentStep: 0,
      mood: null,
      locationId: null,
      dateTime: now.toISOString(),
      calendarDate: format(now, "yyyy-MM-dd"),
      symptoms: [],
      medications: [],
      notes: "",
      weatherData: null,
      airQualityData: null,
      editingEntryId: null,
      sleepBedtime: defaultBedtime.toISOString(),
      sleepWaketime: defaultWaketime.toISOString(),
      sleepQuality: 3,
      sleepNotes: "",
      sleepEntryId: null,
      nightWakeUps: [],
      wokeUpDuringNight: false,
    };
  });

  // Check for editing entry on mount
  useEffect(() => {
    const editingId = localStorage.getItem("weatherflare_editingEntryId");
    if (editingId) {
      loadEntry(editingId);
      localStorage.removeItem("weatherflare_editingEntryId");
    }
  }, []);

  const getDate = () => parseISO(state.dateTime);
  const getDateString = () => format(parseISO(state.dateTime), "yyyy-MM-dd");
  const getTimeString = () => format(parseISO(state.dateTime), "HH:mm");

  const setMood = (mood: MoodLevel) => {
    setState((prev) => ({ ...prev, mood }));
  };

  const setLocation = async (locationId: string) => {
    setState((prev) => ({ ...prev, locationId }));
    
    const locations = [...(await import("@shared/schema")).DEFAULT_LOCATIONS, ...LocalStorageManager.getCustomLocations()];
    const location = locations.find((l) => l.id === locationId);
    
    if (location) {
      setIsLoading(true);
      try {
        const targetDate = parseISO(state.dateTime);
        const [weatherData, airQualityData] = await Promise.all([
          WeatherService.fetchWeatherData(location, targetDate, state.calendarDate),
          WeatherService.fetchAirQualityData(location, targetDate, state.calendarDate),
        ]);
        setState((prev) => ({ ...prev, weatherData, airQualityData }));
      } catch (error) {
        console.error("Failed to fetch weather data:", error);
      } finally {
        setIsLoading(false);
      }
    }
  };

  const setDateTime = async (date: Date, time: string) => {
    // Combine date and time into ISO datetime
    const [hours, minutes] = time.split(':').map(Number);
    const combined = new Date(date);
    combined.setHours(hours, minutes, 0, 0);
    const newDateTime = combined.toISOString();
    const calendarDate = format(date, "yyyy-MM-dd");
    
    setState((prev) => ({ ...prev, dateTime: newDateTime, calendarDate }));
    
    // If location is already set, refetch weather data for the new date
    if (state.locationId) {
      const locations = [...(await import("@shared/schema")).DEFAULT_LOCATIONS, ...LocalStorageManager.getCustomLocations()];
      const location = locations.find((l) => l.id === state.locationId);
      
      if (location) {
        setIsLoading(true);
        try {
          const [weatherData, airQualityData] = await Promise.all([
            WeatherService.fetchWeatherData(location, combined, calendarDate),
            WeatherService.fetchAirQualityData(location, combined, calendarDate),
          ]);
          setState((prev) => ({ ...prev, weatherData, airQualityData }));
        } catch (error) {
          console.error("Failed to fetch weather data for new date:", error);
        } finally {
          setIsLoading(false);
        }
      }
    }
  };

  const setSymptoms = (symptoms: SymptomTrackingEntry["symptoms"]) => {
    setState((prev) => ({ ...prev, symptoms }));
  };

  const addSymptom = (symptom: SymptomTrackingEntry["symptoms"][0]) => {
    setState((prev) => ({ ...prev, symptoms: [...prev.symptoms, symptom] }));
  };

  const removeSymptom = (index: number) => {
    setState((prev) => ({
      ...prev,
      symptoms: prev.symptoms.filter((_, i) => i !== index),
    }));
  };

  const updateSymptom = (index: number, symptom: Partial<SymptomTrackingEntry["symptoms"][0]>) => {
    setState((prev) => ({
      ...prev,
      symptoms: prev.symptoms.map((s, i) => (i === index ? { ...s, ...symptom } : s)),
    }));
  };

  const setMedications = (medications: SymptomTrackingEntry["medications"]) => {
    setState((prev) => ({ ...prev, medications }));
  };

  const setNotes = (notes: string) => {
    setState((prev) => ({ ...prev, notes }));
  };

  const setSleepBedtime = (bedtime: string | null) => {
    setState((prev) => ({ ...prev, sleepBedtime: bedtime }));
  };

  const setSleepWaketime = (waketime: string | null) => {
    setState((prev) => ({ ...prev, sleepWaketime: waketime }));
  };

  const setSleepQuality = (quality: number) => {
    setState((prev) => ({ ...prev, sleepQuality: quality }));
  };

  const setSleepNotes = (notes: string) => {
    setState((prev) => ({ ...prev, sleepNotes: notes }));
  };

  const setWokeUpDuringNight = (woke: boolean) => {
    setState((prev) => ({ ...prev, wokeUpDuringNight: woke, nightWakeUps: woke ? prev.nightWakeUps : [] }));
  };

  const addNightWakeUp = (time: string) => {
    setState((prev) => ({ ...prev, nightWakeUps: [...prev.nightWakeUps, time] }));
  };

  const removeNightWakeUp = (index: number) => {
    setState((prev) => ({
      ...prev,
      nightWakeUps: prev.nightWakeUps.filter((_, i) => i !== index),
    }));
  };

  const nextStep = () => {
    setState((prev) => ({ ...prev, currentStep: prev.currentStep + 1 }));
  };

  const previousStep = () => {
    setState((prev) => ({ ...prev, currentStep: Math.max(0, prev.currentStep - 1) }));
  };

  const goToStep = (step: number) => {
    setState((prev) => ({ ...prev, currentStep: step }));
  };

  const loadEntry = (entryId: string) => {
    const entries = LocalStorageManager.getTrackingEntries();
    const entry = entries.find((e) => e.id === entryId);
    
    if (entry) {
      const entryDate = parseISO(entry.date);
      const calendarDate = entry.calendarDate || format(entryDate, "yyyy-MM-dd");
      
      // Load sleep entry if exists
      const sleepEntry = entry.sleepEntryId 
        ? LocalStorageManager.getSleepEntries().find((s) => s.id === entry.sleepEntryId)
        : LocalStorageManager.getSleepEntryByDate(calendarDate);
      
      const yesterday = new Date(entryDate);
      yesterday.setDate(yesterday.getDate() - 1);
      const defaultBedtime = new Date(yesterday);
      defaultBedtime.setHours(23, 0, 0, 0);
      const defaultWaketime = new Date(entryDate);
      defaultWaketime.setHours(7, 0, 0, 0);
      
      setState({
        currentStep: 0,
        mood: entry.mood,
        locationId: entry.locationId,
        dateTime: entry.date,
        calendarDate,
        symptoms: entry.symptoms,
        medications: entry.medications || [],
        notes: entry.notes || "",
        weatherData: entry.weatherData || null,
        airQualityData: entry.airQualityData || null,
        nightWakeUps: [],
        wokeUpDuringNight: false,
        editingEntryId: entryId,
        sleepBedtime: sleepEntry?.bedtime || defaultBedtime.toISOString(),
        sleepWaketime: sleepEntry?.waketime || defaultWaketime.toISOString(),
        sleepQuality: sleepEntry?.sleepQuality || 3,
        sleepNotes: sleepEntry?.notes || "",
        sleepEntryId: sleepEntry?.id || null,
      });
    }
  };

  const saveSleepEntry = async () => {
    const profile = LocalStorageManager.getUserProfile();
    if (!profile) {
      console.error("Cannot save sleep entry: no user profile");
      return;
    }

    if (!state.sleepBedtime || !state.sleepWaketime) {
      console.error("Cannot save sleep entry: missing bedtime or waketime");
      return;
    }

    try {
      const bedtime = new Date(state.sleepBedtime);
      const waketime = new Date(state.sleepWaketime);
      
      if (waketime <= bedtime) {
        throw new Error("Invalid sleep times: wake time must be after bedtime");
      }

      const profile = LocalStorageManager.getUserProfile();
      if (!profile?.location) {
        throw new Error("No location set in profile");
      }
      
      const locations = [...(await import("@shared/schema")).DEFAULT_LOCATIONS, ...LocalStorageManager.getCustomLocations()];
      const location = locations.find((l) => l.id === profile.location);
      
      let weatherSummary;
      if (location) {
        weatherSummary = await WeatherService.fetchWeatherRange(
          location,
          bedtime,
          waketime
        );
      }

      const sleepEntry: SleepEntry = {
        id: state.sleepEntryId || `sleep-${Date.now()}`,
        userId: profile.id,
        calendarDate: state.calendarDate,
        bedtime: state.sleepBedtime,
        waketime: state.sleepWaketime,
        sleepQuality: state.sleepQuality,
        notes: state.sleepNotes || undefined,
        wokeUpDuringNight: state.wokeUpDuringNight,
        nightWakeUps: state.wokeUpDuringNight ? state.nightWakeUps : undefined,
        weatherSummary,
        createdAt: new Date().toISOString(),
      };

      if (state.sleepEntryId) {
        LocalStorageManager.updateSleepEntry(state.sleepEntryId, sleepEntry);
      } else {
        LocalStorageManager.addSleepEntry(sleepEntry);
      }
      
      setState((prev) => ({ ...prev, sleepEntryId: sleepEntry.id }));
    } catch (error) {
      console.error("Failed to save sleep entry:", error);
      throw error;
    }
  };

  const saveEntry = async () => {
    const profile = LocalStorageManager.getUserProfile();
    if (!profile || !state.mood || !state.locationId) {
      console.error("Cannot save entry: missing required data");
      return;
    }

    // Save sleep entry if bedtime and waketime are set
    let sleepEntryId: string | undefined;
    if (state.sleepBedtime && state.sleepWaketime) {
      try {
        // Validate that waketime is after bedtime
        const bedtime = new Date(state.sleepBedtime);
        const waketime = new Date(state.sleepWaketime);
        
        if (waketime <= bedtime) {
          console.error("Invalid sleep times: wake time must be after bedtime");
          return;
        }
        
        const locations = [...(await import("@shared/schema")).DEFAULT_LOCATIONS, ...LocalStorageManager.getCustomLocations()];
        const location = locations.find((l) => l.id === state.locationId);
        
        let weatherSummary;
        if (location) {
          weatherSummary = await WeatherService.fetchWeatherRange(
            location,
            bedtime,
            waketime
          );
        }

        const sleepEntry: SleepEntry = {
          id: state.sleepEntryId || `sleep-${Date.now()}`,
          userId: profile.id,
          calendarDate: state.calendarDate,
          bedtime: state.sleepBedtime,
          waketime: state.sleepWaketime,
          sleepQuality: state.sleepQuality,
          notes: state.sleepNotes || undefined,
          wokeUpDuringNight: state.wokeUpDuringNight,
          nightWakeUps: state.wokeUpDuringNight ? state.nightWakeUps : undefined,
          weatherSummary,
          createdAt: new Date().toISOString(),
        };

        if (state.sleepEntryId) {
          LocalStorageManager.updateSleepEntry(state.sleepEntryId, sleepEntry);
        } else {
          LocalStorageManager.addSleepEntry(sleepEntry);
        }
        sleepEntryId = sleepEntry.id;
      } catch (error) {
        console.error("Failed to save sleep entry:", error);
      }
    }

    if (state.editingEntryId) {
      // Update existing entry
      const entry: SymptomTrackingEntry = {
        id: state.editingEntryId,
        userId: profile.id,
        date: state.dateTime,
        calendarDate: state.calendarDate,
        mood: state.mood,
        locationId: state.locationId,
        symptoms: state.symptoms,
        medications: state.medications,
        notes: state.notes,
        weatherData: state.weatherData || undefined,
        airQualityData: state.airQualityData || undefined,
        sleepEntryId,
        createdAt: new Date().toISOString(),
      };
      LocalStorageManager.updateTrackingEntry(state.editingEntryId, entry);
    } else {
      // Create new entry
      const entry: SymptomTrackingEntry = {
        id: `entry-${Date.now()}`,
        userId: profile.id,
        date: state.dateTime,
        calendarDate: state.calendarDate,
        mood: state.mood,
        locationId: state.locationId,
        symptoms: state.symptoms,
        medications: state.medications,
        notes: state.notes,
        weatherData: state.weatherData || undefined,
        airQualityData: state.airQualityData || undefined,
        sleepEntryId,
        createdAt: new Date().toISOString(),
      };
      LocalStorageManager.addTrackingEntry(entry);
    }
  };

  const resetWorkflow = () => {
    const now = new Date();
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const defaultBedtime = new Date(yesterday);
    defaultBedtime.setHours(23, 0, 0, 0);
    const defaultWaketime = new Date(now);
    defaultWaketime.setHours(7, 0, 0, 0);
    
    setState({
      currentStep: 0,
      mood: null,
      locationId: null,
      dateTime: now.toISOString(),
      calendarDate: format(now, "yyyy-MM-dd"),
      symptoms: [],
      medications: [],
      notes: "",
      weatherData: null,
      airQualityData: null,
      editingEntryId: null,
      sleepBedtime: defaultBedtime.toISOString(),
      sleepWaketime: defaultWaketime.toISOString(),
      sleepQuality: 3,
      sleepNotes: "",
      sleepEntryId: null,
      nightWakeUps: [],
      wokeUpDuringNight: false,
    });
  };

  return (
    <TrackingWorkflowContext.Provider
      value={{
        state,
        getDate,
        getDateString,
        getTimeString,
        setMood,
        setLocation,
        setDateTime,
        setSymptoms,
        addSymptom,
        removeSymptom,
        updateSymptom,
        setMedications,
        setNotes,
        setSleepBedtime,
        setSleepWaketime,
        setSleepQuality,
        setSleepNotes,
        setWokeUpDuringNight,
        addNightWakeUp,
        removeNightWakeUp,
        nextStep,
        previousStep,
        goToStep,
        saveEntry,
        saveSleepEntry,
        resetWorkflow,
        loadEntry,
        isLoading,
        isEditing: state.editingEntryId !== null,
      }}
    >
      {children}
    </TrackingWorkflowContext.Provider>
  );
}

export function useTrackingWorkflow() {
  const context = useContext(TrackingWorkflowContext);
  if (!context) {
    throw new Error("useTrackingWorkflow must be used within TrackingWorkflowProvider");
  }
  return context;
}
