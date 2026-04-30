import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MapPin, Calendar, Thermometer, Droplet, Gauge, Trash2 } from "lucide-react";
import { LocalStorageManager } from "@/lib/localStorage";
import type { LocationHistoryEntry } from "@shared/schema";
import { format, parseISO } from "date-fns";
import { useToast } from "@/hooks/use-toast";

export function LocationHistory() {
  const { toast } = useToast();
  const [history, setHistory] = useState<LocationHistoryEntry[]>([]);

  useEffect(() => {
    setHistory(LocalStorageManager.getLocationHistory());
  }, []);

  const handleClearHistory = () => {
    LocalStorageManager.setLocationHistory([]);
    setHistory([]);
    toast({
      title: "History cleared",
      description: "Your location history has been deleted",
    });
  };

  const getHealthLevelColor = (level?: string) => {
    switch (level) {
      case "safe": return "text-[#42b59e]";
      case "moderate": return "text-[#f7ad7b]";
      case "problematic": return "text-[#c24b4c]";
      default: return "text-[#2d9abe]";
    }
  };

  const getHealthLevelLabel = (level?: string) => {
    switch (level) {
      case "safe": return "Good day";
      case "moderate": return "Moderate";
      case "problematic": return "Tricky day";
      default: return "Unknown";
    }
  };

  if (history.length === 0) {
    return (
      <Card className="mb-6 bg-white/90">
        <CardHeader className="bg-[#183e5d] text-white">
          <CardTitle className="text-2xl flex items-center gap-2">
            <MapPin className="w-6 h-6" />
            Location History
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <p className="text-[#05426a] font-bold text-center py-4">
            No location history yet. As you move around, the app will record the places you visit.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mb-6 bg-white/90">
      <CardHeader className="bg-[#183e5d] text-white">
        <CardTitle className="text-2xl flex items-center gap-2">
          <MapPin className="w-6 h-6" />
          Location History
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 space-y-4">
        <p className="text-[#05426a] font-bold text-base">
          Places you've visited, with weather conditions at each location.
        </p>

        <div className="space-y-3 max-h-96 overflow-y-auto">
          {history.map((entry) => (
            <div
              key={entry.id}
              className="p-4 border rounded-lg bg-[#f8f9fa] hover:bg-[#cce4f0] transition-colors"
              data-testid={`location-entry-${entry.id}`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-[#1d6a8d]" />
                  <span className="font-bold text-[#05426a]">{entry.locationName}</span>
                </div>
                {entry.weatherSummary?.healthLevel && (
                  <span className={`text-sm font-bold ${getHealthLevelColor(entry.weatherSummary.healthLevel)}`}>
                    {getHealthLevelLabel(entry.weatherSummary.healthLevel)}
                  </span>
                )}
              </div>
              
              <div className="flex items-center gap-2 mt-2 text-sm text-[#2d9abe]">
                <Calendar className="w-4 h-4" />
                <span>{format(parseISO(entry.arrivedAt), "MMM d, yyyy 'at' h:mm a")}</span>
              </div>

              {entry.weatherSummary && (
                <div className="flex gap-4 mt-2 text-sm">
                  {entry.weatherSummary.temperature !== undefined && (
                    <div className="flex items-center gap-1 text-[#05426a]">
                      <Thermometer className="w-4 h-4" />
                      <span>{Math.round(entry.weatherSummary.temperature)}°C</span>
                    </div>
                  )}
                  {entry.weatherSummary.humidity !== undefined && (
                    <div className="flex items-center gap-1 text-[#05426a]">
                      <Droplet className="w-4 h-4" />
                      <span>{entry.weatherSummary.humidity}%</span>
                    </div>
                  )}
                  {entry.weatherSummary.pressure !== undefined && (
                    <div className="flex items-center gap-1 text-[#05426a]">
                      <Gauge className="w-4 h-4" />
                      <span>{Math.round(entry.weatherSummary.pressure)} hPa</span>
                    </div>
                  )}
                </div>
              )}

              <div className="text-xs text-[#2d9abe] mt-2">
                {entry.latitude.toFixed(4)}°, {entry.longitude.toFixed(4)}°
              </div>
            </div>
          ))}
        </div>

        <Button
          variant="outline"
          onClick={handleClearHistory}
          className="w-full text-[#c24b4c] border-[#c24b4c] hover:bg-[#c24b4c] hover:text-white"
          data-testid="button-clear-location-history"
        >
          <Trash2 className="w-4 h-4 mr-2" />
          Clear Location History
        </Button>
      </CardContent>
    </Card>
  );
}
