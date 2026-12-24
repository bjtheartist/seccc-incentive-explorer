import MapShell from "@/components/map/MapShell";
import IncentiveGlance from "@/components/map/IncentiveGlance";
import { MapSpotlight } from "@/components/onboarding/MapSpotlight";
import { version as mapboxVersion } from "mapbox-gl/package.json";

export default function MapPage() {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  return (
    <div className="min-h-screen">
      <link rel="preconnect" href="https://api.mapbox.com" crossOrigin="anonymous" />
      {/* Match the SDK request so the browser fetches the style while the map
          bundle and graphics context initialize, without a second download. */}
      {token && <link rel="preload" as="fetch" crossOrigin="anonymous"
        href={`https://api.mapbox.com/styles/v1/mapbox/light-v11?sdk=js-${mapboxVersion}&access_token=${encodeURIComponent(token)}`} />}
      {/* Page header. Hidden on mobile so the map lands full-screen directly
          under the nav (controls stay pinned during use). On desktop the
          address search docks here once the map is ready; its results drop
          over the map, so this sits above the map's own buttons (z-40). */}
      <div className="relative z-[45] hidden bg-[#0C1B33] text-white md:block">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-10 gap-y-4 px-6 py-[22px]">
          <div>
            <h1 className="font-editorial text-[32px] leading-tight">
              Chicago Site Incentive Map
            </h1>
            <p className="mt-1 max-w-[66ch] text-sm text-[#CDD6E8]">
              Search any address to find location-linked incentive programs, then explore zones, assets, permits, and neighborhood data across Chicago.
            </p>
          </div>
          <div id="map-search-slot" className="h-12 min-w-[300px] max-w-[460px] flex-[1_1_340px]" />
        </div>
      </div>

      <div className="bg-[#FAF9F6] pb-6 md:pb-16">
        <div className="overflow-hidden border-b border-[#0C1B33]/15">
          <MapShell />
        </div>

        {/* The tour's only entry point is the "Show me around" pill in the map
            header (components/map/MapView.tsx). The old "How to use this map"
            link that used to sit here is gone: three entry points for one tour
            on one page taught nobody where to look. The footer's Site Tour
            (the SITEWIDE tour) and the concierge bubble are different surfaces
            and stay. */}
        <div className="mx-auto max-w-[1168px] px-3 pt-6 md:px-6 md:pt-10">
        <IncentiveGlance />

        <div className="mt-10 grid border-t border-[#0C1B33] md:grid-cols-3">
          {[
            {
              num: "01",
              title: "Toggle Layers",
              desc: "Use the legend to show or hide incentive zones, transit stops, schools, parks, and other community assets.",
            },
            {
              num: "02",
              title: "Click & Right-Click",
              desc: "Click any zone or point of interest for details. Right-click anywhere for the Chicago zoning classification.",
            },
            {
              num: "03",
              title: "Zone Overlaps",
              desc: "Overlapping zones are a starting point for program-by-program review; overlap alone does not confirm eligibility or stackability.",
            },
          ].map((item, i) => (
            <div
              key={i}
              className={`py-[18px] md:pr-[26px] ${i > 0 ? "border-t border-[#0C1B33]/15 md:border-l md:border-t-0 md:pl-[26px]" : ""}`}
            >
              <div className="mb-2 font-mono-bureau text-[12px] tracking-[0.09em] text-[#2563EB]">
                {item.num}
              </div>
              <h2 className="mb-1.5 font-editorial text-[22px] leading-tight text-[#0C1B33]">{item.title}</h2>
              <p className="text-[15px] leading-relaxed text-[#4F5B70]">{item.desc}</p>
            </div>
          ))}
        </div>
        </div>
      </div>

      <MapSpotlight />
    </div>
  );
}
