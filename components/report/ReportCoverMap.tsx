"use client";

import { useState } from "react";
import type { GeneratedReport } from "@/lib/report-engine";

/** Still street map for the report cover. Renders nothing without a location or token. */
export function ReportCoverMap({ report }: { report: GeneratedReport }) {
  const [failed, setFailed] = useState(false);
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const lat = report.metadata?.lat;
  const lon = report.metadata?.lon;
  if (failed || !token || lat == null || lon == null) return null;
  return (
    <div className="relative min-h-[240px] print:hidden">
      {/* Already sized for this slot; next/image would proxy the token URL. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`https://api.mapbox.com/styles/v1/mapbox/light-v11/static/pin-l+2563eb(${lon},${lat})/${lon},${lat},14.5/520x400@2x?attribution=false&access_token=${token}`}
        alt={`Street map with a pin at ${report.metadata?.address || "the selected location"}`}
        onError={() => setFailed(true)}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <span className="absolute bottom-1 right-1 bg-white/85 px-1.5 text-[12px] text-[#0C1B33]">
        <a href="https://www.mapbox.com/about/maps/" target="_blank" rel="noopener noreferrer">© Mapbox</a>{" "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>
      </span>
    </div>
  );
}
