"use client";

import { ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import { ProgramCardExtras } from "@/components/report/ProgramCardExtras";
import { ProgramCardFace } from "@/components/report/ProgramCardFace";
import { ReasonChips } from "@/components/report/ReasonChips";
import { selectedProjectGoalLabels } from "@/lib/report-wizard-config";
import { buildLocationSnapshot } from "@/lib/report-looking-overview";
import { personaSummaryProgramNames } from "@/lib/report-personas";
import { DEFAULT_PERSONA, type PersonaId } from "@/lib/personas";
import { SITE_URL } from "@/lib/seo";
import {
  SECTION_IDS,
  type GeneratedReport,
  type ReportItem,
} from "@/lib/report-engine";

export const PERSONA_SCREENING_DISCLOSURE =
  "Screening report from public records — not an eligibility determination. Full record one line below. Confirm zoning with the Zoning Board of Appeals.";

const PERSONA_BOARD_LABEL: Record<Exclude<PersonaId, "all">, string> = {
  starting: "Business owner",
  growing: "Business owner",
  supporter: "Supporting businesses",
  developer: "Developer",
  looking: "Just looking",
};

function dataVerifiedMonth(report: GeneratedReport): string | null {
  const generated = new Date(report.generatedAt);
  return Number.isNaN(generated.getTime())
    ? null
    : generated.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

function civicCommunityArea(report: GeneratedReport): string | null {
  const civic = report.sections?.find(
    (section) =>
      section.id === SECTION_IDS.civicRepresentation ||
      section.title === "Civic Representation" ||
      section.title === "Civic representation",
  );
  return (
    report.communityAssets?.communityArea ||
    report.corridorInvestment?.communityArea ||
    civic?.items.find((item) => item.label === "Community area")?.value ||
    report.neighborhoodEconomics?.anchorGeography ||
    null
  );
}

function reportZip(report: GeneratedReport): string | null {
  return [report.metadata?.address, report.title, report.subtitle]
    .filter(Boolean)
    .join(" ")
    .match(/\b606\d{2}\b/)?.[0] ?? null;
}

function displayAddress(report: GeneratedReport): string {
  const raw = report.metadata?.address || report.title || "Chicago location";
  const street = raw.replace(/,?\s+Chicago(?:,?\s+IL)?\s+606\d{2}.*$/i, "").trim();
  const communityArea = civicCommunityArea(report);
  const zip = reportZip(report);
  if (communityArea) return `${street} · ${communityArea}${zip ? ` (${zip})` : ""}`;
  return zip && !street.includes(zip) ? `${street} · ${zip}` : street;
}

function reportGoalLine(report: GeneratedReport, persona: PersonaId): string {
  const goals = selectedProjectGoalLabels({
    projectGoals: report.metadata?.projectGoals,
    projectType: report.metadata?.projectType,
    customGoal: report.metadata?.customGoal,
  });
  if (goals.length > 0) return `Goal: ${goals.join(", ")}`;
  if (persona === "looking") return "Getting oriented — no goal set yet";
  return "Goal: Review the programs and next steps mapped to this address";
}

/** Still street map for the report cover. Renders nothing without a location or token. */
function ReportCoverMap({ report }: { report: GeneratedReport }) {
  const [failed, setFailed] = useState(false);
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const lat = report.metadata?.lat;
  const lon = report.metadata?.lon;
  if (failed || !token || lat == null || lon == null) return null;
  return (
    <div className="relative min-h-[240px] sm:w-[44%] sm:shrink-0 print:hidden">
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

export function PersonaReportHeader({
  report,
  persona,
  onSwitchToAll,
  compact = false,
}: {
  report: GeneratedReport;
  persona: Exclude<PersonaId, "all">;
  onSwitchToAll: () => void;
  compact?: boolean;
}) {
  const label = PERSONA_BOARD_LABEL[persona];
  return (
    <header
      data-testid="persona-report-header"
      className={`bg-[#0C1B33] text-white ${compact ? "" : "sm:flex"}`}
    >
      <div className={compact ? "px-4 py-5" : "min-w-0 px-5 py-9 sm:flex-1 sm:p-11"}>
        <p className="font-mono-bureau text-[12px] uppercase tracking-[0.06em] text-[#C3CFE6]">
          Location report · {label}
        </p>
        <h1 className={`${compact ? "text-2xl" : "text-[clamp(32px,3.9vw,46px)]"} mb-2.5 mt-5 font-editorial leading-[1.1]`}>
          {displayAddress(report)}
        </h1>
        <p className="mt-4 text-[#CDD6E8]">{reportGoalLine(report, persona)}</p>
        <button
          type="button"
          onClick={onSwitchToAll}
          className="mt-3 min-h-11 text-left text-sm text-[#CDD6E8] underline decoration-[#8FB2F5] underline-offset-4 transition-colors hover:text-white print:hidden"
        >
          Viewing as {label} · Switch to All
        </button>
      </div>
      {!compact && <ReportCoverMap report={report} />}
    </header>
  );
}

/** The three parts of a persona report, in reading order. */
export const REPORT_PARTS = [
  { part: 1, label: "Site & Standing" },
  { part: 2, label: "Capital & Programs" },
  { part: 3, label: "Partners & Next Steps" },
] as const;

export function PersonaGuidepostBand({ part }: { part: 1 | 2 | 3 }) {
  const label = REPORT_PARTS[part - 1].label;
  return (
    <div
      id={`report-part-${part}`}
      data-testid={`guidepost-part-${part}`}
      className="mb-2 mt-11 flex scroll-mt-20 items-baseline justify-between gap-4 border-b border-[#0C1B33] pb-3.5"
    >
      <span className="font-editorial text-[32px] leading-tight text-[#0C1B33]">{label}</span>
      <span className="shrink-0 font-mono-bureau text-[12px] tracking-[0.06em] text-[#4F5B70]">
        PART {String(part).padStart(2, "0")}
      </span>
    </div>
  );
}

export function PersonaSectionHeading({
  number,
  title,
}: {
  number: string;
  title: string;
}) {
  return (
    <div className="mb-4 flex items-baseline gap-2.5">
      <span className="font-mono-bureau text-[12px] text-[#2563EB]">{number}</span>
      <h2 className="font-editorial text-[22px] leading-snug text-[#0C1B33]">
        {title}
      </h2>
    </div>
  );
}

export function PersonaReportSection({
  number,
  title,
  children,
  id,
  testId,
  className = "",
}: {
  number: string;
  title: string;
  children: ReactNode;
  id?: string;
  testId?: string;
  className?: string;
}) {
  return (
    <section
      id={id}
      data-testid={testId}
      className={`border-b border-[#D8DDE6] py-4 ${className}`}
    >
      <PersonaSectionHeading number={number} title={title} />
      {children}
    </section>
  );
}

export function PersonaExecutiveSummary({
  report,
  programsAnchor,
  sectionNumber,
}: {
  /** Report whose visible program set the summary must describe. */
  report: GeneratedReport;
  programsAnchor: string;
  /** Looking renders this panel as numbered "Location snapshot" in PART 01. */
  sectionNumber?: string;
}) {
  const snapshot = buildLocationSnapshot(report);
  const names = personaSummaryProgramNames(report);
  const tiles = [
    snapshot.zoneClass ? { label: "Zoning", value: snapshot.zoneClass } : null,
    snapshot.mappedZoneCount != null
      ? { label: "Mapped zones", value: String(snapshot.mappedZoneCount) }
      : null,
    { label: "Programs", value: String(snapshot.programCount) },
    snapshot.dataVerified ? { label: "Data verified", value: snapshot.dataVerified } : null,
  ].filter((tile): tile is { label: string; value: string } => Boolean(tile));

  const panel = (
    <div data-testid="persona-executive-summary" className="border-b border-[#0C1B33]">
      <div className="pb-1 font-mono-bureau text-[12px] uppercase tracking-[0.06em] text-[#4F5B70]">
        Executive summary
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4">
        {tiles.map((tile, i) => (
          <div
            key={tile.label}
            className={`py-4 pr-3 ${i % 2 ? "border-l border-[#0C1B33]/15 pl-5" : ""} ${i > 1 ? "border-t border-[#0C1B33]/15 sm:border-t-0" : ""} ${i === 2 ? "sm:border-l sm:pl-5" : ""}`}
          >
            <span className="block font-editorial text-[28px] leading-tight text-[#0C1B33]">
              {tile.value}
            </span>
            <span className="text-sm text-[#4F5B70]">{tile.label}</span>
          </div>
        ))}
      </div>
      {names.length > 0 && (
        <div className="border-t border-[#0C1B33]/15 py-4">
          <span className="block text-sm font-semibold text-[#0C1B33]">Programs matched here</span>
          <p
            data-testid="persona-summary-programs"
            className="mt-1 text-[15px] leading-relaxed text-[#0C1B33]"
          >
            {names.map((program, index) => (
              <span key={program.programId}>
                {index > 0 && " · "}
                <a href={programsAnchor ? `#${programsAnchor}` : undefined} className="text-[#2563EB] hover:underline">
                  {program.label}
                </a>
              </span>
            ))}{" "}
            <span className="text-[#4F5B70]">— details below</span>
          </p>
        </div>
      )}
      <p className="border-t border-[#0C1B33]/15 py-3 text-sm leading-relaxed text-[#4F5B70]">
        {PERSONA_SCREENING_DISCLOSURE}
      </p>
    </div>
  );

  if (!sectionNumber) return <div className="mb-5">{panel}</div>;
  return (
    <PersonaReportSection
      number={sectionNumber}
      title="Location snapshot"
      testId="location-snapshot"
    >
      {panel}
    </PersonaReportSection>
  );
}

export function PersonaGoalProgram({ item }: { item: ReportItem }) {
  return (
    <details data-testid="persona-goal-program" data-program-id={item.programId} className="group/goal report-item text-[#0C1B33]">
      <summary className="flex cursor-pointer list-none items-center gap-3 py-5 select-none hover:text-[#2563EB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] sm:py-6">
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="flex flex-wrap items-baseline gap-3 font-editorial text-[21px] leading-snug">
            {item.label}
            {item.level && <span className="font-mono-bureau text-[12px] font-normal uppercase tracking-[0.06em] text-[#4F5B70]">{item.level}</span>}
          </span>
          {item.value && <span className="font-mono-bureau text-[12px] font-normal text-[#4F5B70]">{item.value}</span>}
        </span>
        <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#4F5B70] transition-transform group-open/goal:rotate-90 motion-reduce:transition-none" />
      </summary>
      <article className="space-y-2.5 border-t border-[#D8DDE6] pb-5 pt-3">
        <ProgramCardFace item={item} />
        <ReasonChips explanation={item.matchExplanation} />
        <ProgramCardExtras item={item} />
      </article>
    </details>
  );
}

export function PersonaAlsoAtAddress({
  items,
}: {
  items: ReportItem[];
}) {
  return (
    <details
      data-testid="persona-also-at-address"
      className="group/also my-2 border border-[#D8DDE6] bg-white text-[15px] text-[#4F5B70]"
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3.5 py-2.5 select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]">
        <span className="flex-shrink-0 transition-transform group-open/also:rotate-90">
          <ChevronRight aria-hidden="true" className="h-3 w-3" />
        </span>
        <span>Also at this address ({items.length})</span>
      </summary>
      <div
        data-testid="persona-also-program-list"
        className="divide-y divide-[#D8DDE6] border-t border-[#D8DDE6] px-3.5"
      >
        {items.map((item) => (
          <details
            key={item.programId ?? item.label}
            data-testid="persona-also-program"
            data-program-id={item.programId}
            className="group/program text-[#0C1B33]"
          >
            <summary className="flex cursor-pointer list-none items-start gap-2 py-3.5 select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]">
              <span className="mt-0.5 flex-shrink-0 text-[#4F5B70] transition-transform group-open/program:rotate-90">
                <ChevronRight aria-hidden="true" className="h-3 w-3" />
              </span>
              <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <span className="text-[15px] font-semibold">{item.label}</span>
                {item.value && (
                  <span className="font-mono-bureau text-[12px] text-[#4F5B70]">
                    {item.value}
                  </span>
                )}
              </span>
            </summary>
            <article
              data-testid="persona-also-program-details"
              className="border-t border-[#D8DDE6] pb-4 pt-3 pl-5 text-[#0C1B33] sm:pl-6"
            >
              <ProgramCardFace item={item} />
              <ReasonChips explanation={item.matchExplanation} />
              <ProgramCardExtras item={item} />
            </article>
          </details>
        ))}
      </div>
    </details>
  );
}

export function PersonaReportFooter({ report }: { report: GeneratedReport }) {
  const labels = report.dataSources?.map((source) => source.label) ?? [];
  const sources: string[] = [];
  if (labels.some((label) => /city of chicago/i.test(label))) sources.push("City of Chicago");
  if (labels.some((label) => /cook county.*assessor|assessor.*cook county/i.test(label))) {
    sources.push("Cook County Assessor");
  }
  for (const label of labels) {
    if (sources.length >= 2) break;
    if (!sources.includes(label)) sources.push(label);
  }
  if (sources.length === 0) sources.push("Public records");
  const verified = dataVerifiedMonth(report);
  const hostname = (() => {
    try {
      return new URL(SITE_URL).hostname.replace(/^www\./, "");
    } catch {
      return "chicagoincentiveexplorer.com";
    }
  })();
  return (
    <footer data-testid="persona-report-footer" className="mt-5 text-[13px] leading-relaxed text-[#4F5B70]">
      {sources.join(" · ")}
      {verified ? ` · verified ${verified}` : ""} · {hostname}
    </footer>
  );
}

export function isRealPersona(persona: PersonaId): persona is Exclude<PersonaId, "all"> {
  return persona !== DEFAULT_PERSONA;
}
