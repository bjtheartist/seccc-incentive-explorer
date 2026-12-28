"use client";

import { useEffect, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { DomeDrawing } from "@/components/brand/DomeDrawing";
import { AddressOpening } from "@/components/start/AddressOpening";
import { trackEvent } from "@/lib/analytics-events";

function cleanTrackingValue(value: string | null, fallback: string) {
  if (!value) return fallback;
  const cleaned = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return cleaned || fallback;
}

export function StartPageClient() {
  // QR/campaign attribution (EF5): parsed here for the page-view event, and
  // also threaded down into AddressSearch so it survives into the /report
  // redirect and the terminal snapshot/report event — previously this value
  // was captured only in start_page_viewed's metadata and dropped before it
  // ever reached a conversion event. Read via useSearchParams (not
  // window.location.search in an effect) so this is derived at render time
  // instead of a setState-in-effect.
  const searchParams = useSearchParams();
  const source = useMemo(
    () =>
      cleanTrackingValue(
        searchParams.get("source") || searchParams.get("utm_source"),
        "start_page",
      ),
    [searchParams],
  );
  const campaign = useMemo(
    () =>
      cleanTrackingValue(
        searchParams.get("campaign") || searchParams.get("utm_campaign") || searchParams.get("c"),
        "direct",
      ),
    [searchParams],
  );

  useEffect(() => {
    trackEvent("start_page_viewed", {
      source,
      metadata: {
        campaign,
      },
    });
  }, [source, campaign]);

  return (
    <main className="relative overflow-hidden bg-[#FAF9F6] pt-[clamp(48px,9vh,104px)] text-center text-[#0C1B33]">
      <div className="facade-streets" aria-hidden="true" />

      <AddressOpening source={source} campaign={campaign} />

      <div className="relative mt-10">
        <DomeDrawing />
      </div>
    </main>
  );
}
