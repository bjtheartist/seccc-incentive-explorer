"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { findBusinessByAddress, findBusinessByName } from "@/lib/business-lookup";
import type { Business } from "@/lib/types";
import { cachedFetch } from "@/lib/fetch-cache";
import { trackEvent } from "@/lib/analytics-events";

/**
 * build-spec.md 2.7 (audit F15; consult item 11): a matched business
 * without stored coordinates used to fall back to the legacy IncentiveReport
 * fork instead of routing through /report like every other match. This is
 * a LIVE conditional branch, not dead code — /api/businesses can return a
 * DB-only or future record with null coordinates even though the static
 * 360-record snapshot always has them. The fix: geocode the business's own
 * stored address and route to /report exactly like a coordinate-bearing
 * match; if geocoding fails, degrade to an honest "couldn't confirm a
 * location" error rather than any legacy report path.
 */
const NO_LOCATION_ERROR =
  "We found this business, but couldn't confirm a mapped location for it right now. Try entering the street address directly.";

const SAMPLE_PROMPTS = [
  { label: "Justice of the Pies", type: "business" },
  { label: "2404 E 79th St", type: "address" },
  { label: "8100 S Stony Island Ave", type: "address" },
  { label: "Caribbean Jerk Joint", type: "business" },
  { label: "A New Day Mental Wellness Center", type: "business" },
];

const LOADING_MESSAGES = [
  "Scanning mapped incentive layers...",
  "Cross-referencing TIF district boundaries...",
  "Checking Opportunity Zone eligibility...",
  "Analyzing Enterprise Zone coverage...",
  "Checking overlapping incentive zones...",
  "Running spatial analysis on your location...",
  "This part usually impresses people...",
  "Crunching the numbers the city doesn't want you to know...",
  "Your tax dollars at work (literally)...",
  "Looking up city zoning classification...",
  "Almost there — pulling program details...",
  "Asking the GIS database nicely...",
  "Consulting the ancient TIF scrolls...",
  "Mapping potential incentive opportunities...",
  "Whispering to the Cook County parcel data...",
  "Reviewing mapped programs for this block...",
  "Reviewing 20+ federal, state, and city programs...",
  "Doing math so you don't have to...",
  "Convincing the server this is important...",
  "Loading incentives faster than City Hall returns calls...",
  "Cross-checking SBIF project boundaries...",
  "Verifying census tract employment data...",
  "Stacking zones like it's a game of Tetris...",
  "If this were a city meeting, we'd still be on roll call...",
  "Reviewing the available location context...",
  "Pulling data from 6 government databases at once...",
];

