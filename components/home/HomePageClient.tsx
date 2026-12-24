"use client";

import { AddressSearch } from "@/components/lookup/AddressSearch";
import { DomeDrawing } from "@/components/brand/DomeDrawing";
import { HowItWorksVideo } from "@/components/home/HowItWorksVideo";
import { trackEvent } from "@/lib/analytics-events";
import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useRef } from "react";
import {
  ArrowRight,
} from "lucide-react";

/* ── Props (computed server-side from real data) ─────────────── */

interface LinkItem {
  name: string;
  slug: string;
}

interface AnswerLink {
  question: string;
  slug: string;
}

interface HomePageClientProps {
  stats: {
    programs: number;
    neighborhoods: number;
    zoneLayers: number;
    answers: number;
  };
  featuredPrograms: LinkItem[];
  featuredNeighborhoods: LinkItem[];
  featuredAnswers: AnswerLink[];
  tickerNames: string[];
}

/* ── Demo addresses (BJT-109 experiment: sample lookups for the
      visitor who doesn't have an address ready). Coordinates are
      fixed so the demo never depends on live geocoding. ────────── */

const DEMO_ADDRESSES = [
  {
    label: "South Chicago storefront",
    address: "8701 S Bennett Ave, Chicago, IL",
    lat: 41.73683,
    lon: -87.57776,
  },
  {
    label: "Englewood corridor",
    address: "6300 S Halsted St, Chicago, IL",
    lat: 41.77946,
    lon: -87.6445,
  },
  {
    label: "Downtown office",
    address: "203 N LaSalle St, Chicago, IL",
    lat: 41.88592,
    lon: -87.63295,
  },
] as const;

function DemoAddressChips() {
  const router = useRouter();

  const runDemo = (demo: (typeof DEMO_ADDRESSES)[number]) => {
    trackEvent("demo_address_clicked", {
      address: demo.address,
      lat: demo.lat,
      lon: demo.lon,
      source: "homepage_demo",
      metadata: { label: demo.label },
    });
    const params = new URLSearchParams({
      instant: "true",
      lat: demo.lat.toFixed(5),
      lon: demo.lon.toFixed(5),
      addr: demo.address,
      src: "demo-homepage",
    });
    router.push(`/report?${params.toString()}`);
  };

  return (
    <div data-tour="sample-addresses" className="mt-6 flex flex-wrap items-center justify-center gap-x-[18px] gap-y-1 text-sm text-[#A9B7D1]">
      <span>No address handy? Try</span>
      {DEMO_ADDRESSES.map((demo) => (
        <button
          key={demo.label}
          type="button"
          onClick={() => runDemo(demo)}
          className="border-b border-[#8FB2F5]/45 py-1 text-[#E3EAF8] transition-colors hover:border-white hover:text-white"
        >
          {demo.label}
        </button>
      ))}
    </div>
  );
}

/* ── Hero intent cards (WP1) ─────────────────────────────────────
      The two ways in, sitting directly under the address bar: type an
      address, or hunt for space. Copy is client-approved verbatim. On
      mobile they stack beneath the search bar, which stays above the fold
      on its own. ─────────────────────────────────── */

const INTENT_CARD_CLASS =
  "group flex h-full flex-col items-start gap-1 px-5 py-[18px] text-left transition-colors hover:bg-[#2563EB]/35";

function IntentCardFace({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <>
      <span className="flex w-full items-center justify-between gap-3 font-medium text-white">
        {title}
        <ArrowRight
          className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </span>
      <span className="text-sm text-[#B6C3DB]">{subtitle}</span>
    </>
  );
}

function HeroIntentCards({ onCheckAddress }: { onCheckAddress: () => void }) {
  return (
    <div
      data-tour="project-paths"
      className="mx-auto mt-8 grid w-full max-w-[680px] divide-y divide-white/20 border border-white/20 bg-[#0C1B33]/70 sm:grid-cols-2 sm:divide-x sm:divide-y-0"
    >
      <button type="button" onClick={onCheckAddress} className={INTENT_CARD_CLASS}>
        <IntentCardFace
          title="Check an Address"
          subtitle="Instant zone results for any Chicago address"
        />
      </button>
      <Link href="/vacancy" className={INTENT_CARD_CLASS}>
        <IntentCardFace
          title="Find Commercial Space"
          subtitle="Vacant sites, zoning fit, and the incentive map"
        />
      </Link>
    </div>
  );
}

/* ── Section header (bureau index style) ─────────────────────── */

