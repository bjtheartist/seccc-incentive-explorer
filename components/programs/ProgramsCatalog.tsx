"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  ExternalLink,
  AlertTriangle,
  ArrowRight,
  Printer,
} from "lucide-react";
import Link from "next/link";
import type { PublicProgramView } from "@/lib/program-public";
import { LEVEL_COLORS } from "@/lib/constants";
import type { ProgramLevel } from "@/lib/types";
import { INDUSTRIES, getIndustryById } from "@/lib/industries-data";
// review5 S1: imported from lib/program-slug.ts, NOT lib/programs-data.ts —
// that module also exports getProgramsSync(), which require()s the full
// internal catalog. This client component must never be reachable to that
// file at all, not merely avoid calling the function.
import { slugifyProgramName } from "@/lib/program-slug";
import { useLiveNow } from "@/components/programs/useLiveNow";
// review5 S1 (CRITICAL — the earlier "hard cutover" claim did not hold):
// this now imports the PUBLIC DTO envelope (public/data/programs-public.json,
// PR1's committed build artifact), never the internal catalog
// (data/programs-internal.json). Still a build-time static import, not a
// runtime fetch — the catalog must render in the initial HTML with no
// client data fetch (SEO/no-JS/no empty-flash — see
// app/programs/page.test.tsx's "without a client data fetch" test), but the
// BUNDLED CONTENT is now the sanitized DTO, not the full internal record.
// This is a real trade-off from the richer Program-shaped card this
// component rendered before: whoQualifies/benefits become
// screening.publishedCriteria/benefit.qualifier, and internal-only detail
// (requiredDocs, verificationSteps, applicationPortals, sunsetWarning,
// suspensionNote, boundaryDisclaimer, contact, howToApply) is no longer
// available at this layer — the expanded card links out to the full,
// server-rendered `/programs/[slug]` detail page for that instead, which
// already renders from data/programs-internal.json SERVER-SIDE only (see
// app/programs/[slug]/page.tsx) and never ships that data to the client
// bundle. See docs/eligibility-claims-acceptance.md's S1 resolution note.
import programsPublicData from "@/public/data/programs-public.json";

// The list is grouped by these, so a level missing here would hide its programs.
const LEVELS: readonly string[] = [
  "All",
  "Federal",
  "State",
  "County",
  "City",
  "Utility",
  "Nonprofit / CDFI",
];
const INITIAL_PROGRAMS = programsPublicData.programs as unknown as PublicProgramView[];

const OPEN_INTAKE_STATES = new Set(["open", "rolling"]);

/** DTO-only availability approximation (review5 S1): the full
 * `resolveAvailability`/`resolveConservativeProgramAvailability` machinery
 * needs raw `deadlines[]`/`expiresOn`/`status` fields that PublicProgramView
 * does not carry by design. A program whose published `nextWindow.expected`
 * date has passed is treated as no-longer-current for display purposes —
 * narrower than the full engine (it cannot detect every expiry shape the
 * internal catalog can), but sourced ENTIRELY from DTO fields, never from a
 * client-bundled internal record. */
function isPastPublishedWindow(program: PublicProgramView, now: Date): boolean {
  const expected = program.intake.nextWindow.expected;
  if (!expected) return false;
  const date = new Date(expected);
  if (Number.isNaN(date.getTime())) return false;
  return date.getTime() < now.getTime();
}

function programHref(program: PublicProgramView): string {
  return `/programs/${slugifyProgramName(program.name) || program.id}`;
}

function statusLabel(program: PublicProgramView): {
  text: string;
  tone: "open" | "pending" | "caution";
} {
  const status = program.intake.status;
  if (OPEN_INTAKE_STATES.has(status)) return { text: "Open", tone: "open" };
  switch (status) {
    case "closed":
      return { text: "Closed", tone: "caution" };
    case "lapsed":
      return { text: "Lapsed", tone: "caution" };
    case "pending":
      return { text: "Pending", tone: "pending" };
    default:
      return { text: "Status not established", tone: "pending" };
  }
}

function printCheatSheet() {
  document.body.classList.add("printing-cheat-sheet");
  window.print();
  // Some browsers don't fire afterprint; clean up on a short timer too.
  setTimeout(() => document.body.classList.remove("printing-cheat-sheet"), 500);
}

export default function ProgramsCatalog({
  initialNowIso,
}: {
  initialNowIso: string;
}) {
  return <ProgramsContent initialNowIso={initialNowIso} />;
}

