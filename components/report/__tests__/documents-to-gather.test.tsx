// @vitest-environment jsdom

import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { DocumentsToGather } from "@/components/report/DocumentsToGather";
import {
  CONFIRMED_PROGRAMS_SECTION_ID,
  type GeneratedReport,
} from "@/lib/report-engine";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("DocumentsToGather", () => {
  it("shows why each document appears and names the surfaced program that published it", () => {
    const report = {
      title: "Location report",
      subtitle: "",
      reportType: "site-incentives",
      generatedAt: "2026-08-23T00:00:00.000Z",
      summary: "",
      sections: [
        {
          id: CONFIRMED_PROGRAMS_SECTION_ID,
          title: "Programs for your goal",
          description: "",
          items: [
            {
              label: "SBIF Facade Grant",
              value: "",
              programId: "sbif",
              matchExplanation: {
                whyItAppears: ["Mapped SBIF district"],
                knownFromPublicData: [],
                basedOnUserAnswers: [],
                stillToConfirm: [],
                currentDocumentsToGather: ["Two contractor bids"],
                confirmWith: [],
              },
            },
          ],
        },
      ],
      recommendedActions: [],
      metadata: { address: "100 E Test St" },
    } as GeneratedReport;

    render(<DocumentsToGather report={report} />);

    const row = screen.getByTestId("document-readiness-row");
    const box = within(row).getByRole("checkbox", { name: "Two contractor bids" }) as HTMLInputElement;
    expect(screen.getByText("0 of 1 documents ready")).toBeTruthy();
    fireEvent.click(box);
    expect(box.checked).toBe(true);
    expect(screen.getByText("1 of 1 documents ready")).toBeTruthy();

    // The tick is remembered in this browser for this address.
    cleanup();
    render(<DocumentsToGather report={report} />);
    expect(screen.getByText("1 of 1 documents ready")).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox", { name: "Two contractor bids" }));
    expect(screen.getByText("0 of 1 documents ready")).toBeTruthy();

    // The reason sits behind the cost label until asked for.
    const connection = screen.getByTestId("document-program-connection");
    expect(connection.closest("[hidden]")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Preparation details for Two contractor bids/ }));
    expect(connection.closest("[hidden]")).toBeNull();
    expect(within(connection).getByText("Why this is here")).toBeTruthy();
    expect(within(connection).getByText("SBIF Facade Grant")).toBeTruthy();
    expect(within(connection).getByText(/published program record/i)).toBeTruthy();
  });
});
