import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Navigation, Droplet, Wind, Gauge, Sun, CloudRain, Cloud, Sunrise, Flower2, Factory, Thermometer, AlertTriangle, Wind as WindIcon, Info, HelpCircle, Eye, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { WeatherService } from "@/lib/weatherService";
import { Units } from "@/lib/units";
import { LocalStorageManager } from "@/lib/localStorage";
import { 
  getTemperatureSeverity as getConditionTempSeverity, 
  getHumiditySeverity as getConditionHumiditySeverity,
  getPressureSeverity as getConditionPressureSeverity,
  getWindSeverity as getConditionWindSeverity,
  getAdjustedThresholds,
  getActiveConditionNames
} from "@/lib/conditionThresholds";
import { DEFAULT_LOCATIONS } from "@shared/schema";
import type { WeatherData, AirQualityData } from "@shared/schema";
import { HealthScoreCalculator, type FactorDetail } from "@/lib/healthScoreCalculator";
import { getWeatherIcon, getMoodFromHealthScore } from "@/lib/weatherIconMapper";
import { useLocation } from "@/contexts/LocationContext";
import { ForecastRiskCards } from "@/components/ForecastRiskCards";
import { PollenUVCard } from "@/components/PollenUVCard";
import { HourlyForecast } from "@/components/HourlyForecast";
import { WeatherSymptomCorrelation } from "@/components/WeatherSymptomCorrelation";
import { NotificationService } from "@/lib/notificationService";
import { getWeatherCodeInfo, degreesToCardinal8, formatVisibility, getVisibilitySeverity } from "@/lib/weatherCodes";
import { QuickCheckIn } from "@/components/QuickCheckIn";
import { RainNowcast } from "@/components/RainNowcast";
import { SevereWeatherAlert } from "@/components/SevereWeatherAlert";

