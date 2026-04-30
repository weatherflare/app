import { useState, useCallback, useEffect, useRef } from "react";
import { Pill, Check, Search, Sun, Plus, X } from "lucide-react";
import { MEDICATION_REFERENCE } from "@shared/schema";
import { LocalStorageManager } from "@/lib/localStorage";

export interface MedicationEntry {
  name: string;
  taken: boolean;
  time?: string;
  photosensitivity: boolean;
}

interface MedicationTrackerProps {
  onMedicationsChange: (medications: MedicationEntry[]) => void;
  initialMedications?: MedicationEntry[];
}

export function MedicationTracker({ onMedicationsChange, initialMedications = [] }: MedicationTrackerProps) {
  // Load saved user medications from profile
  const savedMeds = LocalStorageManager.getUserMedications();

  // State for medication entries
  const [medications, setMedications] = useState<MedicationEntry[]>(() => {
    if (initialMedications.length > 0) return initialMedications;
    // Pre-populate from saved meds
    return savedMeds.map(m => ({
      name: m.name,
      taken: false,
      photosensitivity: m.photosensitivity || false,
    }));
  });

  // Add medication dialog state
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Notify parent of changes
  const notifyChange = useCallback((meds: MedicationEntry[]) => {
    onMedicationsChange(meds);
  }, [onMedicationsChange]);

  // Toggle medication taken status
  const toggleMed = useCallback((index: number) => {
    setMedications(prev => {
      const next = [...prev];
      next[index] = { ...next[index], taken: !next[index].taken };
      notifyChange(next);
      return next;
    });
  }, [notifyChange]);

  // Remove a medication
  const removeMed = useCallback((index: number) => {
    setMedications(prev => {
      const next = prev.filter((_, i) => i !== index);
      notifyChange(next);
      return next;
    });
  }, [notifyChange]);

  // Search for medications (local reference + API)
  useEffect(() => {
    if (!showAddDialog || searchQuery.length < 2) {
      setSearchResults([]);
      return;
    }

    // Debounce search
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(async () => {
      setIsSearching(true);
      const q = searchQuery.toLowerCase();

      // Local reference search first
      const localResults = MEDICATION_REFERENCE
        .filter(m => m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q))
        .slice(0, 8)
        .map(m => ({
          name: m.name,
          category: m.category,
          photosensitivity: m.photosensitivity,
          source: "local",
        }));

      // API search for more results
      let apiResults: any[] = [];
      try {
        const res = await fetch(`/api/medications/search?q=${encodeURIComponent(searchQuery)}`);
        if (res.ok) {
          const data = await res.json();
          apiResults = (data.results || [])
            .filter((r: any) => !localResults.some(l => l.name.toLowerCase() === r.genericName.toLowerCase()))
            .slice(0, 6)
            .map((r: any) => ({
              name: r.genericName || r.brandName,
              category: r.category || r.source,
              photosensitivity: r.photosensitivity,
              source: r.source,
              brandName: r.brandName,
            }));
        }
      } catch {
        // API unavailable — use local results only
      }

      setSearchResults([...localResults, ...apiResults]);
      setIsSearching(false);
    }, 300);

    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    };
  }, [searchQuery, showAddDialog]);

  // Add a medication from search results
  const addMedication = useCallback((result: any) => {
    const newMed: MedicationEntry = {
      name: result.name,
      taken: false,
      photosensitivity: result.photosensitivity || false,
    };
    // Check not already added
    if (medications.some(m => m.name.toLowerCase() === newMed.name.toLowerCase())) {
      return; // Already in list
    }
    setMedications(prev => {
      const next = [...prev, newMed];
      notifyChange(next);
      return next;
    });
    // Also save to user profile medications
    LocalStorageManager.addUserMedication({
      id: `med-${Date.now()}`,
      userId: "default-user",
      name: newMed.name,
      photosensitivity: newMed.photosensitivity,
      createdAt: new Date().toISOString(),
    });
    setSearchQuery("");
    setShowAddDialog(false);
  }, [medications, notifyChange]);

  // Add custom medication (free text)
  const addCustomMedication = useCallback(() => {
    if (searchQuery.length < 2) return;
    addMedication({ name: searchQuery, photosensitivity: false, source: "custom" });
  }, [searchQuery, addMedication]);

  const anyPhotosensitive = medications.some(m => m.taken && m.photosensitivity);

  return (
    <div>
      <h2 className="text-2xl font-bold mb-2 text-white">Medications</h2>
      <p className="text-white/80 mb-3 text-sm">Tap to mark as taken today</p>

      {/* Photosensitivity warning */}
      {anyPhotosensitive && (
        <div className="bg-amber-500/20 border-2 border-amber-400 rounded-lg p-3 mb-3 flex items-start gap-2">
          <Sun className="w-5 h-5 text-amber-300 mt-0.5 flex-shrink-0" />
          <p className="text-white text-sm font-medium">
            One or more of your medications can cause <strong>sun sensitivity</strong>.
            Check the UV forecast and consider extra sun protection today.
          </p>
        </div>
      )}

      {/* Medication list */}
      <div className="space-y-2 mb-3">
        {medications.map((med, i) => (
          <div
            key={`${med.name}-${i}`}
            className={`
              flex items-center gap-3 rounded-lg p-3 border-2 transition-all duration-150 cursor-pointer
              ${med.taken
                ? "bg-[#cce4f0] border-[#2d9abe]"
                : "bg-white/10 border-white/30"
              }
            `}
          >
            <button
              onClick={() => toggleMed(i)}
              className={`
                flex-shrink-0 w-8 h-8 rounded-full border-2 flex items-center justify-center transition-all
                ${med.taken
                  ? "bg-[#2d9abe] border-[#2d9abe]"
                  : "border-white/50 bg-transparent"
                }
              `}
              aria-label={`Mark ${med.name} as ${med.taken ? "not taken" : "taken"}`}
            >
              {med.taken && <Check className="w-5 h-5 text-white" />}
            </button>
            <div className="flex-1 min-w-0" onClick={() => toggleMed(i)}>
              <p className={`font-bold text-sm truncate ${med.taken ? "text-[#05426a]" : "text-white"}`}>
                {med.name}
              </p>
            </div>
            {med.photosensitivity && (
              <Sun className={`w-4 h-4 flex-shrink-0 ${med.taken ? "text-amber-600" : "text-amber-400"}`}
                   aria-label="This medication causes sun sensitivity" />
            )}
            <button
              onClick={(e) => { e.stopPropagation(); removeMed(i); }}
              className="flex-shrink-0 p-1 rounded-full hover:bg-white/20"
              aria-label={`Remove ${med.name}`}
            >
              <X className={`w-4 h-4 ${med.taken ? "text-[#05426a]/50" : "text-white/50"}`} />
            </button>
          </div>
        ))}
      </div>

      {/* Add medication button / search */}
      {!showAddDialog ? (
        <button
          onClick={() => setShowAddDialog(true)}
          className="w-full flex items-center justify-center gap-2 p-3 rounded-lg border-2 border-dashed border-white/40 text-white/80 hover:bg-white/10 transition-all"
        >
          <Plus className="w-5 h-5" />
          <span className="font-bold text-sm">Add medication</span>
        </button>
      ) : (
        <div className="bg-white/10 border-2 border-white/30 rounded-lg p-3 space-y-2">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-white/60" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search medications (UK + US)..."
              className="flex-1 bg-transparent text-white placeholder-white/50 text-sm font-medium outline-none"
              autoFocus
              aria-label="Search for a medication"
            />
            <button
              onClick={() => { setShowAddDialog(false); setSearchQuery(""); }}
              className="p-1 text-white/60 hover:text-white"
              aria-label="Close search"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Search results */}
          {searchResults.length > 0 && (
            <div className="max-h-48 overflow-y-auto space-y-1">
              {searchResults.map((result, i) => (
                <button
                  key={`${result.name}-${i}`}
                  onClick={() => addMedication(result)}
                  disabled={medications.some(m => m.name.toLowerCase() === result.name.toLowerCase())}
                  className="w-full flex items-center gap-2 p-2 rounded text-left hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                >
                  <Pill className="w-4 h-4 text-white/60 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-bold truncate">{result.name}</p>
                    <p className="text-white/60 text-xs truncate">
                      {result.category}
                      {result.brandName && result.brandName !== result.name ? ` — ${result.brandName}` : ""}
                    </p>
                  </div>
                  {result.photosensitivity && (
                    <Sun className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" aria-label="Photosensitive" />
                  )}
                </button>
              ))}
            </div>
          )}

          {/* Add custom */}
          {searchQuery.length >= 2 && !isSearching && (
            <button
              onClick={addCustomMedication}
              className="w-full flex items-center gap-2 p-2 rounded text-left hover:bg-white/10 text-white/70 text-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Add "{searchQuery}" as custom medication</span>
            </button>
          )}

          {isSearching && (
            <p className="text-white/50 text-sm text-center py-2">Searching NHS + FDA databases...</p>
          )}
        </div>
      )}
    </div>
  );
}
