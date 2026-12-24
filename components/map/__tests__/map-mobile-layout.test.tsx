// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import MapSearch from "../MapSearch";
import MapSnapshotPanel from "../MapSnapshotPanel";
import { SearchDock } from "../SearchDock";
import { DEFAULT_STATS } from "../map-helpers";
import {
  DESKTOP_DOSSIER_WRAPPER_CLASS,
  MOBILE_CONTROLS_BOTTOM_REM,
  MOBILE_DOSSIER_WRAPPER_CLASS,
  tailwindSpacingRem,
} from "../map-overlay-layout";

afterEach(cleanup);

function renderSnapshot(): string[] {
  render(
    <MapSnapshotPanel
      areaStats={DEFAULT_STATS}
      snapshotLabel="Near West Side map point"
      snapshotPrograms={[]}
      snapshotTifFinance={null}
      tifFinanceLoading={false}
      zoningInfo={null}
      isGeneratingSnapshot={false}
      onClose={() => {}}
      onDrawArea={() => {}}
      onGenerateSnapshot={() => {}}
    />,
  );
  return screen.getByRole("complementary", { name: "Location Snapshot" }).className.split(/\s+/);
}

describe("mobile map overlay layout", () => {
  it("puts the address search in the page header, off the map", () => {
    render(
      <div>
        <div id="map-search-slot" data-testid="slot" />
      </div>,
    );
    render(
      <div data-testid="map">
        <SearchDock>
          <MapSearch onResult={() => {}} />
        </SearchDock>
      </div>,
    );
    expect(within(screen.getByTestId("slot")).getByRole("textbox")).toBeTruthy();
    expect(within(screen.getByTestId("slot")).getByRole("button", { name: /search/i })).toBeTruthy();
    expect(within(screen.getByTestId("map")).queryByRole("textbox")).toBeNull();
  });

  it("keeps the snapshot sheet and the dossier card below the row of map controls", () => {
    const maxHeight = renderSnapshot().find((value) => /^max-h-\[calc\(100%-\d+rem\)\]$/.test(value));
    expect(Number(maxHeight!.match(/100%-(\d+)rem/)![1])).toBeGreaterThan(MOBILE_CONTROLS_BOTTOM_REM);
    expect(tailwindSpacingRem(MOBILE_DOSSIER_WRAPPER_CLASS, "top")!).toBeGreaterThan(MOBILE_CONTROLS_BOTTOM_REM);
  });

  it("preserves the existing desktop snapshot height rule", () => {
    expect(renderSnapshot()).toContain("md:max-h-[calc(100%-4rem)]");
  });

  it("keeps the desktop dossier card centered", () => {
    const tokens = DESKTOP_DOSSIER_WRAPPER_CLASS.split(/\s+/);
    expect(tokens).toContain("top-1/2");
    expect(tokens).toContain("-translate-y-1/2");
    expect(tailwindSpacingRem(DESKTOP_DOSSIER_WRAPPER_CLASS, "top")).toBeNull();
  });
});
