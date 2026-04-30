import type { WeatherData, AirQualityData } from "@shared/schema";
import { HealthScoreCalculator } from "@/lib/healthScoreCalculator";
import { generateWeatherSuggestions } from "@/lib/weatherSuggestions";
import { getWeatherEmoji, getWeatherDescription } from "@/lib/weatherCodes";

interface DailyForecast {
  date: string;
  tempMax: number;
  tempMin: number;
  precipitationSum?: number;
  precipitationProbability?: number;
  windSpeed?: number;
  weatherCode?: number;
}

interface ForecastRiskCardsProps {
  currentWeather: WeatherData | null;
  airQuality: AirQualityData | null;
  forecast: DailyForecast[];
}

export function ForecastRiskCards({ currentWeather, airQuality, forecast }: ForecastRiskCardsProps) {
  if (!forecast || forecast.length === 0) {
    return null;
  }

  // Skip today (index 0) and show all remaining days (up to 7)
  const upcomingDays = forecast.slice(1);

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

  const getPredictedTrigger = (tempMax: number, tempMin: number, precipitation?: number, precipProb?: number) => {
    const triggers: string[] = [];

    if (tempMax > 28) {
      triggers.push('Heat');
    } else if (tempMin < 5) {
      triggers.push('Cold');
    }

    if (precipitation && precipitation > 2) {
      triggers.push('Rain');
    } else if (precipProb && precipProb > 50) {
      triggers.push('Rain Likely');
    }

    return triggers.length > 0 ? triggers.join(' & ') : 'Mild';
  };

  return (
    <div className="space-y-2">
      <h2 className="text-lg font-bold text-white mb-4">7-Day Forecast</h2>
      
      {upcomingDays.map((day, index) => {
        const date = new Date(day.date);
        const dayName = date.toLocaleDateString('en-GB', { weekday: 'short', month: 'short', day: 'numeric' });
        
        // Create synthetic weather data for this day
        const dayWeather: WeatherData = {
          ...currentWeather,
          temperature: (day.tempMax + day.tempMin) / 2,
          feelsLike: (day.tempMax + day.tempMin) / 2,
          humidity: 60,
          pressure: currentWeather?.pressure || 1013,
          uvIndex: currentWeather?.uvIndex || 3,
          precipitation: day.precipitationSum || 0,
        } as WeatherData;

        const dayScore = HealthScoreCalculator.calculateOverallScore(dayWeather, airQuality);
        const suggestions = generateWeatherSuggestions(dayWeather, airQuality);
        const trigger = getPredictedTrigger(day.tempMax, day.tempMin, day.precipitationSum, day.precipitationProbability);
        const bgColor = getBackgroundStyle(dayScore.level);
        const textColor = getTextColor(dayScore.level);
        const borderColor = getBorderColor(dayScore.level);
        
        // Always show precipitation and wind details for traditional weather features
        const precipMm = day.precipitationSum || 0;
        const precipProb = day.precipitationProbability || 0;
        const windMph = day.windSpeed ? Math.round(day.windSpeed * 0.621371) : 0;

        return (
          <div
            key={index}
            className={`${bgColor} ${textColor} ${borderColor} rounded-lg p-4 shadow-md border-4`}
            data-testid={`forecast-card-${index}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <div className="mb-2">
                  <span className="font-bold text-base">{dayName}</span>
                </div>
                <p className="font-bold text-base font-bold mb-2">
                  {day.weatherCode !== undefined && (
                    <span className="mr-1" title={getWeatherDescription(day.weatherCode)}>
                      {getWeatherEmoji(day.weatherCode)}
                    </span>
                  )}
                  {getWeatherDescription(day.weatherCode)} • {day.tempMax}°/{day.tempMin}°
                </p>
                
                {/* Always show precipitation and wind details */}
                <div className="flex flex-wrap gap-2 mb-2">
                  <div className="flex items-center gap-1">
                    <span className="font-bold text-base">
                      💧 {precipMm.toFixed(1)}mm ({precipProb}%)
                    </span>
                  </div>
                  
                  <div className="flex items-center gap-1">
                    <span className="font-bold text-base">
                      💨 {windMph} mph
                    </span>
                  </div>
                </div>
                
                {suggestions.length > 0 && (
                  <p className="font-bold text-base font-bold leading-snug">
                    {suggestions[0]}
                  </p>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
