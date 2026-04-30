import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LocalStorageManager } from "@/lib/localStorage";
import type { SimpleSymptomEntry } from "@shared/schema";
import { DEFAULT_SYMPTOMS } from "@shared/schema";
import { format, parseISO } from "date-fns";
import { Calendar, Trash2, ChevronDown, ChevronUp } from "lucide-react";
import { SeverityShape, SeverityShapeLegend, type SeverityLevel } from "@/components/SeverityShape";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";

export default function History() {
  const [entries, setEntries] = useState<SimpleSymptomEntry[]>(
    LocalStorageManager.getSimpleSymptomEntries().sort((a, b) => 
      b.calendarDate.localeCompare(a.calendarDate)
    )
  );
  const [expandedEntry, setExpandedEntry] = useState<string | null>(null);
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const deleteEntry = (calendarDate: string) => {
    LocalStorageManager.deleteSimpleSymptomEntry(calendarDate);
    setEntries(entries.filter(e => e.calendarDate !== calendarDate));
    toast({
      title: "Entry deleted",
      description: "The entry has been removed from your history",
    });
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "good": return "bg-[#acd7bf] text-[#05426a]";
      case "bearable": return "bg-[#ffd762] text-[#05426a]";
      case "tricky": return "bg-[#c24b4c] text-white";
      default: return "bg-[#cce4f0] text-[#05426a]";
    }
  };

  const getSeverityLabel = (severity: string) => {
    switch (severity) {
      case "good": return "Good";
      case "bearable": return "Bearable";
      case "tricky": return "Tricky";
      default: return severity;
    }
  };

  const getSymptomName = (symptomId: string): string => {
    const symptom = DEFAULT_SYMPTOMS.find(s => s.id === symptomId);
    return symptom?.name || symptomId;
  };

  const toggleExpand = (id: string) => {
    setExpandedEntry(expandedEntry === id ? null : id);
  };

  const getEntrySummary = (entry: SimpleSymptomEntry) => {
    const hasConditionSymptoms = entry.conditionSymptoms && entry.conditionSymptoms.length > 0;
    const hasBodyParts = entry.bodyParts && entry.bodyParts.length > 0;
    
    if (!hasConditionSymptoms && !hasBodyParts) {
      return "No symptoms logged";
    }
    
    let trickyCount = 0;
    let bearableCount = 0;
    
    entry.conditionSymptoms?.forEach(s => {
      if (s.severity === "tricky") trickyCount++;
      else if (s.severity === "bearable") bearableCount++;
    });
    
    entry.bodyParts?.forEach(bp => {
      if (bp.severity === "tricky") trickyCount++;
      else if (bp.severity === "bearable") bearableCount++;
    });
    
    if (trickyCount === 0 && bearableCount === 0) {
      return "All symptoms good";
    }
    
    const parts = [];
    if (trickyCount > 0) parts.push(`${trickyCount} tricky`);
    if (bearableCount > 0) parts.push(`${bearableCount} bearable`);
    
    return parts.join(", ");
  };

  const getOverallSeverity = (entry: SimpleSymptomEntry): string => {
    const hasConditionSymptoms = entry.conditionSymptoms && entry.conditionSymptoms.length > 0;
    const hasBodyParts = entry.bodyParts && entry.bodyParts.length > 0;
    
    if (!hasConditionSymptoms && !hasBodyParts) {
      return "good";
    }
    
    const hasTricky = 
      (entry.conditionSymptoms?.some(s => s.severity === "tricky") ?? false) ||
      (entry.bodyParts?.some(bp => bp.severity === "tricky") ?? false);
    if (hasTricky) return "tricky";
    
    const hasBearable = 
      (entry.conditionSymptoms?.some(s => s.severity === "bearable") ?? false) ||
      (entry.bodyParts?.some(bp => bp.severity === "bearable") ?? false);
    if (hasBearable) return "bearable";
    
    return "good";
  };

  return (
    <div className="min-h-screen bg-[#1d6a8d] pb-20">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <Card className="shadow-xl bg-white backdrop-blur-sm mb-6">
          <CardHeader className="bg-[#00416b] text-white">
            <CardTitle className="text-3xl font-bold text-center flex items-center justify-center gap-2">
              <Calendar className="w-8 h-8" />
              History
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <p className="text-center text-[#05426a] font-bold mb-2">
              View your symptom tracking history
            </p>
            <div className="flex justify-center mb-4">
              <SeverityShapeLegend />
            </div>
            
            {entries.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-[#05426a] text-lg font-bold">No entries found</p>
                <p className="text-[#1a7fa3] mt-2 font-bold">Start tracking your symptoms to see them here</p>
                <Button
                  onClick={() => setLocation("/simple-symptoms")}
                  className="mt-4 bg-[#1d6a8d] hover:bg-[#05426a] text-white font-bold px-8 py-3"
                  data-testid="button-start-tracking"
                >
                  Start Tracking
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {entries.map((entry) => {
                  const isExpanded = expandedEntry === entry.id;
                  const entryDate = parseISO(entry.calendarDate);
                  const overallSeverity = getOverallSeverity(entry);
                  
                  return (
                    <Card key={entry.id} className="border-2 hover:border-[#1d6a8d] transition-colors">
                      <CardContent className="p-4">
                        <button
                          type="button"
                          className="flex items-center justify-between cursor-pointer w-full text-left"
                          onClick={() => toggleExpand(entry.id)}
                          aria-expanded={isExpanded}
                          aria-label={`${format(entryDate, "EEEE, MMMM d, yyyy")} - ${getEntrySummary(entry)}`}
                          data-testid={`entry-${entry.id}`}
                        >
                          <div className="flex items-center gap-3 flex-1">
                            <div className={`w-12 h-12 rounded-lg ${getSeverityColor(overallSeverity)} flex items-center justify-center font-bold relative`}>
                              <SeverityShape severity={overallSeverity as SeverityLevel} size={28} />
                            </div>
                            <div>
                              <p className="font-bold text-lg text-[#05426a]">{format(entryDate, "EEEE, MMMM d, yyyy")}</p>
                              <p className="text-base font-bold text-[#1a7fa3]">
                                {getEntrySummary(entry)}
                              </p>
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (confirm("Are you sure you want to delete this entry?")) {
                                  deleteEntry(entry.calendarDate);
                                }
                              }}
                              data-testid={`button-delete-${entry.id}`}
                              aria-label={`Delete entry for ${format(entryDate, "MMMM d, yyyy")}`}
                            >
                              <Trash2 className="w-5 h-5 text-[#c24b4c]" />
                            </Button>
                            {isExpanded ? <ChevronUp className="w-5 h-5 text-[#05426a]" aria-hidden="true" /> : <ChevronDown className="w-5 h-5 text-[#05426a]" aria-hidden="true" />}
                          </div>
                        </button>

                        {isExpanded && (
                          <div className="mt-4 pt-4 border-t border-[#2d9abe] space-y-3">
                            {entry.conditionSymptoms && entry.conditionSymptoms.length > 0 ? (
                              <div>
                                <p className="font-bold text-base text-[#00416b] mb-3">Symptoms:</p>
                                <div className="space-y-2">
                                  {entry.conditionSymptoms.map((symptom, idx) => (
                                    <div 
                                      key={idx} 
                                      className={`p-3 rounded-lg border-2 ${getSeverityColor(symptom.severity)}`}
                                    >
                                      <div className="flex items-center justify-between">
                                        <p className="text-base font-bold">{getSymptomName(symptom.symptomId)}</p>
                                        <span className="px-2 py-1 rounded font-bold text-sm flex items-center gap-1.5">
                                          <SeverityShape severity={symptom.severity as SeverityLevel} size={12} />
                                          {getSeverityLabel(symptom.severity)}
                                        </span>
                                      </div>
                                      {symptom.locations && symptom.locations.length > 0 && (
                                        <div className="mt-2 flex flex-wrap gap-1">
                                          {symptom.locations.map((loc, locIdx) => (
                                            <span 
                                              key={locIdx} 
                                              className="bg-white/50 text-inherit px-2 py-0.5 rounded text-sm font-bold"
                                            >
                                              {loc.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                                            </span>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ) : (
                              <p className="text-[#05426a] font-bold">No symptoms logged for this day</p>
                            )}

                            {entry.notes && (
                              <div>
                                <p className="font-bold text-base text-[#00416b] mb-1">Notes:</p>
                                <p className="text-base font-bold text-[#05426a] bg-[#cce4f0] p-3 rounded-lg">{entry.notes}</p>
                              </div>
                            )}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
