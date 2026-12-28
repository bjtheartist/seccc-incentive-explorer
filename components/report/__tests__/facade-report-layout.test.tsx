// @vitest-environment jsdom

import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { ContactSheet } from "@/components/report/ContactSheet";
import { SiteStandingFacts } from "@/components/report/SiteStandingFacts";
import { StartHereCard } from "@/components/report/StartHereCard";
import type { GeneratedReport } from "@/lib/report-engine";
import { SUPPORT_ORGANIZATIONS_SECTION_TITLE } from "@/lib/support-organization-copy";

afterEach(cleanup);

function reportWith(overrides: Record<string, unknown>): GeneratedReport {
  return {
    title: "Location report",
    subtitle: "",
    reportType: "site-incentives",
    generatedAt: "2026-12-24T00:00:00.000Z",
    summary: "",
    sections: [],
    recommendedActions: [],
    metadata: { address: "8701 S Bennett Ave" },
    ...overrides,
  } as unknown as GeneratedReport;
}

const award = (name: string, facts: string[], miles = 0.2) => ({ name, address: "", miles, facts, sourceUrl: null });

describe("site facts and nearby grants", () => {
  it("lists the nearest access points beside the grants, largest grant first", () => {
    const report = reportWith({
      locationContext: {
        site: {
          mobilityAccess: { value: { busStops: [{ name: "87th Street & Bennett", miles: 0.04 }], metraStations: [], ctaRailStations: [], expressways: [], airports: [] } },
          siteSignals: {
            value: {
              records: {
                nofAwards: {
                  truncated: 0,
                  records: [
                    award("Small Grant Co", ["NOF Small grant: $20,868"]),
                    award("No Amount LLC", ["Funded 2023"]),
                    award("Big Grant Co", ["NOF Small grant: $207,700"]),
                  ],
                },
              },
            },
          },
        },
      },
    });
    render(<SiteStandingFacts report={report} title="Site facts" items={[]} />);
    expect(screen.getByText(/CTA Bus/).textContent).toContain("Bennett");
    expect(screen.getByText("<0.1 mi")).toBeTruthy();
    const grants = within(screen.getByTestId("nearby-nof-grants")).getAllByRole("definition");
    expect(grants.map((node) => node.textContent)).toEqual(["$207,700", "$20,868", "0.2 mi"]);
  });

  it("says so when an older saved report has no site records", () => {
    render(<SiteStandingFacts report={reportWith({})} title="Site facts" items={[]} />);
    expect(screen.getByText(/could not be loaded/)).toBeTruthy();
    expect(screen.queryByTestId("nearby-nof-grants")).toBeNull();
  });
});

describe("Start here band", () => {
  const startHere = {
    primary: { label: "Verify the use category", description: "Ask the ZBA.", kind: "confirm-zoning-use" },
    secondary: [],
    evidence: [],
    unresolvedQuestions: [],
  };

  it("offers the local organization's number when the step has no contact of its own", () => {
    render(
      <StartHereCard report={reportWith({ startHere })} source="test" band supportContact={{ name: "Southeast Chicago Chamber of Commerce", phone: "773.734.0626" }} />,
    );
    expect(screen.getByRole("link", { name: "Call 773.734.0626" }).getAttribute("href")).toBe("tel:7737340626");
    expect(screen.getByText(/can help with this step: Southeast Chicago Chamber/)).toBeTruthy();
  });

  it("offers no dead button when nobody has published a number", () => {
    render(<StartHereCard report={reportWith({ startHere })} source="test" band />);
    expect(screen.getByRole("heading", { name: "Verify the use category" })).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });
});

describe("contact columns", () => {
  it("turns a published phone into a call link and a long address into its site name", () => {
    const report = reportWith({
      sections: [
        {
          title: SUPPORT_ORGANIZATIONS_SECTION_TITLE,
          description: "",
          items: [
            { label: "Local support", value: "2 organizations" },
            { label: "Chamber", value: "Business support", url: "https://www.example.org/a/very/long/path", sourceLabel: "Phone: 773.734.0626" },
          ],
        },
      ],
    });
    render(<ContactSheet report={report} persona="starting" />);
    expect(screen.getByRole("link", { name: "773.734.0626" }).getAttribute("href")).toBe("tel:7737340626");
    const site = screen.getByRole("link", { name: "example.org" });
    expect(site.getAttribute("href")).toBe("https://www.example.org/a/very/long/path");
  });
});
