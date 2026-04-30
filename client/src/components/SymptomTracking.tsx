import { useState } from "react";
import { DEFAULT_SYMPTOMS, DEFAULT_BODY_AREAS, DEFAULT_RELIEF_ACTIONS } from "@shared/schema";
import type { SymptomTrackingEntry, WeatherData, AirQualityData } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Plus, X } from "lucide-react";
import { LocalStorageManager } from "@/lib/localStorage";
import { StickFigure } from "@/components/StickFigure";
import { generateWeatherSuggestions, getSuggestionText } from "@/lib/weatherSuggestions";

interface SymptomTrackingProps {
  symptoms: SymptomTrackingEntry["symptoms"];
  onSymptomsChange: (symptoms: SymptomTrackingEntry["symptoms"]) => void;
  weatherData?: WeatherData | null;
  airQualityData?: AirQualityData | null;
}

type WorkflowStep = "selectBodyParts" | "selectSymptoms" | "setSeverity" | "relief" | "review";

interface BodyPartSymptom {
  bodyArea: string;
  symptomId: string;
  severity: number;
  reliefActions: string[];
  notes: string;
}

export function SymptomTracking({ symptoms, onSymptomsChange, weatherData, airQualityData }: SymptomTrackingProps) {
  const [step, setStep] = useState<WorkflowStep>("selectBodyParts");
  const [selectedBodyParts, setSelectedBodyParts] = useState<Set<string>>(new Set());
  const [bodyPartSymptoms, setBodyPartSymptoms] = useState<BodyPartSymptom[]>([]);
  const [currentBodyPart, setCurrentBodyPart] = useState<string>("");
  const [selectedSymptomsForPart, setSelectedSymptomsForPart] = useState<Set<string>>(new Set());
  const [currentSymptomIndex, setCurrentSymptomIndex] = useState<number>(0);

  const userConditions = LocalStorageManager.getUserConditions();
  const userConditionIds = userConditions.map(c => c.condition);
  const availableSymptoms = DEFAULT_SYMPTOMS.filter(symptom =>
    symptom.medicalConditions.some(condition => 
      userConditionIds.includes(condition) || condition === "general"
    )
  );

  const weatherSuggestions = generateWeatherSuggestions(weatherData || null, airQualityData || null);
  const suggestionText = getSuggestionText(weatherSuggestions);

  // Step 1: Select body parts
  const toggleBodyPart = (bodyAreaId: string) => {
    const newSet = new Set(selectedBodyParts);
    if (newSet.has(bodyAreaId)) {
      newSet.delete(bodyAreaId);
    } else {
      newSet.add(bodyAreaId);
    }
    setSelectedBodyParts(newSet);
  };

  const handleContinueFromBodyParts = () => {
    if (selectedBodyParts.size > 0) {
      const firstPart = Array.from(selectedBodyParts)[0];
      setCurrentBodyPart(firstPart);
      setStep("selectSymptoms");
    }
  };

  // Step 2: Select symptoms for current body part
  const toggleSymptomForPart = (symptomId: string) => {
    const newSet = new Set(selectedSymptomsForPart);
    if (newSet.has(symptomId)) {
      newSet.delete(symptomId);
    } else {
      newSet.add(symptomId);
    }
    setSelectedSymptomsForPart(newSet);
  };

  const handleContinueFromSymptoms = () => {
    if (selectedSymptomsForPart.size > 0) {
      // Add symptoms for this body part
      const newSymptoms: BodyPartSymptom[] = Array.from(selectedSymptomsForPart).map(symptomId => ({
        bodyArea: currentBodyPart,
        symptomId,
        severity: 5,
        reliefActions: [],
        notes: "",
      }));
      
      setBodyPartSymptoms([...bodyPartSymptoms, ...newSymptoms]);
      
      // Move to next body part or severity adjustment
      const remainingParts = Array.from(selectedBodyParts).filter(p => p !== currentBodyPart);
      if (remainingParts.length > 0) {
        setCurrentBodyPart(remainingParts[0]);
        setSelectedSymptomsForPart(new Set());
      } else {
        setCurrentSymptomIndex(0);
        setStep("setSeverity");
      }
    }
  };

  // Step 3: Set severity for each symptom-part combo
  const handleUpdateSeverity = (index: number, severity: number) => {
    const updated = [...bodyPartSymptoms];
    updated[index].severity = severity;
    setBodyPartSymptoms(updated);
  };

  const handleContinueFromSeverity = () => {
    setStep("relief");
  };

  // Step 4: Relief actions and notes
  const handleUpdateReliefAction = (index: number, actionId: string) => {
    const updated = [...bodyPartSymptoms];
    if (updated[index].reliefActions.includes(actionId)) {
      updated[index].reliefActions = updated[index].reliefActions.filter(a => a !== actionId);
    } else {
      updated[index].reliefActions.push(actionId);
    }
    setBodyPartSymptoms(updated);
  };

  const handleUpdateNotes = (index: number, notes: string) => {
    const updated = [...bodyPartSymptoms];
    updated[index].notes = notes;
    setBodyPartSymptoms(updated);
  };

  // Save all symptoms
  const handleSaveAll = () => {
    const newSymptoms: SymptomTrackingEntry["symptoms"] = bodyPartSymptoms.map(bs => ({
      conditionId: "general",
      symptomId: bs.symptomId,
      severity: bs.severity,
      bodyAreas: [bs.bodyArea],
      reliefActions: bs.reliefActions,
      notes: bs.notes || undefined,
    }));

    onSymptomsChange([...symptoms, ...newSymptoms]);
    
    // Reset
    setStep("selectBodyParts");
    setSelectedBodyParts(new Set());
    setBodyPartSymptoms([]);
    setCurrentBodyPart("");
    setSelectedSymptomsForPart(new Set());
  };

  const handleRemoveSymptom = (index: number) => {
    setBodyPartSymptoms(bodyPartSymptoms.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-4">
      {/* Step 1: Select Body Parts */}
      {step === "selectBodyParts" && (
        <Card className="border-2 border-[#42b59e] bg-white">
          <CardContent className="pt-6">
            <Label className="text-lg font-bold text-[#00416b] mb-4 block">Select affected body areas</Label>
            <div className="mb-6">
              <StickFigure 
                selectedAreas={Array.from(selectedBodyParts)}
                onAreaToggle={toggleBodyPart}
              />
            </div>
            <Button
              onClick={handleContinueFromBodyParts}
              className="w-full bg-[#42b59e] hover:bg-[#369580] text-[#003049] font-bold py-3"
              disabled={selectedBodyParts.size === 0}
            >
              Continue with {selectedBodyParts.size} area{selectedBodyParts.size !== 1 ? 's' : ''}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Select Symptoms for Current Body Part */}
      {step === "selectSymptoms" && (
        <Card className="border-2 border-[#42b59e] bg-white">
          <CardContent className="pt-6">
            <div className="mb-6">
              <p className="text-base font-bold text-[#369580] font-bold mb-2">
                Symptoms for: <span className="text-[#00416b]">{DEFAULT_BODY_AREAS.find(b => b.id === currentBodyPart)?.name}</span>
              </p>
              <Label className="text-lg font-bold text-[#00416b]">Select symptoms affecting this area</Label>
            </div>
            
            <div className="space-y-3 mb-6 max-h-64 overflow-y-auto">
              {availableSymptoms.map(symptom => (
                <div key={symptom.id} className="flex items-center space-x-3 p-3 bg-[#cce4f0] rounded">
                  <Checkbox
                    id={`symptom-${symptom.id}`}
                    checked={selectedSymptomsForPart.has(symptom.id)}
                    onCheckedChange={() => toggleSymptomForPart(symptom.id)}
                    className="w-6 h-6"
                  />
                  <Label htmlFor={`symptom-${symptom.id}`} className="text-base font-medium text-[#00416b] cursor-pointer flex-1">
                    {symptom.name}
                  </Label>
                </div>
              ))}
            </div>

            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  const remaining = Array.from(selectedBodyParts).filter(p => p !== currentBodyPart);
                  if (remaining.length > 0) {
                    setCurrentBodyPart(remaining[0]);
                    setSelectedSymptomsForPart(new Set());
                  } else {
                    setStep("selectBodyParts");
                  }
                }}
                className="flex-1 border-2 border-[#00416b]"
              >
                Back
              </Button>
              <Button
                onClick={handleContinueFromSymptoms}
                className="flex-1 bg-[#42b59e] hover:bg-[#369580] text-[#003049] font-bold"
                disabled={selectedSymptomsForPart.size === 0}
              >
                Add {selectedSymptomsForPart.size}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Set Severity */}
      {step === "setSeverity" && (
        <Card className="border-2 border-[#42b59e] bg-white">
          <CardContent className="pt-6">
            <Label className="text-lg font-bold text-[#00416b] mb-4 block">Set severity levels</Label>
            
            <div className="space-y-6 max-h-96 overflow-y-auto mb-6">
              {bodyPartSymptoms.map((bs, index) => {
                const symptom = availableSymptoms.find(s => s.id === bs.symptomId);
                const bodyArea = DEFAULT_BODY_AREAS.find(b => b.id === bs.bodyArea);
                return (
                  <div key={index} className="p-4 bg-[#cce4f0] rounded-lg">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <p className="font-bold text-[#00416b]">{symptom?.name}</p>
                        <p className="text-base font-bold text-[#369580]">{bodyArea?.name}</p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveSymptom(index)}
                        className="text-[#c24b4c]"
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                    <Slider
                      value={[bs.severity]}
                      onValueChange={(val) => handleUpdateSeverity(index, val[0])}
                      min={1}
                      max={10}
                      step={1}
                      className="mb-2"
                    />
                    <p className="text-base font-bold text-[#00416b]">Severity: <span className="font-bold">{bs.severity}/10</span></p>
                  </div>
                );
              })}
            </div>

            <Button
              onClick={handleContinueFromSeverity}
              className="w-full bg-[#42b59e] hover:bg-[#369580] text-[#003049] font-bold py-3"
            >
              Continue
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Step 4: Relief & Notes */}
      {step === "relief" && (
        <Card className="border-2 border-[#42b59e] bg-white">
          <CardContent className="pt-6">
            <Label className="text-lg font-bold text-[#00416b] mb-4 block">Relief actions & notes</Label>
            
            <div className="space-y-6 max-h-96 overflow-y-auto mb-6">
              {bodyPartSymptoms.map((bs, index) => {
                const symptom = availableSymptoms.find(s => s.id === bs.symptomId);
                const bodyArea = DEFAULT_BODY_AREAS.find(b => b.id === bs.bodyArea);
                return (
                  <div key={index} className="p-4 bg-[#cce4f0] rounded-lg">
                    <p className="font-bold text-[#00416b] mb-3">{symptom?.name} ({bodyArea?.name})</p>
                    
                    {/* Relief Actions */}
                    <div className="mb-4">
                      <p className="text-base font-bold text-[#00416b] mb-2">Relief actions taken?</p>
                      <div className="space-y-2">
                        {DEFAULT_RELIEF_ACTIONS.map(action => (
                          <div key={action.id} className="flex items-center space-x-2">
                            <Checkbox
                              id={`relief-${index}-${action.id}`}
                              checked={bs.reliefActions.includes(action.id)}
                              onCheckedChange={() => handleUpdateReliefAction(index, action.id)}
                              className="w-5 h-5"
                            />
                            <Label htmlFor={`relief-${index}-${action.id}`} className="text-base font-bold text-[#00416b] cursor-pointer">
                              {action.name}
                            </Label>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Notes */}
                    <div>
                      <p className="text-base font-bold text-[#00416b] mb-2">Notes</p>
                      <Textarea
                        placeholder="Any additional details..."
                        value={bs.notes}
                        onChange={(e) => handleUpdateNotes(index, e.target.value)}
                        className="text-base font-bold border-2"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Weather suggestions */}
            <div className="bg-[#cce4f0] border-l-4 border-[#42b59e] p-3 rounded-lg mb-6">
              <p className="text-base font-bold text-[#00416b]">{suggestionText}</p>
            </div>

            <Button
              onClick={handleSaveAll}
              className="w-full h-14 text-lg font-bold bg-[#42b59e] hover:bg-[#369580] text-[#003049]"
            >
              <Plus className="w-5 h-5 mr-2" />
              Save {bodyPartSymptoms.length} symptom{bodyPartSymptoms.length !== 1 ? 's' : ''}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Display saved symptoms */}
      {symptoms.length > 0 && (
        <Card className="border-2 border-[#cce4f0] bg-white">
          <CardContent className="pt-6">
            <Label className="text-lg font-bold text-[#00416b] mb-4 block">Tracked symptoms</Label>
            <div className="space-y-2">
              {symptoms.map((symptom, index) => {
                const sym = availableSymptoms.find(s => s.id === symptom.symptomId);
                const area = DEFAULT_BODY_AREAS.find(b => b.id === symptom.bodyAreas[0]);
                return (
                  <div key={index} className="flex justify-between items-center p-3 bg-[#f0f4f8] rounded">
                    <div>
                      <p className="font-bold text-[#00416b]">{sym?.name}</p>
                      <p className="text-base font-bold text-[#369580]">{area?.name} • Severity: {symptom.severity}/10</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onSymptomsChange(symptoms.filter((_, i) => i !== index))}
                      className="text-[#c24b4c]"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
