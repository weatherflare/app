import type {
  SymptomTrackingEntry,
  AnalyticsData,
  MoodLevel,
} from "@shared/schema";

export class AnalyticsService {
  static calculateCorrelation(x: number[], y: number[]): number {
    if (x.length !== y.length || x.length === 0) return 0;

    const n = x.length;
    const meanX = x.reduce((a, b) => a + b, 0) / n;
    const meanY = y.reduce((a, b) => a + b, 0) / n;

    let numerator = 0;
    let denomX = 0;
    let denomY = 0;

    for (let i = 0; i < n; i++) {
      const dx = x[i] - meanX;
      const dy = y[i] - meanY;
      numerator += dx * dy;
      denomX += dx * dx;
      denomY += dy * dy;
    }

    if (denomX === 0 || denomY === 0) return 0;

    return numerator / Math.sqrt(denomX * denomY);
  }

  static getMoodScore(mood: MoodLevel): number {
    switch (mood) {
      case "poor":
        return 1;
      case "fair":
        return 2;
      case "good":
        return 3;
      default:
        return 2;
    }
  }

  static generateAnalytics(
    entries: SymptomTrackingEntry[],
    startDate: string,
    endDate: string
  ): AnalyticsData {
    const filteredEntries = entries.filter((entry) => {
      const entryDate = new Date(entry.date);
      return entryDate >= new Date(startDate) && entryDate <= new Date(endDate);
    });

    if (filteredEntries.length === 0) {
      return {
        userId: "",
        dateRange: { start: startDate, end: endDate },
        moodTrend: [],
        symptomTrends: [],
        weatherCorrelations: [],
        topDrivers: [],
      };
    }

    const moodTrend = filteredEntries.map((entry) => ({
      date: entry.date,
      mood: entry.mood,
      score: this.getMoodScore(entry.mood),
    }));

    const symptomMap = new Map<string, Array<{ date: string; severity: number }>>();
    filteredEntries.forEach((entry) => {
      entry.symptoms.forEach((symptom) => {
        if (!symptomMap.has(symptom.symptomId)) {
          symptomMap.set(symptom.symptomId, []);
        }
        symptomMap.get(symptom.symptomId)!.push({
          date: entry.date,
          severity: symptom.severity,
        });
      });
    });

    const symptomTrends = Array.from(symptomMap.entries()).map(
      ([symptomId, data]) => ({
        symptomId,
        symptomName: symptomId,
        data: data.sort(
          (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
        ),
      })
    );

    const weatherCorrelations = this.calculateWeatherCorrelations(filteredEntries);
    const topDrivers = this.identifyTopDrivers(weatherCorrelations);

    return {
      userId: filteredEntries[0]?.userId || "",
      dateRange: { start: startDate, end: endDate },
      moodTrend,
      symptomTrends,
      weatherCorrelations,
      topDrivers,
    };
  }

  private static calculateWeatherCorrelations(
    entries: SymptomTrackingEntry[]
  ): Array<{ factor: string; symptom: string; correlation: number; significance: string }> {
    const correlations: Array<{
      factor: string;
      symptom: string;
      correlation: number;
      significance: string;
    }> = [];

    const symptomIds = new Set<string>();
    entries.forEach((entry) => {
      entry.symptoms.forEach((s) => symptomIds.add(s.symptomId));
    });

    const weatherFactors = [
      { key: "temperature", name: "Temperature" },
      { key: "humidity", name: "Humidity" },
      { key: "pressure", name: "Barometric Pressure" },
      { key: "windSpeed", name: "Wind Speed" },
      { key: "pm25", name: "PM2.5 (Air Quality)" },
      { key: "pm10", name: "PM10 (Air Quality)" },
      { key: "daylightDuration", name: "Daylight Hours" },
    ];

    symptomIds.forEach((symptomId) => {
      weatherFactors.forEach(({ key, name }) => {
        const data = entries
          .map((entry) => {
            const symptom = entry.symptoms.find((s) => s.symptomId === symptomId);
            let weatherValue: number | undefined;

            if (key === "pm25" || key === "pm10") {
              weatherValue = entry.airQualityData?.[key as keyof typeof entry.airQualityData] as number | undefined;
            } else {
              weatherValue = entry.weatherData?.[key as keyof typeof entry.weatherData] as number | undefined;
            }

            return {
              severity: symptom?.severity || 0,
              weatherValue,
            };
          })
          .filter((d) => d.severity > 0 && d.weatherValue !== undefined);

        if (data.length >= 5) {
          const severities = data.map((d) => d.severity);
          const weatherValues = data.map((d) => d.weatherValue!);
          const correlation = this.calculateCorrelation(weatherValues, severities);

          correlations.push({
            factor: name,
            symptom: symptomId,
            correlation,
            significance: this.getSignificanceLabel(Math.abs(correlation)),
          });
        }
      });
    });

    return correlations.sort((a, b) => Math.abs(b.correlation) - Math.abs(a.correlation));
  }

  private static identifyTopDrivers(
    correlations: Array<{ factor: string; symptom: string; correlation: number; significance: string }>
  ): Array<{ factor: string; impact: string }> {
    const driverMap = new Map<string, number[]>();

    correlations.forEach((corr) => {
      if (!driverMap.has(corr.factor)) {
        driverMap.set(corr.factor, []);
      }
      driverMap.get(corr.factor)!.push(Math.abs(corr.correlation));
    });

    const drivers = Array.from(driverMap.entries())
      .map(([factor, correlations]) => ({
        factor,
        avgCorrelation: correlations.reduce((a, b) => a + b, 0) / correlations.length,
      }))
      .sort((a, b) => b.avgCorrelation - a.avgCorrelation)
      .slice(0, 5)
      .map((driver) => ({
        factor: driver.factor,
        impact: this.getImpactLabel(driver.avgCorrelation),
      }));

    return drivers;
  }

  private static getSignificanceLabel(correlation: number): string {
    if (correlation >= 0.7) return "Strong";
    if (correlation >= 0.4) return "Moderate";
    if (correlation >= 0.2) return "Weak";
    return "Negligible";
  }

  private static getImpactLabel(correlation: number): string {
    if (correlation >= 0.7) return "High Impact";
    if (correlation >= 0.4) return "Moderate Impact";
    if (correlation >= 0.2) return "Low Impact";
    return "Minimal Impact";
  }

  static generateDailySummaryNarrative(
    entry: SymptomTrackingEntry,
    historicalData?: SymptomTrackingEntry[]
  ): { narrative: string; actionTips: string[] } {
    const mood = entry.mood;
    const avgSeverity = entry.symptoms.length > 0
      ? entry.symptoms.reduce((sum, s) => sum + s.severity, 0) / entry.symptoms.length
      : 0;

    let narrative = `Today you reported feeling ${mood}. `;

    if (entry.symptoms.length > 0) {
      const mainSymptoms = entry.symptoms
        .sort((a, b) => b.severity - a.severity)
        .slice(0, 3)
        .map((s) => s.symptomId)
        .join(", ");
      narrative += `Your main symptoms were ${mainSymptoms}, with an average severity of ${avgSeverity.toFixed(1)}/10. `;
    }

    if (entry.weatherData) {
      narrative += `The weather conditions included a temperature of ${entry.weatherData.temperature}°C, `;
      narrative += `${entry.weatherData.humidity}% humidity, `;
      narrative += `and barometric pressure of ${entry.weatherData.pressure} hPa. `;
    }

    if (entry.airQualityData?.aqi) {
      const aqiLabel = WeatherService.getAQILabel(entry.airQualityData.aqi);
      narrative += `Air quality was ${aqiLabel.toLowerCase()}. `;
    }

    const actionTips: string[] = [];

    if (entry.weatherData) {
      if (entry.weatherData.humidity && entry.weatherData.humidity > 70) {
        actionTips.push("High humidity detected - consider using a dehumidifier and staying in climate-controlled environments");
      }
      
      if (entry.weatherData.pressure && entry.weatherData.pressure < 1010) {
        actionTips.push("Low barometric pressure - this may trigger symptoms. Plan for extra rest and pacing");
      }

      if (entry.weatherData.daylightDuration && entry.weatherData.daylightDuration < 8) {
        actionTips.push("Limited daylight - consider light therapy or spending time near windows during daylight hours");
      }

      if (entry.weatherData.uvIndex && entry.weatherData.uvIndex > 6) {
        actionTips.push("High UV index - use sun protection and limit outdoor exposure during peak hours");
      }
    }

    if (entry.airQualityData?.pm25 && entry.airQualityData.pm25 > 35) {
      actionTips.push("Poor air quality - limit outdoor activities and consider using an air purifier indoors");
    }

    if (avgSeverity > 7) {
      actionTips.push("High symptom severity - prioritize rest and gentle relief activities");
    }

    if (actionTips.length === 0) {
      actionTips.push("Conditions look favorable - pace yourself and enjoy your activities");
    }

    return { narrative, actionTips };
  }
}

import { WeatherService } from "./weatherService";
