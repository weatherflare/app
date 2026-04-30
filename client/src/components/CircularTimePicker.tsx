import { useState, useRef, useEffect } from "react";
import { Moon, Sun } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { describeSleepSchedule } from "@/lib/accessibilityHelpers";

interface CircularTimePickerProps {
  bedtime: Date;
  waketime: Date;
  onBedtimeChange: (time: Date) => void;
  onWaketimeChange: (time: Date) => void;
}

export function CircularTimePicker({
  bedtime,
  waketime,
  onBedtimeChange,
  onWaketimeChange,
}: CircularTimePickerProps) {
  const [dragging, setDragging] = useState<"bedtime" | "waketime" | null>(null);
  const clockRef = useRef<SVGSVGElement>(null);
  const previousAngleRef = useRef<number | null>(null);

  const clockSize = 340;
  const centerX = clockSize / 2;
  const centerY = clockSize / 2;
  const radius = 140;
  const handLength = 110;

  // Convert time to angle (12-hour clock: 0° = 12 at top)
  const getAngleFromTime = (date: Date): number => {
    const hours = date.getHours() % 12 || 12; // Convert to 12-hour
    const minutes = date.getMinutes();
    const totalMinutes = (hours - 12) * 60 + minutes; // Offset so 12 is at top
    // 0° at top (12 o'clock), clockwise
    return (totalMinutes / 720) * 360 - 90;
  };

  // Convert angle to time (12-hour format) with AM/PM detection
  const getTimeFromAngle = (angle: number, baseDate: Date, previousAngle: number | null): Date => {
    // Normalize angle to 0-360
    const normalizedAngle = ((angle + 90 + 360) % 360);
    // Convert to hours in 12-hour format
    let hours12 = Math.round((normalizedAngle / 360) * 12);
    if (hours12 === 0) hours12 = 12;
    
    // Determine if it should be AM or PM based on current time
    const currentIsAM = baseDate.getHours() < 12;
    const hours = currentIsAM ? (hours12 === 12 ? 0 : hours12) : (hours12 === 12 ? 12 : hours12 + 12);
    const minutes = 0; // Snap to hour
    
    const newDate = new Date(baseDate);
    newDate.setHours(hours, minutes, 0, 0);
    
    // Detect midnight crossing during drag
    if (previousAngle !== null) {
      const prevNormalized = ((previousAngle + 90 + 360) % 360);
      // If we crossed from right side (>=270) to left side (<=90), advance day
      if (prevNormalized >= 270 && normalizedAngle <= 90) {
        newDate.setDate(newDate.getDate() + 1);
      }
      // If we crossed from left side (<=90) to right side (>=270), go back a day
      else if (prevNormalized <= 90 && normalizedAngle >= 270) {
        newDate.setDate(newDate.getDate() - 1);
      }
    }
    
    return newDate;
  };

  const getHandPosition = (angle: number) => {
    const rad = (angle * Math.PI) / 180;
    return {
      x: centerX + handLength * Math.cos(rad),
      y: centerY + handLength * Math.sin(rad),
    };
  };

  const getAngleFromPoint = (x: number, y: number): number => {
    const dx = x - centerX;
    const dy = y - centerY;
    return (Math.atan2(dy, dx) * 180) / Math.PI;
  };

  const handleMouseDown = (hand: "bedtime" | "waketime") => (e: React.MouseEvent) => {
    e.preventDefault();
    setDragging(hand);
    // Initialize previous angle when starting drag
    const angle = hand === "bedtime" ? bedtimeAngle : waketimeAngle;
    previousAngleRef.current = angle;
  };

  const handleTouchStart = (hand: "bedtime" | "waketime") => (e: React.TouchEvent) => {
    e.preventDefault();
    setDragging(hand);
    // Initialize previous angle when starting drag
    const angle = hand === "bedtime" ? bedtimeAngle : waketimeAngle;
    previousAngleRef.current = angle;
  };

  const handleMove = (clientX: number, clientY: number) => {
    if (!dragging || !clockRef.current) return;

    const rect = clockRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const angle = getAngleFromPoint(x, y);

    if (dragging === "bedtime") {
      const newBedtime = getTimeFromAngle(angle, bedtime, previousAngleRef.current);
      previousAngleRef.current = angle;
      onBedtimeChange(newBedtime);
    } else {
      const newWaketime = getTimeFromAngle(angle, waketime, previousAngleRef.current);
      previousAngleRef.current = angle;
      onWaketimeChange(newWaketime);
    }
  };

  const handleMouseMove = (e: MouseEvent) => {
    handleMove(e.clientX, e.clientY);
  };

  const handleTouchMove = (e: TouchEvent) => {
    if (e.touches.length > 0) {
      handleMove(e.touches[0].clientX, e.touches[0].clientY);
    }
  };

  const handleEnd = () => {
    setDragging(null);
    previousAngleRef.current = null;
  };

  useEffect(() => {
    if (dragging) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleEnd);
      window.addEventListener("touchmove", handleTouchMove);
      window.addEventListener("touchend", handleEnd);

      return () => {
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handleEnd);
        window.removeEventListener("touchmove", handleTouchMove);
        window.removeEventListener("touchend", handleEnd);
      };
    }
  }, [dragging, bedtime, waketime]);

  const bedtimeAngle = getAngleFromTime(bedtime);
  const waketimeAngle = getAngleFromTime(waketime);
  const bedtimePos = getHandPosition(bedtimeAngle);
  const waketimePos = getHandPosition(waketimeAngle);

  // Format time for HTML input (24-hour HH:MM format)
  const formatTimeForInput = (date: Date): string => {
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
  };
  
  // Format time for display (12-hour with AM/PM)
  const formatTimeForDisplay = (date: Date): string => {
    const hours = date.getHours();
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const hours12 = hours % 12 || 12;
    const ampm = hours < 12 ? 'AM' : 'PM';
    return `${hours12}:${minutes} ${ampm}`;
  };

  const handleDigitalTimeChange = (type: "bedtime" | "waketime", value: string) => {
    if (!value) return;
    
    const [hours, minutes] = value.split(':').map(Number);
    if (isNaN(hours) || isNaN(minutes)) return;
    
    const newDate = new Date();
    newDate.setHours(hours, minutes, 0, 0);
    
    // For bedtime in evening (6 PM onwards), keep today's date
    // For waketime in morning (before noon), set to tomorrow
    if (type === "waketime" && hours < 12) {
      newDate.setDate(newDate.getDate() + 1);
    }
    
    if (type === "bedtime") {
      onBedtimeChange(newDate);
    } else {
      onWaketimeChange(newDate);
    }
  };

  const getSleepDuration = () => {
    const bedtimeMs = bedtime.getTime();
    const waketimeMs = waketime.getTime();
    const diffMs = waketimeMs - bedtimeMs;
    
    if (diffMs <= 0) return null;
    
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${minutes}m`;
  };

  return (
    <div className="flex flex-col items-center gap-6">
      {/* Sleep duration display */}
      {getSleepDuration() && (
        <div className="bg-blue-600 text-white px-6 py-3 rounded-xl text-lg font-bold shadow-lg">
          💤 Sleep Duration: {getSleepDuration()}
        </div>
      )}

      {/* Simple time inputs */}
      <div className="w-full max-w-md grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="bedtime-input" className="flex items-center gap-2 text-base font-bold text-gray-800">
            <Moon className="w-5 h-5 text-purple-600" />
            Bedtime
          </Label>
          <Input
            id="bedtime-input"
            type="time"
            value={formatTimeForInput(bedtime)}
            onChange={(e) => handleDigitalTimeChange("bedtime", e.target.value)}
            className="text-2xl font-bold text-purple-700 border-purple-400 focus:border-purple-600 border-3 h-14"
            data-testid="input-bedtime-digital"
          />
          <div className="text-sm font-semibold text-purple-600 text-center">
            {formatTimeForDisplay(bedtime)}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="waketime-input" className="flex items-center gap-2 text-base font-bold text-gray-800">
            <Sun className="w-5 h-5 text-orange-600" />
            Wake Up
          </Label>
          <Input
            id="waketime-input"
            type="time"
            value={formatTimeForInput(waketime)}
            onChange={(e) => handleDigitalTimeChange("waketime", e.target.value)}
            className="text-2xl font-bold text-orange-600 border-orange-400 focus:border-orange-600 border-3 h-14"
            data-testid="input-waketime-digital"
          />
          <div className="text-sm font-semibold text-orange-600 text-center">
            {formatTimeForDisplay(waketime)}
          </div>
        </div>
      </div>
    </div>
  );
}
