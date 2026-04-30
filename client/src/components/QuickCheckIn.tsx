import { useState, useCallback } from "react";
import { Check, ChevronRight } from "lucide-react";
import { LocalStorageManager } from "@/lib/localStorage";
import type { MoodLevel, SimpleSymptomEntry } from "@shared/schema";
import { format } from "date-fns";
import { nanoid } from "nanoid";
import { Link } from "wouter";

/**
 * Quick check-in widget for the Home page.
 * One tap to record mood — takes under 5 seconds.
 * Links to full tracking for detailed logging.
 */
export function QuickCheckIn() {
  const today = format(new Date(), "yyyy-MM-dd");
  const existingEntry = LocalStorageManager.getSimpleSymptomEntry(today);

  const [selectedMood, setSelectedMood] = useState<MoodLevel | null>(
    existingEntry?.mood || null
  );
  const [showSaved, setShowSaved] = useState(false);

  const saveMood = useCallback(
    (mood: MoodLevel) => {
      setSelectedMood(mood);
      const profile = LocalStorageManager.getUserProfile();
      const userId = profile?.id || "default-user";
      const existing = LocalStorageManager.getSimpleSymptomEntry(today);
      const now = new Date().toISOString();

      const entry: SimpleSymptomEntry = {
        id: existing?.id || nanoid(),
        userId,
        calendarDate: today,
        mood,
        bodyParts: existing?.bodyParts || [],
        conditionSymptoms: existing?.conditionSymptoms || [],
        notes: existing?.notes,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
        locationName: existing?.locationName,
        latitude: existing?.latitude,
        longitude: existing?.longitude,
      };

      LocalStorageManager.saveSimpleSymptomEntry(entry);
      setShowSaved(true);
      setTimeout(() => setShowSaved(false), 1500);
    },
    [today]
  );

  const moods: Array<{
    value: MoodLevel;
    emoji: string;
    label: string;
    bg: string;
    border: string;
  }> = [
    {
      value: "good",
      emoji: "😊",
      label: "Good",
      bg: "bg-green-100",
      border: "border-green-400",
    },
    {
      value: "fair",
      emoji: "😐",
      label: "Bearable",
      bg: "bg-yellow-100",
      border: "border-yellow-400",
    },
    {
      value: "poor",
      emoji: "😞",
      label: "Tricky",
      bg: "bg-red-100",
      border: "border-red-400",
    },
  ];

  return (
    <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-white font-bold text-lg">Quick Check-In</h3>
        {showSaved && (
          <div className="flex items-center gap-1 text-green-300 text-sm font-bold">
            <Check className="w-4 h-4" />
            Saved
          </div>
        )}
        {!showSaved && selectedMood && (
          <span className="text-white/60 text-xs">
            Logged today at{" "}
            {format(
              new Date(
                LocalStorageManager.getSimpleSymptomEntry(today)?.updatedAt ||
                  new Date().toISOString()
              ),
              "h:mm a"
            )}
          </span>
        )}
      </div>

      <div className="flex gap-3 mb-3">
        {moods.map((mood) => (
          <button
            key={mood.value}
            onClick={() => saveMood(mood.value)}
            className={`flex-1 flex flex-col items-center gap-1 py-3 rounded-lg border-2 transition-all ${
              selectedMood === mood.value
                ? `${mood.bg} ${mood.border} scale-105`
                : "bg-white/5 border-white/20 hover:bg-white/10"
            }`}
            aria-label={`Mood: ${mood.label}`}
            aria-pressed={selectedMood === mood.value}
          >
            <span className="text-2xl">{mood.emoji}</span>
            <span
              className={`text-xs font-bold ${
                selectedMood === mood.value ? "text-gray-800" : "text-white/80"
              }`}
            >
              {mood.label}
            </span>
          </button>
        ))}
      </div>

      <Link
        href="/tracking"
        className="flex items-center justify-center gap-1 text-white/70 hover:text-white text-sm font-medium transition-colors"
      >
        Full check-in with symptoms
        <ChevronRight className="w-4 h-4" />
      </Link>
    </div>
  );
}
