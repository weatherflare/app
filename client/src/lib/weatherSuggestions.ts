import type { WeatherData, AirQualityData } from "@shared/schema";

export function generateWeatherSuggestions(weather: WeatherData | null, airQuality: AirQualityData | null): string[] {
  const suggestions: string[] = [];

  if (!weather) return suggestions;

  const { temperature, humidity, windSpeed, pressure, uvIndex, cloudCover, precipitation } = weather;

  // Temperature-based suggestions
  if (temperature < 5) {
    suggestions.push("💡 Cold day ahead - try a heated blanket or staying indoors if symptoms worsen");
  } else if (temperature < 10) {
    suggestions.push("💡 Cool weather - layer up with warm clothes to stay comfortable");
  } else if (temperature > 28) {
    suggestions.push("💡 Hot day - open windows or use a fan to stay cool and comfortable");
  } else if (temperature > 22) {
    suggestions.push("💡 Warm day - stay hydrated and keep an eye on symptoms");
  }

  // Humidity-based suggestions
  if (humidity > 75) {
    suggestions.push("💡 High humidity detected - consider using a dehumidifier or air-conditioned space");
  } else if (humidity < 30) {
    suggestions.push("💡 Dry air today - use a humidifier to ease respiratory symptoms");
  }

  // Wind-based suggestions
  if (windSpeed && windSpeed > 30) {
    suggestions.push("💡 Windy day - stay indoors if wind worsens your symptoms");
  } else if (windSpeed && windSpeed > 15) {
    suggestions.push("💡 Moderate winds today - consider staying in sheltered areas");
  }

  // Pressure-based suggestions
  if (pressure && pressure < 1000) {
    suggestions.push("💡 Low atmospheric pressure - this can trigger migraines, stay hydrated");
  } else if (pressure && pressure > 1020) {
    suggestions.push("💡 High pressure day - usually a good day for being active");
  }

  // UV Index suggestions
  if (uvIndex && uvIndex > 7) {
    suggestions.push("💡 High UV Index - wear sunscreen and consider sun protection indoors");
  } else if (uvIndex && uvIndex > 4) {
    suggestions.push("💡 Moderate UV exposure - sunscreen recommended");
  }

  // Precipitation suggestions
  if (precipitation && precipitation > 2) {
    suggestions.push("💡 Rainy day - stay dry and comfortable indoors");
  }

  // Cloud cover and daylight
  if (cloudCover && cloudCover > 80) {
    suggestions.push("💡 Overcast day - you might need more light indoors, consider bright lighting");
  } else if (cloudCover && cloudCover < 20) {
    suggestions.push("💡 Clear, sunny day - get some fresh air if you're able");
  }

  // Air quality suggestions
  if (airQuality && airQuality.aqi !== undefined && airQuality.aqi !== null) {
    if (airQuality.aqi > 75) {
      suggestions.push("💡 Poor air quality - stay indoors or wear a mask if outside");
    } else if (airQuality.aqi > 50) {
      suggestions.push("💡 Moderate air quality - limit outdoor time if sensitive to air quality");
    } else if (airQuality.aqi < 25) {
      suggestions.push("💡 Great air quality today - good time for outdoor activity if you're able");
    }
  }

  // Return random suggestion or multiple if we have them
  return suggestions.slice(0, 3); // Show up to 3 suggestions
}

export function getSuggestionText(suggestions: string[]): string {
  if (suggestions.length === 0) {
    return "💡 Friendly reminder: Note any weather-related factors that affected your symptoms today";
  }
  return suggestions.join(" • ");
}