const EYEBROW = "font-mono-bureau text-[12px] tracking-[0.09em] uppercase";

function SectionMark({ n, label, dark = false }: { n: string; label: string; dark?: boolean }) {
  return (
    <div className={`flex items-center gap-4 ${EYEBROW} ${dark ? "text-[#C3CFE6]" : "text-[#4F5B70]"}`}>
      <span>{n}</span>
      <span aria-hidden="true" className={`h-0.5 w-10 ${dark ? "bg-white" : "bg-[#2563EB]"}`} />
      <span>{label}</span>
    </div>
  );
}

/* ── Page ────────────────────────────────────────────────────── */

export function HomePageClient({
  stats,
  featuredPrograms,
  featuredNeighborhoods,
  featuredAnswers,
  tickerNames,
}: HomePageClientProps) {
  const heroSearchRef = useRef<HTMLDivElement>(null);

  /** "Check an Address" doesn't navigate — it hands the visitor the input. */
  const focusHeroSearch = useCallback(() => {
    const container = heroSearchRef.current;
    if (!container) return;
    container.scrollIntoView({ behavior: "smooth", block: "center" });
    container.querySelector("input")?.focus({ preventScroll: true });
  }, []);

  return (
    <div>
      {/* ═══ 01 · HERO — the address is the product ═══ */}
      <section className="relative overflow-hidden bg-[#0C1B33] px-4 pb-12 pt-9 text-center text-white sm:px-6 sm:pt-[clamp(56px,8vh,92px)]">
        <div className="facade-hero-map" aria-hidden="true">
          <div className="facade-hero-spot" />
        </div>

        <div className="relative z-10 mx-auto w-full max-w-[800px]">
          <p className="font-mono-bureau text-[13px] tracking-[0.03em] text-[#C3CFE6]">
            <span aria-hidden="true" className="mr-2.5 inline-block h-[7px] w-[7px] rounded-full bg-emerald-400" />
            {stats.programs} programs · {stats.neighborhoods} community areas · free
          </p>

          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="mb-5 mt-4 font-editorial text-[clamp(38px,6.3vw,80px)] font-normal leading-[1.02] text-balance sm:mt-[22px]"
          >
            Find Chicago Incentives
            <br />
            <span className="text-[#7DA5FA]">by Address</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.5 }}
            className="mx-auto mb-6 max-w-[580px] text-[15px] leading-relaxed text-[#CDD6E8] sm:mb-[30px] sm:text-base"
          >
            Enter a Chicago address to generate a free location snapshot from
            public data — TIF, NOF, and SBIF context, vacancy signals, and
            nearby local support organizations.
          </motion.p>

          <motion.div
            ref={heroSearchRef}
            id="address-search"
            data-tour="address-search"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.7 }}
          >
            <AddressSearch source="homepage" />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.85 }}
          >
            <HeroIntentCards onCheckAddress={focusHeroSearch} />
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 1.0 }}
          >
            <DemoAddressChips />
          </motion.div>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 1.2 }}
            className="mt-6 font-mono-bureau text-[12px] uppercase tracking-[0.06em] text-[#93A3C1]"
          >
            Public federal · state · county · city data — no login, no fee
          </motion.p>
        </div>
      </section>

      {/* ═══ TICKER — every program, one strip ═══ */}
      <Link
        href="/programs"
        aria-label={`Browse all ${stats.programs} incentive programs`}
        className="group block bg-[#0C1B33] border-y border-white/10 overflow-hidden"
      >
        <div className="relative flex items-center">
          <span className="shrink-0 z-10 bg-[#2563EB] text-white font-mono-bureau text-[12px] tracking-[0.09em] uppercase px-5 py-3">
            {stats.programs} programs
          </span>
          <div className="ticker-mask relative flex-1 overflow-hidden">
            <div className="ticker-track flex whitespace-nowrap group-hover:[animation-play-state:paused]">
              {[0, 1].map((copy) => (
                <span
                  key={copy}
                  aria-hidden={copy === 1}
                  className="font-mono-bureau text-[12px] tracking-[0.09em] uppercase text-[#B6C3DB] py-3"
                >
                  {tickerNames.map((name) => (
                    <span key={name} className="mx-4">
                      {name} <span className="text-[#2563EB]/70">·</span>
                    </span>
                  ))}
                </span>
              ))}
            </div>
          </div>
          <span className="shrink-0 z-10 hidden sm:flex items-center gap-1 font-mono-bureau text-[12px] tracking-[0.09em] uppercase text-[#B6C3DB] group-hover:text-white px-5 py-3 transition-colors">
            All <ArrowRight className="w-3 h-3" />
          </span>
        </div>
      </Link>

      {/* ═══ THE MAP — the product, shown ═══ */}
      <section className="py-[clamp(72px,9vw,120px)] px-6 bg-white">
        <div className="mx-auto max-w-[1120px]">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
            className="text-center mb-10 md:mb-12"
          >
            <span className={`${EYEBROW} text-[#2563EB]`}>
              — The Map
            </span>
            <h2 className="font-editorial text-[clamp(31px,3.6vw,46px)] text-balance text-[#0C1B33] mt-3 mb-4 leading-tight">
              Tap any neighborhood.
              <br />
              See every incentive that applies.
            </h2>
            <p className="text-base text-[#4F5B70] max-w-xl mx-auto leading-relaxed">
              Every TIF, Opportunity Zone, Enterprise Zone, and program layer
              in Chicago — drawn on one live map, free to explore.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.1 }}
          >
            <Link
              href="/map"
              onClick={() =>
                trackEvent("map_preview_clicked", {
                  source: "homepage_map_preview",
                })
              }
              className="group relative block overflow-hidden border border-[#0C1B33]/10 shadow-[0_40px_80px_-40px_rgba(12,27,51,0.45)]"
            >
              <Image
                src="/home/map-preview.webp"
                alt="Live map of Chicago incentive zones — TIF districts, Opportunity Zones, and program boundaries"
                width={1600}
                height={900}
                className="w-full h-[clamp(260px,42vw,540px)] object-cover transition-transform duration-1000 group-hover:scale-[1.025] motion-reduce:transform-none"
                priority={false}
              />
              <span className="absolute bottom-4 left-4 sm:bottom-6 sm:left-6 inline-flex min-h-[46px] items-center gap-2 px-5 bg-[#2563EB] text-white font-mono-bureau text-[12px] tracking-[0.09em] uppercase group-hover:bg-[#1d4ed8] transition-colors">
                Explore the map <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          </motion.div>
        </div>
      </section>

      {/* ═══ 02 · SPECIMEN — what one address returns ═══ */}
      <section className="py-[clamp(72px,9vw,120px)] px-6 bg-[#FAF9F6] bureau-grid">
        <div className="mx-auto max-w-[1120px]">
          <div className="mb-10"><SectionMark n="01" label="What One Address Returns" /></div>
          <div className="grid md:grid-cols-2 gap-12 md:gap-16 items-center">
            <div>
              <h2 className="font-editorial text-[clamp(31px,3.6vw,46px)] text-balance text-[#0C1B33] mb-6 leading-tight">
                One address.
                <br />
                <span className="text-[#6B7588]">The full picture.</span>
              </h2>
              <p className="text-base text-[#4F5B70] leading-relaxed mb-8 max-w-md">
                Four levels of government run dozens of overlapping incentive
                zones and programs. The Explorer reads them all at once — then
                hands you a report you can take to a lender, a chamber, or an
                alderman&apos;s office.
              </p>
              <ol>
                {[
                  ["01", "Start with an address", "or a corridor you're considering"],
                  ["02", "See what may apply", "zones + programs, plain English"],
                  ["03", "Generate the report", "print it, email it, share the link"],
                  ["04", "Take the next step", "with a local support organization"],
                ].map(([n, title, sub]) => (
                  <li key={n} className="flex items-baseline gap-4 border-t border-[#0C1B33]/15 py-3.5">
                    <span className="font-mono-bureau text-[12px] tracking-[0.09em] text-[#2563EB] shrink-0">
                      {n}
                    </span>
                    <div>
                      <span className="block font-medium text-[#0C1B33]">
                        {title}
                      </span>
                      <span className="text-sm text-[#4F5B70]">
                        {sub}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {/* The specimen dossier */}
            <motion.div
              initial={{ opacity: 0, y: 24, rotate: 0.8 }}
              whileInView={{ opacity: 1, y: 0, rotate: 0.8 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8 }}
              data-tour="report-preview"
              className="relative bg-white border border-[#0C1B33]/15 shadow-[0_40px_80px_-40px_rgba(12,27,51,0.5)] p-6 md:p-8"
            >
              <span className="absolute -top-3 right-6 bg-[#2563EB] text-white font-mono-bureau text-[12px] tracking-[0.09em] uppercase px-3 py-1">
                Sample Snapshot
              </span>
              <div className="font-mono-bureau text-[12px] tracking-[0.09em] uppercase text-[#4F5B70] mb-1">
                Location Snapshot
              </div>
              <div className="font-editorial text-2xl text-[#0C1B33] italic mb-5">
                8701 S Bennett Ave, Chicago
              </div>
              <div className="grid grid-cols-2 gap-px bg-[#0C1B33]/10 border border-[#0C1B33]/10 mb-5">
                {[
                  ["Zones matched", "7"],
                  ["Programs relevant", "12"],
                  ["Vacant parcels nearby", "14"],
                  ["Confidence", "High"],
                ].map(([label, value], i) => (
                  <div
                    key={label}
                    className={`p-4 ${i === 3 ? "bg-[#0C1B33] text-white" : "bg-white"}`}
                  >
                    <div
                      className={`font-editorial text-[32px] leading-tight ${i === 3 ? "text-white" : "text-[#0C1B33]"}`}
                    >
                      {value}
                    </div>
                    <div
                      className={`text-[13px] mt-1 ${i === 3 ? "text-[#C3CFE6]" : "text-[#6B7588]"}`}
                    >
                      {label}
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5 mb-5">
                {["TIF District", "Opportunity Zone", "Enterprise Zone", "NMTC", "SSA"].map(
                  (z) => (
                    <span
                      key={z}
                      className="text-[13px] px-2 py-1 border border-[#0C1B33]/15 text-[#4F5B70]"
                    >
                      {z}
                    </span>
                  ),
                )}
              </div>
              <p className="text-[13px] text-[#4F5B70] leading-relaxed">
                Illustrative sample · verify with the administering agency
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ═══ VIDEO ═══ */}
      <section className="py-[clamp(72px,9vw,120px)] px-6 bg-white">
        <div className="mx-auto max-w-[1120px] text-center">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
          >
            <span className={`${EYEBROW} text-[#2563EB]`}>
              See How It Works
            </span>
            <h2 className="font-editorial text-[clamp(31px,3.6vw,46px)] text-balance text-[#0C1B33] mt-3 mb-10">
              From Search to Report in Seconds
            </h2>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.15 }}
          >
            <HowItWorksVideo />
          </motion.div>
        </div>
      </section>

      {/* ═══ 03 · NUMBERS — the coverage ledger (navy band) ═══ */}
      <section className="overflow-hidden bg-[#0C1B33] pb-[72px] pt-[clamp(56px,7vw,88px)] text-white">
        <div className="mx-auto max-w-[1120px] px-6">
          <SectionMark n="02" label="Coverage" dark />
        </div>
        <div className="pt-2">
          <DomeDrawing tone="navy" />
        </div>
        <div className="mx-auto max-w-[1120px] px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-[#42537a] border border-[#8796b8]">
            {[
              [String(stats.programs), "Incentive programs", "/programs"],
              [String(stats.neighborhoods), "Community areas", "/map"],
              [String(stats.zoneLayers), "Zone layers mapped", "/map"],
              [String(stats.answers), "Questions answered", "/answers/" + featuredAnswers[0]?.slug],
            ].map(([value, label, href]) => (
              <Link
                key={label}
                href={href}
                className="group bg-[#0C1B33] p-6 md:px-[30px] md:py-7 hover:bg-[#142a50] transition-colors"
              >
                <div className="font-editorial text-[clamp(44px,5vw,64px)] leading-none">
                  {value}
                </div>
                <div className="mt-3 text-sm text-[#C3CFE6]">
                  {label}
                </div>
              </Link>
            ))}
          </div>
          <p className={`${EYEBROW} mt-7 text-center text-[#DCE6FB]`}>
            Four levels of government · one front door
          </p>
          <p className="mt-2 text-center text-[13px] text-[#93A3C1]">
            Civic center proposed in the 1909 Plan of Chicago, never built
          </p>
        </div>
      </section>

      {/* ═══ 04 · BROWSE — the index (SEO hub) ═══ */}
      <section className="py-[clamp(72px,9vw,120px)] px-6 bg-[#EFF3FB]">
        <div className="mx-auto max-w-[1120px]">
          <div className="mb-10"><SectionMark n="03" label="Browse the Index" /></div>
          <div className="grid md:grid-cols-2 gap-10 md:gap-14">
            <div>
              <h3 className="font-editorial text-2xl text-[#0C1B33] mb-5">
                By program
              </h3>
              <div className="flex flex-wrap gap-2">
                {featuredPrograms.map((p) => (
                  <Link
                    key={p.slug}
                    href={`/programs/${p.slug}`}
                    className="inline-flex items-center px-3.5 py-2 bg-white border border-[#0C1B33]/12 text-sm text-[#0C1B33] hover:border-[#2563EB] hover:text-[#2563EB] active:translate-y-px transition-all"
                  >
                    {p.name}
                  </Link>
                ))}
                <Link
                  href="/programs"
                  className="inline-flex items-center gap-1 px-3.5 py-2 bg-[#0C1B33] text-white text-sm hover:bg-[#2563EB] transition-colors"
                >
                  All {stats.programs} <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
            <div>
              <h3 className="font-editorial text-2xl text-[#0C1B33] mb-5">
                By neighborhood
              </h3>
              <div className="flex flex-wrap gap-2">
                {featuredNeighborhoods.map((n) => (
                  <Link
                    key={n.slug}
                    href={`/neighborhoods/${n.slug}/incentives`}
                    className="inline-flex items-center px-3.5 py-2 bg-white border border-[#0C1B33]/12 text-sm text-[#0C1B33] hover:border-[#2563EB] hover:text-[#2563EB] active:translate-y-px transition-all"
                  >
                    {n.name}
                  </Link>
                ))}
                <Link
                  href="/map"
                  className="inline-flex items-center gap-1 px-3.5 py-2 bg-[#0C1B33] text-white text-sm hover:bg-[#2563EB] transition-colors"
                >
                  All {stats.neighborhoods} <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-12 pt-8 border-t border-[#0C1B33]/10">
            <h3 className="font-mono-bureau text-[12px] tracking-[0.09em] uppercase text-[#4F5B70] mb-4">
              Common questions
            </h3>
            <div className="grid sm:grid-cols-2 gap-3">
              {featuredAnswers.map((a) => (
                <Link
                  key={a.slug}
                  href={`/answers/${a.slug}`}
                  className="group flex items-center justify-between gap-3 bg-white border border-[#0C1B33]/10 px-4 py-3 hover:border-[#2563EB]/50 transition-colors"
                >
                  <span className="font-editorial italic text-lg text-[#0C1B33]">
                    {a.question}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[#4F5B70] group-hover:text-[#2563EB] group-hover:translate-x-0.5 transition-all" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ═══ 05 · MISSION — the human layer ═══ */}
      <section className="py-[clamp(72px,9vw,120px)] px-6 bg-[#FAF9F6]">
        <div className="mx-auto max-w-[820px] text-center">
          <div className="mb-10 flex justify-center"><SectionMark n="04" label="Then Meet Who Can Help" /></div>
          <blockquote className="font-editorial text-[clamp(29px,3.6vw,44px)] leading-tight text-[#0C1B33] mb-6">
            The data is the door.
            <br />
            <span className="text-[#6B7588] italic">
              Local partners are the path through it.
            </span>
          </blockquote>
          <p className="text-base text-[#4F5B70] leading-relaxed max-w-xl mx-auto mb-8">
            Every snapshot lists the chambers, business support organizations,
            and development corporations already working where you are — with
            real phone numbers and real people. Nobody should have to carry
            the whole ecosystem in their head.
          </p>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-[#4F5B70]">
            <span>Chambers of commerce</span>
            <span>SBDCs &amp; BSOs</span>
            <span>Development corporations</span>
            <span>CDFIs &amp; lenders</span>
          </div>
        </div>
      </section>

      {/* ═══ 06 · FINAL CTA — repeat the ask ═══ */}
      <section className="relative py-20 md:py-28 px-6 bg-[#0C1B33] overflow-hidden">
        <div className="relative z-10 mx-auto max-w-[760px] text-center">
          <div className="flex items-center justify-center gap-3 mb-7">
            <div className="accent-bar-light" />
            <span className="font-mono-bureau text-[12px] tracking-[0.09em] uppercase text-[#C3CFE6]">
              Start Here
            </span>
            <div className="accent-bar-light" />
          </div>
          <h2 className="font-editorial text-[clamp(34px,4.8vw,58px)] text-balance text-white leading-[1.08] mb-4">
            See which incentive boundaries{" "}
            <span className="text-[#7DA5FA]">contain your address.</span>
          </h2>
          <p className="text-[#CDD6E8] mb-8">
            One free snapshot. No login. Sixty seconds.
          </p>
          <AddressSearch source="homepage_repeat" />
          <p className="mt-7 text-[13px] text-[#93A3C1]">
            chicagoincentiveexplorer.com · built from public data
          </p>
        </div>
      </section>
    </div>
  );
}
