import path from "node:path";
import { Node, Project, type JsxAttribute, type JsxOpeningElement, type JsxSelfClosingElement } from "ts-morph";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// Each test below does a fresh `vi.resetModules()` + dynamic re-import of
// app/report/page.tsx's whole module graph (required for the seeded-`react`
// technique below to pick up a fresh `useState` closure per render — see
// `renderReportRoute`). That's several hundred transitive modules re-evaluated
// per test; under full-suite contention this comfortably exceeds vitest's
// default 5s test timeout even though each render itself is fast.
vi.setConfig({ testTimeout: 20_000 });
import { INITIAL_WIZARD_STATE } from "@/lib/report-wizard-config";
import type { WizardState } from "@/lib/report-wizard-config";
import { reportEmailGateKey } from "@/lib/report-email";
import { deriveStateSlotOrder } from "@/lib/source-guard/react-state-order";
import { DEFAULT_PERSONA } from "@/lib/personas";
import { DEFAULT_BRIEF_UI_STATE } from "@/lib/report-brief";
import { SUPPORT_ORGANIZATIONS_SECTION_TITLE } from "@/lib/support-organization-copy";
import {
  CONFIRMED_PROGRAMS_SECTION_ID,
  CONFIRMED_PROGRAMS_SECTION_TITLE,
  generateReportData,
  SECTION_IDS,
} from "@/lib/report-engine";
import type { GeneratedReport } from "@/lib/report-engine";
import type { Program } from "@/lib/types";
import catalogPrograms from "@/data/programs-internal.json";
import {
  applyPersonaLens,
  personaSummaryProgramNames,
  personaEmptyProgramsDescription,
  visiblePersonaProgramNames,
} from "@/lib/report-personas";
import { buildContactSheetRows } from "@/lib/report-contact-sheet";
import { encodeWizardState } from "@/lib/url-state";
import {
  CAPITAL_PARTNER_SECTION_ID,
  CAPITAL_PARTNER_SECTION_TITLE,
} from "@/lib/capital-partner-report";

/**
 * Characterization coverage for the LIVE report route — app/report/page.tsx
 * rendering a report end to end.
 *
 * This file predates the fork merge, when the route had its own unexported
 * `ReportDisplay` (a copy of components/report/ReportDisplay.tsx). That copy
 * is gone: the route now renders the one exported component with
 * `surface="live"`. Everything below still asserts on the LIVE route's real
 * output — through the real page, the real props, and the real persona lens
 * — which is exactly what it was for. What it no longer proves is that a
 * second renderer agrees; there is no second renderer.
 * components/report/__tests__/public-report-display.test.tsx covers the same
 * component on the SAVED surface (`surface="saved"`), where several of the
 * branches below deliberately render differently — see
 * docs/report-renderer-unification.md section 3.
 *
 * WHY THIS FILE LOOKS THE WAY IT DOES
 *
 * `ReportDisplay` is a private function in a 6000+ line client page, called
 * from `ReportWizardPage` only after `report` state is set — state that in
 * production is populated by chained `useEffect`s driven by `fetch` calls to
 * half a dozen endpoints (census, zoning, TIF finance, transport, etc.) and
 * `setTimeout` debounces. This repo has no DOM environment (no jsdom, no
 * happy-dom, no testing-library — see components/map/__tests__/map-search.test.tsx
 * for the prior art on that constraint), so `useEffect` bodies never run
 * during `renderToStaticMarkup`, and neither export nor prop exists to force
 * a rendered report into view.
 *
 * The technique below — proven in map-search.test.tsx at a 4-hook scale — is
 * scaled up here to the full set of `useState` calls that unconditionally
 * execute before `ReportDisplay` is reached: `react`'s `useState` is patched
 * to pull from a pre-seeded, ordinally-matched array instead of running the
 * real initializers, while `useEffect`/`useMemo`/`useCallback`/`useRef` stay
 * real (harmless: their effect bodies don't run in a single synchronous
 * render pass, and memo/callback bodies compute correctly off the seeded
 * state). Every OTHER component this file imports that carries its own
 * `useState` — accordions, tooltips, framer-motion, the dozen child
 * components mounted directly under `ReportDisplay` — is mocked to a
 * hookless stub below, both to keep the ordinal slot list to page.tsx's own
 * hooks and to avoid depending on third-party internals this suite doesn't
 * own.
 *
 * MAINTENANCE WARNING — READ BEFORE EDITING app/report/page.tsx
 *
 * `REPORT_WIZARD_PAGE_STATE_ORDER` and `REPORT_DISPLAY_STATE_ORDER` below
 * must exactly match the order `useState` is called in `ReportWizardPage`
 * and `ReportDisplay` — INCLUDING the eight slots that live inside the
 * shared `useVacancySpreadsheetSection` hook, in a file this suite never
 * otherwise mentions. Any added, removed, or reordered `useState` call
 * anywhere on that path — even one completely unrelated to what this file
 * asserts on — desyncs every slot after it.
 *
 * R3: that desync used to be able to happen SILENTLY. A same-shape swap
 * (two adjacent `useState(false)` calls trading places) fed every later slot
 * the wrong value with no error, and the suite could stay green while
 * asserting on a render that no longer matched production. The first test
 * below now DERIVES the real call order from the real source
 * (lib/source-guard/react-state-order.ts walks each component body in order,
 * expanding `useVacancySpreadsheetSection` at its call site) and compares it
 * to the two arrays. A desync is now a loud, specific failure that prints
 * the order these arrays should hold.
 *
 * So: if that first test goes red, do not adjust the assertion. Copy the
 * derived order it prints into the arrays below, in the SAME commit as the
 * source change. The arrays stay hand-written because they also carry the
 * seed VALUES and their types (`defaultSlotValues`), which no derivation can
 * supply — the derivation guarantees only that their ORDER is honest.
 *
 * WHAT THIS FILE COVERS
 *   - Sections render in `report.sections` array order (engine order),
 *     regardless of disclosure state.
 *   - Prohibited eligibility-determination phrases ("appears eligible",
 *     "high match", dollar-figure benefit claims, etc.) do not reach the
 *     live route's rendered HTML, for a legacy-shaped report that carries
 *     every one of those fields — i.e. this proves `ReportDisplay` in
 *     page.tsx actually calls `normalizePublicReportForDisplay` and doesn't
 *     read the raw legacy fields anywhere in its own JSX, not just that the
 *     normalizer function is correct in isolation (already covered by
 *     lib/__tests__/public-report-safety.test.ts) or that the OTHER renderer
 *     is safe (public-report-display.test.tsx).
 *   - The zoning-review + stage-handoff surface (`ZoningReviewQuestions`)
 *     mounts, with the right props, exactly when `metadata.zoneClass` is
 *     present, and does not mount when it is absent.
 *   - Disclosure state: the first two sections and the two
 *     `ALWAYS_OPEN_SECTIONS` titles ("Programs Mapped at This Address",
 *     the support-organizations title) render open; a later, ordinary
 *     section renders collapsed — matching app/report/page.tsx ~4222-4234.
 *
 * WHAT THIS FILE DOES NOT COVER
 *   - Anything behind a click, toggle, or fetch: expand/collapse
 *     interaction, the email gate, refine, save/share, the vacancy
 *     spreadsheet export, admin ownership loading. No DOM environment means
 *     no events fire; `renderToStaticMarkup` is markup only.
 *   - The dozen mocked child components' own rendering (AdminOwnershipPanel,
 *     CapitalPartnerHandoff, ZoningReviewQuestions itself, etc.) — those
 *     have, or should have, their own test files. This file only proves
 *     `ReportDisplay` decides to mount them, with which props, under which
 *     conditions.
 *   - The wizard-step UI (address entry, industry/budget/etc. steps) that
 *     `ReportWizardPage` renders before `report` is set — out of scope for
 *     "the live report route's renderer."
 */

vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "unauthenticated", data: null }),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("framer-motion", () => ({
  motion: {
    div: ({
      children,
      initial: _initial,
      animate: _animate,
      exit: _exit,
      transition: _transition,
      ...rest
    }: Record<string, unknown> & { children?: React.ReactNode }) => (
      <div {...rest}>{children as React.ReactNode}</div>
    ),
  },
  AnimatePresence: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/ui/accordion", () => ({
  Accordion: ({ children, className }: { children?: React.ReactNode; className?: string }) => (
    <div data-stub="accordion" className={className}>{children}</div>
  ),
  AccordionItem: ({ children, className }: { children?: React.ReactNode; className?: string }) => (
    <div data-stub="accordion-item" className={className}>{children}</div>
  ),
  AccordionTrigger: ({ children, className }: { children?: React.ReactNode; className?: string }) => (
    <div data-stub="accordion-trigger" className={className}>{children}</div>
  ),
  AccordionContent: ({ children, className }: { children?: React.ReactNode; className?: string }) => (
    <div data-stub="accordion-content" className={className}>{children}</div>
  ),
}));

vi.mock("@/components/zoning/ZoningReviewQuestions", () => ({
  ZoningReviewQuestions: (props: {
    zoneClass: string;
    address?: string;
    businessType?: string;
    siteSpecificOrdinanceUrl?: string;
  }) => (
    <div
      data-testid="stub-zoning-review-questions"
      data-zone-class={props.zoneClass}
      data-address={props.address ?? ""}
      data-business-type={props.businessType ?? ""}
      data-ordinance-url={props.siteSpecificOrdinanceUrl ?? ""}
    />
  ),
}));

vi.mock("@/components/report/ReportZoningMap", () => ({
  default: () => <div data-testid="stub-report-zoning-map" />,
}));

vi.mock("@/components/report/CrossLinkBanner", () => ({
  InlineCrossLinkBanner: ({ pin }: { pin?: string | null }) => (
    <div data-testid="stub-inline-cross-link" data-pin={pin ?? ""} />
  ),
}));

vi.mock("@/components/report/ReportEmailGate", () => ({
  ReportEmailGate: () => <div data-testid="stub-report-email-gate" />,
}));

vi.mock("@/components/concierge/SiteConciergeProvider", () => ({
  ConciergePageContextBridge: () => <div data-testid="stub-concierge-bridge" />,
}));

vi.mock("@/components/report/RefineValuePanel", () => ({
  RefineValuePanel: () => <div data-testid="stub-refine-value-panel" />,
}));

vi.mock("@/components/report/PersonaChips", () => ({
  PersonaChips: () => <div data-testid="stub-persona-chips" />,
}));

vi.mock("@/components/report/GroupedReportDetail", () => ({
  GroupedReportDetail: () => <div data-testid="stub-grouped-report-detail" />,
}));

vi.mock("@/components/incentive-preparation/StartPreparationPacketButton", () => ({
  StartPreparationPacketButton: () => <div data-testid="stub-start-preparation-packet" />,
}));

