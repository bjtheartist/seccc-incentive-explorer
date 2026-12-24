"use client";

import { useState, type ReactNode } from "react";
import { ProgramCardExtras } from "@/components/report/ProgramCardExtras";
import { ProgramCardFace, STATUS_LABEL } from "@/components/report/ProgramCardFace";
import { ReasonChips } from "@/components/report/ReasonChips";
import { selectedProjectGoalLabels } from "@/lib/report-wizard-config";
import { buildLocationSnapshot } from "@/lib/report-looking-overview";
import { personaSummaryProgramNames } from "@/lib/report-personas";
import { DEFAULT_PERSONA, type PersonaId } from "@/lib/personas";
import type { AvailabilityState } from "@/lib/program-gating";
import { SITE_URL } from "@/lib/seo";
import {
  SECTION_IDS,
  type GeneratedReport,
  type ReportItem,
} from "@/lib/report-engine";

export const PERSONA_SCREENING_DISCLOSURE =
  "Screening report from public records — not an eligibility determination. Confirm zoning with the Zoning Board of Appeals.";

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
  const street = raw.replace(/,?\s+Chicago(?:,?\s+IL)?(?:\s+606\d{2})?.*$/i, "").trim();
  return report.metadata?.address ? `${street}, Chicago, IL` : street;
}

/** The line under the address: community area and ZIP, whichever are known. */
function displayArea(report: GeneratedReport): string | null {
  return [civicCommunityArea(report), reportZip(report)].filter(Boolean).join(" · ") || null;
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
    <div className="relative min-h-[260px] min-[721px]:w-[44.4%] min-[721px]:shrink-0 print:hidden">
      {/* Already sized for this slot; next/image would proxy the token URL. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`https://api.mapbox.com/styles/v1/mapbox/light-v11/static/pin-l+2563eb(${lon},${lat})/${lon},${lat},15.5/520x400@2x?attribution=false&access_token=${token}`}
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
  const area = displayArea(report);
  return (
    <header
      data-testid="persona-report-header"
      className={`bg-[#0C1B33] text-white ${compact ? "" : "min-[721px]:flex"}`}
    >
      <div className={compact ? "px-4 py-5" : "min-w-0 px-5 py-11 min-[721px]:flex-1 sm:px-11"}>
        <p className="font-mono-bureau text-[12px] uppercase tracking-[0.09em] text-[#C3CFE6]">
          Location report · {label}
        </p>
        <h1 className={`${compact ? "text-2xl" : "text-[clamp(34px,3.9vw,50px)]"} mb-2.5 mt-5 text-balance font-editorial leading-[1.14]`}>
          {displayAddress(report)}
        </h1>
        {area && <p className="text-[#CDD6E8]">{area}</p>}
        <p className="mt-[18px] text-[#CDD6E8]">{reportGoalLine(report, persona)}</p>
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

const PART_HEADING =
  "scroll-mt-24 border-b border-[#0C1B33] pb-3.5 pt-11 font-editorial text-[32px] leading-[1.14] text-[#0C1B33]";

export function PersonaGuidepostBand({ part }: { part: 1 | 2 | 3 }) {
  return (
    <h2 id={`report-part-${part}`} data-testid={`guidepost-part-${part}`} className={PART_HEADING}>
      {REPORT_PARTS[part - 1].label}
    </h2>
  );
}

export function PersonaReportSection({
  title,
  children,
  id,
  testId,
  part = false,
}: {
  title: string;
  children: ReactNode;
  id?: string;
  testId?: string;
  /** Headed like a report part rather than a block inside one. */
  part?: boolean;
}) {
  return (
    <section id={id} data-testid={testId} className={part ? "scroll-mt-16" : "scroll-mt-24 pb-2 pt-6"}>
      {part ? (
        <h2 className={PART_HEADING}>{title}</h2>
      ) : (
        <h3 className="mb-3 font-editorial text-[22px] leading-tight text-[#0C1B33]">{title}</h3>
      )}
      {children}
    </section>
  );
}

