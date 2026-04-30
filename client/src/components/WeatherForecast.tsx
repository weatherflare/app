import { Cloud, CloudRain, Sun, CloudSnow, Wind, Droplets } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import type { WeatherData } from "@shared/schema";
import { format } from "date-fns";

interface ForecastDay {
  date: string;
  maxTemp: number;
  minTemp: number;
  precipitation: number;
  weatherCode: number;
}

interface WeatherForecastProps {
  weatherData: WeatherData | null;
}

export function WeatherForecast({ weatherData }: WeatherForecastProps) {
  if (!weatherData) {
    return (
      <Card className="border-2 border-[#42b59e] bg-white">
        <CardContent className="pt-6 text-center">
          <p className="text-[#00416b] font-bold">Loading forecast...</p>
        </CardContent>
      </Card>
    );
  }

  // Extract forecast data from weatherData
  const forecastDays: ForecastDay[] = [];
  if ((weatherData as any).dailyMaxTemp && (weatherData as any).dailyMinTemp) {
    const maxTemps = (weatherData as any).dailyMaxTemp || [];
    const minTemps = (weatherData as any).dailyMinTemp || [];
    const precipitation = (weatherData as any).dailyPrecipitation || [];
    const weatherCodes = (weatherData as any).dailyWeatherCode || [];

    for (let i = 0; i < Math.min(7, maxTemps.length); i++) {
      forecastDays.push({
        date: new Date(Date.now() + i * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        maxTemp: maxTemps[i],
        minTemp: minTemps[i],
        precipitation: precipitation[i] || 0,
        weatherCode: weatherCodes[i] || 0,
      });
    }
  }

  const getWeatherIcon = (code: number) => {
    if (code === 0) return <Sun className="w-10 h-10 text-yellow-400" />;
    if (code === 1 || code === 2) return <Cloud className="w-10 h-10 text-gray-400" />;
    if (code === 3) return <Cloud className="w-10 h-10 text-gray-500" />;
    if (code >= 45 && code <= 82) return <CloudRain className="w-10 h-10 text-blue-500" />;
    if (code >= 80 && code <= 82) return <CloudRain className="w-10 h-10 text-blue-600" />;
    if (code >= 85) return <CloudSnow className="w-10 h-10 text-blue-300" />;
    return <Cloud className="w-10 h-10 text-gray-400" />;
  };

  const getWeatherDesc = (code: number) => {
    if (code === 0) return "Sunny";
    if (code === 1 || code === 2) return "Cloudy";
    if (code === 3) return "Overcast";
    if (code >= 45 && code <= 48) return "Foggy";
    if (code >= 51 && code <= 67) return "Drizzle";
    if (code >= 71 && code <= 77) return "Snow";
    if (code >= 80 && code <= 82) return "Rain";
    if (code >= 85 && code <= 86) return "Snow Shower";
    if (code >= 95) return "Thunderstorm";
    return "Fair";
  };

  return (
    <div className="space-y-3">
      <h3 className="text-xl font-bold text-[#00416b] mb-4">7-Day Forecast</h3>
      <div className="grid grid-cols-1 gap-3">
        {forecastDays.map((day, index) => {
          const date = new Date(day.date);
          const dayName = index === 0 ? "Today" : format(date, "EEE");
          
          return (
            <div
              key={index}
              className="p-4 bg-[#f0f4f8] rounded-lg border-l-4 border-[#42b59e] flex justify-between items-center"
            >
              <div className="flex-1">
                <p className="font-bold text-[#00416b]">{dayName}</p>
                <p className="text-base font-bold text-[#369580]">{format(date, "MMM d")}</p>
                <p className="text-base font-bold text-[#00416b] mt-1">{getWeatherDesc(day.weatherCode)}</p>
              </div>

              <div className="flex items-center gap-4">
                {getWeatherIcon(day.weatherCode)}
                <div className="text-right">
                  <p className="font-bold text-lg text-[#00416b]">
                    {Math.round(day.maxTemp)}°C
                  </p>
                  <p className="text-base font-bold text-[#369580]">
                    {Math.round(day.minTemp)}°C
                  </p>
                  {day.precipitation > 0 && (
                    <div className="flex items-center gap-1 mt-1 text-blue-600 text-base font-bold">
                      <Droplets className="w-3 h-3" />
                      {day.precipitation}mm
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