vi.mock("@/components/report/AdminOwnershipPanel", () => ({
  AdminOwnershipPanel: () => <div data-testid="stub-admin-ownership-panel" />,
}));

vi.mock("@/components/report/CapitalPartnerHandoff", () => ({
  CapitalPartnerHandoff: () => <div data-testid="stub-capital-partner-handoff" />,
}));

vi.mock("@/components/workspace/SaveReportModal", () => ({
  SaveReportModal: () => <div data-testid="stub-save-report-modal" />,
}));

/**
 * `useState` call order inside `ReportWizardPage`, app/report/page.tsx
 * lines 656-1443. Extracted mechanically (regex over that line range for
 * `const [x, setX] = useState`) rather than by eye — see the maintenance
 * warning above for how to regenerate this if it drifts. Gate review
 * follow-up round 1, MINOR-1: this range (and the two others above/below)
 * was previously self-contradicting AND wrong even on its own terms — the
 * old `~622-1290` upper bound silently excluded the last two real
 * useStates in this function (`corridorAutoGenerated` at L1403,
 * `shareAutoGenerated` at L1443); the array below was correct anyway only
 * because it was hand-verified against the real source, not derived from
 * the stated range.
 *
 * gate-persona-lens-sunset round: `"persona"` MOVED here from
 * `REPORT_DISPLAY_STATE_ORDER` below — the state itself was lifted from
 * `ReportDisplay` up to `ReportWizardPage` so `ReportEmailGate` (a sibling
 * of `ReportDisplay`, not a child) can commit a persona choice into the
 * same value `ReportDisplay` renders from. Same slot count overall, just a
 * different owning component — see `ReportDisplay`'s new `persona`/
 * `onPersonaSelect` PROPS (no longer its own `useState`).
 */
const REPORT_WIZARD_PAGE_STATE_ORDER = [
  "wizardState",
  "currentStepIndex",
  "direction",
  "report",
  "isGenerating",
  "hasRefinedInstantReport",
  "revealedReportKey",
  "persona",
  // review9 (sunset /qualify + vacant-sites report cross-links): the sticky
  // cross-link bar's caller-owned dismissal/auto-hide state
  // (`crossLinkDismissed`, `bottomZoneInView`) was removed from
  // ReportWizardPage along with StickyCrossLinkBanner itself — see
  // components/report/CrossLinkBanner.tsx.
  "compareMode",
  "compareReport",
  "compareAddressInput",
  "compareGeocoding",
  "compareGeoResult",
  "compareZones",
  "compareZoneNames",
  "compareZoneUnknowns",
  "compareCensus",
  "compareZoning",
  "compareZoningKey",
  "compareParcel",
  "compareNeighborhoodEconomics",
  "compareNeighborhoodEconomicsZip",
  // review6 S11 (CRITICAL, S1 reopened): "programs" (client-side
  // Program[] state) removed here — report generation moved server-side
  // (POST /api/report/generate); this slot no longer exists in
  // ReportWizardPage. Removed from this order array in the SAME change,
  // per this file's own maintenance warning above.
  "zones",
  "zoneNames",
  "zoneUnknowns",
  "zoneCheckedAt",
  "censusData",
  "cityZoning",
  "cityZoningKey",
  "parcelData",
  "parcelLookupComplete",
  "districtsData",
  "stackingRules",
  "communityAssets",
  "localBusinessSupport",
  "siteSignals",
  "transportAccess",
  "mobilityAccess",
  "areaStats",
  "corridorMetric",
  "corridorOwnerClusters",
  "corridorLoading",
  "neighborhoodEconomics",
  "neighborhoodEconomicsZip",
  "addressInput",
  "geocodeResult",
  "isGeocoding",
  "geocodeError",
  "instantLoading",
  "reverseZip",
  // R1 finding 1 follow-up: `retryNonce` — the monotonic counter that makes
  // the corridor/shared-report "Try again" actually re-run generation (the old
  // `setCorridorAutoGenerated(false)` re-arm was a no-op, because that flag is
  // already false after a failure). It sits HERE, not at the end, because the
  // corridor effect's dep array reads it and so it must be declared above that
  // effect. Every slot below shifts by one; they are seeded by position from
  // this array, so the shift is correct as long as the two move together.
  "retryNonce",
  "corridorAutoGenerated",
  "shareAutoGenerated",
  // R1 finding 1 (the infinite spinner): `reportError` — which
  // generateReportRemote path failed, so /report can render an honest retry
  // card instead of a spinner that never resolves. Declared LAST in
  // `ReportWizardPage`, immediately after `shareAutoGenerated`, precisely so
  // this array only GROWS by one at the end: no existing wizard-page ordinal
  // moves, and every REPORT_DISPLAY_STATE_ORDER slot shifts by exactly one
  // through the FULL_STATE_ORDER concat below, automatically. See the source's
  // own "ORDINAL PLACEMENT" comment in app/report/page.tsx.
  "reportError",
] as const;

/**
 * `useState` call order inside `ReportDisplay`, app/report/page.tsx (continues
 * the SAME shared slot counter, since the mocked `useState` is a single
 * module-level function shared by every component in the render tree —
 * `ReportDisplay` is rendered as a child of `ReportWizardPage` within the
 * same synchronous pass).
 *
 * gate-persona-lens-sunset round: `"persona"` REMOVED from here — moved to
 * `REPORT_WIZARD_PAGE_STATE_ORDER` above. `ReportDisplay` no longer calls
 * `useState` for it; it receives `persona` as a prop instead.
 *
 * Fork-unification round (the merge): this list now describes
 * components/report/ReportDisplay.tsx, not a function inside
 * app/report/page.tsx — see STATE_ORDER_TARGETS above. One slot is NEW:
 * `uncontrolledPersona`. The survivor supports both the live surface
 * (persona supplied as a prop by `ReportWizardPage`, whose own `persona`
 * slot is still the one seeded above) and a saved report (which owns the
 * value itself). The `useState` backing the uncontrolled case runs
 * unconditionally — a conditional hook would break the ordinals here as
 * surely as it would break React — so it takes a slot on BOTH surfaces and
 * is simply ignored on the live one.
 *
 * Fork-unification round: `isExportingVacancySpreadsheet` through
 * `vacancySpreadsheetError` (4 slots) used to be `ReportDisplay`'s own
 * `useState` calls; they're now dispatched from INSIDE the shared
 * `useVacancySpreadsheetSection` hook (components/report/
 * useVacancySpreadsheetSection.ts), called once from `ReportDisplay` at the
 * exact point these 4 used to sit. React's hook dispatcher — and this
 * file's seeded mock, which is just a shared module-level counter — do not
 * care whether a `useState` call is textually inside the component or
 * inside a custom hook the component calls: the call happens at the same
 * point in the same render pass either way, so the ordinal slot list still
 * has to be regenerated by walking the ACTUAL call sequence, not just this
 * file's own line range. The hook also introduces 4 genuinely NEW slots
 * (`savedAreaPermitAnalysis` through `savedAreaVisibleVacancyCount`) that
 * `ReportDisplay` never had before — parity-by-construction with the
 * area-analysis workstation now reachable from this fork; see
 * docs/persona-report-parity.md.
 */
const REPORT_DISPLAY_STATE_ORDER = [
  "linkCopied",
  "emailDialogOpen",
  "isEditingSummary",
  "saveModalOpen",
  // useVacancySpreadsheetSection's own useState order (8 slots) — see the
  // maintenance warning above. Regenerate this whole run if that hook's
  // internal useState order ever changes.
  "isExportingVacancySpreadsheet",
  "isLoadingVacancySpreadsheet",
  "vacancySpreadsheetFeatures",
  "vacancySpreadsheetError",
  "savedAreaPermitAnalysis",
  "savedAreaPermitError",
  "isLoadingSavedAreaPermit",
  "savedAreaVisibleVacancyCount",
  "editedSummaryText",
  // Uncontrolled-persona fallback (see the note above). Inert here: the
  // page passes `persona` as a prop, so this slot's value is never read.
  "uncontrolledPersona",
  "expandedSections",
  "downloadGateOpen",
  // spec v2 item 5 (The Brief): a single new useState slot, added
  // immediately after downloadGateOpen in the source — see the
  // maintenance warning above for why this array must move in the SAME
  // commit as the source addition.
  "briefState",
  "adminOwnershipStatus",
  "adminOwnershipMatch",
  "adminOwnershipTopClusters",
] as const;

const FULL_STATE_ORDER = [
  ...REPORT_WIZARD_PAGE_STATE_ORDER,
  ...REPORT_DISPLAY_STATE_ORDER,
];

/**
 * The render path the seeded counter actually walks: `ReportWizardPage`'s
 * own state, then `ReportDisplay`'s, with the shared vacancy hook expanded
 * where it is called. Kept beside the arrays it validates.
 */
const STATE_ORDER_TARGETS = [
  { filePath: "app/report/page.tsx", functionName: "ReportWizardPage" },
  // Fork-unification round: `ReportDisplay` no longer lives in
  // app/report/page.tsx. The private copy was deleted and /report now
  // renders the one exported component, so the second half of the seeded
  // slot walk reads that file instead. The render path this harness walks
  // is unchanged — `ReportWizardPage` still renders `ReportDisplay` as a
  // child inside the same synchronous pass, and the mocked `useState` is
  // still one shared module-level counter, so the ordinals continue across
  // the file boundary exactly as they continued across the function
  // boundary before.
  { filePath: "components/report/ReportDisplay.tsx", functionName: "ReportDisplay" },
] as const;

const STATE_ORDER_EXPANDED_HOOKS = [
  {
    name: "useVacancySpreadsheetSection",
    filePath: "components/report/useVacancySpreadsheetSection.ts",
  },
] as const;

/**
 * Fork-unification follow-up (parity review, 2026-09-03).
 *
 * The survivor supports a CONTROLLED persona (this page owns the state, so
 * `ReportEmailGate` — a SIBLING of the renderer, not a child — can commit
 * into it) and an UNCONTROLLED one (a saved report resolves `?persona=` and
 * the stored session choice itself, in a mount effect). The live route must
 * be controlled at EVERY call site: the private renderer this replaced
 * defaulted `persona` to DEFAULT_PERSONA with no state and no effect behind
 * it, so its two `compact` compare panes never read the URL. Leaving those
 * panes without the prop drops them into the uncontrolled mode, where the
 * mount effect reads `?persona=` into a pane that renders no chips and
 * offers no escape back to "All".
 *
 * This is pinned structurally rather than by render because a render cannot
 * see it: the uncontrolled read lives in a `useEffect`, and every test in
 * this file renders with `renderToStaticMarkup`, where no effect body runs.
 * A new call site that forgets the prop fails here.
 */