/** Zoning, mapped zones, programs and the verified month, across the sheet. */
export function PersonaSummaryNumbers({
  report,
  compact = false,
}: {
  /** Report whose visible program set the numbers must describe. */
  report: GeneratedReport;
  compact?: boolean;
}) {
  const snapshot = buildLocationSnapshot(report);
  const tiles = [
    snapshot.zoneClass ? { label: "Zoning", value: snapshot.zoneClass } : null,
    snapshot.mappedZoneCount != null
      ? { label: "Mapped zones", value: String(snapshot.mappedZoneCount) }
      : null,
    { label: "Programs", value: String(snapshot.programCount) },
    snapshot.dataVerified ? { label: "Data verified", value: snapshot.dataVerified } : null,
  ].filter((tile): tile is { label: string; value: string } => Boolean(tile));

  return (
    <dl
      data-testid="persona-executive-summary"
      className={`grid grid-cols-2 border-b border-[#0C1B33] text-[#0C1B33] ${compact ? "" : "min-[721px]:grid-cols-4"}`}
    >
      {tiles.map((tile, i) => (
        <div
          key={tile.label}
          className={`flex flex-col-reverse justify-end border-[#0C1B33]/15 px-5 py-3.5 ${i % 2 ? "border-l" : ""} ${i > 1 ? "border-t" : ""} ${
            compact ? "" : `min-[721px]:border-t-0 min-[721px]:py-5 min-[721px]:pl-6 min-[721px]:pr-0 ${i > 0 ? "min-[721px]:border-l" : "min-[721px]:pl-11"}`
          }`}
        >
          <dt className="text-sm text-[#4F5B70]">{tile.label}</dt>
          <dd className="font-editorial text-[32px] leading-[1.2]">{tile.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Names the programs a "just looking" report found; other boards list them in full. */
export function PersonaProgramNames({ report }: { report: GeneratedReport }) {
  const names = personaSummaryProgramNames(report);
  if (names.length === 0) return null;
  return (
    <PersonaReportSection title="Programs">
      <p data-testid="persona-summary-programs" className="text-[15px] leading-relaxed text-[#0C1B33]">
        {names.map((program) => program.label).join(" · ")}
      </p>
    </PersonaReportSection>
  );
}

export function PersonaDisclosure() {
  return <p className="mt-3.5 text-[#4F5B70]">{PERSONA_SCREENING_DISCLOSURE}</p>;
}

const STATUS_TONE: Partial<Record<AvailabilityState, string>> = {
  active: "open",
  unverified: "pending",
};

/** The full record behind a program row: what it is on the left, what to do on the right. */
function ProgramRecord({ item, testId }: { item: ReportItem; testId?: string }) {
  return (
    <article data-testid={testId} className="grid gap-x-10 gap-y-2.5 pb-[26px] text-[15px] min-[721px]:grid-cols-[1.2fr_1fr]">
      <div className="min-w-0">
        <ProgramCardFace item={item} showStatus={false} />
        <ReasonChips explanation={item.matchExplanation} />
      </div>
      <div className="min-w-0 pt-2.5">
        <ProgramCardExtras item={item} />
      </div>
    </article>
  );
}

function ProgramSummary({ item }: { item: ReportItem }) {
  return (
    <summary className="facade-program-summary">
      <span className="min-w-0">
        <span className="font-editorial text-[21px] leading-[1.3]">{item.label}</span>
        {item.level && <span className="mt-0.5 block text-sm text-[#4F5B70] min-[721px]:ml-2.5 min-[721px]:mt-0 min-[721px]:inline">{item.level}</span>}
      </span>
      {item.availability ? (
        <span className={`facade-status ${STATUS_TONE[item.availability] ?? "caution"}`}>{STATUS_LABEL[item.availability]}</span>
      ) : (
        <span className="text-sm text-[#4F5B70]">{item.value}</span>
      )}
    </summary>
  );
}

export function PersonaGoalProgram({ item, defaultOpen = false }: { item: ReportItem; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} data-testid="persona-goal-program" data-program-id={item.programId} className="report-item border-b border-[#0C1B33]/15 text-[#0C1B33]">
      <ProgramSummary item={item} />
      <ProgramRecord item={item} />
    </details>
  );
}

export function PersonaAlsoAtAddress({ items }: { items: ReportItem[] }) {
  return (
    <details data-testid="persona-also-at-address">
      <summary className="cursor-pointer list-none pb-1 pt-4 text-[#2563EB] hover:underline [&::-webkit-details-marker]:hidden">
        Also at this address ({items.length})
      </summary>
      <div data-testid="persona-also-program-list" className="mt-2 border-t border-[#0C1B33]/15">
        {items.map((item) => (
          <details
            key={item.programId ?? item.label}
            data-testid="persona-also-program"
            data-program-id={item.programId}
            className="border-b border-[#0C1B33]/15 text-[#0C1B33]"
          >
            <ProgramSummary item={item} />
            <ProgramRecord item={item} testId="persona-also-program-details" />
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
    <footer data-testid="persona-report-footer" className="mt-9 text-[13px] leading-relaxed text-[#4F5B70]">
      {sources.join(" · ")}
      {verified ? ` · verified ${verified}` : ""} · {hostname}
    </footer>
  );
}

export function isRealPersona(persona: PersonaId): persona is Exclude<PersonaId, "all"> {
  return persona !== DEFAULT_PERSONA;
}
