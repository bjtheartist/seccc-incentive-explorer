"use client";

import { AddressSearch } from "@/components/lookup/AddressSearch";
import { DomeDrawing } from "@/components/brand/DomeDrawing";
import { AddressOpening } from "@/components/start/AddressOpening";
import { HowItWorksVideo } from "@/components/home/HowItWorksVideo";
import { trackEvent } from "@/lib/analytics-events";
import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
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

/* ── Section header (bureau index style) ─────────────────────── */

const EYEBROW = "font-mono-bureau text-[12px] tracking-[0.09em] uppercase";

function SectionMark({ n, label }: { n: string; label: string }) {
  return (
    <div className={`flex items-center gap-4 ${EYEBROW} text-[#4F5B70]`}>
      <span>{n}</span>
      <span aria-hidden="true" className="h-0.5 w-10 bg-[#2563EB]" />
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
  return (
    <div>
      {/* ═══ OPENING — the same one /start uses ═══ */}
      <div className="relative overflow-hidden bg-[#FAF9F6] pb-[clamp(56px,7vw,88px)] pt-[clamp(48px,9vh,104px)]">
        <div className="facade-streets facade-streets-full" aria-hidden="true" />
        <AddressOpening source="homepage" />
      </div>

      {/* ═══ TICKER — every program, one strip ═══ */}
      <Link
        href="/programs"
        aria-label={`Browse all ${stats.programs} incentive programs`}
        className="group block bg-white border-y border-[#0C1B33]/10 overflow-hidden"
      >
        <div className="relative flex items-center">
          <span className="shrink-0 z-10 bg-[#2563EB] text-white font-mono-bureau text-[12px] tracking-[0.09em] uppercase px-5 py-3">
            Programs
          </span>
          <div className="ticker-mask relative flex-1 overflow-hidden">
            <div className="ticker-track flex whitespace-nowrap group-hover:[animation-play-state:paused]">
              {[0, 1].map((copy) => (
                <span
                  key={copy}
                  aria-hidden={copy === 1}
                  className="font-mono-bureau text-[12px] tracking-[0.09em] uppercase text-[#4F5B70] py-3"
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
          <span className="shrink-0 z-10 hidden sm:flex items-center gap-1 font-mono-bureau text-[12px] tracking-[0.09em] uppercase text-[#4F5B70] group-hover:text-[#2563EB] px-5 py-3 transition-colors">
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

      {/* ═══ VIDEO ═══ */}
      <section className="py-[clamp(72px,9vw,120px)] px-6 bg-[#FAF9F6]">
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

      {/* ═══ 01 · COVERAGE — what the numbers count ═══ */}
      <section className="py-[clamp(72px,9vw,120px)] px-6 bg-white">
        <div className="mx-auto max-w-[1120px]">
          <div className="mb-10"><SectionMark n="01" label="Coverage" /></div>
          <h2 className="font-editorial text-[clamp(31px,3.6vw,46px)] text-balance leading-tight text-[#0C1B33]">
            What you can look up here
          </h2>
          <p className="mb-10 mt-4 max-w-[620px] text-base leading-relaxed text-[#4F5B70]">
            Business incentives in Chicago come from the city, county, state,
            and federal government, each with its own rules and maps. This site
            puts them in one place you can search.
          </p>
          <div className="grid border-t border-[#0C1B33] sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                value: stats.programs,
                label: "Incentive programs",
                copy: "Grants, loans, tax breaks, and other help, each explained on its own page.",
                href: "/programs",
              },
              {
                value: stats.neighborhoods,
                label: "Community areas",
                copy: "Every official Chicago community area, with a page on its incentives.",
                href: "/map",
              },
              {
                value: stats.zoneLayers,
                label: "Zone layers mapped",
                copy: "The boundaries that decide what may apply, such as TIF districts and Enterprise Zones.",
                href: "/map",
              },
              {
                value: stats.answers,
                label: "Questions answered",
                copy: "Plain answers to what owners ask, such as whether a business is in a TIF district.",
                href: `/answers/${featuredAnswers[0]?.slug}`,
              },
            ].map((item, i) => (
              <Link
                key={item.label}
                href={item.href}
                className={`group block border-b border-[#0C1B33]/15 py-6 sm:pr-6 lg:border-b-0 ${i % 2 ? "sm:border-l sm:pl-6" : ""} ${i > 0 ? "lg:border-l lg:pl-6" : ""}`}
              >
                <span className="block font-editorial text-[clamp(44px,5vw,64px)] leading-none text-[#2563EB]">
                  {item.value}
                </span>
                <span className="mt-3 block font-medium text-[#0C1B33] group-hover:text-[#2563EB]">
                  {item.label}
                </span>
                <span className="mt-1.5 block text-[15px] leading-relaxed text-[#4F5B70]">
                  {item.copy}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ 02 · BROWSE — the index (SEO hub) ═══ */}
      <section className="py-[clamp(72px,9vw,120px)] px-6 bg-[#EFF3FB]">
        <div className="mx-auto max-w-[1120px]">
          <div className="mb-10"><SectionMark n="02" label="Browse the Index" /></div>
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

      {/* ═══ 03 · MISSION — the human layer ═══ */}
      <section className="py-[clamp(72px,9vw,120px)] px-6 bg-white">
        <div className="mx-auto max-w-[820px] text-center">
          <div className="mb-10 flex justify-center"><SectionMark n="03" label="Then Meet Who Can Help" /></div>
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

      {/* ═══ FINAL ASK — closes on the dome ═══ */}
      <section className="relative overflow-hidden bg-[#FAF9F6] pt-20 md:pt-28">
        <div className="relative z-10 mx-auto max-w-[760px] px-6 text-center">
          <div className="flex items-center justify-center gap-3 mb-7">
            <div className="accent-bar" />
            <span className="font-mono-bureau text-[12px] tracking-[0.09em] uppercase text-[#4F5B70]">
              Start Here
            </span>
            <div className="accent-bar" />
          </div>
          <h2 className="font-editorial text-[clamp(34px,4.8vw,58px)] text-balance text-[#0C1B33] leading-[1.08] mb-4">
            See which incentive boundaries{" "}
            <span className="text-[#2563EB]">contain your address.</span>
          </h2>
          <p className="text-[#4F5B70] mb-8">
            One free snapshot. No login. Sixty seconds.
          </p>
          <AddressSearch source="homepage_repeat" tone="light" />
          <p className="mt-7 text-[13px] text-[#4F5B70]">
            chicagoincentiveexplorer.com · built from public data
          </p>
        </div>
        <div className="mt-10">
          <DomeDrawing />
        </div>
      </section>
    </div>
  );
}