describe("every live ReportDisplay call site is persona-CONTROLLED", () => {
  const PAGE_PATH = "app/report/page.tsx";
  const pageSource = new Project({
    skipAddingFilesFromTsConfig: true,
    compilerOptions: { allowJs: false },
  }).addSourceFileAtPath(path.resolve(__dirname, "../../..", PAGE_PATH));

  const callSites: (JsxOpeningElement | JsxSelfClosingElement)[] = [];
  for (const node of pageSource.getDescendants()) {
    const element = Node.isJsxSelfClosingElement(node)
      ? node
      : Node.isJsxElement(node)
        ? node.getOpeningElement()
        : null;
    if (element && element.getTagNameNode().getText() === "ReportDisplay") {
      callSites.push(element);
    }
  }

  const attributesOf = (
    element: JsxOpeningElement | JsxSelfClosingElement,
  ): JsxAttribute[] => element.getAttributes().filter(Node.isJsxAttribute);

  it("finds the route's real call sites (sanity: the report plus both compare panes)", () => {
    expect(callSites.length).toBe(3);
  });

  it("passes `persona` at every one, so the uncontrolled mount effect never runs on /report", () => {
    for (const callSite of callSites) {
      const attributeNames = attributesOf(callSite).map((attribute) =>
        attribute.getNameNode().getText(),
      );

      expect(
        attributeNames,
        "A ReportDisplay on /report is missing `persona`. Without it the " +
          "renderer falls back to its UNCONTROLLED persona mode, whose mount " +
          "effect reads ?persona= off the URL — correct for a saved report, " +
          "wrong for every surface on this page. The compare panes pass " +
          "persona={DEFAULT_PERSONA}, which is what the private renderer " +
          "this replaced did by construction. See " +
          "docs/report-renderer-unification.md section 4.",
      ).toContain("persona");
    }
  });

  it("hands the compare panes the default lens and no committer, exactly as the private renderer did", () => {
    const comparePanes = callSites.filter((callSite) =>
      attributesOf(callSite).some(
        (attribute) => attribute.getNameNode().getText() === "compact",
      ),
    );
    expect(comparePanes.length).toBe(2);

    for (const pane of comparePanes) {
      const attributes = attributesOf(pane);
      const persona = attributes.find(
        (attribute) => attribute.getNameNode().getText() === "persona",
      );
      expect(persona?.getInitializer()?.getText()).toBe("{DEFAULT_PERSONA}");
      // No committer either: a compare pane shows no chips, so there is
      // nothing to commit — the private renderer defaulted this to a no-op.
      expect(
        attributes.map((attribute) => attribute.getNameNode().getText()),
      ).not.toContain("onPersonaSelect");
    }
  });
});

describe("ordinal useState harness stays in sync with the real source (R3)", () => {
  const derived = deriveStateSlotOrder(
    path.resolve(__dirname, "../../.."),
    STATE_ORDER_TARGETS,
    STATE_ORDER_EXPANDED_HOOKS,
  );

  it("finds a real slot list (sanity: the derivation located both components and the shared hook)", () => {
    expect(derived.length).toBeGreaterThan(50);
    // The eight slots that live outside page.tsx entirely — the ones the
    // harness's own comment warns can desync it from a file it never names.
    expect(derived).toContain("savedAreaVisibleVacancyCount");
    expect(derived).toContain("isExportingVacancySpreadsheet");
  });

  it("matches FULL_STATE_ORDER exactly, slot for slot", () => {
    expect(
      derived,
      "The seeded useState slot order in this file no longer matches the real " +
        "call order in app/report/page.tsx + " +
        "components/report/useVacancySpreadsheetSection.ts. Every slot after " +
        "the first difference is being seeded with the WRONG value, and a " +
        "same-shape swap would otherwise have passed silently. Update " +
        "REPORT_WIZARD_PAGE_STATE_ORDER / REPORT_DISPLAY_STATE_ORDER in this " +
        "file to the derived order — and add any new name to " +
        "defaultSlotValues() — in the same commit as the source change:\n" +
        JSON.stringify(derived, null, 2),
    ).toEqual([...FULL_STATE_ORDER]);
  });

  it("seeds a value for every derived slot (a new useState needs a new default)", () => {
    const defaults = defaultSlotValues();
    const missing = derived.filter((name) => !(name in defaults));
    expect(
      missing,
      `defaultSlotValues() has no seed for: ${missing.join(", ")}. An unseeded ` +
        "slot renders as undefined, which is exactly the silent failure this " +
        "harness is prone to.",
    ).toEqual([]);
  });
});

type StateSlotName = (typeof FULL_STATE_ORDER)[number];

function defaultSlotValues(): Record<StateSlotName, unknown> {
  return {
    wizardState: INITIAL_WIZARD_STATE,
    currentStepIndex: 0,
    direction: 1,
    report: null,
    isGenerating: false,
    hasRefinedInstantReport: false,
    revealedReportKey: null,
    compareMode: false,
    compareReport: null,
    compareAddressInput: "",
    compareGeocoding: false,
    compareGeoResult: null,
    compareZones: null,
    compareZoneNames: null,
    compareZoneUnknowns: [],
    compareCensus: null,
    compareZoning: null,
    compareZoningKey: null,
    compareParcel: null,
    compareNeighborhoodEconomics: null,
    compareNeighborhoodEconomicsZip: null,
    zones: null,
    zoneNames: null,
    zoneUnknowns: [],
    zoneCheckedAt: null,
    censusData: null,
    cityZoning: null,
    cityZoningKey: null,
    parcelData: null,
    parcelLookupComplete: false,
    districtsData: null,
    stackingRules: null,
    communityAssets: null,
    localBusinessSupport: undefined,
    siteSignals: undefined,
    transportAccess: undefined,
    mobilityAccess: undefined,
    areaStats: null,
    corridorMetric: null,
    corridorOwnerClusters: [],
    corridorLoading: false,
    neighborhoodEconomics: null,
    neighborhoodEconomicsZip: null,
    addressInput: "",
    geocodeResult: null,
    isGeocoding: false,
    geocodeError: null,
    instantLoading: false,
    reverseZip: null,
    corridorAutoGenerated: false,
    shareAutoGenerated: false,
    reportError: null,
    retryNonce: 0,
    linkCopied: false,
    emailDialogOpen: false,
    isEditingSummary: false,
    saveModalOpen: false,
    isExportingVacancySpreadsheet: false,
    isLoadingVacancySpreadsheet: false,
    vacancySpreadsheetFeatures: null,
    vacancySpreadsheetError: null,
    savedAreaPermitAnalysis: null,
    savedAreaPermitError: null,
    isLoadingSavedAreaPermit: false,
    savedAreaVisibleVacancyCount: 24,
    editedSummaryText: "",
    persona: DEFAULT_PERSONA,
    uncontrolledPersona: DEFAULT_PERSONA,
    // Left at the real default ({}) deliberately: this is exactly what lets
    // `isSectionOpen` fall through to its idx<2 / ALWAYS_OPEN_SECTIONS rule,
    // which is the behavior under test.
    expandedSections: {},
    downloadGateOpen: false,
    briefState: DEFAULT_BRIEF_UI_STATE,
    adminOwnershipStatus: "idle",
    adminOwnershipMatch: null,
    adminOwnershipTopClusters: [],
  };
}

/**
 * Renders the live route (`app/report/page.tsx`'s default export) with
 * `report` state seeded directly to `report`, bypassing the fetch/effect
 * pipeline that populates it in production. `wizardState` is seeded to stay
 * consistent with `report.metadata`; `revealedReportKey` is seeded to match
 * so the (mocked) email gate doesn't need to factor into what's asserted.
 */
async function renderReportRoute(
  report: GeneratedReport,
  wizardState: WizardState,
  extraOverrides: Partial<Record<StateSlotName, unknown>> = {},
): Promise<string> {
  const overrides: Partial<Record<StateSlotName, unknown>> = {
    wizardState,
    report,
    revealedReportKey: reportEmailGateKey(report),
    ...extraOverrides,
  };
  const values = { ...defaultSlotValues(), ...overrides };
  const seeds = FULL_STATE_ORDER.map((name) => values[name]);

  vi.resetModules();
  vi.doMock("react", async (importOriginal) => {
    const actual = await importOriginal<typeof import("react")>();
    let slot = 0;
    return { ...actual, useState: () => [seeds[slot++], () => {}] };
  });
  const { default: ReportPageWrapper } = await import("../page");
  const html = renderToStaticMarkup(<ReportPageWrapper />);
  vi.doUnmock("react");
  vi.resetModules();
  return html;
}

const BASE_WIZARD_STATE: WizardState = {
  ...INITIAL_WIZARD_STATE,
  reportType: "site-incentives",
  address: "100 E Test St",
  lat: 41.8,
  lon: -87.6,
};

function baseSections(zoneClass: string | undefined): GeneratedReport["sections"] {
  return [
    {
      title: "Site Overview",
      description: "Factual context for this address.",
      items: [{ label: "Community Area", value: "South Chicago" }],
    },
    {
      title: "Zoning & Use Starting Point",
      description: "Published zoning classification for this parcel.",
      items: zoneClass
        ? [{
            label: "City Zoning Classification",
            value: zoneClass,
            url: "https://gisapps.chicago.gov/zoning",
          }]
        : [],
    },
    {
      // Index 2 — beyond the idx<2 default-open range, so staying open here
      // only happens through ALWAYS_OPEN_SECTIONS, not the generic rule.
      title: "Programs Mapped at This Address",
      description: "Appears eligible for a potential incentive of $40,000.",
      items: [
        {
          label: "High Match Legacy Program with projected incentive of $30,000",
          value: "$25,000 possible benefit",
          detail: "You qualify for a possible incentive of $20,000.",
          programId: "legacy-program",
          confidenceLabel: "High Match",
          whyOneLine: "You qualify based on this location.",
          matchedRules: [
            "You qualify for a possible incentive of $15,000 because you plan to hire.",
          ],
          notVerified: [
            "High Match; confirm projected incentive of $12,000 and payroll records.",
          ],
          eligibilityRules: [
            { description: "Eligible applicants must be in good standing.", required: true },
          ],
          sourceUrl: "https://example.com/legacy-program",
        },
      ],
    },
    {
      // Index 3 — not in ALWAYS_OPEN_SECTIONS, not idx<2: must render
      // collapsed by default.
      title: "Upcoming Deadlines Near This Address",
      items: [{
        label: "Test Program application deadline",
        value: "December 15, 2026",
        detail: "Confirm the current filing window.",
        programId: "deadline-program",
      }],
    },
    {
      title: SUPPORT_ORGANIZATIONS_SECTION_TITLE,
      description: "Local organizations that provide free advising and application assistance.",
      items: [
        { label: "Local Support in South Chicago", value: "1 organization" },
        {
          label: "Example Support Org",
          value: "Primary local access point",
          detail: "Published support services: Business advising",
          url: "https://example.com/support-org",
        },
      ],
    },
  ];
}

