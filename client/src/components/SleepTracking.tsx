import { useTrackingWorkflow } from "@/contexts/TrackingWorkflowContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Moon, Clock } from "lucide-react";
import { CircularTimePicker } from "@/components/CircularTimePicker";
import { parseISO } from "date-fns";

export function SleepTracking() {
  const { state, setSleepBedtime, setSleepWaketime, setSleepQuality, setSleepNotes } = useTrackingWorkflow();

  const handleBedtimeChange = (newBedtime: Date) => {
    setSleepBedtime(newBedtime.toISOString());
    
    // Normalize: ensure waketime is after bedtime within 24h
    if (state.sleepWaketime) {
      const currentWaketime = new Date(state.sleepWaketime);
      const diffMs = currentWaketime.getTime() - newBedtime.getTime();
      
      // If waketime is before bedtime or > 24h after, adjust it
      if (diffMs <= 0 || diffMs > 24 * 60 * 60 * 1000) {
        // Set waketime to 8 hours after bedtime as a reasonable default
        const adjustedWaketime = new Date(newBedtime);
        adjustedWaketime.setHours(adjustedWaketime.getHours() + 8);
        setSleepWaketime(adjustedWaketime.toISOString());
      }
    }
  };

  const handleWaketimeChange = (newWaketime: Date) => {
    // Normalize: ensure waketime is after bedtime within 24h
    if (state.sleepBedtime) {
      const bedtime = new Date(state.sleepBedtime);
      const diffMs = newWaketime.getTime() - bedtime.getTime();
      
      // If waketime is before bedtime or > 24h after, adjust it
      if (diffMs <= 0 || diffMs > 24 * 60 * 60 * 1000) {
        // Keep the time but adjust the date to be within 24h of bedtime
        const targetHours = newWaketime.getHours();
        const targetMinutes = newWaketime.getMinutes();
        
        newWaketime = new Date(bedtime);
        newWaketime.setDate(newWaketime.getDate() + 1);
        newWaketime.setHours(targetHours, targetMinutes, 0, 0);
        
        // If still > 24h, it means bedtime is late and waketime is earlier, so no additional day needed
        if (newWaketime.getTime() - bedtime.getTime() > 24 * 60 * 60 * 1000) {
          newWaketime.setDate(bedtime.getDate());
        }
      }
    }
    
    setSleepWaketime(newWaketime.toISOString());
  };

  const getBedtime = (): Date => {
    if (state.sleepBedtime) {
      return parseISO(state.sleepBedtime);
    }
    // Default to 10 PM today
    const defaultTime = new Date();
    defaultTime.setHours(22, 0, 0, 0);
    return defaultTime;
  };

  const getWaketime = (): Date => {
    if (state.sleepWaketime) {
      return parseISO(state.sleepWaketime);
    }
    // Default to 7 AM tomorrow
    const defaultTime = new Date();
    defaultTime.setDate(defaultTime.getDate() + 1);
    defaultTime.setHours(7, 0, 0, 0);
    return defaultTime;
  };

  const getQualityLabel = (quality: number) => {
    const labels = ["Terrible", "Poor", "Fair", "Good", "Great", "Excellent"];
    return labels[quality] || "Fair";
  };

  const getQualityColor = (quality: number) => {
    if (quality <= 1) return "text-[#c24b4c]";
    if (quality <= 3) return "text-[#ffd762]";
    return "text-[#acd7bf]";
  };

  return (
    <Card className="bg-white border-2 border-[#2d9abe]" data-testid="card-sleep-tracking">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-bold flex items-center gap-2">
          <Moon className="w-5 h-5 text-[#05426a]" />
          Sleep Tracking
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex justify-center py-4">
          <CircularTimePicker
            bedtime={getBedtime()}
            waketime={getWaketime()}
            onBedtimeChange={handleBedtimeChange}
            onWaketimeChange={handleWaketimeChange}
          />
        </div>

        <div className="space-y-3">
          <Label className="text-base font-bold">
            Sleep Quality
          </Label>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-base font-bold text-[#05426a]">Terrible</span>
              <span className={`text-base font-bold ${getQualityColor(state.sleepQuality)}`} data-testid="text-sleep-quality">
                {getQualityLabel(state.sleepQuality)}
              </span>
              <span className="text-base font-bold text-[#05426a]">Excellent</span>
            </div>
            <Slider
              value={[state.sleepQuality]}
              onValueChange={(values) => setSleepQuality(values[0])}
              min={0}
              max={5}
              step={1}
              className="w-full"
              data-testid="slider-sleep-quality"
            />
            <div className="flex justify-between text-base font-bold text-[#2d9abe]">
              <span>0</span>
              <span>1</span>
              <span>2</span>
              <span>3</span>
              <span>4</span>
              <span>5</span>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <Label className="text-base font-bold">
            Sleep Notes
          </Label>
          <Textarea
            value={state.sleepNotes}
            onChange={(e) => setSleepNotes(e.target.value)}
            placeholder="Any notes about your sleep? (e.g., woke up several times, had nightmares, felt refreshed...)"
            className="min-h-[80px] resize-none"
            data-testid="input-sleep-notes"
          />
        </div>

        <div className="text-base font-bold text-[#05426a] flex items-start gap-2 bg-[#cce4f0] p-3 rounded-md">
          <Clock className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <p>
            We'll capture weather conditions during your sleep period to help you identify environmental triggers that may affect your sleep quality and morning symptoms.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
