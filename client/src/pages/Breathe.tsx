import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Wind, PlayCircle, AlertCircle } from "lucide-react";
import { useState } from "react";
import breatheVideo from "@assets/Breathe V1_1762141112784.mp4";

export function Breathe() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [videoRef, setVideoRef] = useState<HTMLVideoElement | null>(null);

  const handlePlayClick = () => {
    if (videoRef) {
      videoRef.play();
      setIsPlaying(true);
    }
  };

  return (
    <div className="min-h-screen bg-[#1d6a8d] pb-20">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="flex items-center gap-3 mb-6">
          <Wind className="w-8 h-8 text-white" />
          <h1 className="text-4xl font-bold text-white">
            Breathing Exercises
          </h1>
        </div>

        <p className="text-white text-lg font-semibold mb-6">
          Follow along with this guided breathing exercise to help manage symptoms and reduce stress.
        </p>

        <Card data-testid="breathe-card" className="overflow-hidden mb-6">
          <CardHeader className="bg-[#00416b] text-white">
            <div className="flex items-center gap-2">
              <PlayCircle className="w-5 h-5" />
              <CardTitle className="text-xl font-bold">Guided Breathing Session</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="relative w-full bg-black" style={{ minHeight: '480px' }}>
              <video
                ref={setVideoRef}
                className="w-full h-full object-contain"
                controls
                preload="none"
                data-testid="breathe-video"
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                aria-label="Guided breathing exercise video — follow the on-screen animation to breathe in slowly, hold, and breathe out"
              >
                <source src={breatheVideo} type="video/mp4" />
                <track
                  kind="captions"
                  label="English"
                  srcLang="en"
                  src="/captions/breathe-en.vtt"
                  default
                />
                Your browser does not support the video tag.
              </video>
              {/* Text description available below the video for users who cannot see the animation */}
              <div className="sr-only" aria-live="polite">
                This guided breathing exercise shows a visual animation. Breathe in for 4 seconds,
                hold for 4 seconds, breathe out for 6 seconds. Repeat at your own pace.
              </div>
              {!isPlaying && (
                <button
                  onClick={handlePlayClick}
                  className="absolute inset-0 flex items-center justify-center bg-black/30 hover:bg-black/50 transition-colors"
                  data-testid="video-play-button"
                  aria-label="Play breathing exercise video"
                >
                  <PlayCircle className="w-24 h-24 text-white drop-shadow-lg" />
                </button>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <Card className="bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-bold text-[#00416b]">Benefits</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                <li className="font-semibold text-[#00416b]">• Reduces stress and anxiety</li>
                <li className="font-semibold text-[#00416b]">• Improves oxygen flow</li>
                <li className="font-semibold text-[#00416b]">• Helps manage symptoms</li>
                <li className="font-semibold text-[#00416b]">• Promotes relaxation</li>
              </ul>
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-bold text-[#00416b]">Getting Started Tips</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                <li className="font-semibold text-[#00416b]">• Find a quiet, comfortable space</li>
                <li className="font-semibold text-[#00416b]">• Practice at the same time daily</li>
                <li className="font-semibold text-[#00416b]">• Focus on slow, deep breaths</li>
                <li className="font-semibold text-[#00416b]">• Don't force your breathing</li>
              </ul>
            </CardContent>
          </Card>
        </div>

        <Card className="bg-[#fdd370] border-2 border-[#f59e0b]">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-[#d97706]" />
              <CardTitle className="text-lg font-bold text-[#00416b]">If You Feel Overwhelmed</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              <li className="font-semibold text-[#00416b]">• Stop immediately - there's no rush</li>
              <li className="font-semibold text-[#00416b]">• Try shorter sessions (2-3 minutes) first</li>
              <li className="font-semibold text-[#00416b]">• Breathe naturally without forcing</li>
              <li className="font-semibold text-[#00416b]">• Open a window for fresh air if needed</li>
              <li className="font-semibold text-[#00416b]">• Keep practicing - it gets easier</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