function ProgramsContent({ initialNowIso }: { initialNowIso: string }) {
  const programs = INITIAL_PROGRAMS;
  const [filter, setFilter] = useState<string>("All");
  const [industryFilter, setIndustryFilter] = useState<string>("");
  const [showUnavailable, setShowUnavailable] = useState(false);
  const [search, setSearch] = useState("");
  const [openOnly, setOpenOnly] = useState(false);
  const now = useLiveNow(initialNowIso);
  const nowDate = useMemo(() => (now ? now : new Date(initialNowIso)), [now, initialNowIso]);

  // Availability gating: a program whose published window has passed is
  // hidden by default; still-open and closed/lapsed/pending-but-not-past-
  // window programs stay visible with a status badge (build-spec.md 2.2,
  // audit F4 — "available" means an open/rolling intake window).
  const unavailableCount = useMemo(
    () => programs.filter((p) => isPastPublishedWindow(p, nowDate)).length,
    [programs, nowDate],
  );

  const visiblePrograms = useMemo(
    () =>
      showUnavailable
        ? programs
        : programs.filter((p) => !isPastPublishedWindow(p, nowDate)),
    [programs, nowDate, showUnavailable],
  );

  const openIntakeCount = useMemo(
    () => visiblePrograms.filter((p) => OPEN_INTAKE_STATES.has(p.intake.status)).length,
    [visiblePrograms],
  );

  // review5 S1: the previous per-portal Submittable apply-button and its
  // link-health badge (fetched here from /data/link-health.json, keyed by
  // `${programId}:${applicationPortals[].url}`) are retired from this
  // card. applicationPortals is internal-only and not on PublicProgramView
  // by design, so this card can no longer render a Submittable button at
  // all. KNOWN GAP, not silently dropped: neither this card nor
  // app/programs/[slug]/page.tsx currently render a Submittable apply
  // button — verified by grep, not assumed. A user who needs the apply
  // flow still reaches it via the program's official source link
  // (program.links.url / links.sourceUrl), just not the one-click
  // Submittable shortcut. Rebuilding that flow server-side (so it can
  // safely read applicationPortals + link-health.json again) is a real,
  // scoped piece of follow-up work, deliberately left out of this pass —
  // it is not one of the S1-S10 findings this branch was asked to fix.

  const selectedIndustry = industryFilter
    ? getIndustryById(industryFilter)
    : null;

  // Every filter except level, so the level tabs can show honest counts.
  const needle = search.trim().toLowerCase();
  const matching = visiblePrograms.filter((p) => {
    const matchesIndustry =
      !selectedIndustry || selectedIndustry.topPrograms.includes(p.id);
    const matchesOpen = !openOnly || OPEN_INTAKE_STATES.has(p.intake.status);
    const matchesSearch =
      !needle ||
      [p.name, p.benefit.qualifier, p.benefit.summary, p.links.administeringAgency]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(needle);
    return matchesIndustry && matchesOpen && matchesSearch;
  });
  const filtered = matching.filter((p) => filter === "All" || p.level === filter);
  const industryCount = selectedIndustry
    ? visiblePrograms.filter((p) => selectedIndustry.topPrograms.includes(p.id)).length
    : 0;

  const clearFilters = () => {
    setSearch("");
    setOpenOnly(false);
    setIndustryFilter("");
    setFilter("All");
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6]">
      <Suspense fallback={null}>
        <IndustryQuerySync onIndustryChange={setIndustryFilter} />
      </Suspense>
      <div className="facade-band text-white">
        <div className="relative mx-auto max-w-[1168px] px-6 py-[clamp(44px,6vw,72px)]">
          <p className="font-mono-bureau text-[12px] uppercase tracking-[0.09em] text-[#C3CFE6]">
            Directory
          </p>
          <h1 className="mb-3.5 mt-3 font-editorial text-[clamp(40px,5.4vw,66px)] leading-[1.05]">
            Incentive Programs
          </h1>
          <p className="max-w-[600px] text-[#CDD6E8]">
            {selectedIndustry
              ? `${industryCount} programs relevant to ${selectedIndustry.name} businesses.`
              : `${visiblePrograms.length} sourced federal, state, county, and city incentive programs — ${openIntakeCount} with an intake window currently open or rolling.`}
          </p>
        </div>
      </div>

      <div className="border-b border-[#0C1B33] bg-[#FAF9F6] md:sticky md:top-[68px] md:z-20">
        <div className="mx-auto flex max-w-[1168px] flex-wrap items-center gap-x-[22px] gap-y-2.5 px-6 pt-3.5">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search programs"
            aria-label="Search programs"
            className="h-11 min-w-0 flex-[1_1_240px] border border-[#0C1B33]/25 bg-white px-3.5 text-base text-[#0C1B33] placeholder:text-[#677287]"
          />
          <select
            value={industryFilter}
            onChange={(e) => setIndustryFilter(e.target.value)}
            aria-label="Filter by industry"
            className="h-11 max-w-full border border-[#0C1B33]/25 bg-white px-2.5 text-[15px] text-[#0C1B33]"
          >
            <option value="">Filter by industry</option>
            {INDUSTRIES.map((ind) => (
              <option key={ind.id} value={ind.id}>
                {ind.name}
              </option>
            ))}
          </select>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[15px] text-[#0C1B33]">
            <input
              type="checkbox"
              checked={openOnly}
              onChange={(e) => setOpenOnly(e.target.checked)}
              className="h-[18px] w-[18px] accent-[#2563EB]"
            />
            Open now
          </label>
          <button
            type="button"
            onClick={printCheatSheet}
            className="inline-flex min-h-11 items-center border border-[#0C1B33]/30 bg-white px-4 text-[15px] text-[#0C1B33] transition-colors hover:border-[#2563EB] hover:text-[#2563EB]"
          >
            Print / Save as PDF
          </button>
          <div className="flex w-full gap-1 overflow-x-auto" role="group" aria-label="Filter by level">
            {LEVELS.map((level) => {
              const count =
                level === "All"
                  ? matching.length
                  : matching.filter((p) => p.level === level).length;
              const active = filter === level;
              return (
                <button
                  key={level}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(level)}
                  className={`mr-3 shrink-0 whitespace-nowrap border-b-[3px] pb-[9px] pr-3.5 pt-2.5 text-[15px] transition-colors ${
                    active
                      ? "border-[#2563EB] font-semibold text-[#0C1B33]"
                      : "border-transparent text-[#4F5B70] hover:text-[#2563EB]"
                  }`}
                >
                  {level} {count}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="programs-page mx-auto max-w-[1168px] px-6 pb-[72px]">
        {LEVELS.filter((level) => level !== "All").map((level) => {
          const atLevel = filtered.filter((p) => p.level === level);
          if (atLevel.length === 0) return null;
          return (
            <section
              key={level}
              className="grid gap-2.5 pt-11 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-8"
            >
              <div>
                <h2 className="font-editorial text-[32px] leading-tight text-[#0C1B33] lg:sticky lg:top-[224px]">
                  {level}
                  <span className="ml-2 text-lg text-[#4F5B70]">{atLevel.length}</span>
                </h2>
              </div>
              <ul className="border-t border-[#0C1B33]">
                {atLevel.map((program) => (
                  <ProgramRow key={program.id} program={program} />
                ))}
              </ul>
            </section>
          );
        })}

        {filtered.length === 0 && (
          <div className="py-16" role="status">
            <p className="font-editorial text-2xl text-[#0C1B33]">No programs match these filters.</p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-3 min-h-11 border-b border-[#2563EB] text-[#2563EB]"
            >
              Clear filters
            </button>
          </div>
        )}

        {/* Programs past their published window are hidden by default. */}
        {unavailableCount > 0 && (
          <label className="mt-7 flex min-h-11 w-fit cursor-pointer select-none items-center gap-2.5 text-[15px] text-[#4F5B70]">
            <input
              type="checkbox"
              checked={showUnavailable}
              onChange={(e) => setShowUnavailable(e.target.checked)}
              className="h-[18px] w-[18px] accent-[#2563EB]"
            />
            Show programs past their published window ({unavailableCount} hidden)
          </label>
        )}

        <div className="grid gap-8 pt-[72px] md:grid-cols-2 md:gap-14">
          <div>
            <h3 className={DEFINITION_HEADING}>Incentive Zones</h3>
            <p className="text-[#4F5B70]">
              Incentive zones are <strong>geographic designations</strong> drawn
              by federal, state, or city agencies on census tracts or
              neighborhood boundaries. A geocoded point that falls{" "}
              <em>inside</em> a zone is a location signal for the programs
              that reference that boundary — review the current program
              source for the boundary&apos;s role and any remaining
              criteria. A single address can fall within multiple overlapping
              zones (e.g., TIF + Opportunity Zone + Enterprise Zone).
            </p>
          </div>
          <div>
            <h3 className={DEFINITION_HEADING}>Incentive Programs</h3>
            <p className="text-[#4F5B70]">
              Programs are the <strong>actual benefits</strong> — grants, tax
              credits, financing, and technical assistance — administered by a
              government agency. Each program has its own application process,
              eligibility criteria, and deadlines. Some programs require zone
              membership; others (like Cook County programs) are available
              county-wide regardless of zone status.
            </p>
          </div>
        </div>

        <div className="grid gap-8 pb-[72px] pt-14 md:grid-cols-2 md:gap-14">
          <Link href="/quiz" className="group block border-t border-[#0C1B33] pt-[18px]">
            <h3 className={`${DEFINITION_HEADING} group-hover:text-[#2563EB]`}>
              How well do you know Chicago incentives?
            </h3>
            <p className="text-[#4F5B70]">
              10 questions sampled from a 100-question bank. Find out if you&apos;re an Early Explorer or a Policy Wonk.
            </p>
          </Link>
          <Link href="/learn" className="group block border-t border-[#0C1B33] pt-[18px]">
            <h3 className={`${DEFINITION_HEADING} group-hover:text-[#2563EB]`}>
              Learning Pathway
            </h3>
            <p className="text-[#4F5B70]">
              Twelve short lessons on zoning, permits, and licenses.
            </p>
          </Link>
        </div>

        {/* At-a-glance program matrix, designed to print or save as PDF */}
        <CheatSheetSection programs={visiblePrograms} asOf={now} />
      </div>
    </div>
  );
}

const DEFINITION_HEADING =
  "mb-3 font-editorial text-[27px] leading-tight text-[#0C1B33] transition-colors";

/** Name, status, then benefit in reading order; columns place them on wide screens. */
function ProgramRow({ program }: { program: PublicProgramView }) {
  const [expanded, setExpanded] = useState(false);
  const status = statusLabel(program);
  // An open program leads with what it offers. Every other intake state keeps
  // its binding qualifier, so a past round never reads as current money.
  const rowBenefit =
    (OPEN_INTAKE_STATES.has(program.intake.status) && program.benefit.summary) || program.benefit.qualifier;
  const panelId = `program-${program.id}`;
  const criteriaFrame = program.links.administeringAgency
    ? `Published criteria — confirm with ${program.links.administeringAgency}`
    : "Published criteria — confirm with the administering agency";

  return (
    <li className="border-b border-[#0C1B33]/15">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={panelId}
        className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3.5 gap-y-1 py-[17px] text-left md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_92px_18px] md:gap-x-6"
        onClick={() => setExpanded(!expanded)}
      >
        <span className="font-editorial text-[19px] leading-snug text-[#0C1B33] transition-colors group-hover:text-[#2563EB]">
          {program.name}
        </span>
        <span className={`facade-status md:order-3 ${status.tone}`}>{status.text}</span>
        <span className="col-span-2 text-[15px] leading-relaxed text-[#4F5B70] md:order-2 md:col-span-1">
          {rowBenefit}
        </span>
        <span
          aria-hidden="true"
          className={`order-4 hidden text-[#4F5B70] transition-[transform,color] group-hover:text-[#2563EB] md:block ${expanded ? "rotate-90" : ""}`}
        >
          →
        </span>
      </button>

      {expanded && (
        <div id={panelId} className="grid gap-x-10 gap-y-5 pb-7 pt-1 text-[15px] md:grid-cols-2">
          {program.benefit.summary && (
            <div>
              <h3 className="mb-1 text-sm font-semibold text-[#0C1B33]">Range on file</h3>
              <p className="text-[#4F5B70]">{program.benefit.summary}</p>
              <p className="mt-1 text-sm text-[#4F5B70]">{program.benefit.qualifier}</p>
            </div>
          )}

          {/* Published criteria (build-spec.md DTO design: never raw whoQualifies) */}
          <div>
            <h3 className="mb-1 text-sm font-semibold text-[#0C1B33]">{criteriaFrame}</h3>
            {program.screening.publishedCriteria.length > 0 ? (
              <ul className="space-y-1 text-[#4F5B70]">
                {program.screening.publishedCriteria.map((criterion, i) => (
                  <li key={i} className="relative pl-4 before:absolute before:left-0 before:top-[9px] before:h-1.5 before:w-1.5 before:bg-[#2563EB]">
                    {criterion}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[#4F5B70]">See the official source for published criteria.</p>
            )}
          </div>

          {/* Full detail (requirements, application steps, contacts, notices) lives
              on the server-rendered program page, which reads the internal
              catalog server-side only — never bundled here. */}
          <div className="flex flex-wrap items-center gap-x-7 gap-y-2 md:col-span-2">
            <Link
              href={programHref(program)}
              className="inline-flex min-h-11 items-center gap-2 bg-[#2563EB] px-4 font-mono-bureau text-[12px] uppercase tracking-[0.09em] text-white transition-colors hover:bg-[#1d4ed8]"
            >
              View full program details
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            {program.links.url && (
              <a
                href={program.links.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 text-[#2563EB] hover:underline"
              >
                Official source <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

function IndustryQuerySync({
  onIndustryChange,
}: {
  onIndustryChange: (industry: string) => void;
}) {
  const searchParams = useSearchParams();
  const industry = searchParams.get("industry") || "";

  useEffect(() => {
    onIndustryChange(industry);
  }, [industry, onIndustryChange]);

  return null;
}


/* ── Cheat-Sheet (printable at-a-glance matrix) ───────────────── */

const CHEAT_LEVELS: ProgramLevel[] = ["Federal", "State", "County", "City", "Utility"];

/** All programs at a given gov level, open/rolling first then by name. */
function programsByLevel(all: PublicProgramView[], level: ProgramLevel): PublicProgramView[] {
  return all
    .filter((p) => p.level === level)
    .sort((a, b) => {
      const aOpen = OPEN_INTAKE_STATES.has(a.intake.status) ? 0 : 1;
      const bOpen = OPEN_INTAKE_STATES.has(b.intake.status) ? 0 : 1;
      if (aOpen !== bOpen) return aOpen - bOpen;
      return a.name.localeCompare(b.name);
    });
}

function CheatSheetSection({
  programs,
  asOf,
}: {
  programs: PublicProgramView[];
  asOf: Date | null;
}) {
  // Active gov-level tab on mobile. Desktop (lg+) shows all 5 columns;
  // print mode forces all columns visible regardless of tab state.
  const [activeLevel, setActiveLevel] = useState<ProgramLevel>("City");
  if (programs.length === 0) return null;
  const today = asOf
    ? asOf.toLocaleDateString("en-CA", { timeZone: "America/Chicago" })
    : "Status check pending";

  return (
    <section
      id="cheat-sheet"
      className="cheat-sheet mb-10 border border-[#0C1B33]/20 bg-white overflow-hidden print:border-0 print:rounded-none print:shadow-none"
    >
      {/* Header strip */}
      <div className="px-4 md:px-6 py-4 border-b border-[#0C1B33]/10 flex flex-col md:flex-row md:items-center md:justify-between gap-3 md:gap-4 bg-[#FAF9F6] print:bg-white">
        <div className="min-w-0">
          <div className="font-mono-bureau text-[12px] tracking-[0.06em] uppercase text-[#2563EB] mb-1">
            Cheat Sheet
          </div>
          <h2 className="font-editorial text-2xl md:text-[29px] text-[#0C1B33] leading-tight">
            Chicago Incentive Explorer · One-Page Overview
          </h2>
          <p className="font-mono-bureau text-[12px] tracking-[0.06em] uppercase text-[#4F5B70] mt-1">
            Generated {today} · chicagoincentiveexplorer.com
          </p>
        </div>
        <button
          type="button"
          onClick={printCheatSheet}
          className="print:hidden shrink-0 inline-flex items-center justify-center gap-1.5 bg-[#0C1B33] hover:bg-[#1c2c4a] text-white font-mono-bureau text-[12px] tracking-[0.06em] uppercase px-4 py-2.5 transition-colors w-full md:w-auto"
        >
          <Printer className="w-3.5 h-3.5" /> Print / Save as PDF
        </button>
      </div>

      {/* Zones vs Programs reminder strip */}
      <div className="px-6 py-3 grid grid-cols-1 md:grid-cols-2 gap-3 border-b border-[#0C1B33]/10 text-[14px] text-[#4F5B70] leading-relaxed">
        <div>
          <span className="font-mono-bureau text-[12px] tracking-[0.06em] uppercase text-[#2563EB] mr-1.5">
            Zones
          </span>
          Geographic designations (TIF, OZ, Enterprise Zone, etc.). A location signal for the programs that reference them — a single address can sit in multiple overlapping zones.
        </div>
        <div>
          <span className="font-mono-bureau text-[12px] tracking-[0.06em] uppercase text-[#047857] mr-1.5">
            Programs
          </span>
          The actual benefits (grants, tax credits, financing) administered by an agency. Review the current program source for the boundary&apos;s role and any remaining criteria before applying.
        </div>
      </div>

      {/* Mobile-only gov-level tab selector (hidden on desktop and in print) */}
      <div className="lg:hidden print:hidden flex gap-1 px-3 py-3 border-b border-[#0C1B33]/10 overflow-x-auto">
        {CHEAT_LEVELS.map((level) => {
          const total = programs.filter((p) => p.level === level).length;
          const color = LEVEL_COLORS[level];
          const active = activeLevel === level;
          return (
            <button
              key={level}
              onClick={() => setActiveLevel(level)}
              className="shrink-0 font-mono-bureau text-[12px] tracking-[0.06em] uppercase px-3 py-1.5 border transition-colors inline-flex items-center gap-1.5"
              style={{
                color: active ? "#fff" : color,
                backgroundColor: active ? color : "transparent",
                borderColor: active ? color : `${color}40`,
              }}
            >
              {level}
              <span
                className="font-mono-bureau text-[12px] tracking-normal"
                style={{ opacity: 0.7 }}
              >
                {total}
              </span>
            </button>
          );
        })}
      </div>

      {/* 5-column matrix (mobile: only active tab visible; desktop + print: all) */}
      <div className="cheat-matrix grid grid-cols-1 lg:grid-cols-5 gap-0 border-b border-[#0C1B33]/10 print:grid-cols-5">
        {CHEAT_LEVELS.map((level, colIdx) => {
          const programsAtLevel = programsByLevel(programs, level);
          const totalAtLevel = programsAtLevel.length;
          const color = LEVEL_COLORS[level];
          const visible = activeLevel === level;
          return (
            <div
              key={level}
              className={`px-4 py-4 ${colIdx > 0 ? "lg:border-l border-[#0C1B33]/8 print:border-l" : ""} ${visible ? "block" : "hidden"} lg:block print:block`}
            >
              <div className="flex items-baseline justify-between mb-3 pb-2 border-b border-[#0C1B33]/8">
                <span
                  className="font-mono-bureau text-[12px] tracking-[0.06em] uppercase font-medium"
                  style={{ color }}
                >
                  {level}
                </span>
                <span className="font-mono-bureau text-[12px] tracking-[0.06em] uppercase text-[#4F5B70]">
                  {totalAtLevel} total
                </span>
              </div>
              <ul className="space-y-3">
                {programsAtLevel.map((p) => {
                  const s = statusLabel(p);
                  return (
                    <li key={p.id} className="text-[14px]">
                      <div className="text-[#0C1B33] font-medium leading-snug mb-0.5">
                        {p.name}
                        {s.tone !== "open" && (
                          <span className="ml-1.5 font-mono-bureau text-[12px] tracking-[0.06em] uppercase text-amber-800">
                            · {s.text}
                          </span>
                        )}
                      </div>
                      {p.benefit.summary && (
                        <div className="text-[#4F5B70] text-[13px] leading-snug mb-0.5">
                          {p.benefit.summary}
                        </div>
                      )}
                    </li>
                  );
                })}
                {programsAtLevel.length === 0 && (
                  <li className="text-[13px] text-[#4F5B70] italic">
                    None listed yet
                  </li>
                )}
              </ul>
            </div>
          );
        })}
      </div>

      {/* Verify-first callout + footer */}
      <div className="px-6 py-3 bg-[#FAF9F6] print:bg-white flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#4F5B70]">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
          <span>
            <strong className="text-[#0C1B33]/70">Verify with the official source.</strong>{" "}
            This is a discovery tool — not legal, tax, or eligibility advice.{" "}
            {
              // Locked verification copy, verbatim — lib/outreach-letter.ts's
              // VERIFICATION_DISCLAIMER re-uses this exact sentence for every
              // per-parcel program mention in the outreach letter (see
              // lib/__tests__/outreach-letter.test.ts's byte-for-byte lock),
              // so this string must never be paraphrased here independently.
              "Some incentives require certification, pre-approval, or reporting through the administering agency. Verify current requirements with the official source before applying, purchasing materials, or beginning work."
            }
          </span>
        </div>
        <span className="font-mono-bureau text-[12px] tracking-[0.06em] uppercase text-[#4F5B70]">
          chicagoincentiveexplorer.com
        </span>
      </div>
    </section>
  );
}