function buildReport(
  options: { zoneClass?: string; withStartHere?: boolean } = {},
): GeneratedReport {
  const zoneClass = options.zoneClass;
  return {
    title: "Eligible Incentive Programs",
    subtitle: "Appears eligible based on location",
    reportType: "site-incentives",
    generatedAt: "2026-08-01T00:00:00.000Z",
    summary: "You may qualify for a High Match program with a possible benefit of $25,000-$50,000.",
    verdict: {
      signal: "strong",
      headline: "High Match with a potential incentive of $50,000",
      subheadline: "You qualify for an estimated $25,000 benefit",
      topReasons: ["Appears eligible for a benefit range of $25,000-$50,000"],
    },
    sections: baseSections(zoneClass),
    recommendedActions: [
      {
        label: "Claim a possible $25,000 incentive",
        description: "You qualify for a projected award of $25,000.",
        priority: "high",
      },
    ],
    actionRoadmap: [
      {
        tier: "do-this-week",
        label: "Pursue an estimated $50,000 benefit",
        description: "Appears eligible for a potential incentive of $50,000.",
        callScript: "Tell them you qualify for up to $50,000.",
      },
    ],
    metadata: {
      address: "100 E Test St",
      industry: "retail",
      ...(zoneClass ? { zoneClass, zoneType: "Business" } : {}),
    },
    ...(options.withStartHere
      ? {
          startHere: {
            primary: {
              label: "Call Test Agency about the TIF Program",
              description: "A test program that reimburses a share of facade costs.",
              kind: "call-agency",
              programId: "tif",
              contact: { agency: "Test Agency", abbreviation: "TA", phone: "312-555-0000" },
            },
            secondary: [],
            evidence: [],
            unresolvedQuestions: [],
            audience: "site-incentives",
          },
        }
      : {}),
  } as unknown as GeneratedReport;
}

function boardParityReport(): GeneratedReport {
  const report = buildReport({ zoneClass: "B3-2", withStartHere: true });
  return {
    ...report,
    executiveSummary: {
      zoneCount: 3,
      topPrograms: [],
      topActions: [],
      whyTheseMatter: "Canonical executive-summary copy that persona boards must replace.",
    },
    sections: [
      { id: SECTION_IDS.projectIntake, title: "Project Intake", description: "Extra", items: [{ label: "Project goal", value: "Rehab" }] },
      { id: SECTION_IDS.siteFacts, title: "Site Facts", description: "", items: [{ label: "Parcel", value: "20-01-100-001" }] },
      { id: SECTION_IDS.logisticsAccess, title: "Logistics Access", description: "", items: [{ label: "Nearest 'L'", value: "79th · 1.2 mi" }] },
      { id: SECTION_IDS.civicRepresentation, title: "Civic Representation", description: "", items: [{ label: "Ward", value: "6 · Ald. Hall" }] },
      { id: SECTION_IDS.zoningUseStartingPoint, title: "Zoning & Use Starting Point", description: "", items: [{ label: "City Zoning Classification", value: "B3-2" }] },
      { id: SECTION_IDS.neighborhoodEconomicContext, title: "Neighborhood Economic Context", description: "", items: [{ label: "Median income", value: "$50,000" }] },
      {
        id: CONFIRMED_PROGRAMS_SECTION_ID,
        title: CONFIRMED_PROGRAMS_SECTION_TITLE,
        description: "",
        items: [
          { label: "SBIF Facade Grant", value: "Review published terms", programId: "sbif", detail: "Funds permanent building improvements.", matchExplanation: { whyItAppears: ["Matches the rehabilitation goal"], knownFromPublicData: [], basedOnUserAnswers: [], stillToConfirm: [], currentDocumentsToGather: [], confirmWith: [] } },
          { label: "TIF District Program", value: "Review published terms", programId: "tif", detail: "Negotiated capital support.", matchExplanation: { whyItAppears: ["Mapped TIF district"], knownFromPublicData: [], basedOnUserAnswers: [], stillToConfirm: [], currentDocumentsToGather: [], confirmWith: [] } },
          { label: "SSA Rebate", value: "Review published terms", programId: "ssa", detail: "Corridor rebate.", matchExplanation: { whyItAppears: ["Mapped SSA"], knownFromPublicData: [], basedOnUserAnswers: [], stillToConfirm: [], currentDocumentsToGather: [], confirmWith: [] } },
        ],
      },
      { id: SECTION_IDS.documentReadinessChecklist, title: "Document Readiness Checklist", description: "Duplicate engine surface", items: [{ label: "Old duplicate", value: "" }] },
      { id: CAPITAL_PARTNER_SECTION_ID, title: CAPITAL_PARTNER_SECTION_TITLE, description: "", items: [{ label: "Greenwood Archer Capital", value: "CDFI" }] },
      { id: SECTION_IDS.incentiveZoneCoverage, title: "Incentive Zone Coverage & Program Interactions", description: "Extra", items: [{ label: "Zone interaction", value: "" }] },
      { id: SECTION_IDS.requiredDocuments, title: "Required Documents", description: "Extra", items: [{ label: "Old document block", value: "" }] },
      {
        id: SECTION_IDS.upcomingDeadlines,
        title: "Upcoming Deadlines Near This Address",
        description: "Extra",
        items: [
          { label: "SBIF application window — South Chicago", value: "2026-10-01", deadlineKind: "sbif_window", deadlineDate: "2026-10-01", deadlineWindowEnd: "2026-10-30" },
          { label: "South Chicago TIF expiration", value: "2027-12-31", deadlineKind: "tif_expiration", deadlineDate: "2027-12-31" },
          { label: "Leaked Program Deadline", value: "2026-12-15", programId: "sba7a", deadlineKind: "program_deadline", deadlineDate: "2026-12-15" },
        ],
      },
      ...baseSections("B3-2").filter((section) => section.title === SUPPORT_ORGANIZATIONS_SECTION_TITLE),
    ],
    dataSources: [{ id: "city", label: "City of Chicago", description: "Public records" }],
    corridorInvestment: {
      communityArea: "Chatham",
      source: "FFIEC CRA Aggregate Table A1-1",
      series: [{ year: 2024, smallBusinessLoanCount: 40, smallBusinessLoanDollars: 9_000_000 }],
    },
  } as GeneratedReport;
}

const PROHIBITED_DETERMINATIONS =
  /appears eligible|may qualify|you qualify|eligible incentive programs|high match|medium match/i;

