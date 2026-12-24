import Link from "next/link";
import { AddressSearch } from "@/components/lookup/AddressSearch";

const BASICS = [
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
];

/**
 * The opening shared by the homepage and /start, so the two pages always say
 * and look the same. The `data-tour` and `id` anchors are where the site tour
 * and "Use my address" land.
 */
export function AddressOpening({
  source,
  campaign = null,
}: {
  source: string;
  campaign?: string | null;
}) {
  return (
    <section className="relative mx-auto max-w-[1168px] px-5 text-center text-[#0C1B33] sm:px-6">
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

      <div id="address-search" data-tour="address-search">
        <AddressSearch source={source} campaign={campaign} tone="light" />
      </div>

      <div
        data-tour="snapshot-basics"
        className="mx-auto mt-[60px] grid max-w-[900px] border-t border-[#0C1B33] text-left sm:grid-cols-3"
      >
        {BASICS.map((item, i) => (
          <div
            key={item.label}
            className={`py-[18px] sm:pr-[26px] ${i > 0 ? "border-t border-[#0C1B33]/15 sm:border-l sm:border-t-0 sm:pl-[26px]" : ""}`}
          >
            <h2 className="mb-1.5 font-editorial text-[22px] leading-tight">{item.label}</h2>
            <p className="text-[15px] leading-relaxed text-[#4F5B70]">{item.copy}</p>
          </div>
        ))}
      </div>

      <div data-tour="project-paths" className="mx-auto mt-11 flex w-fit flex-wrap justify-center gap-8 font-medium">
        <Link href="/map" className="border-b border-[#2563EB] transition-colors hover:text-[#2563EB]">
          Explore Map
        </Link>
        <Link href="/programs" className="border-b border-[#2563EB] transition-colors hover:text-[#2563EB]">
          Browse Programs
        </Link>
      </div>
    </section>
  );
}
