import { useState, useCallback, useEffect } from "react";
import { DEFAULT_SYMPTOMS, type MedicalCondition } from "@shared/schema";
import { LocalStorageManager } from "@/lib/localStorage";
import { Circle, Square, Triangle } from "lucide-react";

type SeverityLevel = "good" | "bearable" | "tricky";

export interface SymptomChecklistEntry {
  symptomId: string;
  symptomName: string;
  severity: SeverityLevel;
}

interface SymptomChecklistProps {
  onSelectionsChange: (selections: SymptomChecklistEntry[]) => void;
  initialSelections?: SymptomChecklistEntry[];
}

function getSeverityColors(severity: SeverityLevel) {
  switch (severity) {
    case "good":
      return { bg: "bg-[#cce4f0]", border: "border-[#2d9abe]", text: "text-[#05426a]" };
    case "bearable":
      return { bg: "bg-[#fff3cd]", border: "border-[#e6a817]", text: "text-[#05426a]" };
    case "tricky":
      return { bg: "bg-[#f8d7da]", border: "border-[#c24b4c]", text: "text-[#05426a]" };
  }
}

function getNextSeverity(current: SeverityLevel | null): SeverityLevel | null {
  if (current === null) return "bearable";
  if (current === "bearable") return "tricky";
  if (current === "tricky") return null; // untoggle
  return "bearable";
}

function getSeverityIcon(severity: SeverityLevel) {
  switch (severity) {
    case "good": return Circle;
    case "bearable": return Square;
    case "tricky": return Triangle;
  }
}

function getSeverityLabel(severity: SeverityLevel) {
  switch (severity) {
    case "bearable": return "Bearable";
    case "tricky": return "Tricky";
    default: return "";
  }
}

export function SymptomChecklist({ onSelectionsChange, initialSelections = [] }: SymptomChecklistProps) {
  const userConditions = LocalStorageManager.getUserConditions();
  const userConditionIds = userConditions.map(c => c.condition) as MedicalCondition[];

  // Show ALL non-body symptoms to everyone — the whole point of WeatherFlare
  // is to discover correlations that haven't been studied yet. A diabetes user
  // might get brain fog in cold weather — we won't know unless they can track it.
  // Condition-matched symptoms are shown first (prioritised), then everything else.
  const allNonBodySymptoms = DEFAULT_SYMPTOMS.filter(symptom => {
    if (symptom.needsLocation) return false; // Body map handles these
    if (symptom.id === "other") return false; // "Other" is in body map
    return true;
  });

  // Sort: condition-matched symptoms first, then the rest
  const relevantSymptoms = [...allNonBodySymptoms].sort((a, b) => {
    const aMatches = a.medicalConditions.some(c => userConditionIds.includes(c as MedicalCondition));
    const bMatches = b.medicalConditions.some(c => userConditionIds.includes(c as MedicalCondition));
    if (aMatches && !bMatches) return -1;
    if (!aMatches && bMatches) return 1;
    return 0;
  });

  // State: symptomId -> severity (null = not selected)
  const [selections, setSelections] = useState<Record<string, SeverityLevel | null>>(() => {
    const initial: Record<string, SeverityLevel | null> = {};
    relevantSymptoms.forEach(s => {
      const existing = initialSelections.find(sel => sel.symptomId === s.id);
      initial[s.id] = existing ? existing.severity : null;
    });
    return initial;
  });

  const notifyChange = useCallback((newSelections: Record<string, SeverityLevel | null>) => {
    const entries: SymptomChecklistEntry[] = [];
    for (const [symptomId, severity] of Object.entries(newSelections)) {
      if (severity !== null) {
        const symptom = DEFAULT_SYMPTOMS.find(s => s.id === symptomId);
        entries.push({
          symptomId,
          symptomName: symptom?.name || symptomId,
          severity,
        });
      }
    }
    onSelectionsChange(entries);
  }, [onSelectionsChange]);

  // Notify on mount if we have initial selections
  useEffect(() => {
    const hasSelections = Object.values(selections).some(s => s !== null);
    if (hasSelections) {
      notifyChange(selections);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleSymptom = useCallback((symptomId: string) => {
    setSelections(prev => {
      const next = { ...prev, [symptomId]: getNextSeverity(prev[symptomId]) };
      notifyChange(next);
      return next;
    });
  }, [notifyChange]);

  // Group symptoms by category for better organization
  const categories = [
    { label: "Breathing & Allergy", ids: ["cough", "rapid-breathing", "sneezing", "itchy-eyes", "blocked-nose", "sinus-congestion", "mucus-production"] },
    { label: "Energy & Fatigue", ids: ["fatigue", "low-energy", "exhaustion-after-activity"] },
    { label: "Head & Senses", ids: ["nausea", "sensitivity-light", "sensitivity-sound", "dizziness", "brain-fog", "vision-changes"] },
    { label: "Mood & Mental Health", ids: ["low-mood", "oversleeping", "anxiety-feeling", "panic-attack", "irritability", "difficulty-concentrating"] },
    { label: "Heart & Circulation", ids: ["rapid-heartbeat", "blood-pressure-change", "fluid-retention", "fainting"] },
    { label: "Temperature", ids: ["heat-intolerance", "cold-intolerance", "temperature-sensitivity", "dehydration"] },
    { label: "Condition-Specific", ids: ["seizure", "blood-sugar-change", "increased-thirst", "pain-crisis", "bladder-urgency"] },
  ];

  if (relevantSymptoms.length === 0) return null;

  return (
    <div>
      <h2 className="text-2xl font-bold mb-2 text-white">General symptoms</h2>
      <p className="text-white/80 mb-3 text-sm">Tap once = bearable, twice = tricky, third = clear</p>

      <div className="space-y-4">
        {categories.map(cat => {
          const catSymptoms = cat.ids
            .map(id => relevantSymptoms.find(s => s.id === id))
            .filter(Boolean) as typeof relevantSymptoms;
          if (catSymptoms.length === 0) return null;

          return (
            <div key={cat.label}>
              <p className="text-white/70 text-xs font-bold uppercase tracking-wider mb-2">{cat.label}</p>
              <div className="flex flex-wrap gap-2">
                {catSymptoms.map(symptom => {
                  const severity = selections[symptom.id];
                  const isActive = severity !== null;
                  const colors = severity ? getSeverityColors(severity) : null;
                  const Icon = severity ? getSeverityIcon(severity) : null;

                  return (
                    <button
                      key={symptom.id}
                      onClick={() => toggleSymptom(symptom.id)}
                      className={`
                        inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-bold
                        border-2 transition-all duration-150
                        ${isActive && colors
                          ? `${colors.bg} ${colors.border} ${colors.text}`
                          : "bg-white/10 border-white/30 text-white/80 hover:bg-white/20"
                        }
                      `}
                      aria-label={`${symptom.name}${severity ? `, ${getSeverityLabel(severity)}` : ""}`}
                      aria-pressed={isActive}
                    >
                      {Icon && <Icon className="w-3.5 h-3.5" fill="currentColor" />}
                      {symptom.name}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
