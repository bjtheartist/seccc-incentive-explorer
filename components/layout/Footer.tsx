"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "@/components/brand/BrandMark";
import { SiteTourButton } from "@/components/onboarding/SiteTourButton";
import { AnalyticsChoicesButton } from "@/components/privacy/AnalyticsChoicesBanner";

const QUICK_LINKS = [
  { href: "/report", label: "Generate Report" },
  { href: "/programs", label: "Incentive Programs" },
  { href: "/map", label: "Map" },
  { href: "/locate", label: "Find Location by Sector" },
  { href: "/report?wv=2&rt=df", label: "Vacancy Report" },
  { href: "/faq", label: "FAQ" },
];

const linkClass = "transition-colors text-[#4F5B70] hover:text-[#2563EB]";

/** Pages close on a light lakefront strip, except those that already end on their own drawing. */
export function Footer() {
  const pathname = usePathname();
  // The homepage and /start end on the dome; the report ends on its sheet.
  const strip = pathname !== "/" && pathname !== "/start" && pathname !== "/report";
  return (
    <footer className="border-t border-[#0C1B33]/15 bg-[#FAF9F6] text-[#0C1B33]">
      {strip ? (
        <div className="facade-footer-pic">
          {/* Decorative strip, already compressed; next/image adds nothing here. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/facade/lakefront-1909.webp"
            alt="1909 plan drawing of the Chicago lakefront, in blue ink"
            loading="lazy"
            decoding="async"
          />
        </div>
      ) : null}
      <div className="mx-auto max-w-[1168px] px-6 pb-10 pt-8">
        <div className="grid grid-cols-1 gap-7 md:grid-cols-[1.4fr_1fr_1fr] md:gap-12">
          <div>
            <div className="flex items-center gap-3 font-editorial text-xl">
              <BrandMark />
              Chicago Incentive Explorer
            </div>
            <p className="mt-4 max-w-[42ch] text-[15px] leading-relaxed text-[#4F5B70]">
              Helping Chicago businesses discover and access economic
              incentives — from TIF districts and Opportunity Zones to
              Enterprise Zones and beyond.
            </p>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-medium">Quick Links</h3>
            <ul className="text-[15px] leading-[2]">
              {QUICK_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={linkClass}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-medium">Get in Touch</h3>
            <ul className="text-[15px] leading-[2] text-[#4F5B70]">
              <li>
                <a href="tel:7737211999" className={linkClass}>
                  (773) 721-1999
                </a>
              </li>
              <li>Southeast Chicago Chamber of Commerce</li>
            </ul>
          </div>
        </div>
        <div className="mt-7 grid gap-1.5 border-t pt-5 text-[13px] border-[#0C1B33]/15 text-[#4F5B70]">
          <p className="text-[15px] text-[#0C1B33]">
            Built by Billy Ndizeye, in collaboration with the Southeast Chicago Chamber of Commerce
          </p>
          <p>
            Chicago Incentive Explorer &middot; Data sourced from public city,
            county, state, and federal program references
          </p>
          <p>Program details change over time &middot; verify with administrators</p>
          <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
            <SiteTourButton className={linkClass} />
            <Link href="/privacy" className={linkClass}>
              Privacy
            </Link>
            <AnalyticsChoicesButton className={linkClass} />
            <Link href="/login?callbackUrl=/workspace" className={linkClass}>
              Partner &amp; Admin Sign In
            </Link>
            <span>Map &copy; OpenStreetMap contributors</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
