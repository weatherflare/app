import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check, X } from "lucide-react";
import type { Symptom } from "@shared/schema";

type SeverityLevel = "good" | "bearable" | "tricky";

interface EnhancedSymptomCardProps {
  symptom: Symptom;
  severity: SeverityLevel;
  locations: string[];
  onSeverityChange: (symptomId: string, severity: SeverityLevel) => void;
  onLocationsChange: (symptomId: string, locations: string[]) => void;
  onClear: (symptomId: string) => void;
}

// Common body locations for quick selection
const BODY_LOCATIONS = [
  { id: "left-hip", label: "L Hip" },
  { id: "right-hip", label: "R Hip" },
  { id: "left-knee", label: "L Knee" },
  { id: "right-knee", label: "R Knee" },
  { id: "left-wrist", label: "L Wrist" },
  { id: "right-wrist", label: "R Wrist" },
  { id: "left-shoulder", label: "L Shoulder" },
  { id: "right-shoulder", label: "R Shoulder" },
  { id: "left-ankle", label: "L Ankle" },
  { id: "right-ankle", label: "R Ankle" },
  { id: "neck", label: "Neck" },
  { id: "lower-back", label: "Lower Back" },
  { id: "upper-back", label: "Upper Back" },
  { id: "chest", label: "Chest" },
];

export function EnhancedSymptomCard({
  symptom,
  severity,
  locations,
  onSeverityChange,
  onLocationsChange,
  onClear,
}: EnhancedSymptomCardProps) {
  const handleSeverityClick = () => {
    // Cycle through severities: good → bearable → tricky → good
    let nextSeverity: SeverityLevel;
    switch (severity) {
      case "good":
        nextSeverity = "bearable";
        break;
      case "bearable":
        nextSeverity = "tricky";
        break;
      case "tricky":
        nextSeverity = "good";
        break;
    }
    onSeverityChange(symptom.id, nextSeverity);
  };

  const handleLocationToggle = (locationId: string) => {
    // Only update locations, do NOT change severity
    const newLocations = locations.includes(locationId)
      ? locations.filter(l => l !== locationId)
      : [...locations, locationId];
    onLocationsChange(symptom.id, newLocations);
  };

  const getSeverityColor = (): string => {
    // Using Weather Flare brand colors from official palette
    switch (severity) {
      case "good":
        return "bg-[var(--severity-good-bg)] border-[var(--severity-good-accent)] text-[var(--severity-good-text)]";
      case "bearable":
        return "bg-[var(--severity-bearable-bg)] border-[var(--severity-bearable-accent)] text-[var(--severity-bearable-text)]";
      case "tricky":
        return "bg-[var(--severity-tricky-bg)] border-[var(--severity-tricky-accent)] text-[var(--severity-tricky-text)]";
    }
  };

  const getSeverityLabel = (): string => {
    switch (severity) {
      case "good":
        return "Good";
      case "bearable":
        return "Bearable";
      case "tricky":
        return "Tricky";
    }
  };

  return (
    <Card
      className={`transition-all border-4 ${getSeverityColor()}`}
      data-testid={`symptom-card-${symptom.id}`}
    >
      <div className="p-4">
        {/* Symptom name and severity */}
        <div className="flex items-center justify-between mb-3">
          <button
            onClick={handleSeverityClick}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleSeverityClick();
              }
            }}
            className="flex-1 text-left flex items-center gap-3 focus:outline-none focus:ring-4 focus:ring-offset-2 focus:ring-[#05426a] rounded-lg"
            data-testid={`button-symptom-${symptom.id}`}
            aria-label={`${symptom.name}: ${getSeverityLabel()}. Press Enter or Space to cycle severity.`}
            tabIndex={0}
          >
            <Check className="w-8 h-8 flex-shrink-0 text-inherit" />
            <div>
              <h3 className="text-xl font-bold">{symptom.name}</h3>
              <p className="text-base font-bold text-inherit">
                {getSeverityLabel()}
              </p>
            </div>
          </button>
          {severity !== "good" && (
            <Button
              onClick={() => onClear(symptom.id)}
              variant="ghost"
              size="sm"
              className="ml-2 text-inherit"
              data-testid={`button-clear-${symptom.id}`}
              aria-label="Clear symptom"
            >
              <X className="w-6 h-6" />
            </Button>
          )}
        </div>

        {/* Body location chips - always visible for symptoms that need location */}
        {symptom.needsLocation && (
          <div className="mt-3 pt-3 border-t-2 border-[#05426a]">
            <p className="text-base font-bold mb-2 text-inherit">
              Body Location:
            </p>
            <div className="flex flex-wrap gap-2">
              {BODY_LOCATIONS.map((loc) => {
                const isSelected = locations.includes(loc.id);
                return (
                  <button
                    key={loc.id}
                    onClick={() => handleLocationToggle(loc.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleLocationToggle(loc.id);
                      }
                    }}
                    className={`px-3 py-2 rounded-lg font-bold text-base font-bold transition-all border-2 min-w-[64px] min-h-[48px] focus:outline-none focus:ring-4 focus:ring-offset-2 ${
                      isSelected
                        ? severity === "good"
                          ? "bg-[#acd7bf] text-[#05426a] border-[#2d9abe] focus:ring-[#2d9abe]"
                          : severity === "bearable"
                          ? "bg-[#ffd762] text-[#05426a] border-[#05426a] focus:ring-[#05426a]"
                          : "bg-[#c24b4c] text-white border-[#c24b4c] focus:ring-[#c24b4c]"
                        : "bg-white text-[#05426a] border-[#05426a] focus:ring-[#05426a]"
                    }`}
                    data-testid={`button-location-${symptom.id}-${loc.id}`}
                    aria-label={`${loc.label}${isSelected ? " selected" : ""}`}
                    aria-checked={isSelected}
                    role="checkbox"
                    tabIndex={0}
                  >
                    {loc.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
