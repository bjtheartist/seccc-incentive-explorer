"use client";

import { useEffect, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { DomeDrawing } from "@/components/brand/DomeDrawing";
import { AddressSearch } from "@/components/lookup/AddressSearch";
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

      <section className="relative mx-auto max-w-[1168px] px-5 sm:px-6">
        <p className="font-mono-bureau text-[12px] uppercase tracking-[0.09em] text-[#2563EB]">
          Free funding lookup for Chicago businesses
        </p>
        <h1 className="mx-auto mb-[22px] mt-[18px] max-w-[820px] text-balance font-editorial text-[clamp(42px,6.2vw,78px)] font-normal leading-[1.02]">
          What could{" "}
          <span className="whitespace-nowrap text-[#2563EB]">your address</span>{" "}
          unlock?
        </h1>
        <p className="mx-auto mb-[34px] max-w-[590px] text-[17px] leading-relaxed text-[#4F5B70]">
          Generate a free location snapshot with incentive zones, TIF and NOF
          context, site signals, and nearby support organizations tied to one
          Chicago address.
        </p>

        <AddressSearch source={source} campaign={campaign} tone="light" />

        <div className="mx-auto mt-[60px] grid max-w-[900px] border-t border-[#0C1B33] text-left sm:grid-cols-3">
          {[
            {
              label: "Address first",
              copy: "Start with a real location, not a questionnaire.",
            },
            {
              label: "Public data",
              copy: "See mapped public incentive and site context in one place.",
            },
            {
              label: "Local support",
              copy: "Find organizations that can help interpret next steps.",
            },
          ].map((item, i) => (
            <div
              key={item.label}
              className={`py-[18px] sm:pr-[26px] ${i > 0 ? "border-t border-[#0C1B33]/15 sm:border-l sm:border-t-0 sm:pl-[26px]" : ""}`}
            >
              <h2 className="mb-1.5 font-editorial text-[22px] leading-tight">{item.label}</h2>
              <p className="text-[15px] leading-relaxed text-[#4F5B70]">{item.copy}</p>
            </div>
          ))}
        </div>

        <div className="mt-11 flex flex-wrap justify-center gap-8 font-medium">
          <Link href="/map" className="border-b border-[#2563EB] transition-colors hover:text-[#2563EB]">
            Explore Map
          </Link>
          <Link href="/programs" className="border-b border-[#2563EB] transition-colors hover:text-[#2563EB]">
            Browse Programs
          </Link>
        </div>
      </section>

      <div className="relative mt-10">
        <DomeDrawing tone="paper" />
      </div>
    </main>
  );
}
