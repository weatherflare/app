import { LocalStorageManager } from "@/lib/localStorage";
import type { WeatherData, AirQualityData } from "@shared/schema";
import { HealthScoreCalculator } from "@/lib/healthScoreCalculator";
import { CheckCircle2, XCircle, HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocation as useWouterLocation } from "wouter";

interface WeatherSymptomCorrelationProps {
  currentWeather: WeatherData | null;
  airQuality: AirQualityData | null;
}

export function WeatherSymptomCorrelation({ currentWeather, airQuality }: WeatherSymptomCorrelationProps) {
  const [, setLocation] = useWouterLocation();
  
  if (!currentWeather) {
    return null;
  }

  // Get today's date
  const today = new Date().toISOString().split('T')[0];

  // Calculate current conditions' severity
  const predictedScore = HealthScoreCalculator.calculateOverallScore(currentWeather, airQuality);
  
  // Get today's actual symptoms
  const actualSymptoms = LocalStorageManager.getSimpleSymptomEntry(today);
  
  if (!actualSymptoms) {
    // No symptoms logged - prompt user to log
    return (
      <div 
        className="bg-[#cce4f0] rounded-xl p-4 mb-6 border-2 border-[#2d9abe]"
        data-testid="correlation-prompt"
      >
        <div className="flex items-start gap-3">
          <HelpCircle className="w-6 h-6 text-[#2d9abe] flex-shrink-0 mt-1" />
          <div className="flex-1">
            <h3 className="font-bold text-[#05426a] text-base mb-1">
              Validate Today's Forecast
            </h3>
            <p className="text-[#05426a] text-base font-bold mb-3">
              We're predicting {predictedScore.level === 'safe' ? 'safe' : predictedScore.level === 'moderate' ? 'moderate' : 'problematic'} conditions today. 
              How are you feeling?
            </p>
            <Button
              onClick={() => setLocation('/simple-symptoms')}
              size="sm"
              className="bg-[#05426a] text-white hover:bg-[#00416b] font-bold"
              data-testid="button-log-today"
            >
              Log Today's Symptoms
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Calculate actual severity from logged symptoms (works with both bodyParts and conditionSymptoms)
  const symptomCounts = {
    good: 0,
    bearable: 0,
    tricky: 0,
  };

  // Handle both data formats
  if (actualSymptoms.bodyParts && actualSymptoms.bodyParts.length > 0) {
    actualSymptoms.bodyParts.forEach(bp => {
      symptomCounts[bp.severity]++;
    });
  } else if (actualSymptoms.conditionSymptoms && actualSymptoms.conditionSymptoms.length > 0) {
    actualSymptoms.conditionSymptoms.forEach(cs => {
      symptomCounts[cs.severity]++;
    });
  }

  const totalSymptoms = (actualSymptoms.bodyParts?.length || 0) + (actualSymptoms.conditionSymptoms?.length || 0);
  
  if (totalSymptoms === 0) {
    // Entry exists but has no symptoms (shouldn't happen, but handle gracefully)
    return null;
  }
  
  // Determine actual severity level based on worst symptom
  let actualSeverity: 'safe' | 'moderate' | 'problematic';
  if (symptomCounts.tricky > 0) {
    actualSeverity = 'problematic';
  } else if (symptomCounts.bearable > 0) {
    actualSeverity = 'moderate';
  } else {
    actualSeverity = 'safe';
  }

  // Check if prediction matched
  const isMatch = predictedScore.level === actualSeverity;
  
  const getSeverityLabel = (severity: 'safe' | 'moderate' | 'problematic') => {
    switch (severity) {
      case 'safe': return 'Safe (Green)';
      case 'moderate': return 'Moderate (Yellow)';
      case 'problematic': return 'Problematic (Red)';
    }
  };

  const getBackgroundColor = () => {
    if (isMatch) {
      return 'bg-[#acd7bf] border-[#05426a]';
    }
    return 'bg-[#ffd762] border-[#05426a]';
  };

  return (
    <div 
      className={`rounded-xl p-4 mb-6 border-2 ${getBackgroundColor()}`}
      data-testid="correlation-card"
    >
      <div className="flex items-start gap-3">
        {isMatch ? (
          <CheckCircle2 className="w-7 h-7 text-[#05426a] flex-shrink-0 mt-1" />
        ) : (
          <XCircle className="w-7 h-7 text-[#05426a] flex-shrink-0 mt-1" />
        )}
        <div className="flex-1">
          <h3 className="font-bold text-[#05426a] text-base mb-2">
            Today's Forecast {isMatch ? 'Validated ✓' : 'vs Reality'}
          </h3>
          <div className="space-y-1 text-[#05426a] text-base font-bold">
            <p>
              <span className="font-bold">Predicted:</span> {getSeverityLabel(predictedScore.level)}
            </p>
            <p>
              <span className="font-bold">You're experiencing:</span> {totalSymptoms} symptom{totalSymptoms !== 1 ? 's' : ''} 
              {' '}({symptomCounts.tricky > 0 ? `${symptomCounts.tricky} red` : 
                   symptomCounts.bearable > 0 ? `${symptomCounts.bearable} yellow` : 
                   `${symptomCounts.good} green`})
            </p>
          </div>
          {isMatch ? (
            <p className="text-[#05426a] text-base font-bold mt-2 font-medium">
              Forecast matches your experience! 🎯
            </p>
          ) : (
            <p className="text-[#05426a] text-base font-bold mt-2 font-medium">
              Weather affects everyone differently. Keep tracking!
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
