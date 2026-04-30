type Mood = "happy" | "neutral" | "sad";
type TimeOfDay = "day" | "night";

export interface WeatherIconOptions {
  condition: string;
  mood: Mood;
  isNight: boolean;
}

export function getWeatherIcon({ condition, mood, isNight }: WeatherIconOptions): string {
  const timeOfDay: TimeOfDay = isNight ? "night" : "day";
  
  // Map weather conditions to icon names
  let iconCondition = "";
  
  switch (condition) {
    case "clear":
      iconCondition = "clear";
      break;
    case "partly-cloudy":
      iconCondition = "partly-cloudy";
      break;
    case "cloudy":
      iconCondition = isNight ? "partly-cloudy" : "cloudy";
      break;
    case "light-rain":
      iconCondition = "light-rain";
      break;
    case "rain":
      iconCondition = "rain";
      break;
    case "heavy-rain":
      iconCondition = "heavy-rain";
      break;
    case "drizzle":
      iconCondition = "drizzle";
      break;
    case "thunderstorm":
      iconCondition = "thunderstorm";
      break;
    case "snow":
      iconCondition = "snow";
      break;
    case "light-snow":
      iconCondition = "light-snow";
      break;
    default:
      iconCondition = "clear";
  }
  
  // Build the icon filename
  const iconName = `${timeOfDay}-${iconCondition}-${mood}`;
  return `/weather-icons/${iconName}.png`;
}

export function getMoodFromHealthScore(severity: "safe" | "moderate" | "problematic"): Mood {
  switch (severity) {
    case "safe":
      return "happy";
    case "moderate":
      return "neutral";
    case "problematic":
      return "sad";
  }
}
