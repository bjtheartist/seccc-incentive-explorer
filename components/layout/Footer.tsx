"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "@/components/brand/BrandMark";
import { LakefrontSlider } from "@/components/brand/LakefrontSlider";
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

/** One full footer on one ground. The homepage stacks two of these. */
function FooterPanel({ era }: { era: "past" | "today" }) {
  const today = era === "today";
  const soft = today ? "text-[#C3CFE6]" : "text-[#4F5B70]";
  const line = today ? "border-white/20" : "border-[#0C1B33]/15";
  const linkClass = `transition-colors ${soft} ${today ? "hover:text-white" : "hover:text-[#2563EB]"}`;
  return (
    <div className={`h-full ${today ? "bg-[#0C1B33] text-white" : "bg-[#FAF9F6] text-[#0C1B33]"}`}>
      <div className="facade-footer-pic">
        {/* Decorative strips, already compressed; next/image adds nothing here. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={today ? "/facade/lakefront-today.webp" : "/facade/lakefront-1909.webp"}
          alt={today ? "" : "1909 plan drawing of the Chicago lakefront, in blue ink"}
          loading="lazy"
          decoding="async"
        />
      </div>
      <div className="mx-auto max-w-[1168px] pb-24 pl-6 pr-12 pt-7 md:pr-6">
        <div className="grid grid-cols-1 gap-7 md:grid-cols-[1.4fr_1fr_1fr] md:gap-12">
          <div>
            <div className="flex items-center gap-3 font-editorial text-xl">
              <BrandMark />
              Chicago Incentive Explorer
            </div>
            <p className={`mt-4 max-w-[42ch] text-[15px] leading-relaxed ${soft}`}>
              Helping Chicago businesses discover and access economic
              incentives — from TIF districts and Opportunity Zones to
              Enterprise Zones and beyond.
            </p>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-medium">Quick Links</h3>
            <ul className="text-[15px] leading-[2.1]">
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
            <ul className={`text-[15px] leading-[2.1] ${soft}`}>
              <li>
                <a href="tel:7737211999" className={linkClass}>
                  (773) 721-1999
                </a>
              </li>
              <li>Southeast Chicago Chamber of Commerce</li>
            </ul>
          </div>
        </div>
        <div className={`mt-9 grid gap-1.5 border-t pt-6 text-[13px] ${line} ${soft}`}>
          <p className={`text-[15px] ${today ? "text-white" : "text-[#0C1B33]"}`}>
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
    </div>
  );
}

export function Footer() {
  const pathname = usePathname();
  return (
    <footer className="border-t border-[#0C1B33]/15">
      {pathname === "/" ? (
        <LakefrontSlider past={<FooterPanel era="past" />} today={<FooterPanel era="today" />} />
      ) : (
        <FooterPanel era="past" />
      )}
    </footer>
  );
}
