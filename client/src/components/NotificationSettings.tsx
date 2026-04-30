import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Bell, BellOff, AlertTriangle, Thermometer, Wind, Clock } from "lucide-react";
import { NotificationService, type NotificationSettings as NotificationSettingsType } from "@/lib/notificationService";
import { useToast } from "@/hooks/use-toast";

export function NotificationSettings() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<NotificationSettingsType>(NotificationService.getSettings());
  const [permissionStatus, setPermissionStatus] = useState<NotificationPermission | "unsupported">(
    NotificationService.getPermissionStatus()
  );

  useEffect(() => {
    NotificationService.initialize();
  }, []);

  const handleEnableNotifications = async () => {
    const granted = await NotificationService.requestPermission();
    setPermissionStatus(NotificationService.getPermissionStatus());
    
    if (granted) {
      const newSettings = { ...settings, enabled: true };
      setSettings(newSettings);
      NotificationService.saveSettings(newSettings);
      toast({
        title: "Notifications enabled",
        description: "You'll receive alerts when weather conditions change",
      });
    } else {
      toast({
        title: "Permission denied",
        description: "Please enable notifications in your browser settings",
        variant: "destructive",
      });
    }
  };

  const handleToggle = (key: keyof NotificationSettingsType, value: boolean) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    NotificationService.saveSettings(newSettings);
  };

  const handleDisable = () => {
    const newSettings = { ...settings, enabled: false };
    setSettings(newSettings);
    NotificationService.saveSettings(newSettings);
    toast({
      title: "Notifications disabled",
      description: "You won't receive weather alerts",
    });
  };

  if (permissionStatus === "unsupported") {
    return (
      <Card className="mb-6 bg-white/90">
        <CardHeader className="bg-[#183e5d] text-white">
          <CardTitle className="text-2xl flex items-center gap-2">
            <BellOff className="w-6 h-6" />
            Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <p className="text-[#c24b4c] font-bold">
            Your browser doesn't support notifications. Try using a modern browser like Chrome, Firefox, or Safari.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mb-6 bg-white/90">
      <CardHeader className="bg-[#183e5d] text-white">
        <CardTitle className="text-2xl flex items-center gap-2">
          <Bell className="w-6 h-6" />
          Weather Alerts
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 space-y-6">
        <p className="text-[#05426a] font-bold text-base">
          Get notified when weather conditions become risky for your health. 
          Alerts will only be sent when conditions change significantly.
        </p>

        {!settings.enabled ? (
          <div className="space-y-4">
            <div className="bg-[#cce4f0] p-4 rounded-lg">
              <h3 className="font-bold text-[#05426a] mb-2">Why enable notifications?</h3>
              <ul className="text-[#05426a] space-y-1 text-sm">
                <li>• Get warnings before stepping outside on bad weather days</li>
                <li>• Be alerted about sudden pressure drops (migraine trigger)</li>
                <li>• Know when air quality is poor before going out</li>
                <li>• Prepare for extreme temperatures</li>
              </ul>
            </div>
            <Button
              onClick={handleEnableNotifications}
              className="w-full bg-[#42b59e] hover:bg-[#369580] text-white font-bold py-4"
              data-testid="button-enable-notifications"
            >
              <Bell className="w-5 h-5 mr-2" />
              Enable Weather Alerts
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-[#f0f2de] rounded-lg">
              <div className="flex items-center gap-3">
                <Bell className="w-5 h-5 text-[#42b59e]" />
                <span className="font-bold text-[#05426a]">Notifications are ON</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDisable}
                className="text-[#c24b4c] border-[#c24b4c]"
                data-testid="button-disable-notifications"
              >
                Turn Off
              </Button>
            </div>

            <div className="space-y-3">
              <Label className="text-base font-bold text-[#05426a]">Alert Types</Label>
              
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="w-5 h-5 text-[#c24b4c]" />
                  <div>
                    <p className="font-bold text-[#05426a]">High Risk Days</p>
                    <p className="text-sm text-[#2d9abe]">When any health factor turns red</p>
                  </div>
                </div>
                <Switch
                  checked={settings.alertOnRed}
                  onCheckedChange={(checked) => handleToggle("alertOnRed", checked)}
                  data-testid="switch-alert-red"
                />
              </div>

              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex items-center gap-3">
                  <Thermometer className="w-5 h-5 text-[#f7ad7b]" />
                  <div>
                    <p className="font-bold text-[#05426a]">Temperature Extremes</p>
                    <p className="text-sm text-[#2d9abe]">Very hot or cold conditions</p>
                  </div>
                </div>
                <Switch
                  checked={settings.alertOnTemperatureExtreme}
                  onCheckedChange={(checked) => handleToggle("alertOnTemperatureExtreme", checked)}
                  data-testid="switch-alert-temperature"
                />
              </div>

              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex items-center gap-3">
                  <Clock className="w-5 h-5 text-[#1d6a8d]" />
                  <div>
                    <p className="font-bold text-[#05426a]">Pressure Changes</p>
                    <p className="text-sm text-[#2d9abe]">Migraine and joint pain triggers</p>
                  </div>
                </div>
                <Switch
                  checked={settings.alertOnPressureChange}
                  onCheckedChange={(checked) => handleToggle("alertOnPressureChange", checked)}
                  data-testid="switch-alert-pressure"
                />
              </div>

              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex items-center gap-3">
                  <Wind className="w-5 h-5 text-[#2d9abe]" />
                  <div>
                    <p className="font-bold text-[#05426a]">Poor Air Quality</p>
                    <p className="text-sm text-[#2d9abe]">High pollution or allergen levels</p>
                  </div>
                </div>
                <Switch
                  checked={settings.alertOnAirQuality}
                  onCheckedChange={(checked) => handleToggle("alertOnAirQuality", checked)}
                  data-testid="switch-alert-aqi"
                />
              </div>
            </div>

            {/* Daily Reminder Section */}
            <div className="pt-4 border-t">
              <Label className="text-base font-bold text-[#05426a] mb-3 block">Daily Reminder</Label>

              <div className="flex items-center justify-between p-3 border rounded-lg mb-3">
                <div className="flex items-center gap-3">
                  <Clock className="w-5 h-5 text-[#42b59e]" />
                  <div>
                    <p className="font-bold text-[#05426a]">Daily Check-In Reminder</p>
                    <p className="text-sm text-[#2d9abe]">Nudge to log your symptoms each day</p>
                  </div>
                </div>
                <Switch
                  checked={settings.dailyReminderEnabled}
                  onCheckedChange={(checked) => {
                    handleToggle("dailyReminderEnabled", checked);
                    if (checked) {
                      NotificationService.startDailyReminderCheck();
                    } else {
                      NotificationService.stopDailyReminderCheck();
                    }
                  }}
                  data-testid="switch-daily-reminder"
                />
              </div>

              {settings.dailyReminderEnabled && (
                <div className="flex items-center gap-3 p-3 bg-[#f0f2de] rounded-lg">
                  <label htmlFor="reminder-time" className="font-bold text-[#05426a] text-sm">
                    Remind me at:
                  </label>
                  <input
                    id="reminder-time"
                    type="time"
                    value={settings.dailyReminderTime}
                    onChange={(e) => {
                      const newSettings = { ...settings, dailyReminderTime: e.target.value };
                      setSettings(newSettings);
                      NotificationService.saveSettings(newSettings);
                      NotificationService.startDailyReminderCheck();
                    }}
                    className="border rounded px-2 py-1 text-[#05426a] font-bold"
                    data-testid="input-reminder-time"
                  />
                </div>
              )}
            </div>

            <p className="text-sm text-[#2d9abe] font-bold italic">
              Weather alerts are limited to once every 30 minutes and won't disturb you during quiet hours (10pm - 7am).
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
