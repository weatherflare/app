import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LocationSearch, type SearchResult } from "@/components/LocationSearch";
import { SeverityShape, type SeverityLevel } from "@/components/SeverityShape";
import { HealthScoreCalculator, type FactorDetail } from "@/lib/healthScoreCalculator";
import { WeatherService } from "@/lib/weatherService";
import type { WeatherData, AirQualityData } from "@shared/schema";
import { format, addDays } from "date-fns";
import {
  MapPin,
  Navigation,
  Plus,
  X,
  Calendar,
  Clock,
  ChevronDown,
  ChevronUp,
  Loader2,
  AlertTriangle,
  Thermometer,
  Droplets,
  Wind,
  Gauge,
  Sun,
  Cloud,
  CloudRain,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface JourneyStop {
  id: string;
  label: string;
  location: SearchResult | null;
}

interface StopWeatherResult {
  stopId: string;
  stopLabel: string;
  locationName: string;
  weather: WeatherData | null;
  airQuality: AirQualityData | null;
  factorDetails: FactorDetail[];
  overallLevel: "safe" | "moderate" | "problematic";
  summaryTitle: string;
  mainConcerns: string[];
  /** The 4-hour average values we computed */
  avgTemp: number;
  avgHumidity: number;
  avgPressure: number;
  avgWind: number;
  avgUV: number;
  avgPrecip: number;
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

let stopCounter = 0;
function nextStopId() {
  return `stop-${++stopCounter}`;
}

/** Map severity names from the health score system to the shape system */
function toShapeSeverity(level: "safe" | "moderate" | "problematic"): SeverityLevel {
  switch (level) {
    case "safe":
      return "good";
    case "moderate":
      return "bearable";
    case "problematic":
      return "tricky";
  }
}

function severityBg(level: "safe" | "moderate" | "problematic") {
  switch (level) {
    case "safe":
      return "bg-[#acd7bf] border-[#22c55e]";
    case "moderate":
      return "bg-[#ffd762] border-[#facc15]";
    case "problematic":
      return "bg-[#fca5a5] border-[#ef4444]";
  }
}

function severityText(level: "safe" | "moderate" | "problematic") {
  return "text-[#05426a]";
}

function factorIcon(name: string) {
  switch (name) {
    case "temperature":
    case "heatRisk":
      return <Thermometer className="w-5 h-5" aria-hidden="true" />;
    case "humidity":
      return <Droplets className="w-5 h-5" aria-hidden="true" />;
    case "wind":
    case "windChill":
      return <Wind className="w-5 h-5" aria-hidden="true" />;
    case "pressure":
      return <Gauge className="w-5 h-5" aria-hidden="true" />;
    case "uv":
      return <Sun className="w-5 h-5" aria-hidden="true" />;
    case "precipitation":
      return <CloudRain className="w-5 h-5" aria-hidden="true" />;
    case "cloudCover":
      return <Cloud className="w-5 h-5" aria-hidden="true" />;
    default:
      return <AlertTriangle className="w-5 h-5" aria-hidden="true" />;
  }
}

function factorLabel(name: string) {
  switch (name) {
    case "heatRisk":
      return "Heat Risk";
    case "uv":
      return "UV Index";
    case "precipitation":
      return "Precipitation";
    case "pressure":
      return "Pressure";
    case "humidity":
      return "Humidity";
    case "wind":
      return "Wind";
    case "windChill":
      return "Wind Chill";
    case "cloudCover":
      return "Cloud Cover";
    case "daylight":
      return "Daylight";
    case "pm25":
      return "Fine Particles (PM2.5)";
    case "pm10":
      return "Coarse Particles (PM10)";
    case "no2":
      return "Nitrogen Dioxide";
    case "ozone":
      return "Ozone";
    case "so2":
      return "Sulphur Dioxide";
    case "overallAqi":
      return "Air Quality Index";
    default:
      return name.charAt(0).toUpperCase() + name.slice(1);
  }
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function JourneyGuide() {
  // Journey input state
  const [startLocation, setStartLocation] = useState<SearchResult | null>(null);
  const [destinationLocation, setDestinationLocation] = useState<SearchResult | null>(null);
  const [intermediateStops, setIntermediateStops] = useState<JourneyStop[]>([]);
  const [journeyDate, setJourneyDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [journeyTime, setJourneyTime] = useState("09:00");

  // Results state
  const [results, setResults] = useState<StopWeatherResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState("");
  const [expandedStops, setExpandedStops] = useState<Set<string>>(new Set());
  const [hasSearched, setHasSearched] = useState(false);

  // Date constraints: today to 7 days ahead
  const today = format(new Date(), "yyyy-MM-dd");
  const maxDate = format(addDays(new Date(), 7), "yyyy-MM-dd");

  /* ---- Stop management ---- */

  const addStop = () => {
    setIntermediateStops((prev) => [
      ...prev,
      { id: nextStopId(), label: `Stop ${prev.length + 1}`, location: null },
    ]);
  };

  const removeStop = (id: string) => {
    setIntermediateStops((prev) => prev.filter((s) => s.id !== id));
  };

  const updateStopLocation = (id: string, location: SearchResult) => {
    setIntermediateStops((prev) =>
      prev.map((s) => (s.id === id ? { ...s, location } : s))
    );
  };

  const clearStopLocation = (id: string) => {
    setIntermediateStops((prev) =>
      prev.map((s) => (s.id === id ? { ...s, location: null } : s))
    );
  };

  /* ---- Can we search? ---- */
  const canSearch = startLocation && destinationLocation;

  /* ---- Toggle green factors ---- */
  const toggleExpand = (stopId: string) => {
    setExpandedStops((prev) => {
      const next = new Set(prev);
      if (next.has(stopId)) {
        next.delete(stopId);
      } else {
        next.add(stopId);
      }
      return next;
    });
  };

  /* ---- Fetch journey weather ---- */
  const handleSearch = async () => {
    if (!startLocation || !destinationLocation) return;

    setIsLoading(true);
    setHasSearched(true);
    setResults([]);
    setExpandedStops(new Set());

    // Build the ordered list of all stops
    const allStops: { id: string; label: string; location: SearchResult }[] = [
      { id: "start", label: "Start", location: startLocation },
      ...intermediateStops
        .filter((s): s is JourneyStop & { location: SearchResult } => s.location !== null)
        .map((s) => ({ id: s.id, label: s.label, location: s.location! })),
      { id: "destination", label: "Destination", location: destinationLocation },
    ];

    const stopResults: StopWeatherResult[] = [];

    for (let i = 0; i < allStops.length; i++) {
      const stop = allStops[i];
      setLoadingStep(
        `Fetching weather for ${stop.label} (${i + 1} of ${allStops.length})...`
      );

      try {
        const loc = {
          id: stop.id,
          name: stop.location.displayName,
          latitude: stop.location.latitude,
          longitude: stop.location.longitude,
          isPreset: false,
        };

        // Fetch weather + air quality in parallel
        const [weatherData, airQualityData] = await Promise.all([
          WeatherService.fetchWeatherData(loc).catch(() => null),
          WeatherService.fetchAirQualityData(loc).catch(() => null),
        ]);

        // Get the full health score with factor details
        const healthScore = HealthScoreCalculator.calculateOverallScore(
          weatherData,
          airQualityData
        );

        // Calculate 4-hour averages from hourly forecast starting at journeyTime
        const startHour = parseInt(journeyTime.split(":")[0], 10);
        const hourlyData = weatherData?.hourlyForecast || [];

        // Find the matching date in the forecast
        const dateStr = journeyDate;
        const relevantHours = hourlyData.filter((h) => {
          const hourDate = h.time.split("T")[0];
          const hourNum = parseInt(h.time.split("T")[1]?.split(":")[0] || "0", 10);
          return hourDate === dateStr && hourNum >= startHour && hourNum < startHour + 4;
        });

        // If no matching hours (e.g. date is not today), use current data
        let avgTemp = weatherData?.temperature || 0;
        let avgHumidity = weatherData?.humidity || 0;
        let avgPressure = weatherData?.pressure || 0;
        let avgWind = weatherData?.windSpeed || 0;
        let avgUV = weatherData?.uvIndex || 0;
        let avgPrecip = weatherData?.precipitation || 0;

        if (relevantHours.length > 0) {
          avgTemp =
            relevantHours.reduce((sum, h) => sum + h.temperature, 0) /
            relevantHours.length;
          avgWind =
            relevantHours.reduce((sum, h) => sum + h.windSpeed, 0) /
            relevantHours.length;
          avgPrecip =
            relevantHours.reduce((sum, h) => sum + h.precipitation, 0) /
            relevantHours.length;
          // humidity/pressure/UV may not be in hourly — use current as fallback
        }

        stopResults.push({
          stopId: stop.id,
          stopLabel: stop.label,
          locationName: stop.location.displayName.split(",").slice(0, 2).join(","),
          weather: weatherData,
          airQuality: airQualityData,
          factorDetails: healthScore.factorDetails,
          overallLevel: healthScore.level,
          summaryTitle: healthScore.summaryTitle,
          mainConcerns: healthScore.mainConcerns,
          avgTemp: Math.round(avgTemp * 10) / 10,
          avgHumidity: Math.round(avgHumidity),
          avgPressure: Math.round(avgPressure * 10) / 10,
          avgWind: Math.round(avgWind * 10) / 10,
          avgUV: Math.round(avgUV * 10) / 10,
          avgPrecip: Math.round(avgPrecip * 100) / 100,
        });
      } catch (err) {
        console.error(`Failed to fetch weather for ${stop.label}:`, err);
        stopResults.push({
          stopId: stop.id,
          stopLabel: stop.label,
          locationName: stop.location.displayName.split(",").slice(0, 2).join(","),
          weather: null,
          airQuality: null,
          factorDetails: [],
          overallLevel: "safe",
          summaryTitle: "Unable to fetch weather",
          mainConcerns: ["Weather data unavailable for this location"],
          avgTemp: 0,
          avgHumidity: 0,
          avgPressure: 0,
          avgWind: 0,
          avgUV: 0,
          avgPrecip: 0,
        });
      }
    }

    setResults(stopResults);
    setIsLoading(false);
    setLoadingStep("");
  };

  return (
    <div className="min-h-screen bg-[#1d6a8d] pb-24 px-4">
      <div className="max-w-2xl mx-auto py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-[#2d9abe] rounded-full mb-4">
            <Navigation className="w-8 h-8 text-white" aria-hidden="true" />
          </div>
          <h1 className="text-4xl font-bold text-white mb-2">Journey Guide</h1>
          <p className="text-white text-lg">
            Plan your journey and see personalised weather alerts for each stop
          </p>
        </div>

        {/* Journey Input Form */}
        <Card className="p-6 mb-6 bg-white">
          <div className="space-y-5">
            {/* Start Point */}
            <LocationSearch
              label="Start"
              id="journey-start"
              value={startLocation}
              onSelect={setStartLocation}
              onClear={() => setStartLocation(null)}
              placeholder="Where are you starting from?"
              testId="location-search-start"
            />

            {/* Intermediate Stops */}
            {intermediateStops.map((stop, index) => (
              <div key={stop.id} className="relative">
                <LocationSearch
                  label={`Stop ${index + 1}`}
                  id={`journey-stop-${stop.id}`}
                  value={stop.location}
                  onSelect={(loc) => updateStopLocation(stop.id, loc)}
                  onClear={() => clearStopLocation(stop.id)}
                  placeholder="Search for a stop..."
                  testId={`location-search-stop-${index}`}
                />
                <button
                  type="button"
                  onClick={() => removeStop(stop.id)}
                  className="absolute top-0 right-0 p-2 text-[#c24b4c] hover:bg-red-50 rounded-lg min-w-[44px] min-h-[44px] flex items-center justify-center"
                  aria-label={`Remove stop ${index + 1}`}
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            ))}

            {/* Add Stop Button */}
            <Button
              type="button"
              variant="outline"
              onClick={addStop}
              className="w-full h-12 border-2 border-dashed border-[#2d9abe] text-[#1d6a8d] font-bold hover:bg-[#cce4f0]"
              data-testid="button-add-stop"
            >
              <Plus className="w-5 h-5 mr-2" aria-hidden="true" />
              Add a Stop
            </Button>

            {/* Destination */}
            <LocationSearch
              label="Destination"
              id="journey-destination"
              value={destinationLocation}
              onSelect={setDestinationLocation}
              onClear={() => setDestinationLocation(null)}
              placeholder="Where are you heading?"
              testId="location-search-destination"
            />

            {/* Date and Time */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="journey-date"
                  className="block text-base font-bold text-[#00416b] mb-2"
                >
                  <Calendar className="w-4 h-4 inline mr-1" aria-hidden="true" />
                  Date
                </label>
                <input
                  id="journey-date"
                  type="date"
                  value={journeyDate}
                  onChange={(e) => setJourneyDate(e.target.value)}
                  min={today}
                  max={maxDate}
                  className="w-full h-14 px-3 text-base rounded-lg border-2 border-[#2d9abe] bg-white text-[#00416b] font-bold"
                  data-testid="input-journey-date"
                />
              </div>
              <div>
                <label
                  htmlFor="journey-time"
                  className="block text-base font-bold text-[#00416b] mb-2"
                >
                  <Clock className="w-4 h-4 inline mr-1" aria-hidden="true" />
                  Start Time
                </label>
                <input
                  id="journey-time"
                  type="time"
                  value={journeyTime}
                  onChange={(e) => setJourneyTime(e.target.value)}
                  className="w-full h-14 px-3 text-base rounded-lg border-2 border-[#2d9abe] bg-white text-[#00416b] font-bold"
                  data-testid="input-journey-time"
                />
              </div>
            </div>

            <p className="text-sm text-[#1a7fa3] font-bold">
              Weather shown covers the 4 hours from your start time at each location.
              You can plan up to 7 days ahead.
            </p>

            {/* Search Button */}
            <Button
              onClick={handleSearch}
              disabled={!canSearch || isLoading}
              className="w-full h-14 text-xl font-bold bg-[#05426a] hover:bg-[#00416b] text-white disabled:opacity-50"
              data-testid="button-search-journey"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-6 h-6 mr-2 animate-spin" aria-hidden="true" />
                  Checking Weather...
                </>
              ) : (
                <>
                  <Navigation className="w-6 h-6 mr-2" aria-hidden="true" />
                  Check Journey Weather
                </>
              )}
            </Button>
          </div>
        </Card>

        {/* Loading State */}
        {isLoading && (
          <Card className="p-6 mb-6 bg-white text-center">
            <Loader2 className="w-10 h-10 text-[#2d9abe] animate-spin mx-auto mb-3" aria-hidden="true" />
            <p className="text-[#00416b] font-bold text-lg" aria-live="polite">
              {loadingStep}
            </p>
          </Card>
        )}

        {/* Results */}
        {!isLoading && results.length > 0 && (
          <div className="space-y-4" aria-label="Journey weather results">
            <h2 className="text-2xl font-bold text-white text-center mb-4">
              Weather for {format(new Date(journeyDate), "EEEE, d MMMM yyyy")} from{" "}
              {journeyTime}
            </h2>

            {results.map((result, index) => {
              const isExpanded = expandedStops.has(result.stopId);
              const amberRedFactors = result.factorDetails.filter(
                (f) => f.severity === "moderate" || f.severity === "problematic"
              );
              const greenFactors = result.factorDetails.filter(
                (f) => f.severity === "safe"
              );
              const shapeSeverity = toShapeSeverity(result.overallLevel);

              return (
                <div key={result.stopId}>
                  {/* Connector line between stops */}
                  {index > 0 && (
                    <div className="flex justify-center my-2">
                      <div className="w-0.5 h-8 bg-white/40" />
                    </div>
                  )}

                  <Card
                    className={`border-2 overflow-hidden ${severityBg(result.overallLevel)}`}
                    data-testid={`result-card-${result.stopId}`}
                  >
                    <CardContent className="p-0">
                      {/* Stop Header */}
                      <div className="p-4 flex items-center gap-3">
                        <div className="flex-shrink-0">
                          <SeverityShape severity={shapeSeverity} size={32} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                                result.stopId === "start"
                                  ? "bg-[#05426a] text-white"
                                  : result.stopId === "destination"
                                  ? "bg-[#05426a] text-white"
                                  : "bg-[#2d9abe] text-white"
                              }`}
                            >
                              {result.stopLabel}
                            </span>
                          </div>
                          <p className={`text-lg font-bold ${severityText(result.overallLevel)} mt-1`}>
                            {result.locationName}
                          </p>
                          <p className={`text-sm font-bold ${severityText(result.overallLevel)} opacity-80`}>
                            {result.summaryTitle}
                          </p>
                        </div>
                      </div>

                      {/* Quick Stats Row */}
                      <div className="px-4 pb-3 flex flex-wrap gap-3 text-sm font-bold text-[#05426a]">
                        <span className="flex items-center gap-1">
                          <Thermometer className="w-4 h-4" aria-hidden="true" />
                          {result.avgTemp}°C
                        </span>
                        <span className="flex items-center gap-1">
                          <Wind className="w-4 h-4" aria-hidden="true" />
                          {Math.round(result.avgWind * 0.621371)} mph
                        </span>
                        <span className="flex items-center gap-1">
                          <Droplets className="w-4 h-4" aria-hidden="true" />
                          {result.avgHumidity}%
                        </span>
                        <span className="flex items-center gap-1">
                          <Gauge className="w-4 h-4" aria-hidden="true" />
                          {result.avgPressure} hPa
                        </span>
                        {result.avgUV > 0 && (
                          <span className="flex items-center gap-1">
                            <Sun className="w-4 h-4" aria-hidden="true" />
                            UV {result.avgUV}
                          </span>
                        )}
                      </div>

                      {/* Amber/Red Factors (always shown) */}
                      {amberRedFactors.length > 0 && (
                        <div className="px-4 pb-3">
                          <p className="text-sm font-bold text-[#05426a] mb-2">
                            Weather alerts for your conditions:
                          </p>
                          <div className="space-y-2">
                            {amberRedFactors.map((factor) => (
                              <div
                                key={factor.name}
                                className={`flex items-start gap-2 p-2 rounded-lg ${
                                  factor.severity === "problematic"
                                    ? "bg-[#c24b4c]/10"
                                    : "bg-[#facc15]/10"
                                }`}
                              >
                                <SeverityShape
                                  severity={toShapeSeverity(factor.severity)}
                                  size={16}
                                />
                                <div className="flex-1">
                                  <div className="flex items-center gap-2">
                                    {factorIcon(factor.name)}
                                    <span className="font-bold text-sm text-[#05426a]">
                                      {factorLabel(factor.name)}
                                    </span>
                                  </div>
                                  {factor.reason && (
                                    <p className="text-xs text-[#05426a] opacity-80 mt-0.5 ml-7">
                                      {factor.reason}
                                    </p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {amberRedFactors.length === 0 && (
                        <div className="px-4 pb-3">
                          <p className="text-sm font-bold text-[#05426a]">
                            No weather concerns for your conditions at this location.
                          </p>
                        </div>
                      )}

                      {/* Expand/Collapse Green Factors */}
                      {greenFactors.length > 0 && (
                        <div className="border-t border-[#05426a]/10">
                          <button
                            type="button"
                            onClick={() => toggleExpand(result.stopId)}
                            className="w-full px-4 py-3 flex items-center justify-center gap-2 text-sm font-bold text-[#05426a] hover:bg-white/30 transition-colors"
                            aria-expanded={isExpanded}
                            aria-label={
                              isExpanded
                                ? `Hide safe indicators for ${result.locationName}`
                                : `Show ${greenFactors.length} safe indicators for ${result.locationName}`
                            }
                            data-testid={`button-expand-${result.stopId}`}
                          >
                            {isExpanded ? (
                              <>
                                Hide safe indicators
                                <ChevronUp className="w-4 h-4" aria-hidden="true" />
                              </>
                            ) : (
                              <>
                                Show {greenFactors.length} safe indicator
                                {greenFactors.length !== 1 ? "s" : ""}
                                <ChevronDown className="w-4 h-4" aria-hidden="true" />
                              </>
                            )}
                          </button>

                          {isExpanded && (
                            <div className="px-4 pb-4 space-y-2">
                              {greenFactors.map((factor) => (
                                <div
                                  key={factor.name}
                                  className="flex items-start gap-2 p-2 rounded-lg bg-[#22c55e]/10"
                                >
                                  <SeverityShape severity="good" size={16} />
                                  <div className="flex-1">
                                    <div className="flex items-center gap-2">
                                      {factorIcon(factor.name)}
                                      <span className="font-bold text-sm text-[#05426a]">
                                        {factorLabel(factor.name)}
                                      </span>
                                    </div>
                                    {factor.reason && (
                                      <p className="text-xs text-[#05426a] opacity-80 mt-0.5 ml-7">
                                        {factor.reason}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              );
            })}

            {/* Attribution */}
            <p className="text-center text-white/60 text-xs mt-4">
              Weather data from Open-Meteo. Location search by OpenStreetMap Nominatim.
              Health indices based on Environmental Insight Partners research.
            </p>
          </div>
        )}

        {/* Empty state after search */}
        {!isLoading && hasSearched && results.length === 0 && (
          <Card className="p-6 bg-white text-center">
            <AlertTriangle className="w-10 h-10 text-[#ffd762] mx-auto mb-3" aria-hidden="true" />
            <p className="text-[#00416b] font-bold text-lg">
              Could not fetch weather data for your journey.
            </p>
            <p className="text-[#1a7fa3] mt-2">
              Please check your locations and try again.
            </p>
          </Card>
        )}
      </div>
    </div>
  );
}
