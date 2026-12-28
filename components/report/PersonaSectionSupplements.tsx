"use client";

import { CorridorInvestmentChart } from "@/components/report/CorridorInvestmentChart";
import { FundingWindowChart } from "@/components/report/FundingWindowChart";
import { IncentiveHorizonChart } from "@/components/report/IncentiveHorizonChart";
import { PersonaReportSection } from "@/components/report/PersonaReportChrome";
import type { PersonaId } from "@/lib/personas";
import { SECTION_IDS, type GeneratedReport } from "@/lib/report-engine";
import {
  buildFundingWindowChartData,
  buildIncentiveHorizonChartData,
} from "@/lib/report-charts";
import { visiblePersonaProgramNames } from "@/lib/report-personas";

/**
 * The deadline-backed chart report: canonical sections (the lens drops the
 * deadline section outright) narrowed to the programs the lens still shows.
 */
function personaChartReport(
  report: GeneratedReport,
  lensedReport: GeneratedReport,
): GeneratedReport {
  const visibleProgramIds = new Set(
    visiblePersonaProgramNames(lensedReport).map((program) => program.programId),
  );
  return {
    ...report,
    sections: report.sections.map((section) =>
      section.id === SECTION_IDS.upcomingDeadlines ||
      section.title === "Upcoming Deadlines Near This Address"
        ? {
            ...section,
            items: section.items.filter(
              (item) => !item.programId || visibleProgramIds.has(item.programId),
            ),
          }
        : section,
    ),
  };
}

export function PersonaNeighborhoodSupplement({
  report,
  persona,
}: {
  report: GeneratedReport;
  persona: PersonaId;
}) {
  if (persona !== "supporter") return null;
  return <CorridorInvestmentChart report={report} />;
}

/** Dated-program charts that follow the program list. Absent when nothing is dated. */
export function PersonaProgramSupplements({
  report,
  lensedReport,
  persona,
}: {
  /** Canonical report retains the deadline section that backs both charts. */
  report: GeneratedReport;
  /** Lensed report supplies the only program ids allowed to survive in charts. */
  lensedReport: GeneratedReport;
  persona: PersonaId;
}) {
  const chartReport = personaChartReport(report, lensedReport);
  if ((persona === "starting" || persona === "growing") && buildFundingWindowChartData(chartReport)) {
    return (
      <PersonaReportSection title="Funding windows" testId="funding-windows-section">
        <FundingWindowChart report={chartReport} showEmailOffer={false} />
      </PersonaReportSection>
    );
  }
  if (persona === "developer" && buildIncentiveHorizonChartData(chartReport)) {
    return (
      <PersonaReportSection title="Incentive horizon" testId="incentive-horizon-section">
        <IncentiveHorizonChart report={chartReport} />
      </PersonaReportSection>
    );
  }
  return null;
}
