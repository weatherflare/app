import { Sun, Flower2, AlertTriangle, Shield, Clock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import type { AirQualityData, WeatherData } from "@shared/schema";
import { LocalStorageManager } from "@/lib/localStorage";

interface PollenUVCardProps {
  weatherData: WeatherData;
  airQualityData: AirQualityData | null;
}

// ── Fitzpatrick skin type UV burn times (minutes to burn, no protection) ──
// Based on WHO/NHS/BAD guidelines
// MED = Minimal Erythemal Dose in standard erythemal units
const FITZPATRICK_BURN_TIMES: Record<string, { label: string; description: string; burnTimeAtUV6: number; emoji: string }> = {
  "type-1": { label: "Type I", description: "Very fair — always burns", burnTimeAtUV6: 10, emoji: "🏻" },
  "type-2": { label: "Type II", description: "Fair — usually burns", burnTimeAtUV6: 15, emoji: "🏻" },
  "type-3": { label: "Type III", description: "Medium — sometimes burns", burnTimeAtUV6: 20, emoji: "🏼" },
  "type-4": { label: "Type IV", description: "Olive — rarely burns", burnTimeAtUV6: 30, emoji: "🏽" },
  "type-5": { label: "Type V", description: "Brown — very rarely burns", burnTimeAtUV6: 45, emoji: "🏾" },
  "type-6": { label: "Type VI", description: "Dark — almost never burns", burnTimeAtUV6: 60, emoji: "🏿" },
};

function getBurnTime(skinType: string, uvIndex: number): number | null {
  const type = FITZPATRICK_BURN_TIMES[skinType];
  if (!type || uvIndex <= 0) return null;
  // Burn time is inversely proportional to UV index
  // Reference: burnTimeAtUV6 is calibrated at UV index 6
  return Math.round((type.burnTimeAtUV6 * 6) / uvIndex);
}

function getUVLevel(uv: number): { label: string; color: string; bgColor: string; borderColor: string; advice: string } {
  if (uv <= 2) return { label: "Low", color: "text-green-700", bgColor: "bg-green-50", borderColor: "border-green-300", advice: "No protection needed for most people." };
  if (uv <= 5) return { label: "Moderate", color: "text-amber-700", bgColor: "bg-amber-50", borderColor: "border-amber-300", advice: "Wear sunscreen if out for 30+ minutes." };
  if (uv <= 7) return { label: "High", color: "text-orange-700", bgColor: "bg-orange-50", borderColor: "border-orange-300", advice: "Sunscreen, hat, and shade recommended." };
  if (uv <= 10) return { label: "Very High", color: "text-red-700", bgColor: "bg-red-50", borderColor: "border-red-300", advice: "Avoid midday sun. Sunscreen essential." };
  return { label: "Extreme", color: "text-purple-700", bgColor: "bg-purple-50", borderColor: "border-purple-300", advice: "Stay indoors during peak hours if possible." };
}

function getPollenLevel(grains: number | undefined): { label: string; color: string; bgColor: string } {
  if (grains === undefined || grains === null) return { label: "—", color: "text-gray-400", bgColor: "bg-gray-50" };
  if (grains <= 0) return { label: "None", color: "text-gray-500", bgColor: "bg-gray-50" };
  if (grains < 10) return { label: "Low", color: "text-green-700", bgColor: "bg-green-50" };
  if (grains < 50) return { label: "Moderate", color: "text-amber-700", bgColor: "bg-amber-50" };
  if (grains < 200) return { label: "High", color: "text-orange-700", bgColor: "bg-orange-50" };
  return { label: "Very High", color: "text-red-700", bgColor: "bg-red-50" };
}

interface PollenType {
  id: string;
  name: string;
  value: number | undefined;
  season: string;
}

export function PollenUVCard({ weatherData, airQualityData }: PollenUVCardProps) {
  const profile = LocalStorageManager.getUserProfile();
  const skinType = profile?.skinTone || "type-3"; // Default to Type III if not set
  const fitzInfo = FITZPATRICK_BURN_TIMES[skinType] || FITZPATRICK_BURN_TIMES["type-3"];

  const uvIndex = weatherData.uvIndex || 0;
  const uvMax = (weatherData as any).uvIndexMax || uvIndex; // Use daily max if available
  const uvLevel = getUVLevel(uvMax);
  const burnTime = getBurnTime(skinType, uvMax);

  // Check user medications for photosensitivity
  const userMeds = LocalStorageManager.getUserMedications();
  const photoMeds = userMeds.filter(m => m.photosensitivity);

  // Build pollen types array — show all available
  const pollenTypes: PollenType[] = [];
  if (airQualityData) {
    if (airQualityData.grassPollen !== undefined) pollenTypes.push({ id: "grass", name: "Grass", value: airQualityData.grassPollen, season: "May–Aug" });
    if (airQualityData.birchPollen !== undefined) pollenTypes.push({ id: "birch", name: "Birch", value: airQualityData.birchPollen, season: "Mar–May" });
    if (airQualityData.alderPollen !== undefined) pollenTypes.push({ id: "alder", name: "Alder", value: airQualityData.alderPollen, season: "Feb–Apr" });
    if (airQualityData.olivePollen !== undefined) pollenTypes.push({ id: "olive", name: "Olive", value: airQualityData.olivePollen, season: "Apr–Jun" });
    if (airQualityData.ragweedPollen !== undefined) pollenTypes.push({ id: "ragweed", name: "Ragweed", value: airQualityData.ragweedPollen, season: "Aug–Oct" });
    if (airQualityData.mugwortPollen !== undefined) pollenTypes.push({ id: "mugwort", name: "Mugwort", value: airQualityData.mugwortPollen, season: "Jul–Sep" });
  }

  // Sort pollen: highest counts first so active pollens are visible
  pollenTypes.sort((a, b) => (b.value || 0) - (a.value || 0));

  const hasPollenData = pollenTypes.length > 0;
  const anyPollenActive = pollenTypes.some(p => (p.value || 0) > 0);
  const highestPollen = pollenTypes.length > 0 ? pollenTypes[0] : null;

  return (
    <Card className="bg-white border-2 border-[#42b59e] rounded-xl overflow-hidden">
      <CardContent className="p-0">
        {/* UV Section */}
        <div className={`p-4 ${uvLevel.bgColor} border-b-2 ${uvLevel.borderColor}`}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <Sun className={`w-6 h-6 ${uvLevel.color}`} />
                <h3 className="font-bold text-gray-900 text-lg">UV Index</h3>
              </div>
              <div className="flex items-baseline gap-2 mb-1">
                <span className={`text-3xl font-bold ${uvLevel.color}`}>{uvMax.toFixed(1)}</span>
                <span className={`text-sm font-bold ${uvLevel.color}`}>{uvLevel.label}</span>
              </div>
              <p className="text-gray-600 text-sm">{uvLevel.advice}</p>
            </div>

            {/* Burn time for user's skin type */}
            {burnTime !== null && uvMax > 2 && (
              <div className="bg-white rounded-lg p-3 border border-gray-200 text-center min-w-[100px]">
                <Clock className="w-4 h-4 text-gray-500 mx-auto mb-1" />
                <p className="text-xs text-gray-500">Your skin</p>
                <p className="text-lg font-bold text-gray-900">{burnTime} min</p>
                <p className="text-xs text-gray-500">to burn</p>
                <p className="text-[10px] text-gray-400 mt-0.5">{fitzInfo.label}</p>
              </div>
            )}
          </div>

          {/* Photosensitivity medication warning */}
          {photoMeds.length > 0 && uvMax > 2 && (
            <div className="mt-3 bg-amber-100 border border-amber-300 rounded-lg p-2 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
              <div className="text-xs text-amber-800">
                <strong>Medication warning:</strong> {photoMeds.map(m => m.name).join(", ")} can increase sun sensitivity.
                {burnTime && <span> Your burn time may be <strong>shorter than {burnTime} minutes</strong>.</span>}
              </div>
            </div>
          )}

          {/* Sun protection tips based on UV level */}
          {uvMax > 2 && (
            <div className="mt-3 flex items-start gap-2 bg-white/60 rounded-lg p-2">
              <Shield className="w-4 h-4 text-gray-500 mt-0.5 flex-shrink-0" />
              <div className="text-xs text-gray-600">
                {uvMax >= 6 ? (
                  <span>SPF 30+ sunscreen, wide-brim hat, UV-blocking sunglasses. Seek shade 11am–3pm.</span>
                ) : (
                  <span>SPF 15+ sunscreen for extended outdoor time. Sunglasses recommended.</span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Pollen Section */}
        <div className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <Flower2 className="w-5 h-5 text-green-600" />
            <h3 className="font-bold text-gray-900">Pollen</h3>
            {anyPollenActive && highestPollen && (
              <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${getPollenLevel(highestPollen.value).bgColor} ${getPollenLevel(highestPollen.value).color}`}>
                {highestPollen.name} {getPollenLevel(highestPollen.value).label}
              </span>
            )}
          </div>

          {hasPollenData ? (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {pollenTypes.map(pollen => {
                const level = getPollenLevel(pollen.value);
                return (
                  <div key={pollen.id} className={`${level.bgColor} rounded-lg p-2 text-center`}>
                    <p className="text-[10px] text-gray-500 font-medium">{pollen.name}</p>
                    <p className={`text-lg font-bold ${level.color}`}>
                      {pollen.value !== undefined ? Math.round(pollen.value) : "—"}
                    </p>
                    <p className={`text-[10px] font-bold ${level.color}`}>{level.label}</p>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-gray-500 text-sm">Pollen data not available for this location.</p>
          )}

          {/* Pollen units note */}
          {hasPollenData && (
            <p className="text-[10px] text-gray-400 mt-2 text-center">
              Grains/m³ via CAMS European model. Seasons shown are typical UK/EU periods.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
