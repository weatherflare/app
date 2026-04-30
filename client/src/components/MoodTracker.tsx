import { useState } from "react";
import type { MoodLevel } from "@shared/schema";
import { describeMood } from "@/lib/accessibilityHelpers";

interface MoodTrackerProps {
  onMoodSelected: (mood: MoodLevel) => void;
  initialMood?: MoodLevel;
}

// Simple stick figure face and thumb components
const HappyFace = ({ color }: { color: string }) => (
  <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
    <circle cx="20" cy="20" r="18" stroke={color} strokeWidth="2.5" />
    <circle cx="14" cy="16" r="2" fill={color} />
    <circle cx="26" cy="16" r="2" fill={color} />
    <path d="M 12 24 Q 20 30 28 24" stroke={color} strokeWidth="2.5" strokeLinecap="round" fill="none" />
  </svg>
);

const NeutralFace = ({ color }: { color: string }) => (
  <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
    <circle cx="20" cy="20" r="18" stroke={color} strokeWidth="2.5" />
    <circle cx="14" cy="16" r="2" fill={color} />
    <circle cx="26" cy="16" r="2" fill={color} />
    <line x1="13" y1="25" x2="27" y2="25" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
  </svg>
);

const SadFace = ({ color }: { color: string }) => (
  <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
    <circle cx="20" cy="20" r="18" stroke={color} strokeWidth="2.5" />
    <circle cx="14" cy="16" r="2" fill={color} />
    <circle cx="26" cy="16" r="2" fill={color} />
    <path d="M 12 28 Q 20 22 28 28" stroke={color} strokeWidth="2.5" strokeLinecap="round" fill="none" />
  </svg>
);


export function MoodTracker({ onMoodSelected, initialMood }: MoodTrackerProps) {
  const [selectedMood, setSelectedMood] = useState<MoodLevel | null>(initialMood || null);

  const handleMoodSelection = (mood: MoodLevel) => {
    setSelectedMood(mood);
    onMoodSelected(mood);
  };

  const moods: Array<{ 
    value: MoodLevel; 
    color: string; 
    label: string;
    face: typeof HappyFace;
    shape: 'circle' | 'square' | 'triangle';
  }> = [
    { value: "good", color: "#22c55e", label: "Good", face: HappyFace, shape: "circle" },
    { value: "fair", color: "#eab308", label: "Bearable", face: NeutralFace, shape: "square" },
    { value: "poor", color: "#ef4444", label: "Tricky", face: SadFace, shape: "triangle" },
  ];

  const renderMoodButton = (mood: typeof moods[0]) => {
    const isSelected = selectedMood === mood.value;
    const isYellow = mood.color === "#eab308";
    const iconColor = isYellow ? "#000000" : "#ffffff";
    const Face = mood.face;
    
    // Triangle shape (like home page red triangles)
    if (mood.shape === 'triangle') {
      return (
        <button
          key={mood.value}
          data-testid={`button-mood-${mood.value}`}
          aria-label={describeMood(mood.value)}
          aria-pressed={isSelected}
          onClick={() => handleMoodSelection(mood.value)}
          className="relative group transition-all duration-200 hover:scale-110 focus:outline-none focus:ring-4 focus:ring-white focus:ring-offset-2 flex flex-col items-center gap-3 hit-target"
        >
          <div className="relative flex items-center justify-center" style={{ width: '130px', height: '130px' }}>
            {/* UK Warning Sign Triangle - larger to match circle/square proportions */}
            <svg
              width="130"
              height="130"
              viewBox="0 0 130 130"
              className="absolute top-0 left-0"
              style={{ 
                filter: isSelected 
                  ? `drop-shadow(0 12px 24px rgba(0,0,0,0.6)) drop-shadow(0 8px 16px rgba(0,0,0,0.4))` 
                  : 'drop-shadow(0 8px 16px rgba(0, 0, 0, 0.5)) drop-shadow(0 4px 8px rgba(0, 0, 0, 0.3))',
                transition: 'filter 0.2s'
              }}
            >
              {/* White border (outer triangle) - 4px border matching circle/square */}
              <path
                d="M 65 8 L 122 118 Q 124 122 120 123 L 10 123 Q 6 122 8 118 L 65 8 Z"
                fill="white"
                stroke="white"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {/* Colored fill (inner triangle with 4px spacing from border) */}
              <path
                d="M 65 16 L 114 114 Q 115 117 112 117 L 18 117 Q 15 117 16 114 L 65 16 Z"
                fill={mood.color}
                stroke="none"
              />
            </svg>
            {/* Face centered in triangle */}
            <div className="relative z-10 flex items-center justify-center" style={{ marginTop: '20px' }}>
              <Face color="#ffffff" />
              {isSelected && (
                <div className="absolute -bottom-10">
                  <svg
                    className="w-6 h-6 text-white"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={3}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </div>
              )}
            </div>
          </div>
          <p 
            className="text-lg font-bold text-white drop-shadow-lg"
          >
            {mood.label}
          </p>
        </button>
      );
    }

    // Circle or Square shape
    return (
      <button
        key={mood.value}
        data-testid={`button-mood-${mood.value}`}
        aria-label={describeMood(mood.value)}
        aria-pressed={isSelected}
        onClick={() => handleMoodSelection(mood.value)}
        className="relative group transition-all duration-200 hover:scale-110 focus:outline-none focus:ring-4 focus:ring-white focus:ring-offset-2 flex flex-col items-center gap-3 hit-target"
      >
        <div 
          className={`w-28 h-28 ${mood.shape === 'circle' ? 'rounded-full' : 'rounded-lg'} flex items-center justify-center shadow-2xl border-[6px] border-white transition-all duration-200 relative`}
          style={{
            backgroundColor: mood.color,
            boxShadow: isSelected
              ? `0 12px 24px rgba(0,0,0,0.6), 0 0 0 3px white, 0 0 0 6px ${mood.color}`
              : '0 8px 16px rgba(0,0,0,0.5), 0 4px 8px rgba(0,0,0,0.3)',
          }}
        >
          <Face color={iconColor} />
          {isSelected && (
            <div className="absolute bottom-2">
              <svg
                className={`w-6 h-6 ${isYellow ? 'text-black' : 'text-white'}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={3}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
          )}
        </div>
        <p 
          className="text-lg font-bold text-white drop-shadow-lg"
        >
          {mood.label}
        </p>
      </button>
    );
  };

  return (
    <div className="flex flex-col items-center justify-center gap-6 p-8">
      <div className="flex gap-8 items-center justify-center flex-wrap">
        {moods.map((mood) => renderMoodButton(mood))}
      </div>
    </div>
  );
}
