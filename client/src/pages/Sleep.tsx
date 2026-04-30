import { useState, useEffect } from "react";
import { useTrackingWorkflow } from "@/contexts/TrackingWorkflowContext";
import { useLocation } from "@/contexts/LocationContext";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Card } from "@/components/ui/card";
import { WeatherService } from "@/lib/weatherService";
import { format, parseISO } from "date-fns";
import { Moon, Sun, Clock, AlertCircle, CloudRain, Wind, Droplets, Gauge, X, MapPin } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface OvernightSummary {
  avgTemperature?: number;
  avgHumidity?: number;
  avgPressure?: number;
  totalPrecipitation?: number;
  minTemperature?: number;
  maxTemperature?: number;
}

const SLEEP_QUALITY_LABELS = ["Very Poor", "Poor", "Fair", "Good", "Excellent"];

export function Sleep() {
  const { state, setSleepBedtime, setSleepWaketime, setSleepQuality, setSleepNotes, setWokeUpDuringNight, addNightWakeUp, removeNightWakeUp, saveSleepEntry } = useTrackingWorkflow();
  const { currentLocation, status: locationStatus, requestLocation, error: locationError } = useLocation();
  const { toast } = useToast();
  const [showWakeUpPicker, setShowWakeUpPicker] = useState(false);
  const [overnightSummary, setOvernightSummary] = useState<OvernightSummary | null>(null);
  const [loadingEnvironment, setLoadingEnvironment] = useState(false);
  const [newWakeUpTime, setNewWakeUpTime] = useState("");

  const bedtimeDate = state.sleepBedtime ? parseISO(state.sleepBedtime) : null;
  const waketimeDate = state.sleepWaketime ? parseISO(state.sleepWaketime) : null;

  useEffect(() => {
    if (bedtimeDate && waketimeDate) {
      fetchOvernightEnvironment();
    }
  }, [state.sleepBedtime, state.sleepWaketime]);

  const fetchOvernightEnvironment = async () => {
    if (!bedtimeDate || !waketimeDate || !currentLocation) return;

    setLoadingEnvironment(true);
    try {
      const location = {
        id: 'gps',
        name: currentLocation.locationName || 'Current Location',
        latitude: currentLocation.latitude,
        longitude: currentLocation.longitude,
        isPreset: false,
      };
      const weatherSummary = await WeatherService.fetchWeatherRange(location, bedtimeDate, waketimeDate);
      setOvernightSummary(weatherSummary);
    } catch (error) {
      console.error("Failed to fetch overnight environment:", error);
    } finally {
      setLoadingEnvironment(false);
    }
  };

  const handleSaveSleep = async () => {
    if (!bedtimeDate || !waketimeDate) {
      toast({
        title: "Missing Information",
        description: "Please set both bedtime and wake time",
        variant: "destructive",
      });
      return;
    }

    if (waketimeDate <= bedtimeDate) {
      toast({
        title: "Invalid Times",
        description: "Wake time must be after bedtime",
        variant: "destructive",
      });
      return;
    }

    if (!currentLocation) {
      toast({
        title: "Location Required",
        description: "Please enable location detection to track environmental data with your sleep",
        variant: "destructive",
      });
      return;
    }

    try {
      await saveSleepEntry();
      
      toast({
        title: "Sleep Data Saved",
        description: "Your sleep information and environmental data have been recorded",
      });
      
      // Refresh the environmental data display
      await fetchOvernightEnvironment();
    } catch (error) {
      toast({
        title: "Error Saving Sleep Data",
        description: error instanceof Error ? error.message : "Failed to save sleep data",
        variant: "destructive",
      });
    }
  };

  const handleRequestLocation = async () => {
    await requestLocation();
    if (bedtimeDate && waketimeDate) {
      await fetchOvernightEnvironment();
    }
  };

  const handleAddWakeUp = () => {
    if (!newWakeUpTime || !bedtimeDate || !waketimeDate) return;
    
    const [hours, minutes] = newWakeUpTime.split(':').map(Number);
    
    // Use waketime date as base (today), then check if we need to go back to yesterday
    const wakeUpDate = new Date(waketimeDate);
    wakeUpDate.setHours(hours, minutes, 0, 0);
    
    // If the wake-up time is after the wake time, it must have been the previous night
    if (wakeUpDate > waketimeDate) {
      wakeUpDate.setDate(wakeUpDate.getDate() - 1);
    }
    
    // If wake-up is before bedtime, it's the next day
    if (wakeUpDate < bedtimeDate) {
      wakeUpDate.setDate(wakeUpDate.getDate() + 1);
    }
    
    addNightWakeUp(wakeUpDate.toISOString());
    setNewWakeUpTime("");
    setShowWakeUpPicker(false);
  };

  const handleBedtimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const timeValue = e.target.value;
    if (!timeValue) return;
    
    const [bedHours, bedMinutes] = timeValue.split(':').map(Number);
    
    // Start with today's date at the bedtime
    const bedtime = new Date();
    bedtime.setHours(bedHours, bedMinutes, 0, 0);
    
    // If wake time exists, check if bedtime should be yesterday
    if (waketimeDate) {
      const wakeHours = waketimeDate.getHours();
      const wakeMinutes = waketimeDate.getMinutes();
      
      // If bedtime hour is greater than wake hour, OR same hour but later minutes, it's yesterday
      if (bedHours > wakeHours || (bedHours === wakeHours && bedMinutes >= wakeMinutes)) {
        bedtime.setDate(bedtime.getDate() - 1);
      }
    }
    
    setSleepBedtime(bedtime.toISOString());
  };

  const handleWaketimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const timeValue = e.target.value;
    if (!timeValue) return;
    
    const [wakeHours, wakeMinutes] = timeValue.split(':').map(Number);
    
    // Wake time is always "today"
    const waketime = new Date();
    waketime.setHours(wakeHours, wakeMinutes, 0, 0);
    
    setSleepWaketime(waketime.toISOString());
    
    // If bedtime exists, recalculate it to ensure it's before waketime
    if (bedtimeDate) {
      const bedHours = bedtimeDate.getHours();
      const bedMinutes = bedtimeDate.getMinutes();
      
      // Create new bedtime starting from today
      const newBedtime = new Date();
      newBedtime.setHours(bedHours, bedMinutes, 0, 0);
      
      // If bedtime is later in the day than wake, move it to yesterday
      if (bedHours > wakeHours || (bedHours === wakeHours && bedMinutes >= wakeMinutes)) {
        newBedtime.setDate(newBedtime.getDate() - 1);
      }
      
      setSleepBedtime(newBedtime.toISOString());
    }
  };

  const bedtimeInputValue = bedtimeDate ? format(bedtimeDate, "HH:mm") : "";
  const waketimeInputValue = waketimeDate ? format(waketimeDate, "HH:mm") : "";

  // Calculate sleep duration
  const sleepDurationMinutes = bedtimeDate && waketimeDate 
    ? Math.round((waketimeDate.getTime() - bedtimeDate.getTime()) / (1000 * 60))
    : null;
  
  const sleepDurationHours = sleepDurationMinutes ? Math.floor(sleepDurationMinutes / 60) : null;
  const sleepDurationMins = sleepDurationMinutes ? sleepDurationMinutes % 60 : null;

  const tempChange = overnightSummary && overnightSummary.minTemperature !== undefined && overnightSummary.maxTemperature !== undefined
    ? overnightSummary.maxTemperature - overnightSummary.minTemperature
    : undefined;

  return (
    <div className="min-h-screen bg-[#1d6a8d] pb-24 px-4">
      <div className="max-w-2xl mx-auto py-8">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-[#2d9abe] rounded-full mb-4">
            <Moon className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-4xl font-bold text-white mb-2">Sleep Tracking</h1>
          <p className="text-white text-lg">Monitor your sleep and overnight environmental conditions</p>
        </div>

        {/* Location Detection */}
        {!currentLocation && (
          <Card className="p-6 mb-6 bg-white border-2 border-[#ffd762]">
            <div className="text-center">
              <AlertCircle className="w-12 h-12 text-[#ffd762] mx-auto mb-3" />
              <h3 className="text-xl font-bold text-[#00416b] mb-2">Location Required</h3>
              <p className="text-[#05426a] mb-4">
                Enable location detection to track environmental conditions during your sleep
              </p>
              <Button
                onClick={handleRequestLocation}
                disabled={locationStatus === 'loading'}
                className="w-full h-14 text-lg bg-[#42b59e] hover:bg-[#369580] text-white"
                data-testid="button-request-location"
              >
                <MapPin className="w-5 h-5 mr-2" />
                {locationStatus === 'loading' ? 'Detecting Location...' : 'Enable GPS Location'}
              </Button>
              {locationError && (
                <p className="text-[#c24b4c] mt-3 text-base font-bold">{locationError}</p>
              )}
            </div>
          </Card>
        )}

        {currentLocation && (
          <Card className="p-4 mb-6 bg-white border-2 border-[#42b59e]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-[#42b59e]" />
                <span className="text-base font-bold text-[#00416b]">
                  {currentLocation.locationName || `${currentLocation.latitude.toFixed(4)}, ${currentLocation.longitude.toFixed(4)}`}
                </span>
              </div>
              <Button
                onClick={handleRequestLocation}
                variant="outline"
                size="sm"
                className="text-base font-bold"
                data-testid="button-refresh-location"
              >
                Refresh
              </Button>
            </div>
          </Card>
        )}

        {/* Sleep Times */}
        <Card className="p-6 mb-6 bg-white">
          <h2 className="text-2xl font-bold text-[#00416b] mb-4 flex items-center gap-2">
            <Clock className="w-6 h-6" />
            Sleep Times
          </h2>
          
          <div className="space-y-6">
            {/* Bedtime */}
            <div>
              <label htmlFor="bedtime-input" className="block text-base font-bold text-[#00416b] mb-2">
                <Moon className="w-5 h-5 inline mr-2" />
                Bedtime
              </label>
              <input
                id="bedtime-input"
                type="time"
                value={bedtimeInputValue}
                onChange={handleBedtimeChange}
                className="w-full h-14 px-4 text-lg rounded-md border border-[#2d9abe] bg-white text-[#00416b]"
                data-testid="input-bedtime"
              />
            </div>

            {/* Wake Time */}
            <div>
              <label htmlFor="waketime-input" className="block text-base font-bold text-[#00416b] mb-2">
                <Sun className="w-5 h-5 inline mr-2" />
                Wake Time
              </label>
              <input
                id="waketime-input"
                type="time"
                value={waketimeInputValue}
                onChange={handleWaketimeChange}
                className="w-full h-14 px-4 text-lg rounded-md border border-[#2d9abe] bg-white text-[#00416b]"
                data-testid="input-waketime"
              />
            </div>

            {/* Sleep Duration Display */}
            {sleepDurationHours !== null && sleepDurationMins !== null && (
              <div className="mt-6 p-4 bg-[#cce4f0] rounded-lg border-2 border-[#42b59e]">
                <div className="text-center">
                  <p className="text-base font-medium text-[#00416b] mb-2">Time Asleep</p>
                  <p className="text-4xl font-bold text-[#1d6a8d]">
                    {sleepDurationHours}h {sleepDurationMins}m
                  </p>
                </div>
              </div>
            )}
          </div>
        </Card>

        {/* Sleep Quality */}
        <Card className="p-6 mb-6 bg-white">
          <h2 className="text-2xl font-bold text-[#00416b] mb-4">Sleep Quality</h2>
          <div className="space-y-4">
            <div className="text-center">
              <div className="text-4xl font-bold text-[#1d6a8d] mb-2">
                {SLEEP_QUALITY_LABELS[state.sleepQuality - 1]}
              </div>
              <div className="text-base text-[#05426a]">
                {state.sleepQuality} out of 5
              </div>
            </div>
            <Slider
              value={[state.sleepQuality]}
              onValueChange={(value) => setSleepQuality(value[0])}
              min={1}
              max={5}
              step={1}
              className="w-full"
              aria-label="Sleep quality, 1 to 5"
              data-testid="slider-sleep-quality"
            />
            <div className="flex justify-between text-base font-bold text-[#2d9abe]">
              <span>Very Poor</span>
              <span>Excellent</span>
            </div>
          </div>
        </Card>

        {/* Night Wake-Ups */}
        <Card className="p-6 mb-6 bg-white">
          <fieldset>
            <legend className="text-2xl font-bold text-[#00416b] mb-4">Night Wake-Ups</legend>
            <div className="space-y-4">
              <div className="flex flex-col gap-3">
                <div className="text-base font-bold text-[#00416b] mb-2" id="woke-up-question">
                  Did you wake up during the night?
                </div>
                <div className="flex gap-3" role="group" aria-labelledby="woke-up-question">
                  <Button
                    variant={state.wokeUpDuringNight ? "default" : "outline"}
                    onClick={() => setWokeUpDuringNight(true)}
                    className="flex-1 h-12"
                    data-testid="button-woke-yes"
                    aria-pressed={state.wokeUpDuringNight}
                  >
                    Yes
                  </Button>
                  <Button
                    variant={!state.wokeUpDuringNight ? "default" : "outline"}
                    onClick={() => setWokeUpDuringNight(false)}
                    className="flex-1 h-12"
                    data-testid="button-woke-no"
                    aria-pressed={!state.wokeUpDuringNight}
                  >
                    No
                  </Button>
                </div>
              </div>

            {state.wokeUpDuringNight && (
              <div className="space-y-3 pt-4 border-t border-[#2d9abe]">
                <div className="text-base font-bold text-[#00416b]">
                  What time(s)?
                </div>
                
                {state.nightWakeUps.length > 0 && (
                  <div className="space-y-2">
                    {state.nightWakeUps.map((wakeUp, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between p-3 bg-[#cce4f0] rounded-lg"
                        data-testid={`wakeup-time-${index}`}
                      >
                        <span className="font-bold text-[#00416b]">
                          {format(parseISO(wakeUp), "h:mm a")}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeNightWakeUp(index)}
                          data-testid={`button-remove-wakeup-${index}`}
                          aria-label={`Remove wake-up at ${format(parseISO(wakeUp), "h:mm a")}`}
                        >
                          <X className="w-4 h-4" aria-hidden="true" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                {!showWakeUpPicker && (
                  <Button
                    variant="outline"
                    onClick={() => setShowWakeUpPicker(true)}
                    className="w-full"
                    data-testid="button-add-wakeup"
                  >
                    <Clock className="w-4 h-4 mr-2" />
                    Add Wake-Up Time
                  </Button>
                )}

                {showWakeUpPicker && (
                  <div className="space-y-3 p-4 bg-[#cce4f0] rounded-lg">
                    <label htmlFor="wakeup-time-input" className="block text-base font-bold text-[#00416b]">
                      What time did you wake up?
                    </label>
                    <input
                      id="wakeup-time-input"
                      type="time"
                      value={newWakeUpTime}
                      onChange={(e) => setNewWakeUpTime(e.target.value)}
                      className="w-full h-12 px-4 text-lg rounded-md border border-[#2d9abe] bg-white text-[#00416b]"
                      data-testid="input-wakeup-time"
                    />
                    <div className="flex gap-2">
                      <Button
                        onClick={handleAddWakeUp}
                        className="flex-1"
                        disabled={!newWakeUpTime}
                        data-testid="button-confirm-wakeup"
                      >
                        Add
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          setShowWakeUpPicker(false);
                          setNewWakeUpTime("");
                        }}
                        className="flex-1"
                        data-testid="button-cancel-wakeup"
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
            </div>
          </fieldset>
        </Card>

        {/* Overnight Environmental Analysis */}
        {bedtimeDate && waketimeDate && (
          <Card className="p-6 mb-6 bg-white border-2 border-[#42b59e]">
            <h2 className="text-2xl font-bold text-[#00416b] mb-4 flex items-center gap-2">
              <AlertCircle className="w-6 h-6 text-[#42b59e]" />
              Overnight Environment
            </h2>
            
            {loadingEnvironment && (
              <div className="text-center py-8 text-[#00416b] font-medium">
                Loading environmental data...
              </div>
            )}

            {!loadingEnvironment && overnightSummary && (
              <div className="space-y-4">
                <p className="text-base text-[#00416b] mb-4">
                  Environmental conditions during your sleep period:
                </p>

                <div className="grid grid-cols-1 gap-3">
                  {/* Average Pressure */}
                  {overnightSummary.avgPressure !== undefined && (
                    <div className="flex items-center justify-between p-3 bg-[#cce4f0] rounded-lg">
                      <div className="flex items-center gap-3">
                        <Gauge className="w-5 h-5 text-[#1d6a8d]" />
                        <span className="text-base font-medium text-[#00416b]">
                          Average Pressure
                        </span>
                      </div>
                      <span className="text-base font-bold text-[#00416b]">
                        {overnightSummary.avgPressure.toFixed(1)} hPa
                      </span>
                    </div>
                  )}

                  {/* Temperature Range */}
                  {tempChange !== undefined && (
                    <div className="flex items-center justify-between p-3 bg-[#cce4f0] rounded-lg">
                      <div className="flex items-center gap-3">
                        <span className="text-xl" role="img" aria-label="Temperature">🌡️</span>
                        <span className="text-base font-medium text-[#00416b]">
                          Temperature Range
                        </span>
                      </div>
                      <span className="text-base font-bold text-[#00416b]">
                        {overnightSummary.minTemperature!.toFixed(1)}°C - {overnightSummary.maxTemperature!.toFixed(1)}°C
                      </span>
                    </div>
                  )}

                  {/* Average Humidity */}
                  {overnightSummary.avgHumidity !== undefined && (
                    <div className="flex items-center justify-between p-3 bg-[#cce4f0] rounded-lg">
                      <div className="flex items-center gap-3">
                        <Droplets className="w-5 h-5 text-[#1d6a8d]" />
                        <span className="text-base font-medium text-[#00416b]">
                          Average Humidity
                        </span>
                      </div>
                      <span className={`text-base font-bold ${overnightSummary.avgHumidity > 70 ? "text-orange-600" : "text-[#00416b]"}`}>
                        {overnightSummary.avgHumidity.toFixed(0)}%
                      </span>
                    </div>
                  )}

                  {/* Precipitation */}
                  {overnightSummary.totalPrecipitation !== undefined && overnightSummary.totalPrecipitation > 0 && (
                    <div className="flex items-center justify-between p-3 bg-[#cce4f0] rounded-lg">
                      <div className="flex items-center gap-3">
                        <CloudRain className="w-5 h-5 text-[#1d6a8d]" />
                        <span className="text-base font-medium text-[#00416b]">
                          Total Precipitation
                        </span>
                      </div>
                      <span className="text-base font-bold text-[#00416b]">
                        {overnightSummary.totalPrecipitation.toFixed(1)} mm
                      </span>
                    </div>
                  )}
                </div>

                {overnightSummary.avgHumidity !== undefined && overnightSummary.avgHumidity > 70 && (
                  <div className="mt-4 p-3 bg-orange-50 border-2 border-orange-400 rounded-lg">
                    <p className="text-base text-orange-800 font-medium">
                      <AlertCircle className="w-5 h-5 inline mr-1" />
                      High humidity levels during sleep can impact breathing comfort and rest quality.
                    </p>
                  </div>
                )}
              </div>
            )}
          </Card>
        )}

        {/* Sleep Notes */}
        <Card className="p-6 mb-6 bg-white">
          <label htmlFor="sleep-notes" className="text-2xl font-bold text-[#00416b] mb-4 block">Sleep Notes</label>
          <Textarea
            id="sleep-notes"
            value={state.sleepNotes}
            onChange={(e) => setSleepNotes(e.target.value)}
            placeholder="Any notes about your sleep? (dreams, disturbances, etc.)"
            rows={4}
            className="w-full"
            data-testid="textarea-sleep-notes"
          />
        </Card>

        {/* Save Button */}
        <Button
          onClick={handleSaveSleep}
          className="w-full h-14 text-xl font-bold bg-white text-[#1d6a8d] hover:bg-[#cce4f0]"
          data-testid="button-save-sleep"
        >
          <Moon className="w-6 h-6 mr-2" />
          Save and Display Results
        </Button>
      </div>
    </div>
  );
}
