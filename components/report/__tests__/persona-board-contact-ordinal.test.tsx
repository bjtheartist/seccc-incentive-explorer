// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ReportDisplay } from "@/components/report/ReportDisplay";
import {
  CAPITAL_PARTNER_SECTION_ID,
  CAPITAL_PARTNER_SECTION_TITLE,
} from "@/lib/capital-partner-report";
import {
  GOAL_MATCH_PROGRAMS_SECTION_TITLE,
  SECTION_IDS,
  type GeneratedReport,
} from "@/lib/report-engine";
import { SUPPORT_ORGANIZATIONS_SECTION_TITLE } from "@/lib/support-organization-copy";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "unauthenticated", data: null }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

afterEach(cleanup);

/**
 * Persona boards used to number their sections, and the Contact Sheet's
 * number once jumped a step when a data-dependent section was absent
 * (01, 02, 03, 05). The approved design has no numbers at all, so what has to
 * hold now: no numbering anywhere, and the contacts always sit under
 * "Partners & Next Steps", with or without the financing section.
 */

const financingSection = {
  id: CAPITAL_PARTNER_SECTION_ID,
  title: CAPITAL_PARTNER_SECTION_TITLE,
  description: "",
  items: [
    {
      label: "Greenwood Archer Capital",
      value: "CDFI lender",
      detail: "Community lender active on the South Side.",
    },
  ],
};

function boardReport({ withFinancing }: { withFinancing: boolean }): GeneratedReport {
  return {
    title: "Location report",
    subtitle: "",
    reportType: "site-incentives",
    generatedAt: "2026-08-31T00:00:00.000Z",
    summary: "",
    sections: [
      {
        id: SECTION_IDS.siteFacts,
        title: "Site Facts",
        description: "",
        items: [{ label: "Ward", value: "8" }],
      },
      {
        title: GOAL_MATCH_PROGRAMS_SECTION_TITLE,
        description: "",
        items: [
          {
            label: "SBIF Facade Grant",
            value: "Review published terms",
            programId: "sbif",
            detail: "Funds permanent building improvements.",
          },
        ],
      },
      ...(withFinancing ? [financingSection] : []),
      {
        title: SUPPORT_ORGANIZATIONS_SECTION_TITLE,
        description: "",
        items: [
          { label: "Local support", value: "1 organization" },
          {
            label: "Community Development Corporation",
            value: "Community development advising",
            url: "https://example.com/community",
          },
        ],
      },
    ],
    recommendedActions: [],
    metadata: { address: "8701 S Bennett Ave" },
  } as unknown as GeneratedReport;
}

function renderBoard(report: GeneratedReport, persona: string) {
  window.history.replaceState({}, "", `/report?persona=${persona}`);
  render(<ReportDisplay report={report} showPersonaLens onStartOver={() => {}} />);
}

describe.each(["developer", "supporter", "starting"])("persona board contacts (%s)", (persona) => {
  it.each([false, true])("sit under the last part heading, unnumbered (financing section: %s)", (withFinancing) => {
    renderBoard(boardReport({ withFinancing }), persona);

    const headings = Array.from(document.querySelectorAll(".report-body h2"));
    const last = headings[headings.length - 1];
    expect(last.textContent).toBe("Partners & Next Steps");
    const sheet = screen.getByTestId("contact-sheet");
    expect(last.compareDocumentPosition(sheet) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByText("Greenwood Archer Capital") !== null).toBe(withFinancing);

    const numbered = Array.from(document.querySelectorAll(".report-body span, .report-body h2, .report-body h3"))
      .filter((node) => /^(PART )?0\d$/.test(node.textContent?.trim() ?? ""));
    expect(numbered).toHaveLength(0);
  });
});
