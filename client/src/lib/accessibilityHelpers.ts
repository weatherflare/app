type SeverityLevel = "good" | "moderate" | "poor";

export function describeSeverity(level: SeverityLevel, value?: string | number, unit?: string): string {
  const shapeDescriptions = {
    good: "Circle shape indicating safe conditions",
    moderate: "Square shape indicating moderate conditions",
    poor: "Triangle shape indicating problematic conditions",
  };

  const severityDescriptions = {
    good: "Safe",
    moderate: "Moderate risk",
    poor: "High risk",
  };

  const valueText = value ? `${value}${unit || ""}` : "";
  const shape = shapeDescriptions[level];
  const severity = severityDescriptions[level];

  return `${severity}${valueText ? `: ${valueText}` : ""}. ${shape}.`;
}

export function describeMood(mood: "good" | "fair" | "poor"): string {
  const descriptions = {
    good: "Good mood. Circle shape with happy face.",
    fair: "Bearable mood. Square shape with neutral face.",
    poor: "Tricky mood. Triangle shape with sad face.",
  };
  return descriptions[mood];
}

export function describeSleepSchedule(bedtime: Date, waketime: Date): string {
  const formatTime = (date: Date) => {
    return date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
  };

  const bedtimeStr = formatTime(bedtime);
  const waketimeStr = formatTime(waketime);

  let duration = (waketime.getTime() - bedtime.getTime()) / (1000 * 60 * 60);
  if (duration < 0) {
    duration += 24;
  }
  const hours = Math.floor(duration);
  const minutes = Math.round((duration - hours) * 60);

  return `Sleep schedule: Bedtime ${bedtimeStr}, Wake time ${waketimeStr}, Total ${hours} hours ${minutes} minutes`;
}

export function announceWeatherUpdate(factors: Array<{ name: string; severity: SeverityLevel; value: string }>) {
  const problematic = factors.filter((f) => f.severity === "poor");
  const moderate = factors.filter((f) => f.severity === "moderate");

  if (problematic.length > 0) {
    const names = problematic.map((f) => f.name).join(", ");
    return `Weather alert: ${names} ${problematic.length === 1 ? "is" : "are"} at problematic levels`;
  } else if (moderate.length > 0) {
    const names = moderate.map((f) => f.name).join(", ");
    return `Weather update: ${names} ${moderate.length === 1 ? "is" : "are"} at moderate levels`;
  }
  return "Weather conditions are safe";
}

export function announceMedicationChange(medicationName: string, taken: boolean) {
  return `${medicationName} marked as ${taken ? "taken" : "not taken"}`;
}
