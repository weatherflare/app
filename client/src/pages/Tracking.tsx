import { useEffect, useState, useCallback, useRef } from "react";
import { useTrackingWorkflow } from "@/contexts/TrackingWorkflowContext";
import { MoodTracker } from "@/components/MoodTracker";
import { BodyMap, type BodyMapSelection } from "@/components/BodyMap";
import { SymptomChecklist, type SymptomChecklistEntry } from "@/components/SymptomChecklist";
import { MedicationTracker, type MedicationEntry } from "@/components/MedicationTracker";
import { Card, CardContent } from "@/components/ui/card";
import { MapPin, Check } from "lucide-react";
import { useLocation as useLocationContext } from "@/contexts/LocationContext";
import { WeatherService } from "@/lib/weatherService";
import { LocalStorageManager } from "@/lib/localStorage";
import type { WeatherData, AirQualityData, Location, SimpleSymptomEntry } from "@shared/schema";
import { nanoid } from "nanoid";
import { format } from "date-fns";

export function Tracking() {
  const workflow = useTrackingWorkflow();
  const locationContext = useLocationContext();
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [airQualityData, setAirQualityData] = useState<AirQualityData | null>(null);
  const [bodyMapSelections, setBodyMapSelections] = useState<BodyMapSelection[]>([]);
  const [symptomSelections, setSymptomSelections] = useState<SymptomChecklistEntry[]>([]);
  const [medicationEntries, setMedicationEntries] = useState<MedicationEntry[]>([]);
  const [showSaved, setShowSaved] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const showSavedTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialMount = useRef(true);

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      if (showSavedTimeoutRef.current) clearTimeout(showSavedTimeoutRef.current);
    };
  }, []);

  // Load existing entry's last updated time on mount
  useEffect(() => {
    const today = format(new Date(), "yyyy-MM-dd");
    const existingEntries = LocalStorageManager.getSimpleSymptomEntries();
    const todayEntry = existingEntries.find(e => e.calendarDate === today);
    if (todayEntry) {
      // Use updatedAt if available, otherwise fall back to createdAt
      const lastSaveTime = todayEntry.updatedAt || todayEntry.createdAt;
      if (lastSaveTime) {
        setLastUpdated(new Date(lastSaveTime));
      }
    }
  }, []);

  // Auto-detect location and fetch weather on mount (only when not editing)
  useEffect(() => {
    if (workflow.state.locationId || workflow.isEditing) {
      return;
    }
    
    const savedLocation = localStorage.getItem('weatherflare_detectedLocation');
    if (savedLocation) {
      const location = JSON.parse(savedLocation);
      workflow.setLocation(location.id);
    }
  }, [workflow.state.locationId, workflow.isEditing]);

  // Fetch weather data based on current location
  useEffect(() => {
    const fetchWeather = async () => {
      if (!locationContext.currentLocation) return;
      
      try {
        const location: Location = {
          id: 'current',
          name: locationContext.currentLocation.locationName || 'Current Location',
          latitude: locationContext.currentLocation.latitude,
          longitude: locationContext.currentLocation.longitude,
          isPreset: false,
        };
        
        const weather = await WeatherService.fetchWeatherData(location);
        const airQuality = await WeatherService.fetchAirQualityData(location);
        
        setWeatherData(weather);
        setAirQualityData(airQuality);
      } catch (error) {
        console.error('Failed to fetch weather:', error);
      }
    };
    
    fetchWeather();
  }, [locationContext.currentLocation]);

  const handleBodyMapChange = useCallback((selections: BodyMapSelection[]) => {
    setBodyMapSelections(selections);
  }, []);

  const handleSymptomChange = useCallback((selections: SymptomChecklistEntry[]) => {
    setSymptomSelections(selections);
  }, []);

  const handleMedicationChange = useCallback((medications: MedicationEntry[]) => {
    setMedicationEntries(medications);
  }, []);

  // Auto-save function - saves immediately when mood or body selections change
  const performAutoSave = useCallback(() => {
    const profile = LocalStorageManager.getUserProfile();
    const userId = profile?.id || "default-user";
    const today = format(new Date(), "yyyy-MM-dd");
    
    // Find existing entry for today
    const existingEntries = LocalStorageManager.getSimpleSymptomEntries();
    const existingTodayEntry = existingEntries.find(e => e.calendarDate === today);

    // Build bodyParts array in the correct format
    const bodyParts = bodyMapSelections.map(sel => ({
      part: sel.areaId,
      type: "pain" as const,
      severity: sel.severity as "good" | "bearable" | "tricky",
    }));

    // Build conditionSymptoms array from body map + checklist
    const bodyConditionSymptoms = bodyMapSelections.flatMap(sel => {
      const symptomIds = sel.symptomIds && sel.symptomIds.length > 0 ? sel.symptomIds : [sel.symptomId];
      return symptomIds.map(symptomId => ({
        symptomId,
        severity: sel.severity as "good" | "bearable" | "tricky",
        locations: [sel.areaId],
      }));
    });
    // Add checklist symptoms (non-body)
    const checklistSymptoms = symptomSelections.map(sel => ({
      symptomId: sel.symptomId,
      severity: sel.severity as "good" | "bearable" | "tricky",
      locations: [] as string[],
    }));
    const conditionSymptoms = [...bodyConditionSymptoms, ...checklistSymptoms];

    // Create or update the entry with location data
    // Always save all fields (even if empty to allow clearing)
    const now = new Date().toISOString();
    const newEntry: SimpleSymptomEntry = {
      id: existingTodayEntry?.id || nanoid(),
      userId,
      calendarDate: today,
      mood: workflow.state.mood || existingTodayEntry?.mood,
      bodyParts: bodyParts,
      conditionSymptoms: conditionSymptoms,
      notes: workflow.state.notes !== undefined ? workflow.state.notes : existingTodayEntry?.notes,
      createdAt: existingTodayEntry?.createdAt || now,
      updatedAt: now,
      locationName: locationContext.currentLocation?.locationName || existingTodayEntry?.locationName,
      latitude: locationContext.currentLocation?.latitude || existingTodayEntry?.latitude,
      longitude: locationContext.currentLocation?.longitude || existingTodayEntry?.longitude,
    };

    // Save to localStorage
    LocalStorageManager.saveSimpleSymptomEntry(newEntry);

    // Update last saved time
    setLastUpdated(new Date());

    // Show brief saved indicator with proper cleanup
    if (showSavedTimeoutRef.current) {
      clearTimeout(showSavedTimeoutRef.current);
    }
    setShowSaved(true);
    showSavedTimeoutRef.current = setTimeout(() => setShowSaved(false), 1500);
  }, [bodyMapSelections, symptomSelections, medicationEntries, workflow.state.notes, workflow.state.mood, locationContext.currentLocation]);

  // Unified auto-save effect - saves on any tracked change
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    // Debounce based on what changed
    const debounceMs = 500;

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      performAutoSave();
    }, debounceMs);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [workflow.state.mood, bodyMapSelections, symptomSelections, medicationEntries, performAutoSave]);

  // Separate notes auto-save with longer debounce for typing
  const notesRef = useRef(workflow.state.notes);
  useEffect(() => {
    // Skip if notes haven't actually changed
    if (notesRef.current === workflow.state.notes) return;
    notesRef.current = workflow.state.notes;
    
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    
    saveTimeoutRef.current = setTimeout(() => {
      performAutoSave();
    }, 1000);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [workflow.state.notes, performAutoSave]);

  return (
    <div className="min-h-screen bg-[#1d6a8d] pb-20 px-4">
      <div className="container mx-auto py-8 max-w-2xl">
        {/* Header */}
        <div className="text-center mb-6">
          <h1 className="text-4xl font-bold text-white mb-2">How do you feel now?</h1>
          
          {locationContext.currentLocation && (
            <div className="flex items-center justify-center gap-2 text-white/90 mt-2">
              <MapPin className="w-4 h-4" />
              <span className="text-sm font-bold">
                {locationContext.currentLocation.locationName || 
                 `${locationContext.currentLocation.latitude.toFixed(2)}, ${locationContext.currentLocation.longitude.toFixed(2)}`}
              </span>
            </div>
          )}
          
          {/* Last updated timestamp */}
          {lastUpdated && (
            <p className="text-white/60 text-sm mt-2" data-testid="text-last-updated">
              Last updated: {format(lastUpdated, "h:mm a")}
            </p>
          )}
        </div>

        <div className="space-y-6">
          {/* Mood Section */}
          <div>
            <MoodTracker
              onMoodSelected={workflow.setMood}
              initialMood={workflow.state.mood || undefined}
            />
          </div>

          {/* Body Map Section */}
          <div className="-mx-4 sm:mx-0">
            <div className="px-4 sm:px-0">
              <h2 className="text-2xl font-bold mb-2 text-white">Body check</h2>
              <p className="text-white/80 mb-4">All areas start green (good). Tap to change.</p>
            </div>
            
            <Card className="bg-white border-2 border-[#42b59e] sm:rounded-xl rounded-none">
              <CardContent className="p-2 sm:p-6">
                <BodyMap 
                  onSelectionsChange={handleBodyMapChange}
                />
              </CardContent>
            </Card>
          </div>

          {/* Symptom Checklist Section — non-body symptoms */}
          <div>
            <SymptomChecklist onSelectionsChange={handleSymptomChange} />
          </div>

          {/* Medication Tracking Section */}
          <div>
            <MedicationTracker onMedicationsChange={handleMedicationChange} />
          </div>

          {/* Notes Section */}
          <div>
            <h2 className="text-2xl font-bold mb-2 text-white">Notes</h2>
            <p className="text-white/80 mb-3 text-sm">
              What helped? Any triggers noticed?
            </p>
            <label htmlFor="tracking-notes" className="sr-only">Notes about your symptoms</label>
            <textarea
              id="tracking-notes"
              data-testid="textarea-notes"
              className="w-full min-h-[100px] p-4 border-2 border-white/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-white bg-white/95 text-gray-900 text-base font-medium"
              placeholder="e.g., Heat pack helped, rain made it worse..."
              value={workflow.state.notes}
              onChange={(e) => workflow.setNotes(e.target.value)}
            />
          </div>

          {/* Auto-save indicator */}
          {showSaved && (
            <div className="fixed bottom-24 left-1/2 transform -translate-x-1/2 z-50">
              <div className="flex items-center gap-2 bg-[#41b59e] text-white px-4 py-2 rounded-full shadow-lg">
                <Check className="w-5 h-5" />
                <span className="font-bold">Saved</span>
              </div>
            </div>
          )}

          {workflow.isLoading && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
              <div className="bg-white/95 p-6 rounded-lg shadow-xl">
                <p className="text-xl font-bold">Loading weather data...</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