export function Home() {
  const { currentLocation, status: locationStatus, error: locationError, requestLocation, updateCurrentWeather } = useLocation();
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [airQualityData, setAirQualityData] = useState<AirQualityData | null>(null);
  const [bpfData, setBpfData] = useState<{ nearestLocation?: { name: string; distance: number }; data?: any } | null>(null);
  const [loading, setLoading] = useState(false);
  const [showThresholds, setShowThresholds] = useState(false);
  const [showWelcome, setShowWelcome] = useState(!LocalStorageManager.isOnboardingComplete());
  const [showLegend, setShowLegend] = useState(false);
  
  const unitPrefs = Units.getPreferences();
  
  const dismissWelcome = () => {
    LocalStorageManager.setOnboardingComplete(true);
    setShowWelcome(false);
  };

  useEffect(() => {
    if (currentLocation) {
      loadWeatherData();
    }
  }, [currentLocation]);

  const loadWeatherData = async () => {
    if (!currentLocation) {
      return;
    }

    setLoading(true);
    try {
      const location = {
        id: 'gps',
        name: currentLocation.locationName || 'Current Location',
        latitude: currentLocation.latitude,
        longitude: currentLocation.longitude,
        isPreset: false,
      };
      
      const weather = await WeatherService.fetchWeatherData(location);
      setWeatherData(weather);
      
      let airQuality: AirQualityData | null = null;
      try {
        airQuality = await WeatherService.fetchAirQualityData(location);
        setAirQualityData(airQuality);
      } catch (aqError) {
        setAirQualityData(null);
      }

      // Fetch Met Office BPF data in background (UK only, 55 calls/day)
      WeatherService.fetchProbabilisticForecast(location)
        .then(result => setBpfData(result))
        .catch(() => setBpfData(null));

      NotificationService.checkWeatherAndAlert(weather, airQuality);
      
      const score = HealthScoreCalculator.calculateOverallScore(weather, airQuality);
      updateCurrentWeather({
        temperature: weather.temperature,
        humidity: weather.humidity,
        pressure: weather.pressure,
        healthLevel: score.level,
      });
    } catch (error) {
      console.error("Failed to load weather data:", error);
      setWeatherData(null);
      setAirQualityData(null);
    } finally {
      setLoading(false);
    }
  };

  const healthScore = HealthScoreCalculator.calculateOverallScore(weatherData, airQualityData);
  
  const windChill = weatherData 
    ? WeatherService.calculateWindChill(weatherData.temperature, weatherData.windSpeed)
    : null;

  const isNightTime = () => {
    if (!weatherData) return false;
    const hour = new Date().getHours();
    return hour < 6 || hour >= 20;
  };

  const mood = getMoodFromHealthScore(healthScore.level);
  const weatherIconPath = getWeatherIcon({
    condition: healthScore.weatherCondition,
    mood,
    isNight: isNightTime()
  });
  const ringColor = healthScore.ringColor;
  
  // Calculate pressure normalized to 0-1 range (assuming 980-1040 mb range)
  const getPressureNormalized = () => {
    if (!weatherData) return 0.5;
    const pressure = weatherData.pressure;
    const minPressure = 980;
    const maxPressure = 1040;
    return Math.max(0, Math.min(1, (pressure - minPressure) / (maxPressure - minPressure)));
  };

  const pressureNorm = getPressureNormalized();
  
  return (
    <div className="min-h-screen bg-[#1d6a8d] pb-24 px-4 overflow-hidden">
      {/* Welcome Overlay for First-Time Users */}
      {showWelcome && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <Card className="bg-white max-w-md p-6 rounded-xl shadow-2xl">
            <div className="text-center">
              <div className="w-16 h-16 bg-[#1d6a8d] rounded-full flex items-center justify-center mx-auto mb-4">
                <Sun className="w-10 h-10 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-[#05426a] mb-3">Welcome to Weather Flare</h2>
              <p className="text-gray-600 mb-4">
                Track how weather affects your health. This app shows you which environmental factors 
                (temperature, humidity, pressure, air quality) might be triggering your symptoms.
              </p>
              <div className="space-y-2 text-left mb-6 bg-gray-50 p-4 rounded-lg">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-[#acd7bf]" />
                  <span className="text-sm text-gray-700">Green = Good conditions</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded bg-[#ffd762]" />
                  <span className="text-sm text-gray-700">Yellow = Take care</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-0 h-0 border-l-[8px] border-r-[8px] border-b-[14px] border-l-transparent border-r-transparent border-b-[#c24b4c]" />
                  <span className="text-sm text-gray-700">Red triangle = Tricky conditions</span>
                </div>
              </div>
              <Button 
                onClick={dismissWelcome}
                className="w-full bg-[#1d6a8d] hover:bg-[#05426a]"
                data-testid="button-dismiss-welcome"
              >
                Get Started
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Legend Dialog */}
      <Dialog open={showLegend} onOpenChange={setShowLegend}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-[#05426a]">Understanding the Display</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <h3 className="font-bold text-[#05426a] mb-2">Traffic Light System</h3>
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-[#acd7bf] border-2 border-white shadow" />
                  <div>
                    <span className="font-medium">Green Circle</span>
                    <p className="text-sm text-gray-600">Safe - good conditions for you</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded bg-[#ffd762] border-2 border-white shadow" />
                  <div>
                    <span className="font-medium">Yellow Square</span>
                    <p className="text-sm text-gray-600">Moderate - take some care</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-0 h-0 border-l-[16px] border-r-[16px] border-b-[28px] border-l-transparent border-r-transparent border-b-[#c24b4c]" />
                  <div>
                    <span className="font-medium">Red Triangle</span>
                    <p className="text-sm text-gray-600">Tricky - conditions may affect you</p>
                  </div>
                </div>
              </div>
            </div>
            <div>
              <h3 className="font-bold text-[#05426a] mb-2">Main Circle</h3>
              <p className="text-sm text-gray-600">
                The large circle shows which factors are at their worst level. The ring color 
                reflects your overall conditions (green = good day, yellow = moderate, red = tricky day).
              </p>
            </div>
            <div>
              <h3 className="font-bold text-[#05426a] mb-2">Icons</h3>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="flex items-center gap-2"><Thermometer className="w-4 h-4" /> Temperature</div>
                <div className="flex items-center gap-2"><Droplet className="w-4 h-4" /> Humidity</div>
                <div className="flex items-center gap-2"><Gauge className="w-4 h-4" /> Pressure</div>
                <div className="flex items-center gap-2"><Wind className="w-4 h-4" /> Wind</div>
                <div className="flex items-center gap-2"><Sun className="w-4 h-4" /> UV Index</div>
                <div className="flex items-center gap-2"><Factory className="w-4 h-4" /> Air Quality</div>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <section aria-label="Home page content">
      <div className="container mx-auto py-8 max-w-xl">
        {/* Header */}
        <header className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-3">
            <Button
              data-testid="button-detect-location"
              onClick={requestLocation}
              disabled={locationStatus === 'loading'}
              variant="ghost"
              size="sm"
              className="text-white hover:bg-[#05426a]"
            >
              <Navigation className={`w-4 h-4 mr-2 ${locationStatus === 'loading' ? 'animate-spin' : ''}`} />
              {locationStatus === 'loading' ? 'Detecting...' : 'Update Location'}
            </Button>
            <Button
              data-testid="button-show-legend"
              onClick={() => setShowLegend(true)}
              variant="ghost"
              size="sm"
              className="text-white hover:bg-[#05426a]"
            >
              <HelpCircle className="w-4 h-4 mr-1" />
              Help
            </Button>
          </div>
          <h1 className="text-4xl font-bold text-white mb-2" data-testid="text-current-location">
            {currentLocation?.locationName || 'Enable Location'}
          </h1>
          <div className="text-white text-lg font-bold" data-testid="text-datetime">
            {new Date().toLocaleDateString('en-GB', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            })}
          </div>
          {weatherData && (
            <div className="text-white/90 text-xl mt-1" data-testid="text-weather-description">
              {(() => {
                const hour = new Date().getHours();
                const isNight = hour < 6 || hour >= 20;
                const info = getWeatherCodeInfo(weatherData.weatherCode, isNight);
                return `${info.icon} ${info.description}`;
              })()}
              {weatherData.temperature !== undefined && (
                <span className="ml-2 font-bold">{Math.round(weatherData.temperature)}°C</span>
              )}
            </div>
          )}
        </header>

        {/* Severe Weather Alerts — top of page for safety */}
        {weatherData && (
          <SevereWeatherAlert weatherData={weatherData} />
        )}

        {/* Quick Check-In — one-tap mood log */}
        <div className="mb-6">
          <QuickCheckIn />
        </div>

        {loading ? (
          <div className="text-center py-20">
            <p className="text-white text-lg">Loading weather data...</p>
          </div>
        ) : weatherData ? (
          <section aria-label="Weather and health data">
          <div className="relative">{/* Clean layout without decorative clouds */}

            {/* Main Weather Icon Circle with THICK Ring - Shows Multiple Problematic Factors */}
            <div className="flex justify-center mb-8 relative z-10">
              <div 
                className="relative rounded-full flex items-center justify-center shadow-2xl"
                style={{
                  width: '300px',
                  height: '300px',
                  background: ringColor,
                  padding: '24px'
                }}
                data-testid="weather-icon-main"
              >
                <div className="w-full h-full bg-[#1d6a8d] rounded-full flex items-center justify-center p-4">
                  {(() => {
                    // Map factor names to their icons
                    const getFactorIcon = (factorName: string) => {
                      switch (factorName) {
                        case 'temperature': return Thermometer;
                        case 'humidity': return Droplet;
                        case 'wind': return WindIcon;
                        case 'pressure': return Gauge;
                        case 'uv': return Sun;
                        case 'precipitation': return CloudRain;
                        case 'cloudCover': return Cloud;
                        case 'daylight': return Sunrise;
                        case 'aqi':
                        case 'pm25':
                        case 'pm10':
                        case 'ozone':
                        case 'no2':
                          return Factory;
                        default: return AlertTriangle;
                      }
                    };
                    
                    // Get all factors that match the current severity level
                    // Exclude daylight per user request - it's tracked in detailed metrics only
                    const currentLevelFactors = healthScore.factorDetails
                      .filter(f => f.severity === healthScore.level && f.name !== 'daylight')
                      .slice(0, 4);
                    
                    // If no factors at current level, or all safe, show sun
                    if (currentLevelFactors.length === 0 || healthScore.level === 'safe') {
                      return <Sun className="w-48 h-48 text-white" />;
                    }
                    
                    // Get the icons for the factors at this severity level
                    const concernIcons = currentLevelFactors.map(f => getFactorIcon(f.name));
                    
                    // Show 1-4 icons in a grid pattern
                    if (concernIcons.length === 1) {
                      const Icon = concernIcons[0];
                      return <Icon className="w-48 h-48 text-white" />;
                    } else if (concernIcons.length === 2) {
                      return (
                        <div className="flex gap-3">
                          {concernIcons.map((Icon, i) => <Icon key={i} className="w-24 h-24 text-white" />)}
                        </div>
                      );
                    } else if (concernIcons.length === 3) {
                      const [Icon1, Icon2, Icon3] = concernIcons;
                      return (
                        <div className="flex flex-col gap-2">
                          <div className="flex justify-center">
                            <Icon1 className="w-20 h-20 text-white" />
                          </div>
                          <div className="flex gap-3 justify-center">
                            <Icon2 className="w-20 h-20 text-white" />
                            <Icon3 className="w-20 h-20 text-white" />
                          </div>
                        </div>
                      );
                    } else {
                      // 4 icons in a 2x2 grid
                      const [Icon1, Icon2, Icon3, Icon4] = concernIcons;
                      return (
                        <div className="flex flex-col gap-3">
                          <div className="flex gap-3 justify-center">
                            <Icon1 className="w-20 h-20 text-white" />
                            <Icon2 className="w-20 h-20 text-white" />
                          </div>
                          <div className="flex gap-3 justify-center">
                            <Icon3 className="w-20 h-20 text-white" />
                            <Icon4 className="w-20 h-20 text-white" />
                          </div>
                        </div>
                      );
                    }
                  })()}
                </div>
              </div>
            </div>

            {/* All Weather Data - Color-Coded Geometric Shapes */}
            <div className="space-y-6 mb-6">
              {/* Helper function for severity */}
              {(() => {
                const getSeverity = (value: number, safeLow: number, safeHigh: number, modLow: number, modHigh: number): "safe" | "moderate" | "problematic" => {
                  if (value >= safeLow && value <= safeHigh) return "safe";
                  if (value >= modLow && value <= modHigh) return "moderate";
                  return "problematic";
                };
                
                const MetricIcon = ({ label, value, unit, icon: Icon, severity, testId, shape = "auto" }: { label: string; value: number; unit?: string; icon: any; severity: "safe" | "moderate" | "problematic"; testId: string; shape?: "auto" | "triangle" | "polygon" }) => {
                  const getBgColor = () => {
                    switch (severity) {
                      case "safe": return "bg-[#acd7bf]";
                      case "moderate": return "bg-[#ffd762]";
                      case "problematic": return "bg-[#c24b4c]";
                    }
                  };
                  
                  const getHexColor = () => {
                    switch (severity) {
                      case "safe": return "#acd7bf";
                      case "moderate": return "#ffd762";
                      case "problematic": return "#c24b4c";
                    }
                  };
                  
                  const getAriaLabel = () => {
                    return `${label}: ${value}${unit || ''}, severity level: ${severity}`;
                  };
                  
                  // Text color based on severity - WCAG compliant
                  const getTextColor = () => {
                    if (severity === "moderate") return "text-[#05426a]";
                    if (severity === "problematic") return "text-white";
                    return "text-[#05426a]";
                  };
                  
                  // Determine which shape to use
                  const renderShape = shape === "auto" ? (severity === "problematic" ? "triangle" : shape) : shape;
                  
                  // Polygon (Wind Chill) - Hexagon with thin white border
                  // Sized to match adjacent circle metrics
                  if (renderShape === "polygon") {
                    return (
                      <div className="flex flex-col items-center gap-2" data-testid={testId}>
                        <div
                          className="relative flex items-center justify-center w-24 h-24 sm:w-32 sm:h-32"
                          role="status"
                          aria-label={getAriaLabel()}
                        >
                          {/* Hexagon polygon - thin border matching circle border-4 */}
                          <svg
                            width="100%"
                            height="100%"
                            viewBox="0 0 128 128"
                            className="absolute top-0 left-0"
                            style={{ filter: 'drop-shadow(0 4px 6px rgba(0, 0, 0, 0.3))' }}
                          >
                            {/* Thin white border (outer hexagon) */}
                            <polygon
                              points="64,8 112,36 112,92 64,120 16,92 16,36"
                              fill="white"
                              stroke="white"
                              strokeWidth="2"
                              strokeLinejoin="round"
                            />
                            {/* Inner hexagon - closer to outer for thinner border */}
                            <polygon
                              points="64,14 107,39 107,89 64,114 21,89 21,39"
                              fill={getHexColor()}
                              stroke="none"
                            />
                          </svg>
                          {/* Content */}
                          <div className="relative z-10 flex flex-col items-center justify-center gap-1 sm:gap-2">
                            <Icon className="w-5 h-5 sm:w-7 sm:h-7 text-white" strokeWidth={2.5} aria-hidden="true" />
                            <div className="text-lg sm:text-2xl font-bold text-white leading-tight">{value}<span className="text-sm sm:text-lg ml-0.5">{unit}</span></div>
                          </div>
                        </div>
                        <div className="text-sm sm:text-base font-bold text-white text-center">{label}</div>
                      </div>
                    );
                  }
                  
                  // Problematic - Red Triangle with thin white border (UK Road Warning Style)
                  // WCAG 2.1 AA: Matched to circle width for consistency
                  if (renderShape === "triangle") {
                    return (
                      <div className="flex flex-col items-center gap-2" data-testid={testId}>
                        <div 
                          className="relative flex items-center justify-center w-24 h-24 sm:w-32 sm:h-32"
                          role="status"
                          aria-label={getAriaLabel()}
                        >
                          {/* UK Warning Sign Triangle - responsive, same width as circles */}
                          <svg
                            width="100%"
                            height="100%"
                            viewBox="0 0 128 128"
                            className="absolute top-0 left-0"
                            style={{ filter: 'drop-shadow(0 4px 6px rgba(0, 0, 0, 0.3))' }}
                          >
                            {/* Thin white border (outer triangle) */}
                            <path
                              d="M 64 8 L 120 112 Q 122 116 118 118 L 10 118 Q 6 116 8 112 L 64 8 Z"
                              fill="white"
                              stroke="white"
                              strokeWidth="2"
                              strokeLinejoin="round"
                            />
                            {/* Deep red fill (inner triangle) */}
                            <path
                              d="M 64 18 L 112 108 Q 114 112 110 112 L 18 112 Q 14 112 16 108 L 64 18 Z"
                              fill="#b91c1c"
                              stroke="none"
                            />
                          </svg>
                          {/* Content - WCAG spacing guidelines */}
                          <div className="relative z-10 flex flex-col items-center justify-center gap-0.5 sm:gap-1" style={{ marginTop: '16px' }}>
                            <Icon className="w-5 h-5 sm:w-7 sm:h-7 text-white" strokeWidth={2.5} aria-hidden="true" />
                            <div className="text-lg sm:text-xl font-bold text-white leading-tight">{value}<span className="text-sm sm:text-base ml-0.5">{unit}</span></div>
                          </div>
                        </div>
                        <div className="text-sm sm:text-base font-bold text-white text-center">{label}</div>
                      </div>
                    );
                  }
                  
                  // Safe (Circle) or Moderate (Square) with Border
                  // WCAG 2.1 AA: Generous internal padding for visual clarity
                  return (
                    <div className="flex flex-col items-center gap-2" data-testid={testId}>
                      <div 
                        className={`w-24 h-24 sm:w-32 sm:h-32 ${severity === "safe" ? "rounded-full" : "rounded-lg"} ${getBgColor()} flex flex-col items-center justify-center gap-1 sm:gap-2 shadow-lg border-4 border-white p-3 sm:p-4`}
                        role="status"
                        aria-label={getAriaLabel()}
                      >
                        <Icon className={`w-6 h-6 sm:w-8 sm:h-8 ${getTextColor()}`} strokeWidth={2.5} aria-hidden="true" />
                        <div className={`text-lg sm:text-2xl font-bold ${getTextColor()} leading-tight`}>{value}<span className="text-sm sm:text-lg ml-0.5">{unit}</span></div>
                      </div>
                      <div className="text-sm sm:text-base font-bold text-white text-center">{label}</div>
                    </div>
                  );
                };

                // CONDITION-AWARE THRESHOLDS - adjusted based on user's medical conditions
                // These use the imported functions that consider fibromyalgia, EDS, migraine, asthma sensitivities
                const getTempSeverity = getConditionTempSeverity;
                const getPressureSeverity = getConditionPressureSeverity;
                const getHumiditySeverity = getConditionHumiditySeverity;
                const getWindSeverity = getConditionWindSeverity;
                
                const activeConditions = getActiveConditionNames();
                const adjustedThresholds = getAdjustedThresholds();
                
                // UV Index: <3 safe, 3-6 moderate, >6 problematic
                const getUVSeverity = (uv: number): "safe" | "moderate" | "problematic" => {
                  if (uv < 3) return "safe";
                  if (uv >= 3 && uv < 6) return "moderate";
                  return "problematic";
                };
                
                // Cloud Cover: 0-40% safe, 40-80% moderate, >80% problematic (CloudCover-Index)
                const getCloudSeverity = (clouds: number): "safe" | "moderate" | "problematic" => {
                  if (clouds <= 40) return "safe";
                  if (clouds > 40 && clouds <= 80) return "moderate";
                  return "problematic";
                };
                
                // Precipitation: <2mm safe, 2-10mm moderate, >10mm problematic (Wetness-Index)
                const getPrecipSeverity = (precip: number): "safe" | "moderate" | "problematic" => {
                  if (precip < 2) return "safe";
                  if (precip >= 2 && precip < 10) return "moderate";
                  return "problematic";
                };
                
                // PM2.5: ≤35 safe, 36-53 moderate, >53 problematic (Defra DAQI)
                const getPM25Severity = (pm25: number): "safe" | "moderate" | "problematic" => {
                  if (pm25 <= 35) return "safe";
                  if (pm25 > 35 && pm25 <= 53) return "moderate";
                  return "problematic";
                };
                
                // PM10: ≤50 safe, 51-75 moderate, >75 problematic (Defra DAQI)
                const getPM10Severity = (pm10: number): "safe" | "moderate" | "problematic" => {
                  if (pm10 <= 50) return "safe";
                  if (pm10 > 50 && pm10 <= 75) return "moderate";
                  return "problematic";
                };
                
                // Ozone: ≤100 safe, 101-160 moderate, >160 problematic (Defra DAQI - user requirement: 77 should be green)
                const getOzoneSeverity = (o3: number): "safe" | "moderate" | "problematic" => {
                  if (o3 <= 100) return "safe";
                  if (o3 > 100 && o3 <= 160) return "moderate";
                  return "problematic";
                };
                
                // NO2: ≤200 safe, 201-400 moderate, >400 problematic (Defra DAQI)
                const getNO2Severity = (no2: number): "safe" | "moderate" | "problematic" => {
                  if (no2 <= 200) return "safe";
                  if (no2 > 200 && no2 <= 400) return "moderate";
                  return "problematic";
                };
                
                // Daylight Duration — Phase 2 (EIP: no defined thresholds for SAD/daylight)
                // Capped at "safe" so it never drives the main score colour.
                // Informational only — actual SAD alerting is Phase 2.
                const getDaylightSeverity = (_hours: number): "safe" | "moderate" | "problematic" => {
                  return "safe";
                };

                return (
                  <>
                    {/* Temperature, Feels Like, Wind Chill & Pressure */}
                    <h3 className="text-white font-bold text-center text-lg mt-2 mb-1" role="heading" aria-level={2}>Temperature & Pressure</h3>
                    <p className="text-white/80 text-center text-sm mb-3">
                      {(weatherData.pressure || 1013) > 1022
                        ? "Great conditions — high pressure usually means a good day to be active"
                        : (weatherData.pressure || 1013) < 1009
                          ? "Low pressure may trigger joint pain and migraines — take it easy"
                          : "Stable conditions today"}
                    </p>
                    <div className="grid grid-cols-2 gap-4 mb-6">
                      <MetricIcon
                        label="Temperature"
                        value={Math.round(weatherData.temperature || 0)}
                        unit="°C"
                        icon={Thermometer}
                        severity={getTempSeverity(weatherData.temperature || 20)}
                        testId="metric-temperature"
                      />
                      <MetricIcon
                        label="Pressure"
                        value={Math.round(weatherData.pressure || 0)}
                        unit="mb"
                        icon={Gauge}
                        severity={getPressureSeverity(weatherData.pressure || 1013)}
                        testId="metric-pressure"
                      />
                      {weatherData.feelsLike && (
                        <MetricIcon
                          label="Feels Like"
                          value={Math.round(weatherData.feelsLike)}
                          unit="°C"
                          icon={Thermometer}
                          severity={getTempSeverity(weatherData.feelsLike)}
                          testId="metric-feels-like"
                        />
                      )}
                      {windChill && (
                        <MetricIcon
                          label="Wind Chill"
                          value={Math.round(windChill)}
                          unit="°C"
                          icon={Wind}
                          severity={getTempSeverity(windChill)}
                          testId="metric-wind-chill"
                          shape="polygon"
                        />
                      )}
                    </div>

                    {/* Primary Weather Conditions */}
                    <h3 className="text-white font-bold text-center text-lg mb-1" role="heading" aria-level={2}>Primary Conditions</h3>
                    <p className="text-white/80 text-center text-sm mb-3">High humidity affects breathing; wind and UV can worsen symptoms</p>
                    <div className="grid grid-cols-3 gap-3 sm:gap-6 mb-6">
                      <MetricIcon
                        label="Humidity"
                        value={Math.round(weatherData.humidity || 0)}
                        unit="%"
                        icon={Droplet}
                        severity={getHumiditySeverity(weatherData.humidity || 50)}
                        testId="metric-humidity"
                      />
                      <MetricIcon
                        label={`Wind ${degreesToCardinal8(weatherData.windDirection)}`}
                        value={Math.round((weatherData.windSpeed || 0) * 0.621371)}
                        unit="mph"
                        icon={Wind}
                        severity={getWindSeverity(weatherData.windSpeed || 0)}
                        testId="metric-wind"
                      />
                      <MetricIcon
                        label="UV Index"
                        value={Math.round(weatherData.uvIndex || 0)}
                        icon={Sun}
                        severity={getUVSeverity(weatherData.uvIndex || 0)}
                        testId="metric-uv"
                      />
                    </div>

                    {/* Rain Nowcast */}
                    {weatherData.minutely15 && weatherData.minutely15.length > 0 && (
                      <div className="mb-6">
                        <RainNowcast minutely15={weatherData.minutely15} />
                      </div>
                    )}

                    {/* Pollen & UV Card */}
                    <div className="mb-6">
                      <PollenUVCard weatherData={weatherData} airQualityData={airQualityData} />
                    </div>

                    {/* Additional Conditions */}
                    <h3 className="text-white font-bold text-center text-lg mb-1" role="heading" aria-level={2}>Additional Conditions</h3>
                    <p className="text-white/80 text-center text-sm mb-3">Rain, clouds, and daylight affect mood and energy levels</p>
                    <div className="grid grid-cols-3 gap-3 sm:gap-6 mb-6">
                      <MetricIcon
                        label="Rain"
                        value={weatherData.precipitation ? Math.round(weatherData.precipitation * 10) / 10 : 0}
                        unit="mm"
                        icon={CloudRain}
                        severity={getPrecipSeverity(weatherData.precipitation || 0)}
                        testId="metric-precipitation"
                      />
                      <MetricIcon
                        label="Clouds"
                        value={Math.round(weatherData.cloudCover || 0)}
                        unit="%"
                        icon={Cloud}
                        severity={getCloudSeverity(weatherData.cloudCover || 0)}
                        testId="metric-clouds"
                      />
                      <MetricIcon
                        label="Daylight"
                        value={Math.round(weatherData.daylightDuration || 0)}
                        unit="hrs"
                        icon={Sunrise}
                        severity={getDaylightSeverity(weatherData.daylightDuration || 0)}
                        testId="metric-daylight"
                      />
                    </div>

                    {/* Visibility & Pressure Trend */}
                    <div className="grid grid-cols-2 gap-4 mb-6">
                      {weatherData.visibility !== undefined && (
                        <MetricIcon
                          label={`Visibility · ${formatVisibility(weatherData.visibility).label}`}
                          value={formatVisibility(weatherData.visibility).value}
                          unit={formatVisibility(weatherData.visibility).unit}
                          icon={Eye}
                          severity={getVisibilitySeverity(weatherData.visibility)}
                          testId="metric-visibility"
                        />
                      )}
                      {(() => {
                        // Pressure trend from hourly data
                        const hourly = weatherData.hourlyForecast;
                        if (!hourly || hourly.length < 4) return null;
                        const now = new Date();
                        const currentHourIndex = hourly.findIndex(h => {
                          const hTime = new Date(h.time);
                          return hTime.getHours() === now.getHours();
                        });
                        const refIndex = Math.max(0, currentHourIndex - 3);
                        if (currentHourIndex < 0) return null;
                        const currentPressure = hourly[currentHourIndex]?.pressure;
                        const prevPressure = hourly[refIndex]?.pressure;
                        if (!currentPressure || !prevPressure) return null;
                        const trend = WeatherService.calculatePressureTrend(currentPressure, prevPressure);
                        const isSignificant = WeatherService.isPressureChangeSignificant(currentPressure, prevPressure);
                        const trendIcon = trend.includes("Rising") ? TrendingUp : trend.includes("Falling") ? TrendingDown : Minus;
                        return (
                          <MetricIcon
                            label="Pressure Trend"
                            value={trend.split(" ")[0]}
                            unit=""
                            icon={trendIcon}
                            severity={isSignificant ? "problematic" : "safe"}
                            testId="metric-pressure-trend"
                          />
                        );
                      })()}
                    </div>

                    {/* Vitamin D Tip for Low Sunlight */}
                    {(weatherData.daylightDuration || 0) < 10 && (
                      <div className="bg-[#ffd762] border-2 border-[#05426a] rounded-lg p-3 mb-6" data-testid="tip-vitamin-d">
                        <div className="flex items-start gap-2">
                          <Sun className="w-5 h-5 text-[#05426a] flex-shrink-0 mt-0.5" />
                          <div className="text-base font-bold text-[#05426a]">
                            <strong className="font-bold">UK Health Tip:</strong> With limited daylight, consider taking vitamin D supplements (10 micrograms daily recommended by NHS).
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Health Threshold Legend - Collapsible */}
                    <div className="mb-6">
                      <button
                        onClick={() => setShowThresholds(!showThresholds)}
                        className="flex items-center gap-2 mx-auto text-white bg-[#05426a] hover:bg-[#00416b] border-2 border-[#cce4f0] rounded-full px-4 py-2 transition-colors"
                        data-testid="button-toggle-thresholds"
                        aria-expanded={showThresholds}
                      >
                        <Info className="w-4 h-4" />
                        <span className="text-base font-bold">
                          {showThresholds ? 'Hide' : 'Show'} Health Thresholds Guide
                        </span>
                      </button>
                      
                      {showThresholds && (
                        <div className="bg-[#cce4f0] border-2 border-[#2d9abe] rounded-lg p-4 mt-3" data-testid="threshold-legend">
                          <h3 className="text-[#05426a] font-bold text-center text-lg mb-4">What The Weather Means For Your Health</h3>
                          
                          <div className="space-y-4 text-base font-bold text-[#05426a]">
                            {/* Temperature — NOAA Heat Index (EIP Index 1) */}
                            <div className="bg-white rounded-lg p-3 border-2 border-[#2d9abe]">
                              <div className="font-bold text-lg mb-2">🌡️ Temperature (Heat Risk)</div>
                              <p className="mb-2"><strong>What it is:</strong> How hot it feels, accounting for humidity (the NOAA Heat Index).</p>
                              <p className="mb-2"><strong>Why it matters:</strong> High heat causes exhaustion, dehydration, headaches, and heatstroke. Humidity makes it worse because sweat cannot cool you down.</p>
                              <p className="mb-2"><strong>What to do:</strong> Stay hydrated in heat. Take breaks from outdoor activity. Seek air-conditioned spaces.</p>
                              <div className="text-base font-bold mt-2">
                                <div>🟢 Safe: Heat index below 27°C</div>
                                <div>🟡 Watch out: Heat index 27-32°C (fatigue possible)</div>
                                <div>🔴 Problem: Heat index above 32°C (heatstroke risk)</div>
                              </div>
                            </div>

                            {/* Humidity */}
                            <div className="bg-white rounded-lg p-3 border-2 border-[#2d9abe]">
                              <div className="font-bold text-lg mb-2">💧 Humidity</div>
                              <p className="mb-2"><strong>What it is:</strong> How much moisture is in the air.</p>
                              <p className="mb-2"><strong>Why it matters:</strong> High humidity makes breathing harder, triggers asthma, migraines, makes you feel sticky and exhausted.</p>
                              <p className="mb-2"><strong>What to do:</strong> Stay indoors with AC or dehumidifier when high. Use air purifier if you can.</p>
                              <div className="text-base font-bold mt-2">
                                <div>🟢 Safe: Below 75% (adjusts per your conditions)</div>
                                <div>🟡 Watch out: 75-90% (may affect breathing)</div>
                                <div>🔴 Problem: Above 90% (likely to trigger symptoms)</div>
                              </div>
                            </div>

                            {/* Pressure */}
                            <div className="bg-white rounded-lg p-3 border-2 border-[#2d9abe]">
                              <div className="font-bold text-lg mb-2">⏲️ Air Pressure</div>
                              <p className="mb-2"><strong>What it is:</strong> Weight of air pressing down on you (barometric pressure).</p>
                              <p className="mb-2"><strong>Why it matters:</strong> When pressure drops fast, it triggers migraines, joint pain, sinus pain. Your body feels the change.</p>
                              <p className="mb-2"><strong>What to do:</strong> Have migraine meds ready. Take it easy. Rest if you feel pain coming on.</p>
                              <div className="text-base font-bold mt-2">
                                <div>🟢 Safe: 1009-1022 mb (normal range)</div>
                                <div>🟡 Watch out: Below 1009 mb (low pressure)</div>
                                <div>🔴 Problem: Rapid pressure drops (tracked over 3 hours)</div>
                              </div>
                            </div>

                            {/* Wind */}
                            <div className="bg-white rounded-lg p-3 border-2 border-[#2d9abe]">
                              <div className="font-bold text-lg mb-2">💨 Wind Speed</div>
                              <p className="mb-2"><strong>What it is:</strong> How fast the air is moving.</p>
                              <p className="mb-2"><strong>Why it matters:</strong> Strong wind makes breathing harder, dries out skin and airways, can trigger anxiety.</p>
                              <p className="mb-2"><strong>What to do:</strong> Stay indoors when windy. Use moisturizer on skin. Close windows.</p>
                              <div className="text-base font-bold mt-2">
                                <div>🟢 Safe: Below 11 mph (calm)</div>
                                <div>🟡 Watch out: 11-19 mph (breezy)</div>
                                <div>🔴 Problem: Above 19 mph (gusty)</div>
                              </div>
                            </div>

                            {/* UV Index */}
                            <div className="bg-white rounded-lg p-3 border-2 border-[#2d9abe]">
                              <div className="font-bold text-lg mb-2">☀️ UV Index</div>
                              <p className="mb-2"><strong>What it is:</strong> Strength of the sun's harmful rays.</p>
                              <p className="mb-2"><strong>Why it matters:</strong> High UV burns your skin, triggers lupus flares, causes migraines from bright light.</p>
                              <p className="mb-2"><strong>What to do:</strong> Wear sunscreen SPF 30+. Wear a hat and sunglasses. Stay in shade during peak hours (11am-3pm).</p>
                              <div className="text-base font-bold mt-2">
                                <div>🟢 Safe: Below 3 (low risk)</div>
                                <div>🟡 Watch out: 3-6 (moderate risk)</div>
                                <div>🔴 Problem: Above 6 (high risk)</div>
                              </div>
                            </div>

                            {/* Air Pollution - PM2.5 */}
                            <div className="bg-white rounded-lg p-3 border-2 border-[#2d9abe]">
                              <div className="font-bold text-lg mb-2">🏭 PM2.5 (Fine Pollution Particles)</div>
                              <p className="mb-2"><strong>What it is:</strong> Tiny pollution particles smaller than a human hair - from cars, factories, fires.</p>
                              <p className="mb-2"><strong>Why it matters:</strong> These particles get deep into your lungs. Trigger asthma attacks, breathing problems, heart issues. Very dangerous.</p>
                              <p className="mb-2"><strong>What to do:</strong> Stay indoors with windows closed. Use air purifier. Avoid exercise outside. Wear N95 mask if you must go out.</p>
                              <div className="text-base font-bold mt-2">
                                <div>🟢 Safe: 0-35 µg/m³</div>
                                <div>🟡 Watch out: 36-53 µg/m³</div>
                                <div>🔴 Problem: Above 53 µg/m³</div>
                              </div>
                            </div>

                            {/* Air Pollution - PM10 */}
                            <div className="bg-white rounded-lg p-3 border-2 border-[#2d9abe]">
                              <div className="font-bold text-lg mb-2">🏭 PM10 (Dust & Pollution)</div>
                              <p className="mb-2"><strong>What it is:</strong> Larger pollution particles - dust, pollen, smoke, mold.</p>
                              <p className="mb-2"><strong>Why it matters:</strong> Irritates nose, throat, lungs. Triggers asthma, allergies, coughing.</p>
                              <p className="mb-2"><strong>What to do:</strong> Stay indoors. Close windows. Use air purifier with HEPA filter.</p>
                              <div className="text-base font-bold mt-2">
                                <div>🟢 Safe: 0-50 µg/m³</div>
                                <div>🟡 Watch out: 51-75 µg/m³</div>
                                <div>🔴 Problem: Above 75 µg/m³</div>
                              </div>
                            </div>

                            {/* Ozone */}
                            <div className="bg-white rounded-lg p-3 border-2 border-[#2d9abe]">
                              <div className="font-bold text-lg mb-2">☁️ Ozone (O₃)</div>
                              <p className="mb-2"><strong>What it is:</strong> A gas pollutant formed when sunlight hits car fumes. Worst on hot, sunny days.</p>
                              <p className="mb-2"><strong>Why it matters:</strong> Irritates and damages lungs. Triggers asthma. Makes breathing painful and wheezy.</p>
                              <p className="mb-2"><strong>What to do:</strong> Stay indoors during afternoon (worst time). Avoid exercise outside. Keep rescue inhaler handy.</p>
                              <div className="text-base font-bold mt-2">
                                <div>🟢 Safe: 0-100 µg/m³</div>
                                <div>🟡 Watch out: 101-160 µg/m³</div>
                                <div>🔴 Problem: Above 160 µg/m³</div>
                              </div>
                            </div>

                            <div className="text-base font-bold text-[#05426a] mt-4 pt-3 border-t-2 border-[#2d9abe]">
                              <strong>Remember:</strong> These are general medical guidelines. As you track your symptoms, Weather Flare will learn what triggers YOUR specific conditions and give you personalized warnings.
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Air Quality */}
                    {airQualityData && (
                      <>
                        <h3 className="text-white font-bold text-center text-lg mb-1" role="heading" aria-level={2}>Air Quality</h3>
                        <p className="text-white/80 text-center text-sm mb-3">Poor air quality can trigger asthma and respiratory symptoms</p>
                        <div className="grid grid-cols-4 gap-3">
                          <MetricIcon
                            label="PM2.5"
                            value={Math.round(airQualityData.pm25 || 0)}
                            icon={Factory}
                            severity={getPM25Severity(airQualityData.pm25 || 0)}
                            testId="metric-pm25"
                          />
                          <MetricIcon
                            label="PM10"
                            value={Math.round(airQualityData.pm10 || 0)}
                            icon={Factory}
                            severity={getPM10Severity(airQualityData.pm10 || 0)}
                            testId="metric-pm10"
                          />
                          <MetricIcon
                            label="Ozone"
                            value={Math.round(airQualityData.o3 || 0)}
                            icon={Factory}
                            severity={getOzoneSeverity(airQualityData.o3 || 0)}
                            testId="metric-o3"
                          />
                          <MetricIcon
                            label="NO₂"
                            value={Math.round(airQualityData.no2 || 0)}
                            icon={Factory}
                            severity={getNO2Severity(airQualityData.no2 || 0)}
                            testId="metric-no2"
                          />
                        </div>
                      </>
                    )}
                  </>
                );
              })()}
            </div>

            {/* Summary Card */}
            <Card 
              className="bg-white rounded-2xl p-6 shadow-xl relative z-10"
              style={{
                borderColor: ringColor,
                borderWidth: '6px'
              }}
              data-testid="summary-card"
            >
              <h2 className="text-2xl font-bold text-[#00416b] mb-3 text-center">
                {healthScore.summaryTitle}
              </h2>
              <p className="text-[#05426a] text-center mb-4">
                {healthScore.summaryText}
              </p>
              
              {healthScore.mainConcerns.length > 0 && (
                <div className="mt-4 p-4 rounded-lg bg-[#c24b4c] border-2 border-white">
                  <h3 className="font-bold text-white mb-2 flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-white" />
                    Main Concerns Today
                  </h3>
                  <ul className="space-y-1">
                    {healthScore.mainConcerns.map((concern, idx) => (
                      <li key={idx} className="text-base font-bold text-white flex items-start gap-2">
                        <span className="text-white font-bold">•</span>
                        <span className="font-bold">{concern}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              
              {healthScore.recommendations.length > 0 && (
                <div className="mt-4 space-y-2">
                  <h3 className="font-bold text-[#00416b] mb-2">What You Can Do</h3>
                  {healthScore.recommendations.map((rec, idx) => (
                    <div key={idx} className="p-3 rounded-lg bg-[#cce4f0]">
                      <p className="text-base font-bold text-[#00416b]">
                        <span className="font-bold">💡 </span>
                        {rec}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Daylight/SAD Info - Highlighted */}
              {weatherData?.daylightDuration && (
                <div className="mt-4 p-4 rounded-lg" style={{
                  backgroundColor: weatherData.daylightDuration < 8 ? '#ffd762' : '#acd7bf'
                }}>
                  <h3 className="font-bold text-[#00416b] mb-2 flex items-center gap-2">
                    <Sunrise className="w-5 h-5" />
                    Daylight Info (SAD)
                  </h3>
                  <p className="text-base font-bold text-[#00416b]">
                    Today you have <span className="font-bold">{Math.round(weatherData.daylightDuration)} hours</span> of daylight
                    {weatherData.daylightDuration < 8 && (
                      <span className="block mt-1 font-bold">
                        Low daylight may affect mood — consider light therapy or bright indoor lighting
                      </span>
                    )}
                  </p>
                  {weatherData.sunrise && weatherData.sunset && (
                    <p className="text-base font-bold text-[#00416b] mt-2">
                      Sunrise: {new Date(weatherData.sunrise).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} ·
                      Sunset: {new Date(weatherData.sunset).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  )}
                </div>
              )}
            </Card>

            {/* Hourly Forecast - Shows potential health problems over next 12 hours */}
            {weatherData && weatherData.hourlyForecast && weatherData.hourlyForecast.length > 0 && (
              <div className="mt-8">
                <HourlyForecast hourlyData={weatherData.hourlyForecast} airQuality={airQualityData} />
              </div>
            )}

            {/* Next 5 Days Health Risk Cards - After Detailed Weather */}
            {weatherData && (
              <div className="mt-8">
                <ForecastRiskCards
                  currentWeather={weatherData}
                  airQuality={airQualityData}
                  forecast={weatherData.forecast || []}
                />
              </div>
            )}

            {/* Met Office BPF Enhanced Forecast indicator */}
            {bpfData?.data && (
              <div className="mt-4 px-3 py-2 bg-white/10 rounded-lg flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                <span className="text-white/80 text-xs">
                  Enhanced forecast from Met Office ({bpfData.nearestLocation?.name}, {bpfData.nearestLocation?.distance} km away)
                </span>
              </div>
            )}

            {/* Weather-Symptom Correlation (Validate Today's Forecast) - Moved below 5-day forecast */}
            <div className="mt-8">
              <WeatherSymptomCorrelation 
                currentWeather={weatherData}
                airQuality={airQualityData}
              />
            </div>
          </div>
          </section>
        ) : !currentLocation ? (
          <Card className="p-8 text-center">
            <Navigation className="w-16 h-16 mx-auto mb-4 text-white" />
            <h2 className="text-2xl font-bold text-white mb-3">Location Required</h2>
            <p className="text-white mb-6">
              Weather Flare needs your location to show weather data and health recommendations.
            </p>
            <Button
              data-testid="button-enable-location"
              onClick={requestLocation}
              disabled={locationStatus === 'loading'}
              size="lg"
              className="bg-[#00416b] hover:bg-[#003d5c]"
            >
              <Navigation className={`w-5 h-5 mr-2 ${locationStatus === 'loading' ? 'animate-spin' : ''}`} />
              {locationStatus === 'loading' ? 'Detecting Location...' : 'Enable GPS Location'}
            </Button>
            {locationError && (
              <p className="text-[#c24b4c] mt-4 text-base font-bold">{locationError}</p>
            )}
          </Card>
        ) : (
          <div className="text-center py-20">
            <p className="text-white">No weather data available</p>
          </div>
        )}
      </div>
      </section>
    </div>
  );
}
