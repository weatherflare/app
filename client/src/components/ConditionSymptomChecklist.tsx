import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LocalStorageManager } from "@/lib/localStorage";
import { DEFAULT_SYMPTOMS, type Symptom, type MedicalCondition } from "@shared/schema";
import { Check } from "lucide-react";

type SeverityLevel = "none" | "good" | "bearable" | "tricky";

interface ConditionSymptom {
  symptomId: string;
  severity: SeverityLevel;
}

interface ConditionSymptomChecklistProps {
  selectedSymptoms: Map<string, SeverityLevel>;
  onSymptomChange: (symptomId: string, severity: SeverityLevel) => void;
}

export function ConditionSymptomChecklist({ selectedSymptoms, onSymptomChange }: ConditionSymptomChecklistProps) {
  // Get user's conditions
  const userConditions = LocalStorageManager.getUserConditions();
  const conditionTypes: MedicalCondition[] = userConditions.map(uc => uc.condition);
  
  // If no conditions set, show all general symptoms
  const activeConditions = conditionTypes.length > 0 ? conditionTypes : ["general" as MedicalCondition];
  
  // Filter symptoms to show only those relevant to user's conditions
  const relevantSymptoms = DEFAULT_SYMPTOMS.filter(symptom => 
    symptom.medicalConditions.some(mc => activeConditions.includes(mc))
  );
  
  // Group symptoms by condition for better organization
  const symptomsByCondition = new Map<MedicalCondition, Symptom[]>();
  activeConditions.forEach(condition => {
    const symptoms = relevantSymptoms.filter(s => s.medicalConditions.includes(condition));
    if (symptoms.length > 0) {
      symptomsByCondition.set(condition, symptoms);
    }
  });
  
  const handleSymptomClick = (symptomId: string) => {
    const currentSeverity = selectedSymptoms.get(symptomId) || "good";
    
    // Cycle through: good → bearable → tricky → good
    let nextSeverity: SeverityLevel;
    switch (currentSeverity) {
      case "good":
        nextSeverity = "bearable";
        break;
      case "bearable":
        nextSeverity = "tricky";
        break;
      case "tricky":
        nextSeverity = "good";
        break;
      default:
        nextSeverity = "good";
        break;
    }
    
    onSymptomChange(symptomId, nextSeverity);
  };
  
  const getSeverityColor = (severity: SeverityLevel): string => {
    switch (severity) {
      case "good": return "bg-[#acd7bf] border-white text-[#05426a]";
      case "bearable": return "bg-[#ffd762] border-white text-[#05426a]";
      case "tricky": return "bg-[#c24b4c] border-white text-white";
      default: return "bg-white border-white text-[#05426a]";
    }
  };
  
  const getSeverityLabel = (severity: SeverityLevel): string => {
    switch (severity) {
      case "good": return "Good";
      case "bearable": return "Bearable";
      case "tricky": return "Tricky";
      default: return "Tap to add";
    }
  };
  
  const getConditionLabel = (condition: MedicalCondition): string => {
    switch (condition) {
      case "asthma": return "Asthma";
      case "migraine": return "Migraine";
      case "ehlers-danlos": return "EDS";
      case "fibromyalgia": return "Fibromyalgia";
      case "sad": return "SAD";
      case "pollen-allergy": return "Pollen Allergy";
      case "general": return "General";
      default: return condition;
    }
  };
  
  // Flatten and deduplicate symptoms if they appear in multiple conditions
  const uniqueSymptoms = new Map<string, Symptom>();
  relevantSymptoms.forEach(s => {
    if (!uniqueSymptoms.has(s.id)) {
      uniqueSymptoms.set(s.id, s);
    }
  });
  
  const symptomList = Array.from(uniqueSymptoms.values());
  
  return (
    <div className="space-y-3" data-testid="condition-symptom-checklist">
      {symptomList.map((symptom) => {
        const severity = selectedSymptoms.get(symptom.id) || "good";
        
        return (
          <Card 
            key={symptom.id}
            className={`p-4 transition-all border-2 ${getSeverityColor(severity)}`}
            data-testid={`symptom-card-${symptom.id}`}
          >
            <button
              onClick={() => handleSymptomClick(symptom.id)}
              className="w-full text-left"
              data-testid={`button-symptom-${symptom.id}`}
              aria-label={`${symptom.name}: ${getSeverityLabel(severity)}`}
            >
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <h3 className={`text-lg font-bold text-inherit`}>
                    {symptom.name}
                  </h3>
                  <p className={`text-sm mt-1 font-bold ${severity === 'bearable' ? 'text-gray-800' : 'text-inherit'}`}>
                    {getSeverityLabel(severity)}
                  </p>
                </div>
                <div className="flex-shrink-0 ml-4">
                  <Check className={`w-8 h-8 ${severity === 'bearable' ? 'text-gray-900' : 'text-inherit'}`} />
                </div>
              </div>
            </button>
          </Card>
        );
      })}
      
      {symptomList.length === 0 && (
        <Card className="p-6 bg-blue-50 border-blue-300">
          <p className="text-center text-gray-700 font-bold">
            No conditions set up yet. Go to Profile to add your conditions.
          </p>
        </Card>
      )}
    </div>
  );
}
