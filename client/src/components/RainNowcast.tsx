import { CloudRain, Umbrella, Sun, Snowflake } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { format } from "date-fns";

interface MinutelyData {
  time: string;
  precipitation: number;
  rain?: number;
  snowfall?: number;
  weatherCode?: number;
}

interface RainNowcastProps {
  minutely15: MinutelyData[];
}

/**
 * Rain Nowcast — shows precipitation for the next 2 hours in 15-minute blocks.
 * "Rain starting in 30 minutes" / "Rain stopping in 45 minutes" style messaging.
 */
export function RainNowcast({ minutely15 }: RainNowcastProps) {
  if (!minutely15 || minutely15.length === 0) return null;

  const now = new Date();

  // Filter to only future slots (next ~2 hours = 8 fifteen-minute blocks)
  const futureSlots = minutely15.filter((slot) => {
    const slotTime = new Date(slot.time);
    return slotTime >= new Date(now.getTime() - 15 * 60 * 1000); // include current slot
  }).slice(0, 8);

  if (futureSlots.length === 0) return null;

  // Determine if it's currently raining
  const isCurrentlyRaining = futureSlots[0]?.precipitation > 0.1;
  const isSnowing = futureSlots.some(
    (s) => (s.snowfall || 0) > 0
  );

  // Find transitions: when rain starts or stops
  const findNextChange = (): {
    type: "start" | "stop" | "none";
    minutesAway: number;
  } => {
    for (let i = 1; i < futureSlots.length; i++) {
      const wasRaining = futureSlots[i - 1].precipitation > 0.1;
      const isRaining = futureSlots[i].precipitation > 0.1;

      if (!wasRaining && isRaining) {
        return { type: "start", minutesAway: i * 15 };
      }
      if (wasRaining && !isRaining) {
        return { type: "stop", minutesAway: i * 15 };
      }
    }
    return { type: "none", minutesAway: 0 };
  };

  const nextChange = findNextChange();

  // Calculate max precipitation for bar height scaling
  const maxPrecip = Math.max(
    ...futureSlots.map((s) => s.precipitation),
    0.5 // minimum scale
  );

  // Generate summary message
  const getMessage = (): { text: string; icon: JSX.Element; color: string } => {
    const precipType = isSnowing ? "Snow" : "Rain";
    const icon = isSnowing ? (
      <Snowflake className="w-5 h-5" />
    ) : isCurrentlyRaining ? (
      <Umbrella className="w-5 h-5" />
    ) : (
      <Sun className="w-5 h-5" />
    );

    if (isCurrentlyRaining) {
      if (nextChange.type === "stop") {
        return {
          text: `${precipType} stopping in ~${nextChange.minutesAway} min`,
          icon,
          color: "text-blue-600",
        };
      }
      return {
        text: `${precipType} for the next 2 hours`,
        icon,
        color: "text-blue-600",
      };
    } else {
      if (nextChange.type === "start") {
        return {
          text: `${precipType} starting in ~${nextChange.minutesAway} min`,
          icon: <CloudRain className="w-5 h-5" />,
          color: "text-amber-600",
        };
      }
      return {
        text: "Dry for the next 2 hours",
        icon,
        color: "text-green-600",
      };
    }
  };

  const message = getMessage();

  // Get bar color based on precipitation intensity
  const getBarColor = (precip: number): string => {
    if (precip <= 0.1) return "bg-gray-200";
    if (precip < 1) return "bg-blue-300";
    if (precip < 4) return "bg-blue-500";
    return "bg-blue-700";
  };

  const getIntensityLabel = (precip: number): string => {
    if (precip <= 0.1) return "Dry";
    if (precip < 1) return "Light";
    if (precip < 4) return "Moderate";
    return "Heavy";
  };

  return (
    <Card className="bg-white border-2 border-[#42b59e] rounded-xl overflow-hidden">
      <CardContent className="p-4">
        {/* Header with summary message */}
        <div className="flex items-center gap-2 mb-3">
          <CloudRain className="w-5 h-5 text-[#1d6a8d]" />
          <h3 className="font-bold text-gray-900">Rain Nowcast</h3>
        </div>

        <div className={`flex items-center gap-2 mb-4 ${message.color}`}>
          {message.icon}
          <span className="font-bold text-base">{message.text}</span>
        </div>

        {/* 15-minute precipitation bars */}
        <div className="flex items-end gap-1 h-16 mb-2">
          {futureSlots.map((slot, i) => {
            const height =
              slot.precipitation > 0.1
                ? Math.max(15, (slot.precipitation / maxPrecip) * 100)
                : 4;
            const barColor = getBarColor(slot.precipitation);

            return (
              <div
                key={i}
                className="flex-1 flex flex-col items-center justify-end h-full"
                title={`${format(new Date(slot.time), "HH:mm")}: ${slot.precipitation.toFixed(1)}mm (${getIntensityLabel(slot.precipitation)})`}
              >
                <div
                  className={`w-full rounded-t-sm ${barColor} transition-all`}
                  style={{ height: `${height}%`, minHeight: "2px" }}
                />
              </div>
            );
          })}
        </div>

        {/* Time labels */}
        <div className="flex gap-1">
          {futureSlots.map((slot, i) => (
            <div
              key={i}
              className="flex-1 text-center text-[10px] text-gray-500 font-medium"
            >
              {format(new Date(slot.time), "HH:mm")}
            </div>
          ))}
        </div>

        {/* Legend */}
        <div className="flex items-center justify-center gap-4 mt-3 text-[10px] text-gray-400">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-sm bg-gray-200" /> Dry
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-sm bg-blue-300" /> Light
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-sm bg-blue-500" /> Moderate
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-sm bg-blue-700" /> Heavy
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
