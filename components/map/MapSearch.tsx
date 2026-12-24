"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { X, MapPin } from "lucide-react";

interface SearchResult {
  lat: number;
  lon: number;
  label: string;
  type: "business" | "address";
}

interface MapSearchProps {
  onResult: (result: SearchResult) => void;
  onQueryChange?: (query: string) => void;
}

export default function MapSearch({ onResult, onQueryChange }: MapSearchProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const inputRef = useRef<HTMLInputElement>(null);
  // Each edit, selection or search starts a new request; an older response that
  // arrives late is dropped, so the list always belongs to the text on screen.
  const requestRef = useRef(0);

  const cancelPending = useCallback(() => {
    requestRef.current += 1;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setLoading(false);
  }, []);

  // Debounced search
  const doSearch = useCallback(
    async (q: string) => {
      cancelPending();
      const request = requestRef.current;
      if (q.length < 3) {
        setResults([]);
        return;
      }

      setLoading(true);

      try {
        const items: SearchResult[] = [];

        // Search businesses first
        const bizRes = await fetch(
          `/api/businesses?search=${encodeURIComponent(q)}`
        );
        if (bizRes.ok) {
          const bizData = await bizRes.json();
          if (Array.isArray(bizData)) {
            for (const biz of bizData.slice(0, 5)) {
              if (biz.lat && biz.lon) {
                items.push({
                  lat: biz.lat,
                  lon: biz.lon,
                  label: `${biz.name} — ${biz.address}`,
                  type: "business",
                });
              }
            }
          }
        }

        // Also try geocoding for addresses
        if (items.length < 3) {
          const geoRes = await fetch(
            `/api/geocode?address=${encodeURIComponent(q)}`
          );
          if (geoRes.ok) {
            const geo = await geoRes.json();
            if (geo.lat && geo.lon) {
              items.push({
                lat: geo.lat,
                lon: geo.lon,
                label: geo.displayName || q,
                type: "address",
              });
            }
          }
        }

        if (request !== requestRef.current) return;
        setResults(items);
        setOpen(items.length > 0);
      } catch {
        if (request === requestRef.current) setResults([]);
      } finally {
        if (request === requestRef.current) setLoading(false);
      }
    },
    [cancelPending]
  );

  const handleInput = useCallback(
    (value: string) => {
      setQuery(value);
      onQueryChange?.(value);
      cancelPending();
      setResults([]);
      setOpen(false);
      debounceRef.current = setTimeout(() => doSearch(value), 400);
    },
    [cancelPending, doSearch, onQueryChange]
  );

  const handleSelect = useCallback(
    (result: SearchResult) => {
      cancelPending();
      const selectedLabel = result.label.split(" — ")[0];
      setQuery(selectedLabel);
      onQueryChange?.(selectedLabel);
      setOpen(false);
      setResults([]);
      onResult(result);
    },
    [cancelPending, onQueryChange, onResult]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && results.length > 0) {
        handleSelect(results[0]);
      }
      if (e.key === "Escape") {
        setOpen(false);
        inputRef.current?.blur();
      }
    },
    [results, handleSelect]
  );

  // Close dropdown on outside click
  useEffect(() => {
    const handleClick = () => setOpen(false);
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, []);

  return (
    <div
      data-testid="map-search"
      data-tour="map-search"
      className="relative z-[60] isolate w-full pointer-events-auto"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Search input — hero on mobile (search-first), compact on desktop */}
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          aria-label="Search an address or business"
          value={query}
          onChange={(e) => handleInput(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => results.length > 0 && setOpen(true)}
          placeholder="Enter an address to explore incentives…"
          className={`${query ? "pr-[132px]" : "pr-[92px]"} w-full h-12 text-ellipsis bg-white border border-[#0C1B33]/20 text-[#0C1B33] text-base pl-4 shadow-lg md:shadow-none placeholder:text-[#677287] focus:outline-none focus:ring-[3px] focus:ring-[#8FB2F5] focus:border-[#2563EB] transition-shadow`}
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              cancelPending();
              setQuery("");
              onQueryChange?.("");
              setResults([]);
              setOpen(false);
            }}
            className="absolute right-[84px] top-0 grid h-12 w-11 place-items-center text-[#4F5B70] hover:text-[#0C1B33]"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            if (results.length > 0) handleSelect(results[0]);
            else if (query.trim()) void doSearch(query);
            else inputRef.current?.focus();
          }}
          className="absolute right-0 top-0 h-12 w-[84px] bg-[#2563EB] font-mono-bureau text-[12px] uppercase tracking-[0.09em] text-white transition-colors hover:bg-[#1d4ed8]"
        >
          Search
        </button>

        {loading && (
          <div className="absolute right-[126px] top-[22px] flex gap-0.5">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="block w-1 h-1 bg-[#2563EB] rounded-full"
                style={{
                  animation: `bureau-pulse 1.4s ease-in-out ${i * 0.2}s infinite`,
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Dropdown results */}
      {open && results.length > 0 && (
        <div
          data-testid="map-search-results"
          className="relative z-[70] mt-1 bg-white border border-[#0C1B33]/15 shadow-lg overflow-hidden pointer-events-auto"
        >
          {results.map((r, i) => (
            <button
              type="button"
              key={i}
              onClick={() => handleSelect(r)}
              className="w-full flex items-start gap-2 px-3 py-2.5 text-left hover:bg-[#EFF3FB] border-b border-[#0C1B33]/5 last:border-b-0 transition-colors pointer-events-auto touch-manipulation"
            >
              <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0 text-[#2563EB]" />
              <div className="min-w-0">
                <div className="text-[15px] text-[#0C1B33] truncate leading-tight">
                  {r.label}
                </div>
                <div className="text-[13px] text-[#4F5B70] mt-0.5">
                  {r.type === "business" ? "Business" : "Address"}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