function sectionAnchor(title: string): string {
  if (title === SUPPORT_ORGANIZATIONS_SECTION_TITLE) return "your-support-network";
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** The class attribute React emitted on the `<div id="...">` section wrapper. */
function sectionWrapperClasses(html: string, anchor: string): string {
  const match = html.match(new RegExp(`<div id="${anchor}" class="([^"]*)"`));
  expect(match, `rendered section wrapper for #${anchor}`).toBeTruthy();
  return match![1];
}

describe("live report route renderer (app/report/page.tsx ReportDisplay)", () => {
  it("removes site activity context and carries the resolved parcel into the permit-analysis CTA", async () => {
    const report = buildReport({ zoneClass: "B3-2" });
    const html = await renderReportRoute(report, BASE_WIZARD_STATE, {
      parcelData: { pin: "20363230080000", addressMatch: "verified" },
    });

    expect(html).not.toContain("Site activity context");
    expect(html).toContain('data-testid="stub-inline-cross-link"');
    expect(html).toContain('data-pin="20363230080000"');
  });

  it("does not carry a known address-mismatched parcel into permit analysis", async () => {
    const report = buildReport({ zoneClass: "B3-2" });
    const html = await renderReportRoute(report, BASE_WIZARD_STATE, {
      parcelData: { pin: "20363230080000", addressMatch: "mismatch" },
    });

    expect(html).toContain('data-testid="stub-inline-cross-link"');
    expect(html).toContain('data-pin=""');
    expect(html).not.toContain('data-pin="20363230080000"');
  });

  it("renders sections in engine order (report.sections array order)", async () => {
    const report = buildReport({ zoneClass: "B3-2" });
    const html = await renderReportRoute(report, BASE_WIZARD_STATE);

    const anchors = report.sections.map((s) => sectionAnchor(s.title));
    const positions = anchors.map((anchor) => {
      const idx = html.indexOf(`id="${anchor}"`);
      expect(idx, `section anchor #${anchor} present in output`).toBeGreaterThanOrEqual(0);
      return idx;
    });

    for (let i = 1; i < positions.length; i++) {
      expect(positions[i]).toBeGreaterThan(positions[i - 1]);
    }
  });

  it("keeps prohibited eligibility-determination phrases and dollar claims out of the rendered HTML", async () => {
    const report = buildReport({ zoneClass: "B3-2" });
    const html = await renderReportRoute(report, BASE_WIZARD_STATE);

    expect(html).not.toMatch(PROHIBITED_DETERMINATIONS);
    expect(html).not.toContain("$50,000");
    expect(html).not.toContain("$25,000");
    expect(html).not.toContain("$30,000");
    expect(html).not.toContain("$20,000");
    expect(html).not.toContain("$15,000");
    expect(html).not.toContain("$12,000");
    expect(html).not.toContain("$40,000");
    expect(html).toContain("Review published terms");
  });

  it("mounts the zoning-review + stage-handoff surface when metadata.zoneClass is present", async () => {
    const report = buildReport({ zoneClass: "B3-2" });
    const html = await renderReportRoute(report, BASE_WIZARD_STATE);

    expect(html).toContain('data-testid="stub-zoning-review-questions"');
    expect(html).toContain('data-zone-class="B3-2"');
    expect(html).toContain('data-address="100 E Test St"');
    expect(html).toContain('data-business-type="retail"');
    expect(html).toContain('data-ordinance-url="https://gisapps.chicago.gov/zoning"');
  });

  it("does not mount the zoning-review surface when metadata.zoneClass is absent", async () => {
    const report = buildReport({});
    const html = await renderReportRoute(report, BASE_WIZARD_STATE);

    expect(html).not.toContain('data-testid="stub-zoning-review-questions"');
  });

  it("opens the first two sections and both ALWAYS_OPEN_SECTIONS titles by default", async () => {
    const report = buildReport({ zoneClass: "B3-2" });
    const html = await renderReportRoute(report, BASE_WIZARD_STATE);

    // idx 0: "Site Overview" — open via idx<2
    expect(sectionWrapperClasses(html, "site-overview")).not.toContain(
      "report-section-collapsed",
    );
    // idx 1: "Zoning & Use Starting Point" — open via idx<2
    expect(sectionWrapperClasses(html, "zoning-use-starting-point")).not.toContain(
      "report-section-collapsed",
    );
    // idx 2: "Programs Mapped at This Address" — open ONLY via
    // ALWAYS_OPEN_SECTIONS (idx<2 does not apply at index 2)
    expect(
      sectionWrapperClasses(html, "programs-mapped-at-this-address"),
    ).not.toContain("report-section-collapsed");
    // support-network section — open via ALWAYS_OPEN_SECTIONS
    expect(sectionWrapperClasses(html, "your-support-network")).not.toContain(
      "report-section-collapsed",
    );
  });

  it("collapses an ordinary section beyond the first two by default", async () => {
    const report = buildReport({ zoneClass: "B3-2" });
    const html = await renderReportRoute(report, BASE_WIZARD_STATE);

    // idx 3: "Upcoming Deadlines Near This Address" — not idx<2, not in
    // ALWAYS_OPEN_SECTIONS: must render collapsed by default. Content stays
    // in the DOM (progressive disclosure, not hidden) so the deadline text
    // itself must still be present.
    expect(
      sectionWrapperClasses(html, "upcoming-deadlines-near-this-address"),
    ).toContain("report-section-collapsed");
    expect(html).toContain("December 15, 2026");
  });

  it("does not render the Start Here card, and renders recommendedActions in its original (non-<details>) form, when report.startHere is absent", async () => {
    const report = buildReport({ zoneClass: "B3-2" });
    const html = await renderReportRoute(report, BASE_WIZARD_STATE);

    expect(html).not.toContain('id="start-here"');
    expect(html).not.toContain("start-here-card");
    expect(html).not.toMatch(/<details[^>]*id="recommended-actions"/);
    expect(html).toMatch(/<div id="recommended-actions"/);
  });

  it("renders the Start Here card as the first content block, primary action dominant, and demotes recommendedActions behind disclosure when report.startHere is present", async () => {
    const report = buildReport({ zoneClass: "B3-2", withStartHere: true });
    const html = await renderReportRoute(report, BASE_WIZARD_STATE);

    expect(html).toContain('id="start-here"');
    expect(html).toContain("Call Test Agency about the TIF Program");
    expect(html).toContain('href="tel:312-555-0000"');

    const startHereIdx = html.indexOf('id="start-here"');
    const verdictIdx = html.indexOf('id="verdict"');
    expect(startHereIdx).toBeGreaterThanOrEqual(0);
    expect(verdictIdx).toBeGreaterThan(startHereIdx);

    // recommendedActions still reachable, just demoted behind disclosure —
    // content stays in the DOM (progressive disclosure, not hidden).
    expect(html).toMatch(/<details[^>]*id="recommended-actions"/);
    expect(html).toContain("Recommended Actions · 1");
    // The recommended-action label itself is normalized by the public-safety
    // layer (dollar claim stripped) — this asserts the demoted block's
    // content survives that normalization and stays present in the DOM.
    expect(html).toContain("Claim published program terms");
    expect(html).toContain("High Priority");
  });

  describe("Part-03 correction: Contact Sheet is the ONLY Part 03 section on a real persona lens", () => {
    it("suppresses the raw support-organizations section and renders the Contact Sheet instead", async () => {
      const report = buildReport({ zoneClass: "B3-2" });
      const html = await renderReportRoute(report, BASE_WIZARD_STATE, { persona: "developer" });

      // The raw support-org section wrapper is gone...
      expect(html).not.toContain('id="your-support-network"');
      expect(html).not.toContain("Local support organizations");
      expect(html).not.toContain("Local support to explore");
      // ...but its content still reaches the reader via the Contact Sheet
      // (lane-ranked, why-lined), not silently dropped.
      expect(html).toContain('data-testid="contact-sheet"');
    });

    it("keeps the raw support-organizations section on 'all' (no Contact Sheet, no guidepost)", async () => {
      const report = buildReport({ zoneClass: "B3-2" });
      const html = await renderReportRoute(report, BASE_WIZARD_STATE, { persona: "all" });

      expect(html).toContain('id="your-support-network"');
      expect(html).not.toContain('data-testid="contact-sheet"');
    });
  });

  describe("persona parity round 2 — closed board inventories", () => {
    const count = (html: string, needle: string) => html.split(needle).length - 1;
    const nestedElementFragment = (html: string, tag: string, marker: string): string => {
      const markerIndex = html.indexOf(marker);
      if (markerIndex < 0) return "";
      const start = html.lastIndexOf(`<${tag}`, markerIndex);
      if (start < 0) return "";
      const tags = new RegExp(`<\\/?${tag}\\b[^>]*>`, "g");
      tags.lastIndex = start;
      let depth = 0;
      for (let match = tags.exec(html); match; match = tags.exec(html)) {
        depth += match[0].startsWith(`</${tag}`) ? -1 : 1;
        if (depth === 0) return html.slice(start, tags.lastIndex);
      }
      return "";
    };
    const textHeadings = (html: string) =>
      [...html.matchAll(/<(h2|h3)([^>]*)>(.*?)<\/\1>/g)]
        // Part titles are h2; the blocks inside a part are 22px h3s.
        .filter((match) => (match[1] === "h2" ? match[2].includes("text-[32px]") : match[2].includes("text-[22px]")))
        .map((match) =>
        match[3].replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/&[a-z]+;/g, ""),
      );

    // Owner ruling (Billy, 2026-08-31): persona lenses cap at FOUR canonical
    // sections (lib/report-personas.ts PERSONA_SECTION_ORDER), so these
    // inventories shrank by exactly the buckets the cap dropped —
    // logisticsAccess, civicRepresentation and zoning everywhere, plus
    // neighborhoodContext off developer. The remaining headings that are not
    // canonical ReportSections (Funding windows / Incentive horizon /
    // Document readiness / the contacts) are bespoke board mounts and do
    // not count against the cap. "All" is exempt and untouched — see the
    // kitchen-sink test at the end of this describe.
    it.each([
      ["starting", ["Site & Standing", "Site facts", "Capital & Programs", "Funding windows", "Financing resources", "Document readiness", "Shared Business File preparation", "Partners & Next Steps"]],
      ["supporter", ["Site & Standing", "Neighborhood context", "Capital & Programs", "Financing resources", "Document readiness", "Shared Business File preparation", "Partners & Next Steps"]],
      ["developer", ["Site & Standing", "Site facts & county records", "Capital & Programs", "Incentive horizon", "Financing resources", "Partners & Next Steps"]],
      ["looking", ["Site & Standing", "Civic representation", "Capital & Programs", "Programs", "What’s notable", "Partners & Next Steps", "Explore by interest", "The full picture"]],
    ] as const)("renders exactly the %s board section inventory, in order", async (persona, expected) => {
      const html = await renderReportRoute(boardParityReport(), BASE_WIZARD_STATE, { persona });
      expect(textHeadings(html)).toEqual(expected);

      expect(count(html, 'data-testid="guidepost-part-1"')).toBe(1);
      expect(count(html, 'data-testid="guidepost-part-2"')).toBe(1);
      expect(count(html, 'data-testid="guidepost-part-3"')).toBe(1);
      expect(html.indexOf('data-testid="guidepost-part-1"')).toBeLessThan(
        html.indexOf('data-testid="guidepost-part-2"'),
      );
      expect(html.indexOf('data-testid="guidepost-part-2"')).toBeLessThan(
        html.indexOf('data-testid="guidepost-part-3"'),
      );
    });

    it.each(["starting", "supporter", "developer", "looking"] as const)(
      "pins every canonical %s board section visibly open",
      async (persona) => {
        const html = await renderReportRoute(boardParityReport(), BASE_WIZARD_STATE, { persona });
        const wrappers = [...html.matchAll(
          /<div[^>]*data-persona-section-open="([^"]+)"[^>]*class="([^"]*\breport-section\b[^"]*)"/g,
        )];
        expect(wrappers.length, `persona=${persona}; canonical report sections`).toBeGreaterThan(0);
        for (const [, open, classes] of wrappers) {
          expect(open, `persona=${persona}; persona section open state`).toBe("true");
          expect(classes, `persona=${persona}; persona section classes`).not.toContain(
            "report-section-collapsed",
          );
        }
      },
    );

    it.each(["starting", "supporter", "developer", "looking"] as const)(
      "removes every audited unapproved block and program-detail accordion for %s",
      async (persona) => {
        const html = await renderReportRoute(boardParityReport(), BASE_WIZARD_STATE, { persona });
        for (const forbidden of [
          'id="verdict"',
          'id="executive-summary"',
          'id="action-roadmap"',
          'id="recommended-actions"',
          'id="data-sources"',
          'id="project-intake"',
          'id="incentive-zone-coverage-program-interactions"',
          'id="required-documents"',
          'id="upcoming-deadlines-near-this-address"',
          "Program review details",
          "Leaked Program Deadline",
          "Old duplicate",
        ]) {
          expect(html, `persona=${persona}; forbidden=${forbidden}`).not.toContain(forbidden);
        }
      },
    );

    it.each(["starting", "supporter", "developer", "looking"] as const)(
      "uses the board header, lensed summary, exact disclosure, and one-line footer for %s",
      async (persona) => {
        const html = await renderReportRoute(boardParityReport(), BASE_WIZARD_STATE, { persona });
        expect(html).toContain('data-testid="persona-report-header"');
        expect(html).toContain('data-testid="persona-executive-summary"');
        expect(html).toContain("Screening report from public records — not an eligibility determination. Confirm zoning with the Zoning Board of Appeals.");
        expect(html).toContain('data-testid="persona-report-footer"');
        expect(html).not.toContain("Canonical executive-summary copy that persona boards must replace.");
      },
    );

    it("opens every board except looking with one Start here band, ahead of part 1", async () => {
      const base = boardParityReport();
      const zoningFirst = {
        ...base,
        startHere: {
          ...base.startHere!,
          primary: { label: "Verify the use category", description: "Ask the ZBA.", kind: "confirm-zoning-use" as const },
        },
      } as GeneratedReport;
      for (const persona of ["starting", "supporter", "developer", "looking"] as const) {
        const html = await renderReportRoute(zoningFirst, BASE_WIZARD_STATE, { persona });
        expect(count(html, 'id="start-here"'), `persona=${persona}`).toBe(persona === "looking" ? 0 : 1);
        if (persona !== "looking") {
          expect(html.indexOf('id="start-here"')).toBeLessThan(html.indexOf('data-testid="guidepost-part-1"'));
        }
      }
    });

    it("never leads with a program this reader's board filtered out", async () => {
      // The fixture's only step is about the TIF program, which the starting lens collapses.
      const html = await renderReportRoute(boardParityReport(), BASE_WIZARD_STATE, { persona: "starting" });
      expect(html).not.toContain("Call Test Agency about the TIF Program");
      expect(html).not.toContain('id="start-here"');
    });

    it("links the rail to every part of the report that exists, and nothing else", async () => {
      for (const persona of ["starting", "supporter", "developer", "looking"] as const) {
        const html = await renderReportRoute(boardParityReport(), BASE_WIZARD_STATE, { persona });
        const nav = nestedElementFragment(html, "nav", 'aria-label="Report sections"');
        const targets = [...nav.matchAll(/href="#([^"]+)"/g)].map((match) => match[1]);
        expect(targets.length, `persona=${persona}`).toBeGreaterThanOrEqual(3);
        for (const id of targets) expect(count(html, `id="${id}"`), `persona=${persona}; #${id}`).toBe(1);
      }
    });

    it("renders one expanded visible program face and a real inline Also disclosure with the excluded owner programs", async () => {
      const html = await renderReportRoute(boardParityReport(), BASE_WIZARD_STATE, { persona: "starting" });
      const disclosureStart = html.indexOf('data-testid="persona-also-at-address"');
      expect(disclosureStart).toBeGreaterThanOrEqual(0);
      expect(count(html.slice(0, disclosureStart), 'data-testid="program-card-face"')).toBe(1);
      expect(html).toContain("SBIF Facade Grant");
      expect(html).toMatch(/<details[^>]*data-testid="persona-also-at-address"/);
      expect(html).toContain("Also at this address (2)");
      expect(html).toContain('data-testid="persona-also-program-list"');
      expect(html).toContain("TIF District Program");
      expect(html).toContain("SSA Rebate");
      expect(html).not.toContain("Leaked Program Deadline");
    });

    it("renders secondary goal titles as closed disclosures containing full program records through the real engine and route", async () => {
      const state: WizardState = { ...BASE_WIZARD_STATE, projectGoals: ["rehab", "expand"] };
      const report = generateReportData(state, catalogPrograms as Program[], {
        zones: { enterprise: true, industrialCorridors: true, ssa: true },
        zoneNames: { enterprise: "Enterprise Zone", industrialCorridors: "Stockyards", ssa: "SSA #13" },
      });
      const html = await renderReportRoute(report, state, { persona: "growing" });
      const disclosures = [...html.matchAll(/<details[^>]*data-testid="persona-goal-program"[^>]*>/g)];
      // The first program opens the list; the rest wait for a click.
      expect(disclosures).toHaveLength(3);
      for (const [index, disclosure] of disclosures.entries()) {
        const isOpen = /\bopen(?:=|\s|>)/.test(disclosure[0]);
        expect(isOpen).toBe(index === 0);
        const id = disclosure[0].match(/data-program-id="([^"]+)"/)?.[1];
        expect(id).toBeTruthy();
        const fragment = nestedElementFragment(html, "details", `data-testid="persona-goal-program" data-program-id="${id}"`);
        const program = (catalogPrograms as Program[]).find((item) => item.id === id)!;
        expect(fragment.slice(0, fragment.indexOf("</summary>"))).toContain(program.name);
        expect(fragment).toContain('data-testid="program-card-face"');
        expect(fragment).toContain("Verify at the source");
      }
      expect(html).not.toContain('data-testid="supporter-routing-card"');
    });

    it("hard-filters every catalog program name to strict cards, the summary, its document-why links, or the one disclosure through the real engine and route", async () => {
      const state: WizardState = {
        ...BASE_WIZARD_STATE,
        projectGoals: ["rehab", "hire"],
      };
      const realReport = generateReportData(
        state,
        catalogPrograms as Program[],
        {
          zones: { tif: true, ssa: true, federalOZ: true, highUnemployment: true },
          zoneNames: {
            tif: "87th/Cottage Grove",
            ssa: "SSA #42",
            federalOZ: "Opportunity Zone",
            highUnemployment: "High-Unemployment Area",
          },
          neighborhoodEconomics: {
            tifFinance: {
              districtId: "T-127",
              districtName: "87th/Cottage Grove",
            },
          },
        },
      );

      for (const persona of ["starting", "supporter", "developer", "looking"] as const) {
        const html = await renderReportRoute(realReport, state, { persona });
        const lensed = persona === "looking" ? realReport : applyPersonaLens(realReport, persona).report;
        const strictVisible = new Set(
          (persona === "looking"
            ? personaSummaryProgramNames(lensed)
            : visiblePersonaProgramNames(lensed)
          ).map(({ label }) => label),
        );
        const summaryNames = personaSummaryProgramNames(lensed).map(({ label }) => label);
        // Only "looking" names its programs in a sentence; the other boards
        // list them as rows.
        const summaryFragment = nestedElementFragment(html, "p", 'data-testid="persona-summary-programs"');
        expect(Boolean(summaryFragment), `persona=${persona}; summary program row`).toBe(persona === "looking");
        if (persona === "looking") for (const name of summaryNames) expect(summaryFragment).toContain(name);

        const disclosureFragment = nestedElementFragment(
          html,
          "details",
          'data-testid="persona-also-at-address"',
        );
        const documentsFragment = nestedElementFragment(
          html,
          "section",
          'data-testid="documents-to-gather"',
        );
        for (const program of catalogPrograms as Program[]) {
          if (documentsFragment.includes(program.name)) {
            expect(
              summaryNames,
              `persona=${persona}; document readiness linked a program outside the three-name surfaced summary: ${program.name}`,
            ).toContain(program.name);
          }
        }
        const outsideAllowedSurfaces = html
          .replace(summaryFragment, "")
          .replace(documentsFragment, "")
          .replace(disclosureFragment, "");

        for (const program of catalogPrograms as Program[]) {
          if (!strictVisible.has(program.name)) {
            expect(
              outsideAllowedSurfaces,
              `persona=${persona}; non-strict catalog program leaked outside summary/document-why/disclosure: ${program.name}`,
            ).not.toContain(program.name);
          }
        }
      }
    });

    it("keeps the full kitchen-sink All view intact", async () => {
      const html = await renderReportRoute(boardParityReport(), BASE_WIZARD_STATE, { persona: "all" });
      expect(html).toContain('id="start-here"');
      expect(html).toContain('id="verdict"');
      expect(html).toContain('id="executive-summary"');
      expect(html).toContain('id="action-roadmap"');
      expect(html).toContain('id="recommended-actions"');
      expect(html).toContain('id="data-sources"');
      expect(html).toContain('id="upcoming-deadlines-near-this-address"');
      expect(html).not.toContain('data-testid="persona-report-header"');
    });
  });

  describe("Documents to Gather (spec v2 item 3): owner + supporter only, real Business File content", () => {
    it("renders for 'growing' (owner) with the real foundation-task titles", async () => {
      const report = buildReport({ zoneClass: "B3-2" });
      const html = await renderReportRoute(report, BASE_WIZARD_STATE, { persona: "growing" });

      expect(html).toContain('data-testid="documents-to-gather"');
      expect(html).toContain("Confirm the business identity");
      expect(html).toContain("Track in Business File");
      expect(html).toContain('href="/workspace/business-file"');
    });

    it("renders for 'supporter'", async () => {
      const report = buildReport({ zoneClass: "B3-2" });
      const html = await renderReportRoute(report, BASE_WIZARD_STATE, { persona: "supporter" });

      expect(html).toContain('data-testid="documents-to-gather"');
    });

    it("does NOT render for 'developer' (scoped to owner + supporter only)", async () => {
      const report = buildReport({ zoneClass: "B3-2" });
      const html = await renderReportRoute(report, BASE_WIZARD_STATE, { persona: "developer" });

      expect(html).not.toContain('data-testid="documents-to-gather"');
    });

    it("does NOT render on 'all'", async () => {
      const report = buildReport({ zoneClass: "B3-2" });
      const html = await renderReportRoute(report, BASE_WIZARD_STATE, { persona: "all" });

      expect(html).not.toContain('data-testid="documents-to-gather"');
    });
  });

  describe("The Brief (spec v2 item 5)", () => {
    it("offers 'Build My Brief' on a real persona lens", async () => {
      const report = buildReport({ zoneClass: "B3-2" });
      const html = await renderReportRoute(report, BASE_WIZARD_STATE, { persona: "growing" });
      expect(html).toContain("Build My Brief");
    });

    it("does not offer 'Build My Brief' on 'all'", async () => {
      const report = buildReport({ zoneClass: "B3-2" });
      const html = await renderReportRoute(report, BASE_WIZARD_STATE, { persona: "all" });
      expect(html).not.toContain("Build My Brief");
    });

    it("renders the open Brief overlay (seeded via briefState) with the non-suppressible footer and no documents block", async () => {
      const report = buildReport({ zoneClass: "B3-2" });
      const html = await renderReportRoute(report, BASE_WIZARD_STATE, {
        persona: "growing",
        briefState: { askOpen: false, open: true, stage: "launch-ready", priority: "renovation" },
      });
      expect(html).toContain('data-testid="brief-page"');
      expect(html).toContain("SCREENING FROM PUBLIC RECORDS");
      // The underlying report (growing persona) legitimately has its own
      // Documents to Gather block — scope the "Brief carries no documents
      // block" assertion to the brief-overlay fragment specifically.
      const overlayStart = html.indexOf('id="brief-overlay"');
      const overlayHtml = html.slice(overlayStart);
      expect(overlayHtml).not.toContain("Documents to Gather");
      expect(overlayHtml).not.toContain("Track in Business File");
    });
  });

  // Gate finding 16: a REAL DOM-level floor suite (render-level assertions
  // against renderToStaticMarkup output, not source-code greps). Uses REAL
  // catalog program ids (sbif/tif/federalOZ/highUnemployment) so the hard
  // relevance filter (lib/report-personas.ts applyPersonaLens) actually
  // engages — sbif matches starting/growing only, tif+federalOZ match
  // developer, highUnemployment is a PINNED overlay (context, not a
  // program — always visible regardless of persona match).
  describe("Floor suite (gate finding 16): hard-filter disclosure, sources footer, reason pills, overlay pinning, empty state", () => {
    function multiProgramReport(): GeneratedReport {
      return {
        title: "Site Incentive Analysis",
        subtitle: "Location-based analysis",
        reportType: "site-incentives",
        generatedAt: "2026-08-15T12:00:00.000Z",
        summary: "Mapped incentive zones were found at this address.",
        sections: [
          {
            id: CONFIRMED_PROGRAMS_SECTION_ID,
            title: CONFIRMED_PROGRAMS_SECTION_TITLE,
            description: "Programs mapped at this address.",
            items: [
              {
                label: "SBIF Facade Grant",
                value: "Review published terms",
                programId: "sbif",
                matchExplanation: {
                  whyItAppears: ["Address falls inside an SBIF-eligible TIF district"],
                  knownFromPublicData: [],
                  basedOnUserAnswers: [],
                  stillToConfirm: [],
                  currentDocumentsToGather: [],
                  confirmWith: [],
                },
              },
              {
                label: "TIF District Program",
                value: "Review published terms",
                programId: "tif",
                matchExplanation: {
                  whyItAppears: ["Address falls inside a TIF district"],
                  knownFromPublicData: [],
                  basedOnUserAnswers: [],
                  stillToConfirm: [],
                  currentDocumentsToGather: [],
                  confirmWith: [],
                },
              },
              {
                label: "Federal Opportunity Zone",
                value: "Review published terms",
                programId: "federalOZ",
              },
              {
                label: "High Unemployment Area",
                value: "Context signal",
                programId: "highUnemployment",
              },
            ],
          },
        ],
        recommendedActions: [],
        metadata: { address: "100 E Test St" },
        dataSources: [
          {
            id: "zones",
            label: "City of Chicago & Illinois DCEO",
            description: "Incentive zone boundaries.",
            url: "https://data.cityofchicago.org",
          },
        ],
      } as unknown as GeneratedReport;
    }

    function emptyMatchReport(): GeneratedReport {
      return {
        ...multiProgramReport(),
        sections: [
          {
            id: CONFIRMED_PROGRAMS_SECTION_ID,
            title: CONFIRMED_PROGRAMS_SECTION_TITLE,
            description: "Programs mapped at this address.",
            items: [{ label: "SBIF Facade Grant", value: "Review published terms", programId: "sbif" }],
          },
        ],
      };
    }

    /** Slices out one section's own HTML fragment by its anchor, up to (not
     *  including) the next `<div id="` boundary — good enough to isolate
     *  "does X appear inside/outside this specific section" without a real
     *  DOM parser. */
    function sectionFragment(html: string, anchor: string): string {
      const start = html.indexOf(`id="${anchor}"`);
      expect(start, `section anchor #${anchor} present in output`).toBeGreaterThanOrEqual(0);
      const nextDivIdx = html.indexOf('<div id="', start + 1);
      return html.slice(start, nextDivIdx === -1 ? undefined : nextDivIdx);
    }

    // Consultant review round 2 finding 2: excluded programs remain behind
    // the one native disclosure (collapse, never hide), while the hard
    // filter still forbids their names everywhere outside that disclosure.
    it("(a) an excluded program name appears inside the one Also disclosure and nowhere else on the persona board", async () => {
      const html = await renderReportRoute(multiProgramReport(), BASE_WIZARD_STATE, { persona: "developer" });
      const marker = html.indexOf('data-testid="persona-also-at-address"');
      const start = html.lastIndexOf("<details", marker);
      const end = html.indexOf("</details>", marker) + "</details>".length;
      const disclosure = html.slice(start, end);
      expect(html).toContain("Also at this address (1)");
      expect(disclosure).toContain("SBIF Facade Grant");
      expect(html.replace(disclosure, "")).not.toContain("SBIF Facade Grant");
    });

    it("(b) the compact Also line is a real native disclosure containing the collapsed program list", async () => {
      const html = await renderReportRoute(multiProgramReport(), BASE_WIZARD_STATE, { persona: "developer" });
      expect(html).toMatch(/<details[^>]*data-testid="persona-also-at-address"/);
      expect(html).toMatch(/<summary[^>]*>.*Also at this address \(1\).*<\/summary>/);
      expect(html).toContain('data-testid="persona-also-program-list"');
      expect(html).toContain("Also at this address (1)");
      expect(html).toContain("SBIF Facade Grant");
      expect(html).not.toContain("other program tied to this address");
      expect(html).not.toContain("Nothing is removed");
    });

    it("(c) the board's one-line sources, vintage, and site footer replaces the full Data Sources section", async () => {
      const html = await renderReportRoute(multiProgramReport(), BASE_WIZARD_STATE, { persona: "developer" });
      expect(html).not.toContain('id="data-sources"');
      expect(html).toContain('data-testid="persona-report-footer"');
      expect(html).toContain("City of Chicago &amp; Illinois DCEO");
      expect(html).toContain("verified Aug 2026");
      expect(html).toContain("chicagoincentiveexplorer.com");
    });

    it("(d) reason pills (ReasonChips) render on the card face for a matched program with a real match reason", async () => {
      const html = await renderReportRoute(multiProgramReport(), BASE_WIZARD_STATE, { persona: "developer" });
      expect(html).toContain('data-testid="reason-chips"');
      expect(html).toContain("Address falls inside a TIF district");
    });

    it("(e) the pinned overlay (highUnemployment) stays visible on EVERY persona, even developer/starting/growing/supporter where it isn't itself persona-tagged", async () => {
      for (const persona of ["starting", "growing", "developer", "supporter"] as const) {
        const html = await renderReportRoute(multiProgramReport(), BASE_WIZARD_STATE, { persona });
        const confirmedFragment = sectionFragment(html, sectionAnchor(CONFIRMED_PROGRAMS_SECTION_TITLE));
        expect(confirmedFragment, `persona=${persona}`).toContain("High Unemployment Area");
      }
    });

    it("(e) explicit empty-state copy renders (never a blank page, never the unfiltered list) when a persona matches zero programs", async () => {
      // emptyMatchReport carries only sbif (starting/growing-tagged) with NO
      // pinned overlay — under "developer" the confirmed tier has zero
      // visible items, so the engine's own empty-state sentence must render.
      const html = await renderReportRoute(emptyMatchReport(), BASE_WIZARD_STATE, { persona: "developer" });
      // React HTML-escapes the quotes around "Also at this address" inside
      // this sentence (-> &quot;) — assert the unambiguous, quote-free lead
      // clause of the real engine-produced sentence instead of the raw
      // string, which would never literally appear in rendered HTML.
      const expectedLead = personaEmptyProgramsDescription("developer").split(' See "')[0];
      expect(html).toContain(expectedLead);
      // The program that did match the address stays reachable in the
      // disclosure while the visible card section remains empty.
      expect(html).toContain('data-testid="persona-also-at-address"');
      expect(html).toContain("SBIF Facade Grant");
      // Non-tautological: confirm this ISN'T just always-present boilerplate
      // by proving it's ABSENT for a persona that DOES match (starting).
      const startingHtml = await renderReportRoute(emptyMatchReport(), BASE_WIZARD_STATE, { persona: "starting" });
      expect(startingHtml).not.toContain("No programs at this address matched");
    });

    // (f) Gate finding 16(f): shared-link-recipient.test.ts's fork-parity
    // checks are source-code greps (readFileSync + toContain against the
    // raw .tsx text) — they prove the RIGHT LINE OF CODE EXISTS, not that
    // it actually does anything at render time. This is the real render-
    // level proof: a recipient who opens a shared link whose decoded
    // wizard state (`pg=`) already carries a complete goal selection must
    // NOT see the email gate — the sender already cleared it. Mirrors
    // renderReportRoute's own vi.doMock/vi.doUnmock technique, applied to
    // next/navigation's useSearchParams (globally stubbed to an EMPTY
    // URLSearchParams for every other test in this file) so THIS one test
    // can simulate a real `?<encoded wizard state>` share URL.
    it("(f) a shared-link recipient with a complete decoded goal set is NOT re-blocked by the email gate (render-level, not a source grep)", async () => {
      const sharedWizardState: WizardState = {
        ...INITIAL_WIZARD_STATE,
        reportType: "site-incentives",
        address: "100 E Test St",
        lat: 41.8,
        lon: -87.6,
        projectGoals: ["hiring"],
      };
      const encoded = encodeWizardState(sharedWizardState);

      vi.resetModules();
      vi.doMock("next/navigation", () => ({
        useSearchParams: () => new URLSearchParams(encoded),
        useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
      }));
      let html: string;
      try {
        html = await renderReportRoute(multiProgramReport(), sharedWizardState, {
          persona: "all",
        });
      } finally {
        // Re-doMock back to the file's own top-level next/navigation stub
        // (line ~108) rather than vi.doUnmock — a bare doUnmock left the
        // NEXT test in this file rendering a stale "Loading..." state
        // (confirmed: the control test below passes alone, fails after
        // this one runs first — real cross-test pollution, not a flake).
        // Re-establishing the exact original mock shape is unambiguous.
        vi.doMock("next/navigation", () => ({
          useSearchParams: () => new URLSearchParams(),
          useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
        }));
        vi.resetModules();
      }

      expect(html).not.toContain('data-testid="stub-report-email-gate"');
    });

    it("(f) CONTROL: the same report/state WITHOUT a resolved share link (empty searchParams, the harness default) DOES show the gate — proves the assertion above isn't vacuous", async () => {
      const html = await renderReportRoute(multiProgramReport(), BASE_WIZARD_STATE, {
        persona: "all",
        revealedReportKey: "",
      });
      expect(html).toContain('data-testid="stub-report-email-gate"');
    });

    // Gate finding 9/10: the additive `looking` persona — render-level
    // proof its R5LookingFinal board panels actually mount, AND that bare
    // persona="all" stays byte-equivalent (the ruling's explicit
    // requirement) despite the new branch existing in the same file.
    // Nested inside Floor suite (not a sibling) to reuse its
    // multiProgramReport()/sectionFragment() helpers.
    describe("The 'looking' persona (gate finding 9/10, R5LookingFinal board)", () => {
    it("renders the location numbers, What's notable, and Explore by interest for persona=looking", async () => {
      const html = await renderReportRoute(multiProgramReport(), BASE_WIZARD_STATE, { persona: "looking" });
      expect(html).toContain('data-testid="persona-executive-summary"');
      expect(html).toContain('data-testid="explore-by-interest"');
      expect(html).toContain("I own a business");
      expect(html).toContain("I support businesses");
      expect(html).toContain("I develop property");
      expect(html).toContain('data-testid="full-picture-line"');
      // The board switches the lens in place. These were once `?persona=`
      // anchors, and the navigation they caused regenerated the report from
      // stale URL params — reverting a refined report.
      expect(html).toContain('<button type="button" data-testid="full-picture-line"');
      expect(html).not.toMatch(/<a\b[^>]*href="[^"]*persona=/);
    });

    it("renders no program-card section or Also-line for looking; the snapshot alone carries up to three names", async () => {
      const html = await renderReportRoute(multiProgramReport(), BASE_WIZARD_STATE, { persona: "looking" });
      expect(html).not.toContain('data-testid="persona-also-at-address"');
      expect(html).not.toContain('id="programs-mapped-at-this-address"');
      expect(html).toContain("SBIF Facade Grant");
      expect(html).toContain("TIF District Program");
      expect(html).toContain("Federal Opportunity Zone");
      expect(html).not.toContain("High Unemployment Area");
    });

    it("none of the looking-only panels render for any OTHER persona, including 'all'", async () => {
      for (const persona of ["all", "starting", "growing", "developer", "supporter"] as const) {
        const html = await renderReportRoute(multiProgramReport(), BASE_WIZARD_STATE, { persona });
        expect(html, `persona=${persona}`).not.toContain('data-testid="location-snapshot"');
        expect(html, `persona=${persona}`).not.toContain('data-testid="explore-by-interest"');
      }
    });

    // Gate round 2 tail item 2: this test's name used to claim
    // "characterization, not just a marker check" — false; the body below
    // only ever checked a handful of markers (absence of a few ids/strings,
    // presence of program names in one fragment), never full-markup
    // equality against anything. Renamed to what it actually is. The real
    // byte-level characterization now lives in the dedicated test right
    // after this one.
    it("bare persona=all shows the flat kitchen sink — no guidepost bands, no disclosure, no looking-only markers (marker check)", async () => {
      const html = await renderReportRoute(multiProgramReport(), BASE_WIZARD_STATE, { persona: "all" });
      // "all" renders the flat kitchen sink: no guidepost bands, no
      // Also-at-this-address disclosure (nothing is collapsed on "all"
      // either), none of the new looking-only markers, and the confirmed
      // section carries every program including the persona-mismatched one.
      expect(html).not.toContain('id="also-at-this-address"');
      expect(html).not.toContain("PART 01");
      expect(html).not.toContain("data-testid=\"location-snapshot\"");
      expect(html).not.toContain("data-testid=\"explore-by-interest\"");
      const confirmedFragment = sectionFragment(html, sectionAnchor(CONFIRMED_PROGRAMS_SECTION_TITLE));
      expect(confirmedFragment).toContain("SBIF Facade Grant");
      expect(confirmedFragment).toContain("TIF District Program");
      expect(confirmedFragment).toContain("Federal Opportunity Zone");
      expect(confirmedFragment).toContain("High Unemployment Area");
    });

    // Gate round 2 tail item 2 — the real byte-level characterization the
    // coordinator asked for. `applyPersonaLens(report, "all")` returns the
    // identical report REFERENCE (lib/report-personas.ts's own doc comment
    // on `PersonaLensResult.report`) — but that's a claim about the lens
    // FUNCTION, proven directly in lib/__tests__/report-personas.test.ts.
    // What was missing here is proof that this holds through the WHOLE
    // render pipeline: that running the real lens for persona="all" at
    // app/report/page.tsx's one call site (`showPersonaLens ?
    // applyPersonaLens(report, persona).report : report`) produces
    // full-document output IDENTICAL to never calling the lens at all.
    // Proven by mocking `applyPersonaLens` itself out to a bare pass-
    // through for one render and diffing the FULL markup against a normal
    // render — genuinely byte-level, not a handful of marker checks.
    it("persona=all render is full-markup byte-identical whether the real persona lens runs or is bypassed entirely (real characterization)", async () => {
      const withRealLens = await renderReportRoute(multiProgramReport(), BASE_WIZARD_STATE, {
        persona: "all",
      });

      vi.resetModules();
      vi.doMock("@/lib/report-personas", async (importOriginal) => {
        const actual = await importOriginal<typeof import("@/lib/report-personas")>();
        return {
          ...actual,
          // The one real call site (app/report/page.tsx) only ever reads
          // `.report` off this return value — see the grep-backed claim in
          // the comment above; a bare pass-through is a faithful bypass.
          applyPersonaLens: (report: GeneratedReport) => ({
            report,
            matchedBefore: 0,
            matchedAfter: 0,
          }),
        };
      });
      let withLensBypassed: string;
      try {
        withLensBypassed = await renderReportRoute(multiProgramReport(), BASE_WIZARD_STATE, {
          persona: "all",
        });
      } finally {
        vi.doUnmock("@/lib/report-personas");
        vi.resetModules();
      }

      expect(withLensBypassed).toBe(withRealLens);
    });
  });
});
});