export function AddressSearch({
  source = "address_search",
  campaign = null,
  tone = "dark",
}: {
  source?: string;
  /** QR/campaign attribution parsed by the launching page (e.g. /start's utm_campaign). */
  campaign?: string | null;
  /** The ground the search sits on; the box itself is always white. */
  tone?: "dark" | "light";
}) {
  const light = tone === "light";
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [suggestions, setSuggestions] = useState<Business[]>([]);
  const [error, setError] = useState("");
  const [loadingMsg, setLoadingMsg] = useState(LOADING_MESSAGES[0]);

  useEffect(() => {
    // Try API first, fallback to static files
    cachedFetch<Business[]>("/api/businesses")
      .catch(() => cachedFetch<Business[]>("/data/businesses.json"))
      .then(setBusinesses)
      .catch(() => {});
  }, []);

  // Cycle loading messages
  useEffect(() => {
    if (!loading) return;
    let i = 0;
    const interval = setInterval(() => {
      i = (i + 1) % LOADING_MESSAGES.length;
      setLoadingMsg(LOADING_MESSAGES[i]);
    }, 1800);
    return () => clearInterval(interval);
  }, [loading]);

  // Suggestions as user types
  useEffect(() => {
    if (query.length < 3 || !businesses.length) {
      setSuggestions([]);
      return;
    }
    const nameMatches = findBusinessByName(query, businesses).slice(0, 5);
    setSuggestions(nameMatches);
  }, [query, businesses]);

  /** Navigate to instant report with lat/lon/addr and attribution context */
  const navigateToReport = useCallback(
    (lat: number, lon: number, addr: string) => {
      const params = new URLSearchParams();
      params.set("instant", "true");
      params.set("lat", lat.toFixed(5));
      params.set("lon", lon.toFixed(5));
      if (addr) params.set("addr", addr);
      // Attribute the generated snapshot back to the landing page it was launched from.
      const landingPage =
        typeof window !== "undefined" ? window.location.pathname : "";
      if (landingPage) params.set("src", landingPage);
      if (source) params.set("source", source);
      if (campaign) params.set("campaign", campaign);
      router.push(`/report?${params.toString()}`);
    },
    [router, source, campaign]
  );

  const inputRef = useRef<HTMLInputElement>(null);

  const handleLookup = useCallback(
    async (searchQuery?: string, directBusiness?: Business) => {
      const q = searchQuery ?? query;
      if (!q.trim() && !directBusiness) return;

      setLoading(true);
      setError("");
      setSuggestions([]);
      trackEvent("location_snapshot_requested", {
        source,
        address: q.trim() || directBusiness?.address || null,
        metadata: campaign ? { campaign } : undefined,
      });

      // Fire the funnel's entry event for this search action (not per keystroke).
      const fireSearchPerformed = (
        resultKind: "business" | "geocoded" | "none",
        lat?: number | null,
        lon?: number | null
      ) => {
        trackEvent("search_performed", {
          address: directBusiness?.name ?? q,
          source,
          lat: lat ?? null,
          lon: lon ?? null,
          metadata: {
            landing_page:
              typeof window !== "undefined" ? window.location.pathname : "",
            result_kind: resultKind,
            queryType: directBusiness ? "business_suggestion" : "address_or_business",
            ...(campaign ? { campaign } : {}),
          },
        });
      };

      // build-spec.md 2.7 (audit F15): a matched business with no stored
      // coordinates geocodes its own address and routes to /report exactly
      // like a coordinate-bearing match — never the legacy inline report.
      // A failed geocode is an honest unavailable state, not a fallback
      // report of any kind.
      const routeBusinessMatch = async (business: Business) => {
        fireSearchPerformed("business", business.lat, business.lon);
        if (business.lat && business.lon) {
          navigateToReport(business.lat, business.lon, business.address);
          return;
        }
        try {
          const geo = await cachedFetch<{ lat: number; lon: number; displayName?: string }>(
            `/api/geocode?address=${encodeURIComponent(business.address)}`
          );
          navigateToReport(geo.lat, geo.lon, geo.displayName || business.address);
        } catch {
          setError(NO_LOCATION_ERROR);
          setLoading(false);
        }
      };

      try {
        if (directBusiness) {
          await routeBusinessMatch(directBusiness);
          return;
        }

        const addrMatch = findBusinessByAddress(q, businesses);
        if (addrMatch) {
          await routeBusinessMatch(addrMatch);
          return;
        }

        const nameMatches = findBusinessByName(q, businesses);
        if (nameMatches.length === 1) {
          await routeBusinessMatch(nameMatches[0]);
          return;
        }

        let geo;
        try {
          geo = await cachedFetch<{ lat: number; lon: number; displayName?: string }>(
            `/api/geocode?address=${encodeURIComponent(q)}`
          );
        } catch {
          fireSearchPerformed("none");
          setError(
            "Address not found. Try entering a street address in the SSA #50 area."
          );
          setLoading(false);
          return;
        }
        // Navigate to instant report with geocoded coordinates
        fireSearchPerformed("geocoded", geo.lat, geo.lon);
        navigateToReport(geo.lat, geo.lon, geo.displayName || q);
      } catch {
        setError("Something went wrong. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [query, businesses, navigateToReport, source, campaign]
  );

  return (
    <div className="w-full max-w-[680px] mx-auto">
      {/* Search Form */}
      <div className="relative">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 bg-white border border-[#0C1B33] p-2 sm:pl-5 text-left shadow-[0_30px_60px_-24px_rgba(12,27,51,0.6)] focus-within:border-[#2563EB] focus-within:ring-[3px] focus-within:ring-[#8FB2F5] transition-shadow">
          <div className="flex min-w-0 flex-1 items-center gap-3 w-full px-2 sm:px-0">
            <Search className="w-[18px] h-[18px] text-[#4F5B70] shrink-0" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              aria-label="Chicago address or business name"
              placeholder="Enter a Chicago address..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleLookup()}
              className="flex-1 min-w-0 h-12 bg-transparent text-[#0C1B33] text-base placeholder:text-[#677287] focus:outline-none font-[inherit]"
            />
          </div>
          <button
            onClick={() => (query.trim() ? handleLookup() : inputRef.current?.focus())}
            disabled={loading}
            className="min-h-12 w-full sm:w-auto px-5 bg-[#2563EB] text-white font-mono-bureau text-[12px] leading-tight tracking-[0.09em] uppercase hover:bg-[#1d4ed8] disabled:cursor-wait disabled:bg-[#B9CCF5] disabled:text-[#0C1B33] transition-all shrink-0 whitespace-normal"
          >
            <span className="sm:hidden">Generate Snapshot</span>
            <span className="hidden sm:inline">Generate Free Location Snapshot</span>
          </button>
        </div>

        {/* Sample Search Prompts */}
        {!query && !loading && (
          <div className="flex flex-wrap gap-x-[18px] gap-y-1 mt-4 justify-center text-sm">
            <span className={`self-center ${light ? "text-[#4F5B70]" : "text-[#A9B7D1]"}`}>
              Try:
            </span>
            {SAMPLE_PROMPTS.map((prompt) => (
              <button
                key={prompt.label}
                onClick={() => {
                  setQuery(prompt.label);
                  handleLookup(prompt.label);
                }}
                className={`border-b py-1 transition-colors cursor-pointer ${light ? "border-[#2563EB]/45 text-[#0C1B33] hover:text-[#2563EB]" : "border-[#8FB2F5]/45 text-[#E3EAF8] hover:border-white hover:text-white"}`}
              >
                {prompt.label}
              </button>
            ))}
          </div>
        )}

        {/* Autocomplete Suggestions */}
        {suggestions.length > 0 && (
          <div className="absolute z-20 w-full mt-2 bg-white rounded-2xl border border-[#0C1B33]/10 shadow-xl overflow-hidden">
            {suggestions.map((biz) => (
              <button
                key={biz.id}
                className="w-full px-5 py-3 text-left hover:bg-[#EFF3FB] border-b border-[#0C1B33]/5 last:border-b-0 transition-colors"
                onClick={() => {
                  setQuery(biz.name);
                  handleLookup(biz.name, biz);
                }}
              >
                <div className="text-[#0C1B33]/80 text-sm">{biz.name}</div>
                <div className="text-[#0C1B33]/40 text-xs font-mono-bureau mt-0.5">
                  {biz.address} &middot; {biz.category}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Loading State — Claude-style thinking */}
      {loading && (
        <div className="mt-6">
          <div className={`relative overflow-hidden border px-5 py-4 ${light ? "border-[#0C1B33]/15 bg-white" : "border-white/20 bg-[#0C1B33]/80"}`}>
            {/* Shimmer gradient */}
            <div
              className="absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite]"
              style={{
                background: "linear-gradient(90deg, transparent, rgba(37,99,235,0.06), transparent)",
              }}
            />
            <div className="relative flex items-center gap-3">
              {/* Animated orb */}
              <div className="relative w-5 h-5 shrink-0">
                <div className="absolute inset-0 rounded-full bg-[#2563EB]/40 animate-ping" />
                <div className="absolute inset-0.5 rounded-full bg-[#2563EB]/80" />
              </div>
              {/* Rotating text */}
              <div className="overflow-hidden h-5">
                <div
                  key={loadingMsg}
                  className="animate-[fadeSlideIn_0.4s_ease-out]"
                >
                  <span className={`font-mono-bureau text-[12px] tracking-wide ${light ? "text-[#4F5B70]" : "text-[#CDD6E8]"}`}>
                    {loadingMsg}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div role="alert" className={`mt-6 p-4 border text-sm ${light ? "border-red-700/40 bg-red-50 text-red-800" : "border-red-300/50 bg-[#3a1420] text-red-100"}`}>
          {error}
        </div>
      )}
    </div>
  );
}
