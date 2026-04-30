import { useState, useRef, useEffect, useCallback } from "react";
import { MapPin, X, Loader2 } from "lucide-react";

export interface SearchResult {
  displayName: string;
  latitude: number;
  longitude: number;
  placeId: string;
}

interface LocationSearchProps {
  /** Label shown above the input */
  label: string;
  /** Accessible identifier */
  id: string;
  /** Current selected location (if any) */
  value: SearchResult | null;
  /** Called when user picks a result */
  onSelect: (result: SearchResult) => void;
  /** Called when user clears the field */
  onClear: () => void;
  /** Placeholder text */
  placeholder?: string;
  /** data-testid */
  testId?: string;
}

/**
 * Typeahead location search using OpenStreetMap Nominatim (free, no key).
 * Debounces queries by 400ms to respect Nominatim's usage policy (max 1 req/s).
 */
export function LocationSearch({
  label,
  id,
  value,
  onSelect,
  onClear,
  placeholder = "Search for a place...",
  testId,
}: LocationSearchProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = `${id}-listbox`;

  const search = useCallback(async (q: string) => {
    if (q.length < 3) {
      setResults([]);
      return;
    }
    setIsSearching(true);
    try {
      const params = new URLSearchParams({
        q,
        format: "json",
        addressdetails: "1",
        limit: "5",
      });
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?${params.toString()}`,
        {
          headers: {
            "Accept-Language": "en",
            "User-Agent": "WeatherFlare/1.0 (hello@weatherflare.org)",
          },
        }
      );
      if (!response.ok) throw new Error("Nominatim error");
      const data = await response.json();
      const mapped: SearchResult[] = data.map(
        (item: { display_name: string; lat: string; lon: string; place_id: number }) => ({
          displayName: item.display_name,
          latitude: parseFloat(item.lat),
          longitude: parseFloat(item.lon),
          placeId: String(item.place_id),
        })
      );
      setResults(mapped);
      setShowResults(mapped.length > 0);
      setActiveIndex(-1);
    } catch {
      setResults([]);
    } finally {
      setIsSearching(false);
    }
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(val), 400);
  };

  const handleSelect = (result: SearchResult) => {
    onSelect(result);
    setQuery("");
    setResults([]);
    setShowResults(false);
    setActiveIndex(-1);
  };

  const handleClear = () => {
    onClear();
    setQuery("");
    setResults([]);
    setShowResults(false);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showResults || results.length === 0) return;

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActiveIndex((prev) => (prev < results.length - 1 ? prev + 1 : 0));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActiveIndex((prev) => (prev > 0 ? prev - 1 : results.length - 1));
        break;
      case "Enter":
        e.preventDefault();
        if (activeIndex >= 0 && activeIndex < results.length) {
          handleSelect(results[activeIndex]);
        }
        break;
      case "Escape":
        setShowResults(false);
        setActiveIndex(-1);
        break;
    }
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowResults(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Cleanup debounce on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  // If there's a selected value, show it as a chip instead of the input
  if (value) {
    return (
      <div data-testid={testId}>
        <label className="block text-base font-bold text-[#00416b] mb-2">{label}</label>
        <div className="flex items-center gap-2 p-3 bg-[#cce4f0] rounded-lg border-2 border-[#2d9abe]">
          <MapPin className="w-5 h-5 text-[#1d6a8d] flex-shrink-0" aria-hidden="true" />
          <span className="flex-1 text-[#00416b] font-bold text-base truncate">
            {value.displayName.split(",").slice(0, 3).join(",")}
          </span>
          <button
            type="button"
            onClick={handleClear}
            className="p-1 rounded hover:bg-white/50 min-w-[44px] min-h-[44px] flex items-center justify-center"
            aria-label={`Clear ${label}`}
          >
            <X className="w-5 h-5 text-[#05426a]" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative" data-testid={testId}>
      <label htmlFor={id} className="block text-base font-bold text-[#00416b] mb-2">
        {label}
      </label>
      <div className="relative">
        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#2d9abe]" aria-hidden="true" />
        <input
          ref={inputRef}
          id={id}
          type="text"
          value={query}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={() => results.length > 0 && setShowResults(true)}
          placeholder={placeholder}
          className="w-full h-14 pl-10 pr-10 text-base rounded-lg border-2 border-[#2d9abe] bg-white text-[#00416b] font-bold placeholder:font-normal placeholder:text-[#2d9abe]/60"
          role="combobox"
          aria-expanded={showResults}
          aria-controls={listboxId}
          aria-activedescendant={activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
        />
        {isSearching && (
          <Loader2
            className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#2d9abe] animate-spin"
            aria-label="Searching"
          />
        )}
      </div>

      {showResults && results.length > 0 && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={`${label} search results`}
          className="absolute z-50 mt-1 w-full bg-white border-2 border-[#2d9abe] rounded-lg shadow-lg max-h-60 overflow-y-auto"
        >
          {results.map((result, index) => (
            <li
              key={result.placeId}
              id={`${id}-option-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              className={`px-4 py-3 cursor-pointer text-sm font-bold text-[#05426a] border-b border-[#cce4f0] last:border-0 ${
                index === activeIndex ? "bg-[#cce4f0]" : "hover:bg-[#cce4f0]/50"
              }`}
              onClick={() => handleSelect(result)}
              onMouseEnter={() => setActiveIndex(index)}
            >
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 mt-0.5 text-[#2d9abe] flex-shrink-0" aria-hidden="true" />
                <span>{result.displayName}</span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {showResults && results.length === 0 && query.length >= 3 && !isSearching && (
        <div className="absolute z-50 mt-1 w-full bg-white border-2 border-[#2d9abe] rounded-lg shadow-lg p-4 text-center text-[#05426a] font-bold">
          No locations found
        </div>
      )}
    </div>
  );
}
