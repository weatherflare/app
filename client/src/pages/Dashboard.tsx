import { useState, useEffect, useRef, useMemo } from "react";
import { LocalStorageManager } from "@/lib/localStorage";
import type { SimpleSymptomEntry, MedicalCondition } from "@shared/schema";
import { DEFAULT_SYMPTOMS } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, Download, Calendar, ChevronLeft, ChevronRight, MapPin, X, Sun, CloudRain, AlertTriangle, Loader2, FileQuestion, Flame, Thermometer, Lightbulb, Home, Trees } from "lucide-react";
import { KpiSnapshotCard } from "@/components/KpiSnapshotCard";
import { calculateTrickyDaysKpi, calculateSuccessStreakKpi, calculateIdealWeather, calculateWhatHelped, calculateLocationEnvironmentKpi } from "@/lib/kpiAnalytics";
import { Button } from "@/components/ui/button";
import { format, parse, subDays, subMonths, isSameDay, startOfMonth, endOfMonth, eachDayOfInterval, isAfter, addMonths, startOfWeek, endOfWeek, isWithinInterval, startOfDay, endOfDay } from "date-fns";
import { useLocation as useLocationContext } from "@/contexts/LocationContext";
import { WeatherService } from "@/lib/weatherService";
import { SymptomPredictor, BODY_LOCATION_LABELS } from "@/lib/symptomPredictor";
import { HistoricalWeatherService } from "@/lib/historicalWeatherService";
import type { DailyWeatherData } from "@/lib/historicalWeatherService";
import { SeverityShape, getShapeForSeverity, SeverityShapeLegend, type SeverityLevel } from "@/components/SeverityShape";
import { useToast } from "@/hooks/use-toast";

type TimePeriod = "today" | "week" | "7d" | "14d" | "30d" | "3m" | "6m" | "12m";

interface ForecastPrediction {
  date: string;
  severity: SeverityLevel;
  affectedLocations: string[];
  symptoms: Array<{ symptomId: string; name: string; severity: SeverityLevel }>;
  weather: DailyWeatherData;
}