// ─── Owner ruling 2026-08-31: routing-first supporter cards + who-to-call
// pointer (levers 2 and 3) ───────────────────────────────────────────────
// Rendered through the REAL route and the REAL lens, not a component
// harness, so these prove what a supporter actually sees. Fork parity for
// the same two surfaces is pinned by source-grep in
// lib/__tests__/refine-tier1.test.ts.
describe("live report route renderer — supporter routing view (owner ruling 2026-08-31)", () => {
  const occurrences = (html: string, needle: string) => html.split(needle).length - 1;

  /** boardParityReport with its supporter-visible program fully populated,
   *  so the blessed panel actually has a verify block and expectations line
   *  to render (the base fixture's items carry neither — honest omission). */
  function supporterRoutingReport(): GeneratedReport {
    const base = boardParityReport();
    return {
      ...base,
      sections: base.sections.map((section) =>
        section.id === CONFIRMED_PROGRAMS_SECTION_ID
          ? {
              ...section,
              items: section.items.map((item) =>
                item.programId === "ssa"
                  ? {
                      ...item,
                      administrator: "Department of Planning and Development",
                      availability: "active" as const,
                      nextWindow: { expected: "2026-11-01", note: null },
                      nextStep: "Contact the SSA commission for the current work plan",
                      primaryContact: { agency: "SSA #42 Commission", phone: "(312) 744-4000" },
                      expectations:
                        "Applications are reviewed against the published SSA work plan.",
                      verifySources: [
                        { label: "SSA program page", url: "https://example.com/ssa", dated: "2026-07-10" },
                      ],
                    }
                  : item,
              ),
            }
          : section,
      ),
    } as GeneratedReport;
  }

  it("supporter: every program card renders the COMPACT routing variant, labeled as a view", async () => {
    const html = await renderReportRoute(boardParityReport(), BASE_WIZARD_STATE, {
      persona: "supporter",
    });
    expect(html).toContain('data-testid="supporter-routing-card"');
    expect(html).not.toContain('data-testid="persona-goal-program"');
    // The simplification names itself as a view — the transparency law's
    // labeling requirement, in the register the lens already uses.
    expect(html).toContain('data-testid="program-routing-view-note"');
    expect(html).toContain("Routing view");
    expect(html).toContain("Nothing is removed");
    // Every routing card carries the expand affordance...
    const cards = occurrences(html, 'data-testid="supporter-routing-card"');
    expect(cards).toBeGreaterThan(0);
    expect(occurrences(html, 'data-testid="supporter-routing-full-record"')).toBe(cards);
    expect(html).toContain("Full program record");
    // ...and it is a native <details>, so the full record is in the DOM for
    // print and deep-links, never fetched or hidden behind script.
    expect(html).toMatch(/<details[^>]*data-testid="supporter-routing-full-record"/);
  });

  it("supporter: the non-suppressible transparency floor lives on the expanded panel of the routing card", async () => {
    const html = await renderReportRoute(supporterRoutingReport(), BASE_WIZARD_STATE, {
      persona: "supporter",
    });
    const start = html.indexOf('data-testid="supporter-routing-full-record"');
    expect(start).toBeGreaterThanOrEqual(0);
    // The expanded panel is the complete blessed panel: the same shared
    // face + extras every other lens shows, so the verify-at-the-source
    // block, its traces-to-a-public-record line and "What to expect" are all
    // present, one gesture away and never suppressed.
    const panel = html.slice(start, html.indexOf('data-testid="persona-also-at-address"'));
    expect(panel).toContain('data-testid="program-card-face"');
    expect(panel).toContain("Verify at the source");
    expect(panel).toContain("Every figure above traces to a public record.");
    expect(panel).toContain("What to expect");
  });

  it("developer and owner lenses retain full program records without the supporter routing variant", async () => {
    for (const persona of ["developer", "starting", "growing"] as const) {
      const html = await renderReportRoute(boardParityReport(), BASE_WIZARD_STATE, { persona });
      expect(html, `persona=${persona}`).not.toContain('data-testid="supporter-routing-card"');
      expect(html, `persona=${persona}`).not.toContain('data-testid="program-routing-view-note"');
      expect(html, `persona=${persona}`).toContain('data-testid="program-card-face"');
    }
  });

  it("supporter: PART 02 ends with a who-to-call pointer whose count is the REAL contact-sheet row count", async () => {
    const report = boardParityReport();
    const html = await renderReportRoute(report, BASE_WIZARD_STATE, { persona: "supporter" });
    const expected = buildContactSheetRows(
      applyPersonaLens(report, "supporter").report,
      "supporter",
    ).length;
    expect(expected).toBeGreaterThan(0);
    expect(html).toContain('data-testid="contact-sheet-pointer"');
    expect(html).toContain(`data-contact-count="${expected}"`);
    expect(html).toContain(
      `${expected} partner${expected === 1 ? "" : "s"} can help you route`,
    );
    // It is an in-page anchor into PART 03's Contact Sheet — no new data, no
    // reordering: the pointer sits after the programs section, the sheet it
    // targets still renders later in the document.
    expect(html).toContain('href="#contact-sheet"');
    expect(html.indexOf('data-testid="contact-sheet-pointer"')).toBeLessThan(
      html.indexOf('id="contact-sheet"'),
    );
    expect(html.indexOf('data-testid="guidepost-part-3"')).toBeGreaterThan(
      html.indexOf('data-testid="contact-sheet-pointer"'),
    );
  });

  it("the who-to-call pointer renders NOTHING when the report publishes no contacts, and never on another lens", async () => {
    // No support orgs, no capital-partner handoff, and a program tier whose
    // only entry is developer-tagged — so the supporter lens has zero
    // visible program administrators to derive a contact from either.
    const bare: GeneratedReport = {
      ...boardParityReport(),
      capitalPartnerHandoff: undefined,
      sections: boardParityReport()
        .sections.filter(
          (section) =>
            section.title !== SUPPORT_ORGANIZATIONS_SECTION_TITLE &&
            section.id !== CAPITAL_PARTNER_SECTION_ID,
        )
        .map((section) =>
          section.id === CONFIRMED_PROGRAMS_SECTION_ID
            ? { ...section, items: section.items.filter((item) => item.programId === "federalOZ") }
            : section,
        ),
    };
    expect(
      buildContactSheetRows(applyPersonaLens(bare, "supporter").report, "supporter"),
    ).toHaveLength(0);
    const html = await renderReportRoute(bare, BASE_WIZARD_STATE, { persona: "supporter" });
    expect(html).not.toContain('data-testid="contact-sheet-pointer"');

    // Supporter-only: the pointer is not a general persona surface.
    for (const persona of ["developer", "starting", "growing"] as const) {
      const other = await renderReportRoute(boardParityReport(), BASE_WIZARD_STATE, { persona });
      expect(other, `persona=${persona}`).not.toContain('data-testid="contact-sheet-pointer"');
    }
  });
});
