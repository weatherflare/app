import { Sun, Wind, Thermometer, Gauge, Droplet, CloudFog, Umbrella } from "lucide-react";
import { format } from "date-fns";
import { HealthScoreCalculator } from "@/lib/healthScoreCalculator";
import { getTemperatureSeverity, getPressureSeverity, getHumiditySeverity, getWindSeverity } from "@/lib/conditionThresholds";
import type { WeatherData, AirQualityData } from "@shared/schema";
import { getWeatherEmoji, getWeatherDescription } from "@/lib/weatherCodes";

interface HourlyForecastProps {
  hourlyData: Array<{
    time: string;
    temperature: number;
    precipitation: number;
    precipitationProbability: number;
    windSpeed: number;
    weatherCode?: number;
    humidity?: number;
    pressure?: number;
    uvIndex?: number;
  }>;
  airQuality: AirQualityData | null;
}

export function HourlyForecast({ hourlyData, airQuality }: HourlyForecastProps) {
  if (!hourlyData || hourlyData.length === 0) {
    return null;
  }

  const getBackgroundStyle = (severity: 'safe' | 'moderate' | 'problematic') => {
    switch (severity) {
      case 'safe':
        return 'bg-[#acd7bf]';
      case 'moderate':
        return 'bg-[#ffd762]';
      case 'problematic':
        return 'bg-[#c24b4c]';
    }
  };

  const getTextColor = (severity: 'safe' | 'moderate' | 'problematic') => {
    return severity === 'problematic' ? 'text-white' : 'text-[#05426a]';
  };

  const getBorderColor = (severity: 'safe' | 'moderate' | 'problematic') => {
    return severity === 'problematic' ? 'border-white' : 'border-[#2d9abe]';
  };

  const getProminentWeatherIssue = (weather: WeatherData, airQuality: AirQualityData | null) => {
    type Issue = {
      factor: string;
      severity: 'safe' | 'moderate' | 'problematic';
      icon: JSX.Element;
      label: string;
    };

    const issues: Issue[] = [];

    // Temperature — EIP Heat Index (heat-only, no cold threshold)
    issues.push({
      factor: 'temperature',
      severity: getTemperatureSeverity(weather.temperature),
      icon: <Thermometer className="w-6 h-6" />,
      label: 'Temperature'
    });

    // Pressure — EIP Category system (Low<1009, Normal 1009-1022, High>1022)
    issues.push({
      factor: 'pressure',
      severity: getPressureSeverity(weather.pressure),
      icon: <Gauge className="w-6 h-6" />,
      label: 'Pressure'
    });

    // Humidity — EIP conditions table sensitivities
    issues.push({
      factor: 'humidity',
      severity: getHumiditySeverity(weather.humidity),
      icon: <Droplet className="w-6 h-6" />,
      label: 'Humidity'
    });

    // UV Index — WHO classification: 1-2 Low, 3-5 Moderate, 6-7 High, 8+ Very High
    const uv = weather.uvIndex ?? 0;
    const uvSeverity = uv < 3 ? 'safe' : uv < 6 ? 'moderate' : 'problematic';
    issues.push({
      factor: 'uv',
      severity: uvSeverity,
      icon: <Sun className="w-6 h-6" />,
      label: 'UV Index'
    });

    // Wind Speed — EIP conditions table (pollen dispersal, airway irritation)
    issues.push({
      factor: 'wind',
      severity: getWindSeverity(weather.windSpeed),
      icon: <Wind className="w-6 h-6" />,
      label: 'Wind'
    });

    // Precipitation — informational (no EIP index for rain directly)
    const precip = weather.precipitation ?? 0;
    const precipSeverity = precip < 2 ? 'safe' : precip < 10 ? 'moderate' : 'problematic';
    issues.push({
      factor: 'precipitation',
      severity: precipSeverity,
      icon: <Umbrella className="w-6 h-6" />,
      label: 'Rain'
    });

    // Air Quality — DEFRA DAQI thresholds from EIP
    if (airQuality) {
      const eaqi = (airQuality as any).europeanAQI ?? airQuality.aqi ?? 0;
      const aqiSeverity = eaqi <= 40 ? 'safe' : eaqi <= 60 ? 'moderate' : 'problematic';
      issues.push({
        factor: 'aqi',
        severity: aqiSeverity,
        icon: <CloudFog className="w-6 h-6" />,
        label: 'Air Quality'
      });
    }

    // Find the most problematic issue
    const problematic = issues.find(i => i.severity === 'problematic');
    if (problematic) return problematic;

    const moderate = issues.find(i => i.severity === 'moderate');
    if (moderate) return moderate;

    // If everything is safe, return temperature as default
    return issues[0];
  };

  // Show next 12 hours for better mobile fit
  const next12Hours = hourlyData.slice(0, 12);

  return (
    <div className="bg-[#1d6a8d] rounded-lg p-4 border-4 border-[#2d9abe]">
      <h2 className="text-lg font-bold text-white mb-4">Next 12 Hours</h2>
      
      <div className="overflow-x-auto -mx-4 px-4">
        <div className="flex gap-3 min-w-max pb-2">
          {next12Hours.map((hour, index) => {
            const hourTime = new Date(hour.time);
            const timeLabel = format(hourTime, 'ha');
            
            // Create WeatherData object for this hour to calculate health score
            const hourWeather: WeatherData = {
              temperature: hour.temperature,
              feelsLike: hour.temperature,
              humidity: hour.humidity || 60,
              pressure: hour.pressure || 1013,
              windSpeed: hour.windSpeed,
              uvIndex: hour.uvIndex || 0,
              precipitation: hour.precipitation,
              cloudCover: 50,
              timestamp: hour.time,
            } as WeatherData;

            const hourScore = HealthScoreCalculator.calculateOverallScore(hourWeather, airQuality);
            const bgColor = getBackgroundStyle(hourScore.level);
            const textColor = getTextColor(hourScore.level);
            const borderColor = getBorderColor(hourScore.level);
            const prominentIssue = getProminentWeatherIssue(hourWeather, airQuality);
            
            return (
              <div
                key={index}
                className={`flex flex-col items-center gap-2 p-3 rounded-lg min-w-[100px] border-4 ${bgColor} ${textColor} ${borderColor}`}
                data-testid={`hour-forecast-${index}`}
              >
                {/* Time Label */}
                <div className="text-base font-bold">{timeLabel}</div>

                {/* Weather Condition Icon + Description */}
                {hour.weatherCode !== undefined && (
                  <div className="flex flex-col items-center" title={getWeatherDescription(hour.weatherCode)}>
                    <span className="text-2xl">{getWeatherEmoji(hour.weatherCode, hourTime.getHours() < 6 || hourTime.getHours() >= 20)}</span>
                    <span className="text-[10px] font-bold leading-tight text-center">{getWeatherDescription(hour.weatherCode)}</span>
                  </div>
                )}

                {/* Prominent Health Issue Icon */}
                <div className="flex items-center justify-center" aria-label={`Main concern: ${prominentIssue.label}`}>
                  {prominentIssue.icon}
                </div>
                
                {/* Temperature with Label */}
                <div className="flex flex-col items-center">
                  <div className="text-base font-bold">Temp</div>
                  <div className="text-lg font-bold">
                    {Math.round(hour.temperature)}°
                  </div>
                </div>
                
                {/* Rain Details with Labels */}
                {(hour.precipitation > 0.1 || hour.precipitationProbability > 0) && (
                  <div className="flex flex-col items-center">
                    <div className="text-base font-bold">Rain</div>
                    <div className="text-base font-bold">
                      {hour.precipitationProbability}%
                    </div>
                    {hour.precipitation > 0.1 && (
                      <div className="text-base font-bold">
                        {hour.precipitation.toFixed(1)}mm
                      </div>
                    )}
                  </div>
                )}
                
                {/* Wind with Label */}
                <div className="flex flex-col items-center">
                  <div className="text-base font-bold">Wind</div>
                  <div className="flex items-center gap-1">
                    <span className="text-base font-bold">{Math.round(hour.windSpeed * 0.621371)} mph</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      
      <div className="mt-3 text-base font-bold text-[#cce4f0] text-center">
        Swipe to see more hours →
      </div>
    </div>
  );
}