export function Dashboard() {
  const [entries, setEntries] = useState<SimpleSymptomEntry[]>([]);
  const [timePeriod, setTimePeriod] = useState<TimePeriod>("today");
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [forecasts, setForecasts] = useState<ForecastPrediction[]>([]);
  const [isLoadingForecast, setIsLoadingForecast] = useState(false);
  const [isGeneratingHistory, setIsGeneratingHistory] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [generationStep, setGenerationStep] = useState("");
  const generationAttemptedRef = useRef<Set<TimePeriod>>(new Set());
  const { currentLocation } = useLocationContext();
  const { toast } = useToast();

  // Get user conditions
  const userConditions = LocalStorageManager.getUserConditions();
  const conditionTypes: MedicalCondition[] = userConditions.map(uc => uc.condition);
  const activeConditions = conditionTypes.length > 0 ? conditionTypes : ["general" as MedicalCondition];

  // Convert time period to days for KPI calculations
  const getKpiPeriodDays = (): number => {
    switch (timePeriod) {
      case "today": return 1;
      case "week": return 7;
      case "7d": return 7;
      case "14d": return 14;
      case "30d": return 30;
      case "3m": return 90;
      case "6m": return 180;
      case "12m": return 365;
      default: return 30;
    }
  };

  // Calculate KPIs when period changes
  const kpiPeriodDays = getKpiPeriodDays();
  const trickyDaysKpi = useMemo(() => calculateTrickyDaysKpi(kpiPeriodDays), [entries, kpiPeriodDays]);
  const successStreakKpi = useMemo(() => calculateSuccessStreakKpi(kpiPeriodDays), [entries, kpiPeriodDays]);
  const idealWeatherKpi = useMemo(() => calculateIdealWeather(kpiPeriodDays), [entries, kpiPeriodDays]);
  const whatHelpedKpi = useMemo(() => calculateWhatHelped(kpiPeriodDays), [entries, kpiPeriodDays]);
  const locationEnvKpi = useMemo(() => calculateLocationEnvironmentKpi(kpiPeriodDays, entries), [entries, kpiPeriodDays]);

  useEffect(() => {
    const allEntries = LocalStorageManager.getSimpleSymptomEntries();
    setEntries(allEntries);
  }, []);

  // Refresh entries when page becomes visible (e.g., navigating back from Track)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const allEntries = LocalStorageManager.getSimpleSymptomEntries();
        setEntries(allEntries);
      }
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  // Fetch forecast when location is available
  useEffect(() => {
    if (currentLocation && (timePeriod === "today" || timePeriod === "week")) {
      fetchForecastPredictions();
    }
  }, [currentLocation, timePeriod]);

  // Map time period to months for historical data
  const getMonthsForPeriod = (period: TimePeriod): number | null => {
    switch (period) {
      case "30d": return 1;
      case "3m": return 3;
      case "6m": return 6;
      case "12m": return 12;
      default: return null;
    }
  };

  // Auto-generate historical data when switching to a historical tab with insufficient coverage
  // Uses a ref to track attempted generations and prevent infinite loops
  useEffect(() => {
    const months = getMonthsForPeriod(timePeriod);
    if (months === null) return; // Not a historical period (today, week, 7d)
    if (isGeneratingHistory) return; // Already generating
    if (generationAttemptedRef.current.has(timePeriod)) return; // Already attempted for this period
    
    // Calculate cutoff date for this period
    let cutoffDate: Date;
    switch (timePeriod) {
      case "30d": cutoffDate = startOfDay(subDays(new Date(), 29)); break;
      case "3m": cutoffDate = startOfDay(subMonths(new Date(), 3)); break;
      case "6m": cutoffDate = startOfDay(subMonths(new Date(), 6)); break;
      case "12m": cutoffDate = startOfDay(subMonths(new Date(), 12)); break;
      default: return;
    }
    const endDate = endOfDay(new Date());
    
    const periodEntries = entries.filter(entry => {
      const entryDate = parse(entry.calendarDate, "yyyy-MM-dd", new Date());
      return isWithinInterval(entryDate, { start: cutoffDate, end: endDate });
    });
    
    // Check if we need to generate data:
    // 1. No entries at all for this period, OR
    // 2. Earliest entry is more than 7 days after the cutoff (missing historical coverage)
    let needsGeneration = periodEntries.length === 0;
    
    if (!needsGeneration && periodEntries.length > 0) {
      // Find earliest entry in the period
      const sortedDates = periodEntries
        .map(e => parse(e.calendarDate, "yyyy-MM-dd", new Date()))
        .sort((a, b) => a.getTime() - b.getTime());
      const earliestEntry = sortedDates[0];
      
      // If earliest entry is more than 7 days after cutoff, we're missing historical data
      const daysDiff = Math.floor((earliestEntry.getTime() - cutoffDate.getTime()) / (1000 * 60 * 60 * 24));
      needsGeneration = daysDiff > 7;
    }
    
    if (needsGeneration) {
      handleGenerateHistoryWithTracking(months, timePeriod);
    }
  }, [timePeriod, entries, currentLocation]);

  const fetchForecastPredictions = async () => {
    if (!currentLocation) return;

    setIsLoadingForecast(true);
    try {
      const location = {
        id: "current",
        latitude: currentLocation.latitude,
        longitude: currentLocation.longitude,
        name: currentLocation.locationName || "Current Location",
        isPreset: false
      };

      const forecastData = await WeatherService.fetchForecastForPrediction(location);
      
      const predictions: ForecastPrediction[] = forecastData.map(weather => {
        const prediction = SymptomPredictor.generateForecastPrediction(
          weather.date,
          weather,
          activeConditions
        );
        return {
          date: weather.date,
          severity: prediction.severity,
          affectedLocations: prediction.affectedLocations,
          symptoms: prediction.symptoms,
          weather
        };
      });

      setForecasts(predictions);
    } catch (error) {
      console.error("Failed to fetch forecast predictions:", error);
    } finally {
      setIsLoadingForecast(false);
    }
  };

  // Wrapper that tracks generation attempts and handles failures
  const handleGenerateHistoryWithTracking = async (months: number, period: TimePeriod) => {
    try {
      const success = await handleGenerateHistory(months);
      // Only mark as attempted if generation actually started (location was available)
      if (success) {
        generationAttemptedRef.current.add(period);
      }
    } catch (error) {
      // Don't mark as attempted on error - allow retry
      console.error("Generation failed:", error);
    }
  };

  // Generate historical symptom data based on weather
  // Returns true if generation started, false if location was missing
  const handleGenerateHistory = async (months: number): Promise<boolean> => {
    // Try to get location from current GPS, or fall back to saved profile location
    let lat = currentLocation?.latitude;
    let lon = currentLocation?.longitude;
    
    if (!lat || !lon) {
      // Check for saved locations
      const savedLocations = LocalStorageManager.getCustomLocations();
      
      if (savedLocations && savedLocations.length > 0) {
        lat = savedLocations[0].latitude;
        lon = savedLocations[0].longitude;
      }
    }
    
    if (!lat || !lon) {
      toast({
        title: "Location required",
        description: "Please allow location access or save a location in your Profile",
        variant: "destructive",
      });
      return false; // Return false so tracking doesn't mark as attempted
    }

    // Allow "general" condition - it will use default symptom prediction

    setIsGeneratingHistory(true);
    setGenerationProgress(0);
    setGenerationStep("Fetching historical weather data...");

    try {
      const { startDate, endDate } = HistoricalWeatherService.getDateRange(months);
      
      const weatherData = await HistoricalWeatherService.fetchHistoricalWeather(
        lat,
        lon,
        startDate,
        endDate,
        (progress) => {
          setGenerationProgress(progress * 0.4);
        }
      );

      setGenerationStep(`Processing ${weatherData.length} days of weather data...`);
      setGenerationProgress(45);

      await new Promise(resolve => setTimeout(resolve, 300));

      setGenerationStep("Generating symptom predictions based on your conditions...");
      
      const generatedEntries = SymptomPredictor.generateHistoricalEntries(
        weatherData,
        activeConditions,
        (progress) => {
          setGenerationProgress(45 + progress * 0.45);
        }
      );

      setGenerationStep("Saving entries to your history...");
      setGenerationProgress(92);

      // Get existing entries to count updates vs new
      const existingEntries = LocalStorageManager.getSimpleSymptomEntries();
      const existingDates = new Set(existingEntries.map(e => e.calendarDate));

      let newCount = 0;
      let replacedCount = 0;

      // Save all generated entries (saveSimpleSymptomEntry handles upsert automatically)
      generatedEntries.forEach(entry => {
        if (existingDates.has(entry.calendarDate)) {
          replacedCount++;
        } else {
          newCount++;
        }
        LocalStorageManager.saveSimpleSymptomEntry(entry);
      });

      setGenerationProgress(100);
      setGenerationStep("Complete!");

      // Refresh entries from localStorage
      const allEntries = LocalStorageManager.getSimpleSymptomEntries();
      setEntries(allEntries);

      await new Promise(resolve => setTimeout(resolve, 500));

      const totalSaved = newCount + replacedCount;
      toast({
        title: "History generated!",
        description: `Created ${totalSaved} days of predicted symptom history.${replacedCount > 0 ? ` (${replacedCount} updated, ${newCount} new)` : ''}`,
      });

      return true; // Generation successful

    } catch (error) {
      console.error("Error generating history:", error);
      toast({
        title: "Generation failed",
        description: "Could not fetch historical weather data. Please try again.",
        variant: "destructive",
      });
      throw error; // Re-throw so tracking wrapper knows it failed
    } finally {
      setIsGeneratingHistory(false);
      setGenerationProgress(0);
      setGenerationStep("");
    }
  };

  const getCutoffDate = () => {
    switch (timePeriod) {
      case "today": return subDays(new Date(), 0);
      case "week": return subDays(new Date(), 6);
      case "7d": return subDays(new Date(), 6);
      case "14d": return subDays(new Date(), 13);
      case "30d": return subDays(new Date(), 29);
      case "3m": return subMonths(new Date(), 3);
      case "6m": return subMonths(new Date(), 6);
      case "12m": return subMonths(new Date(), 12);
    }
  };

  const getFilteredEntries = () => {
    const cutoffDate = startOfDay(getCutoffDate());
    const endDate = endOfDay(new Date());
    
    return entries.filter(entry => {
      // Parse date in local timezone (not UTC) using the yyyy-MM-dd format
      const entryDate = parse(entry.calendarDate, "yyyy-MM-dd", new Date());
      return isWithinInterval(entryDate, { start: cutoffDate, end: endDate });
    });
  };

  const filteredEntries = getFilteredEntries();

  const getEntryForDate = (date: Date): SimpleSymptomEntry | undefined => {
    const dateStr = format(date, "yyyy-MM-dd");
    return entries.find(entry => entry.calendarDate === dateStr);
  };

  const getSeverityForDate = (date: Date): "good" | "bearable" | "tricky" | "none" => {
    const entry = getEntryForDate(date);
    if (!entry) return "none";
    
    const hasConditionSymptoms = entry.conditionSymptoms && entry.conditionSymptoms.length > 0;
    const hasBodyParts = entry.bodyParts && entry.bodyParts.length > 0;
    
    if (!hasConditionSymptoms && !hasBodyParts) return "none";
    
    const hasTricky = 
      (entry.conditionSymptoms?.some(s => s.severity === "tricky") ?? false) ||
      (entry.bodyParts?.some(bp => bp.severity === "tricky") ?? false);
    if (hasTricky) return "tricky";
    
    const hasBearable = 
      (entry.conditionSymptoms?.some(s => s.severity === "bearable") ?? false) ||
      (entry.bodyParts?.some(bp => bp.severity === "bearable") ?? false);
    if (hasBearable) return "bearable";
    
    return "good";
  };

  const getSymptomStats = () => {
    const symptomCounts: Record<string, { good: number; bearable: number; tricky: number }> = {};
    
    filteredEntries.forEach(entry => {
      if (entry.conditionSymptoms) {
        entry.conditionSymptoms.forEach(symptom => {
          if (!symptomCounts[symptom.symptomId]) {
            symptomCounts[symptom.symptomId] = { good: 0, bearable: 0, tricky: 0 };
          }
          symptomCounts[symptom.symptomId][symptom.severity]++;
        });
      }
    });
    
    return symptomCounts;
  };

  const getTopTriggers = () => {
    const stats = getSymptomStats();
    
    return Object.entries(stats)
      .map(([symptomId, counts]) => {
        const symptom = DEFAULT_SYMPTOMS.find(s => s.id === symptomId);
        const totalProblematic = counts.bearable + counts.tricky;
        const total = counts.good + totalProblematic;
        const problemRate = total > 0 ? (totalProblematic / total) * 100 : 0;
        
        return {
          symptomId,
          name: symptom?.name || symptomId,
          trickyCount: counts.tricky,
          bearableCount: counts.bearable,
          goodCount: counts.good,
          problemRate,
          total
        };
      })
      .filter(s => s.trickyCount > 0 || s.bearableCount > 0)
      .sort((a, b) => b.problemRate - a.problemRate)
      .slice(0, 5);
  };

  const getOverallStatus = () => {
    if (filteredEntries.length === 0) return { status: "No data", color: "bg-[#cce4f0]" };
    
    let trickyDays = 0;
    let bearableDays = 0;
    let goodDays = 0;
    
    filteredEntries.forEach(entry => {
      const hasConditionSymptoms = entry.conditionSymptoms && entry.conditionSymptoms.length > 0;
      const hasBodyParts = entry.bodyParts && entry.bodyParts.length > 0;
      
      if (hasConditionSymptoms || hasBodyParts) {
        const hasTricky = 
          (entry.conditionSymptoms?.some(s => s.severity === "tricky") ?? false) ||
          (entry.bodyParts?.some(bp => bp.severity === "tricky") ?? false);
        const hasBearable = 
          (entry.conditionSymptoms?.some(s => s.severity === "bearable") ?? false) ||
          (entry.bodyParts?.some(bp => bp.severity === "bearable") ?? false);
        
        if (hasTricky) trickyDays++;
        else if (hasBearable) bearableDays++;
        else goodDays++;
      } else {
        goodDays++;
      }
    });
    
    const total = filteredEntries.length;
    if (trickyDays > total / 2) return { status: "Challenging period", color: "bg-[#c24b4c]" };
    if (bearableDays > total / 2) return { status: "Managing okay", color: "bg-[#ffd762]" };
    return { status: "Doing well", color: "bg-[#acd7bf]" };
  };

  const topTriggers = getTopTriggers();
  const overallStatus = getOverallStatus();

  const getPeriodLabel = () => {
    switch (timePeriod) {
      case "today": return "Today's Forecast";
      case "week": return "This Week's Forecast";
      case "7d": return "Last 7 days";
      case "14d": return "Last 2 weeks";
      case "30d": return "Last 30 days";
      case "3m": return "Last 3 months";
      case "6m": return "Last 6 months";
      case "12m": return "Last 12 months";
    }
  };

  const handleExportCSV = () => {
    const headers = ["Date", "Symptom", "Severity", "Locations", "Notes"];
    const rows = entries.flatMap(entry => {
      if (!entry.conditionSymptoms || entry.conditionSymptoms.length === 0) {
        return [[entry.calendarDate, "No symptoms", "", "", entry.notes || ""]];
      }
      return entry.conditionSymptoms.map(symptom => {
        const symptomName = DEFAULT_SYMPTOMS.find(s => s.id === symptom.symptomId)?.name || symptom.symptomId;
        return [
          entry.calendarDate,
          symptomName,
          symptom.severity,
          symptom.locations?.join("; ") || "",
          entry.notes || ""
        ];
      });
    });
    
    const csv = [headers.join(","), ...rows.map(r => r.map(cell => `"${cell}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `weatherflare-symptoms-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJSON = () => {
    const json = JSON.stringify(entries, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `weatherflare-backup-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getSeverityColor = (severity: SeverityLevel): string => {
    switch (severity) {
      case "good": return "bg-[#acd7bf]";
      case "bearable": return "bg-[#ffd762]";
      case "tricky": return "bg-[#c24b4c]";
    }
  };

  const getSeverityTextColor = (severity: SeverityLevel): string => {
    return severity === "tricky" ? "text-white" : "text-[#05426a]";
  };

  // Get today's actual severity from logged entry (checks both bodyParts and conditionSymptoms)
  const getTodayActualSeverity = (): SeverityLevel | null => {
    const today = format(new Date(), "yyyy-MM-dd");
    const todayEntry = entries.find(e => e.calendarDate === today);
    if (!todayEntry) return null;
    
    const hasConditionSymptoms = todayEntry.conditionSymptoms && todayEntry.conditionSymptoms.length > 0;
    const hasBodyParts = todayEntry.bodyParts && todayEntry.bodyParts.length > 0;
    
    if (!hasConditionSymptoms && !hasBodyParts) return null;
    
    const hasTricky = 
      (todayEntry.conditionSymptoms?.some(s => s.severity === "tricky") ?? false) ||
      (todayEntry.bodyParts?.some(bp => bp.severity === "tricky") ?? false);
    if (hasTricky) return "tricky";
    
    const hasBearable = 
      (todayEntry.conditionSymptoms?.some(s => s.severity === "bearable") ?? false) ||
      (todayEntry.bodyParts?.some(bp => bp.severity === "bearable") ?? false);
    if (hasBearable) return "bearable";
    
    return "good";
  };

  // Get affected body areas from today's entry (checks both bodyParts and conditionSymptoms)
  const getTodayAffectedAreas = (): string[] => {
    const today = format(new Date(), "yyyy-MM-dd");
    const todayEntry = entries.find(e => e.calendarDate === today);
    if (!todayEntry) return [];
    
    const areas: string[] = [];
    
    todayEntry.conditionSymptoms
      ?.filter(s => s.severity !== "good")
      .forEach(s => {
        if (s.locations) {
          s.locations.forEach(loc => {
            if (!areas.includes(loc)) areas.push(loc);
          });
        }
      });
    
    todayEntry.bodyParts
      ?.filter(bp => bp.severity !== "good")
      .forEach(bp => {
        if (!areas.includes(bp.part)) areas.push(bp.part);
      });
    
    return areas;
  };

  // Weather factor thresholds for traffic light colors
  const getWeatherFactorStatus = (factor: string, value: number): "good" | "bearable" | "tricky" => {
    switch (factor) {
      case "temperature":
        if (value < 5 || value > 28) return "tricky";
        if (value < 10 || value > 22) return "bearable";
        return "good";
      case "humidity":
        if (value > 85) return "tricky";
        if (value > 70 || value < 30) return "bearable";
        return "good";
      case "pressure":
        if (value < 1000) return "tricky";
        if (value < 1010) return "bearable";
        return "good";
      case "wind":
        if (value > 30) return "tricky";
        if (value > 15) return "bearable";
        return "good";
      default:
        return "good";
    }
  };

  // Get remedies based on weather conditions
  const getRemediesForConditions = (weather: ForecastPrediction["weather"]): string[] => {
    const remedies: string[] = [];
    
    if (weather.temperatureMean < 10) {
      remedies.push("Use a heated blanket or hot water bottle for joint comfort");
      remedies.push("Layer up with warm, loose clothing");
    }
    if (weather.temperatureMean > 25) {
      remedies.push("Stay hydrated and keep cool");
      remedies.push("Rest in a cool, shaded area");
    }
    if (weather.humidity > 75) {
      remedies.push("Use a dehumidifier if indoors");
      remedies.push("Gentle stretching to ease stiffness");
    }
    if (weather.pressure < 1005) {
      remedies.push("Stay hydrated to help with pressure headaches");
      remedies.push("Gentle neck stretches may help tension");
    }
    if (weather.windSpeed > 25) {
      remedies.push("Stay indoors if wind aggravates symptoms");
      remedies.push("Wear a scarf to protect neck from drafts");
    }
    
    if (remedies.length === 0) {
      remedies.push("Great conditions today - gentle activity is encouraged");
    }
    
    return remedies.slice(0, 3);
  };

  const renderTodayForecast = () => {
    const todayForecast = forecasts[0];
    const actualSeverity = getTodayActualSeverity();
    const affectedAreas = getTodayAffectedAreas();
    
    if (isLoadingForecast) {
      return (
        <Card className="bg-white">
          <CardContent className="pt-6">
            <div className="text-center py-8">
              <div className="animate-pulse">
                <div className="w-16 h-16 mx-auto rounded-full bg-[#cce4f0] mb-4"></div>
                <div className="h-6 bg-[#cce4f0] rounded w-48 mx-auto mb-2"></div>
                <div className="h-4 bg-[#cce4f0] rounded w-32 mx-auto"></div>
              </div>
            </div>
          </CardContent>
        </Card>
      );
    }

    if (!todayForecast) {
      return (
        <Card className="bg-white">
          <CardContent className="pt-6">
            <div className="text-center py-4">
              <AlertTriangle className="w-12 h-12 mx-auto text-[#ffd762] mb-2" />
              <p className="font-bold text-[#05426a]">
                {currentLocation ? "Unable to load forecast" : "Enable location to see forecast"}
              </p>
            </div>
          </CardContent>
        </Card>
      );
    }

    const remedies = getRemediesForConditions(todayForecast.weather);

    return (
      <div className="space-y-4">
        {/* Predicted vs Actual Comparison Card */}
        <Card className="bg-white border-2 border-[#2d9abe]">
          <CardContent className="pt-6">
            <div className="grid grid-cols-2 gap-4">
              {/* Predicted */}
              <div className={`rounded-xl p-4 ${getSeverityColor(todayForecast.severity)}`}>
                <p className={`text-sm font-bold mb-1 ${getSeverityTextColor(todayForecast.severity)}`}>We predicted</p>
                <div className="flex items-center gap-2">
                  <SeverityShape severity={todayForecast.severity as SeverityLevel} size={24} />
                  <p className={`text-2xl font-bold ${getSeverityTextColor(todayForecast.severity)}`}>
                    {todayForecast.severity === "good" ? "Good" :
                     todayForecast.severity === "bearable" ? "Bearable" : "Tricky"}
                  </p>
                </div>
                <p className={`text-xs mt-1 ${getSeverityTextColor(todayForecast.severity)}`}>
                  Based on weather
                </p>
              </div>

              {/* Actual */}
              <div className={`rounded-xl p-4 ${actualSeverity ? getSeverityColor(actualSeverity) : "bg-[#cce4f0]"}`}>
                <p className={`text-sm font-bold mb-1 ${actualSeverity ? getSeverityTextColor(actualSeverity) : "text-[#05426a]"}`}>You reported</p>
                <div className="flex items-center gap-2">
                  {actualSeverity && <SeverityShape severity={actualSeverity as SeverityLevel} size={24} />}
                  <p className={`text-2xl font-bold ${actualSeverity ? getSeverityTextColor(actualSeverity) : "text-[#05426a]"}`}>
                    {actualSeverity
                      ? (actualSeverity === "good" ? "Good" : actualSeverity === "bearable" ? "Bearable" : "Tricky")
                      : "Not yet"}
                  </p>
                </div>
                <p className={`text-xs mt-1 ${actualSeverity ? getSeverityTextColor(actualSeverity) : "text-[#1a7fa3]"}`}>
                  {actualSeverity ? "From your log" : "Track to compare"}
                </p>
              </div>
            </div>
            
            {/* Comparison Feedback */}
            {actualSeverity && (
              <div className="mt-4 p-3 rounded-lg bg-[#05426a]/10">
                <p className="text-sm font-bold text-[#05426a]">
                  {actualSeverity === todayForecast.severity 
                    ? "✓ Our prediction matched how you felt!"
                    : actualSeverity === "good" && todayForecast.severity !== "good"
                      ? "🌟 You did better than predicted - great news!"
                      : "The weather affected you more than expected today."}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Color-Coded Weather Conditions */}
        <Card className="bg-white border-2 border-[#2d9abe]">
          <CardHeader className="pb-2">
            <CardTitle className="text-[#00416b] font-bold text-lg flex items-center gap-2">
              <Sun className="w-5 h-5" />
              Weather Conditions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 text-base">
              {/* Temperature */}
              {(() => {
                const tempStatus = getWeatherFactorStatus("temperature", todayForecast.weather.temperatureMean);
                return (
                  <div className={`rounded-lg p-3 ${getSeverityColor(tempStatus)}`}>
                    <div className="flex items-center gap-1.5">
                      <SeverityShape severity={tempStatus as SeverityLevel} size={14} />
                      <p className={`font-bold text-sm ${getSeverityTextColor(tempStatus)}`}>Temperature</p>
                    </div>
                    <p className={`font-bold text-lg ${getSeverityTextColor(tempStatus)}`}>
                      {Math.round(todayForecast.weather.temperatureMin)}° - {Math.round(todayForecast.weather.temperatureMax)}°C
                    </p>
                  </div>
                );
              })()}

              {/* Humidity */}
              {(() => {
                const humidityStatus = getWeatherFactorStatus("humidity", todayForecast.weather.humidity);
                return (
                  <div className={`rounded-lg p-3 ${getSeverityColor(humidityStatus)}`}>
                    <div className="flex items-center gap-1.5">
                      <SeverityShape severity={humidityStatus as SeverityLevel} size={14} />
                      <p className={`font-bold text-sm ${getSeverityTextColor(humidityStatus)}`}>Humidity</p>
                    </div>
                    <p className={`font-bold text-lg ${getSeverityTextColor(humidityStatus)}`}>
                      {Math.round(todayForecast.weather.humidity)}%
                    </p>
                  </div>
                );
              })()}

              {/* Pressure */}
              {(() => {
                const pressureStatus = getWeatherFactorStatus("pressure", todayForecast.weather.pressure);
                return (
                  <div className={`rounded-lg p-3 ${getSeverityColor(pressureStatus)}`}>
                    <div className="flex items-center gap-1.5">
                      <SeverityShape severity={pressureStatus as SeverityLevel} size={14} />
                      <p className={`font-bold text-sm ${getSeverityTextColor(pressureStatus)}`}>Pressure</p>
                    </div>
                    <p className={`font-bold text-lg ${getSeverityTextColor(pressureStatus)}`}>
                      {Math.round(todayForecast.weather.pressure)} hPa
                    </p>
                  </div>
                );
              })()}

              {/* Wind - Always display in mph */}
              {(() => {
                const windMph = Math.round(todayForecast.weather.windSpeed * 0.621371);
                const windStatus = getWeatherFactorStatus("wind", todayForecast.weather.windSpeed);
                return (
                  <div className={`rounded-lg p-3 ${getSeverityColor(windStatus)}`}>
                    <div className="flex items-center gap-1.5">
                      <SeverityShape severity={windStatus as SeverityLevel} size={14} />
                      <p className={`font-bold text-sm ${getSeverityTextColor(windStatus)}`}>Wind</p>
                    </div>
                    <p className={`font-bold text-lg ${getSeverityTextColor(windStatus)}`}>
                      {windMph} mph
                    </p>
                  </div>
                );
              })()}
            </div>
          </CardContent>
        </Card>

        {/* What Hurt & What Helps Section */}
        <Card className="bg-white border-2 border-[#2d9abe]">
          <CardHeader className="pb-2">
            <CardTitle className="text-[#00416b] font-bold text-lg flex items-center gap-2">
              <Lightbulb className="w-5 h-5" />
              {affectedAreas.length > 0 ? "What Hurt & What Helps" : "What Might Help Today"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {/* Affected Areas (if logged) */}
            {affectedAreas.length > 0 && (
              <div className="mb-4">
                <p className="text-sm font-bold text-[#1a7fa3] mb-2">Areas affected today:</p>
                <div className="flex flex-wrap gap-2">
                  {affectedAreas.map((area, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1 rounded-full bg-[#ffd762] text-[#05426a] font-bold text-sm"
                    >
                      {BODY_LOCATION_LABELS[area] || area}
                    </span>
                  ))}
                </div>
              </div>
            )}
            
            {/* Remedies */}
            <div>
              <p className="text-sm font-bold text-[#1a7fa3] mb-2">Suggestions:</p>
              <div className="space-y-2">
                {remedies.map((remedy, idx) => (
                  <div key={idx} className="flex items-start gap-2 p-2 rounded-lg bg-[#acd7bf]/30">
                    <span className="text-[#41b59e] font-bold">💡</span>
                    <p className="text-sm font-bold text-[#05426a]">{remedy}</p>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Predicted Symptoms */}
        {todayForecast.symptoms.filter(s => s.severity !== "good").length > 0 && (
          <Card className="bg-white border-2 border-[#2d9abe]">
            <CardHeader className="pb-2">
              <CardTitle className="text-[#00416b] font-bold text-lg">Predicted Symptoms</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {todayForecast.symptoms
                  .filter(s => s.severity !== "good")
                  .map((symptom, idx) => (
                    <div
                      key={idx}
                      className={`flex items-center gap-3 p-3 rounded-lg ${getSeverityColor(symptom.severity)}`}
                      data-testid={`forecast-symptom-${symptom.symptomId}`}
                    >
                      <SeverityShape severity={symptom.severity as SeverityLevel} size={16} />
                      <div className={`font-bold ${getSeverityTextColor(symptom.severity)}`}>
                        {symptom.name}
                      </div>
                      <div className={`ml-auto text-sm font-bold capitalize ${getSeverityTextColor(symptom.severity)}`}>
                        {symptom.severity}
                      </div>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Affected Body Areas */}
        {todayForecast.affectedLocations.length > 0 && (
          <Card className="bg-white border-2 border-[#2d9abe]">
            <CardHeader className="pb-2">
              <CardTitle className="text-[#00416b] font-bold text-lg">Likely Affected Areas</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {todayForecast.affectedLocations.map((loc, idx) => (
                  <span
                    key={idx}
                    className={`px-3 py-2 rounded-lg font-bold text-base ${getSeverityColor(todayForecast.severity)} ${getSeverityTextColor(todayForecast.severity)}`}
                    data-testid={`forecast-location-${loc}`}
                  >
                    {BODY_LOCATION_LABELS[loc] || loc}
                  </span>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    );
  };

  const renderWeekForecast = () => {
    if (isLoadingForecast) {
      return (
        <Card className="bg-white">
          <CardContent className="pt-6">
            <div className="space-y-3">
              {[1, 2, 3, 4, 5, 6, 7].map(i => (
                <div key={i} className="animate-pulse flex items-center gap-3 p-3 bg-[#cce4f0] rounded-lg">
                  <div className="w-16 h-6 bg-white/50 rounded"></div>
                  <div className="flex-1 h-6 bg-white/50 rounded"></div>
                  <div className="w-20 h-6 bg-white/50 rounded"></div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      );
    }

    if (forecasts.length === 0) {
      return (
        <Card className="bg-white">
          <CardContent className="pt-6">
            <div className="text-center py-4">
              <CloudRain className="w-12 h-12 mx-auto text-[#1a7fa3] mb-2" />
              <p className="font-bold text-[#05426a]">
                {currentLocation ? "Unable to load forecast" : "Enable location to see forecast"}
              </p>
            </div>
          </CardContent>
        </Card>
      );
    }

    return (
      <div className="space-y-4">
        {/* Week Overview */}
        <Card className="bg-white border-2 border-[#2d9abe]">
          <CardHeader className="pb-2">
            <CardTitle className="text-[#00416b] font-bold text-lg flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              7-Day Outlook
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {forecasts.map((forecast, idx) => {
                const isToday = idx === 0;
                const date = parse(forecast.date, "yyyy-MM-dd", new Date());
                
                return (
                  <div 
                    key={forecast.date}
                    className={`flex items-center gap-3 p-3 rounded-lg ${getSeverityColor(forecast.severity)} ${isToday ? 'ring-2 ring-[#05426a]' : ''}`}
                    data-testid={`week-forecast-${forecast.date}`}
                  >
                    <div className={`w-20 font-bold ${getSeverityTextColor(forecast.severity)}`}>
                      {isToday ? "Today" : format(date, "EEE")}
                    </div>
                    <div className={`flex-1 font-bold ${getSeverityTextColor(forecast.severity)}`}>
                      {format(date, "MMM d")}
                    </div>
                    <div className={`text-right flex items-center gap-2 ${getSeverityTextColor(forecast.severity)}`}>
                      <SeverityShape severity={forecast.severity as SeverityLevel} size={14} />
                      <span className="font-bold capitalize">{forecast.severity}</span>
                      <span className="ml-2 text-sm">
                        {Math.round(forecast.weather.temperatureMin)}°-{Math.round(forecast.weather.temperatureMax)}°
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Week Summary */}
        <div className="grid grid-cols-3 gap-3">
          <Card className="bg-[#acd7bf]">
            <CardContent className="pt-4 text-center">
              <p className="text-2xl font-bold text-[#05426a]">
                {forecasts.filter(f => f.severity === "good").length}
              </p>
              <p className="text-sm font-bold text-[#05426a]">Good Days</p>
            </CardContent>
          </Card>
          <Card className="bg-[#ffd762]">
            <CardContent className="pt-4 text-center">
              <p className="text-2xl font-bold text-[#05426a]">
                {forecasts.filter(f => f.severity === "bearable").length}
              </p>
              <p className="text-sm font-bold text-[#05426a]">Bearable</p>
            </CardContent>
          </Card>
          <Card className="bg-[#c24b4c]">
            <CardContent className="pt-4 text-center">
              <p className="text-2xl font-bold text-white">
                {forecasts.filter(f => f.severity === "tricky").length}
              </p>
              <p className="text-sm font-bold text-white">Tricky</p>
            </CardContent>
          </Card>
        </div>

        {/* Common Affected Areas This Week */}
        {(() => {
          const allLocations = forecasts.flatMap(f => f.affectedLocations);
          const locationCounts: Record<string, number> = {};
          allLocations.forEach(loc => {
            locationCounts[loc] = (locationCounts[loc] || 0) + 1;
          });
          const topLocations = Object.entries(locationCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 4);
          
          if (topLocations.length === 0) return null;

          return (
            <Card className="bg-white border-2 border-[#2d9abe]">
              <CardHeader className="pb-2">
                <CardTitle className="text-[#00416b] font-bold text-lg">Most Affected Areas This Week</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {topLocations.map(([loc, count]) => (
                    <span
                      key={loc}
                      className="px-3 py-2 rounded-lg font-bold text-base bg-[#ffd762] text-[#05426a]"
                    >
                      {BODY_LOCATION_LABELS[loc] || loc} ({count}x)
                    </span>
                  ))}
                </div>
              </CardContent>
            </Card>
          );
        })()}
      </div>
    );
  };

  const renderCalendar = () => {
    const monthStart = startOfMonth(calendarMonth);
    const monthEnd = endOfMonth(calendarMonth);
    const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    
    const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });
    const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

    return (
      <div className="bg-white rounded-xl p-4">
        <div className="flex items-center justify-between mb-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCalendarMonth(subMonths(calendarMonth, 1))}
            data-testid="button-prev-month"
            className="text-[#05426a] hover:bg-[#cce4f0]"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </Button>
          <h3 className="text-lg font-bold text-[#00416b]">
            {format(calendarMonth, "MMMM yyyy")}
          </h3>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCalendarMonth(addMonths(calendarMonth, 1))}
            data-testid="button-next-month"
            className="text-[#05426a] hover:bg-[#cce4f0]"
            aria-label="Next month"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </Button>
        </div>

        <div className="grid grid-cols-7 gap-1 mb-2">
          {weekDays.map(day => (
            <div key={day} className="text-center text-sm font-bold text-[#1a7fa3] py-1">
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {days.map(day => {
            const isCurrentMonth = day.getMonth() === calendarMonth.getMonth();
            const isToday = isSameDay(day, new Date());
            const isFuture = isAfter(day, new Date());
            const severity = getSeverityForDate(day);
            const isSelected = selectedDate && isSameDay(day, selectedDate);

            const getSeverityBgColor = () => {
              if (!isCurrentMonth || isFuture) return "bg-gray-100";
              switch (severity) {
                case "good": return "bg-[#acd7bf]";
                case "bearable": return "bg-[#ffd762]";
                case "tricky": return "bg-[#c24b4c]";
                default: return "bg-[#cce4f0]";
              }
            };

            return (
              <button
                key={day.toISOString()}
                onClick={() => !isFuture && setSelectedDate(isSelected ? null : day)}
                disabled={isFuture}
                data-testid={`calendar-day-${format(day, "yyyy-MM-dd")}`}
                className={`
                  min-h-[44px] min-w-[44px] rounded-lg flex items-center justify-center font-bold text-base
                  transition-all relative
                  ${getSeverityBgColor()}
                  ${isCurrentMonth ? "text-[#05426a]" : "text-gray-400"}
                  ${isToday ? "ring-2 ring-[#00416b]" : ""}
                  ${isSelected ? "ring-2 ring-[#2d9abe] ring-offset-2" : ""}
                  ${isFuture ? "opacity-50 cursor-not-allowed" : "hover:ring-2 hover:ring-[#2d9abe] cursor-pointer"}
                  ${severity === "tricky" && isCurrentMonth ? "text-white" : ""}
                `}
              >
                <span>{format(day, "d")}</span>
                {severity && isCurrentMonth && !isFuture && (
                  <span className="absolute bottom-0.5 right-0.5">
                    <SeverityShape severity={severity as SeverityLevel} size={8} />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex justify-center gap-4 mt-4 pt-4 border-t border-gray-200">
          <div className="flex items-center gap-1.5">
            <SeverityShape severity="good" size={14} />
            <span className="text-sm font-bold text-[#05426a]">Good</span>
          </div>
          <div className="flex items-center gap-1.5">
            <SeverityShape severity="bearable" size={14} />
            <span className="text-sm font-bold text-[#05426a]">Bearable</span>
          </div>
          <div className="flex items-center gap-1.5">
            <SeverityShape severity="tricky" size={14} />
            <span className="text-sm font-bold text-[#05426a]">Tricky</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3.5 h-3.5 rounded bg-[#cce4f0]"></div>
            <span className="text-sm font-bold text-[#05426a]">No data</span>
          </div>
        </div>
      </div>
    );
  };

  const renderSelectedDateDetails = () => {
    if (!selectedDate) return null;

    const entry = getEntryForDate(selectedDate);
    const dateStr = format(selectedDate, "EEEE, MMMM d, yyyy");

    return (
      <Card className="bg-white border-2 border-[#2d9abe] mt-4">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-[#00416b] font-bold text-lg">{dateStr}</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedDate(null)}
              data-testid="button-close-details"
              className="text-[#1a7fa3] hover:bg-[#cce4f0]"
              aria-label="Close entry details"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {!entry || !entry.conditionSymptoms || entry.conditionSymptoms.length === 0 ? (
            <p className="text-[#05426a] font-bold">No symptoms logged for this day</p>
          ) : (
            <div className="space-y-3">
              {entry.conditionSymptoms.map((symptom, idx) => {
                const symptomInfo = DEFAULT_SYMPTOMS.find(s => s.id === symptom.symptomId);

                return (
                  <div
                    key={idx}
                    className="flex items-center gap-3 p-3 rounded-lg bg-[#f0f8ff]"
                    data-testid={`symptom-detail-${symptom.symptomId}`}
                  >
                    <SeverityShape severity={symptom.severity as SeverityLevel} size={16} />
                    <div className="flex-1">
                      <p className="font-bold text-[#05426a]">
                        {symptomInfo?.name || symptom.symptomId}
                      </p>
                      <p className="text-sm font-bold text-[#1a7fa3] capitalize">
                        {symptom.severity}
                        {symptom.locations && symptom.locations.length > 0 && (
                          <> - {symptom.locations.map(l => BODY_LOCATION_LABELS[l] || l).join(", ")}</>
                        )}
                      </p>
                    </div>
                  </div>
                );
              })}
              {entry.notes && (
                <div className="p-3 rounded-lg bg-[#ffd762]/20 mt-2">
                  <p className="text-sm font-bold text-[#05426a]">Notes: {entry.notes}</p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="min-h-screen bg-[#1d6a8d] pb-24 px-4">
      <div className="container mx-auto py-8 max-w-4xl">
        <div className="text-center mb-6">
          <h1 className="text-4xl font-bold text-white mb-2">Your Health Overview</h1>
          
          {currentLocation && (
            <div className="flex items-center justify-center gap-2 text-white/90 mb-4">
              <MapPin className="w-4 h-4" />
              <span className="font-bold">{currentLocation.locationName || `${currentLocation.latitude.toFixed(2)}, ${currentLocation.longitude.toFixed(2)}`}</span>
            </div>
          )}
          
          <div className="flex flex-wrap justify-center gap-2 mb-4">
            {(["today", "week", "7d", "30d", "3m", "6m", "12m"] as TimePeriod[]).map((period) => (
              <button
                key={period}
                onClick={() => setTimePeriod(period)}
                data-testid={`time-period-${period}`}
                className={`px-3 py-2 rounded-lg font-bold transition-all min-w-[60px] ${
                  timePeriod === period
                    ? "bg-white text-[#05426a]"
                    : "bg-[#2d9abe] text-white hover:bg-[#05426a]"
                }`}
              >
                {period === "today" ? "Today" : period === "week" ? "Week" : period === "7d" ? "7d" : period === "30d" ? "30d" : period === "3m" ? "3m" : period === "6m" ? "6m" : "1y"}
              </button>
            ))}
          </div>
          
          <p className="text-white text-lg font-bold">{getPeriodLabel()}</p>
        </div>

        {/* Today View */}
        {timePeriod === "today" && renderTodayForecast()}

        {/* Week View */}
        {timePeriod === "week" && renderWeekForecast()}

        {/* Historical Views */}
        {timePeriod !== "today" && timePeriod !== "week" && (
          <>
            {/* Auto-generation loading state - only when actively generating */}
            {isGeneratingHistory ? (
              <Card className="p-8 text-center bg-white">
                <Loader2 className="w-16 h-16 mx-auto mb-4 text-[#1a7fa3] animate-spin" />
                <h2 className="text-2xl font-bold text-[#00416b] mb-2">Generating History</h2>
                <p className="text-[#05426a] font-bold mb-4">
                  {generationStep || "Preparing to fetch historical weather data..."}
                </p>
                <div
                  className="w-full max-w-xs mx-auto bg-[#cce4f0] rounded-full h-4 overflow-hidden"
                  role="progressbar"
                  aria-valuenow={Math.round(generationProgress)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="History generation progress"
                >
                  <div
                    className="h-full bg-[#2d9abe] transition-all duration-300"
                    style={{ width: `${generationProgress}%` }}
                  />
                </div>
                <p className="text-[#1a7fa3] font-bold mt-2" aria-live="polite">{Math.round(generationProgress)}%</p>
                <p className="text-sm text-[#1a7fa3] font-bold mt-4">
                  Uses research from "Cloudy with a Chance of Pain" study to predict symptoms
                </p>
              </Card>
            ) : filteredEntries.length === 0 ? (
              /* No data state for 7d tab (no auto-generation) */
              <Card className="p-8 text-center bg-white">
                <FileQuestion className="w-16 h-16 mx-auto mb-4 text-[#1a7fa3]" />
                <h2 className="text-2xl font-bold text-[#00416b] mb-2">No Recent Data</h2>
                <p className="text-[#05426a] font-bold mb-4">
                  No symptoms have been logged in the last 7 days.
                </p>
                <p className="text-sm text-[#1a7fa3] font-bold">
                  Use the Track tab to log your daily symptoms, or switch to a longer time period to generate predicted history.
                </p>
              </Card>
            ) : (
              <div className="space-y-6">
                <Card className={`${overallStatus.color} border-0`}>
                  <CardContent className="pt-6">
                    <div className="text-center">
                      <p className="text-lg font-bold text-[#05426a] mb-1">Overall Status</p>
                      <p className="text-3xl font-bold text-[#00416b]">{overallStatus.status}</p>
                      <p className="text-base font-bold text-[#05426a] mt-2">
                        Based on {filteredEntries.length} tracked days
                      </p>
                    </div>
                  </CardContent>
                </Card>

                {/* KPI Snapshot Cards */}
                <div>
                  <h2 className="text-2xl font-bold text-white mb-4 flex items-center gap-2">
                    <TrendingUp className="w-6 h-6" />
                    Quick Insights
                  </h2>
                  <div className="grid grid-cols-2 gap-4">
                    <KpiSnapshotCard
                      title="Tricky Days"
                      icon={AlertTriangle}
                      status={trickyDaysKpi.status}
                      primaryValue={`${Math.round(trickyDaysKpi.trickyRate)}%`}
                      secondaryText={trickyDaysKpi.topSymptom ? `Top: ${trickyDaysKpi.topSymptom}` : "No symptoms logged"}
                      testId="kpi-tricky-days"
                    />
                    <KpiSnapshotCard
                      title="Success Streak"
                      icon={Flame}
                      status={successStreakKpi.status}
                      primaryValue={`${successStreakKpi.currentStreak}d`}
                      secondaryText={`Best: ${successStreakKpi.longestStreak}d`}
                      testId="kpi-success-streak"
                    />
                    <KpiSnapshotCard
                      title="Comfort Zone"
                      icon={Thermometer}
                      status={idealWeatherKpi.status}
                      primaryValue={idealWeatherKpi.temperature ? `${idealWeatherKpi.temperature.min}-${idealWeatherKpi.temperature.max}°C` : "—"}
                      secondaryText={`${idealWeatherKpi.goodDaysCount} good days`}
                      testId="kpi-ideal-weather"
                    />
                    <KpiSnapshotCard
                      title="What Works"
                      icon={Lightbulb}
                      status={whatHelpedKpi.status}
                      primaryValue={whatHelpedKpi.topHelper || "—"}
                      secondaryText={whatHelpedKpi.helpRate ? `${Math.round(whatHelpedKpi.helpRate)}% relief` : "Log notes to see"}
                      testId="kpi-what-helped"
                    />
                    <KpiSnapshotCard
                      title="Best Environment"
                      icon={locationEnvKpi.bestEnvironment === "outdoor" ? Trees : Home}
                      status={locationEnvKpi.status}
                      primaryValue={locationEnvKpi.bestEnvironment ? locationEnvKpi.bestEnvironment.charAt(0).toUpperCase() + locationEnvKpi.bestEnvironment.slice(1) : "—"}
                      secondaryText={locationEnvKpi.bestEnvironmentGoodRate ? `${locationEnvKpi.bestEnvironmentGoodRate}% good days` : "Log location to see"}
                      testId="kpi-best-environment"
                    />
                  </div>
                </div>

                <div>
                  <h2 className="text-2xl font-bold text-white mb-4 flex items-center gap-2">
                    <Calendar className="w-6 h-6" />
                    Calendar View
                  </h2>
                  {renderCalendar()}
                  {renderSelectedDateDetails()}
                </div>

                {topTriggers.length > 0 && (
                  <div>
                    <h2 className="text-2xl font-bold text-white mb-4">Top Symptom Patterns</h2>
                    <div className="space-y-3">
                      {topTriggers.map((trigger, idx) => (
                        <Card 
                          key={trigger.symptomId} 
                          className="bg-white border-2 border-[#2d9abe]"
                          data-testid={`trigger-${trigger.symptomId}`}
                        >
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold text-white ${
                                  trigger.trickyCount > 0 ? "bg-[#c24b4c]" : "bg-[#ffd762] text-[#05426a]"
                                }`}>
                                  {idx + 1}
                                </div>
                                <div>
                                  <p className="font-bold text-lg text-[#05426a]">{trigger.name}</p>
                                  <p className="text-base font-bold text-[#1a7fa3]">
                                    {trigger.trickyCount > 0 && `${trigger.trickyCount} tricky`}
                                    {trigger.trickyCount > 0 && trigger.bearableCount > 0 && ", "}
                                    {trigger.bearableCount > 0 && `${trigger.bearableCount} bearable`}
                                    {" out of "}{trigger.total} days
                                  </p>
                                </div>
                              </div>
                              <div className="text-right">
                                <p className="text-2xl font-bold text-[#05426a]">
                                  {Math.round(trigger.problemRate)}%
                                </p>
                                <p className="text-sm font-bold text-[#1a7fa3]">problem rate</p>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <Card className="bg-white">
                    <CardContent className="pt-6">
                      <div className="text-center">
                        <Calendar className="w-8 h-8 mx-auto text-[#1d6a8d] mb-2" />
                        <p className="text-3xl font-bold text-[#00416b]">{entries.length}</p>
                        <p className="text-base font-bold text-[#05426a]">Total days tracked</p>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-white">
                    <CardContent className="pt-6">
                      <div className="text-center">
                        <TrendingUp className="w-8 h-8 mx-auto text-[#1d6a8d] mb-2" />
                        <p className="text-3xl font-bold text-[#00416b]">{topTriggers.length}</p>
                        <p className="text-base font-bold text-[#05426a]">Symptom patterns</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <Card className="bg-white">
                  <CardHeader>
                    <CardTitle className="text-[#00416b] font-bold">Export Your Data</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-base font-bold text-[#05426a]">
                      Back up or share your tracking data with healthcare providers
                    </p>
                    <div className="flex gap-4">
                      <Button
                        data-testid="button-export-csv"
                        onClick={handleExportCSV}
                        className="bg-[#00416b] hover:bg-[#003d5c] text-white font-bold"
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Export as CSV
                      </Button>
                      <Button
                        data-testid="button-export-json"
                        onClick={handleExportJSON}
                        className="bg-[#42b59e] hover:bg-[#369580] text-white font-bold"
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Export as JSON
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
