import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

/** The homepage opens the way /start does, stays on light grounds, and ends on the dome. */

// Drop framer-motion-only props (initial/animate/whileInView/etc.) —
// renderToStaticMarkup never runs effects anyway, so they're inert. Only
// the three tags HomePageClient actually uses (motion.div/.h1/.p) are
// mocked — same pattern as app/report/__tests__/report-page-live-renderer.test.tsx.
type MotionStubProps = Record<string, unknown> & { children?: React.ReactNode };
function stripMotionProps({
  children,
  initial: _initial,
  animate: _animate,
  whileInView: _whileInView,
  viewport: _viewport,
  transition: _transition,
  exit: _exit,
  ...rest
}: MotionStubProps) {
  return { children: children as React.ReactNode, rest };
}

vi.mock("framer-motion", () => ({
  motion: {
    div: (props: MotionStubProps) => {
      const { children, rest } = stripMotionProps(props);
      return <div {...rest}>{children}</div>;
    },
    h1: (props: MotionStubProps) => {
      const { children, rest } = stripMotionProps(props);
      return <h1 {...rest}>{children}</h1>;
    },
    p: (props: MotionStubProps) => {
      const { children, rest } = stripMotionProps(props);
      return <p {...rest}>{children}</p>;
    },
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("next/image", () => ({
  default: ({ priority: _priority, ...props }: Record<string, unknown>) => (
    <img {...props} alt={(props.alt as string) ?? ""} />
  ),
}));

vi.mock("@/components/lookup/AddressSearch", () => ({
  AddressSearch: () => <div data-testid="stub-address-search" />,
}));

import { StartPageClient } from "@/components/start/StartPageClient";
import { SPOTLIGHT_HOME_STEPS } from "@/lib/first-visit-guide";
import { HomePageClient } from "../HomePageClient";

function render() {
  return renderToStaticMarkup(
    <HomePageClient
      stats={{ programs: 24, neighborhoods: 12, zoneLayers: 8, answers: 14 }}
      featuredPrograms={[{ name: "TIF Districts", slug: "tif-districts" }]}
      featuredNeighborhoods={[{ name: "South Shore", slug: "south-shore" }]}
      featuredAnswers={[
        { question: "Is my business in a TIF district?", slug: "is-my-business-in-a-tif-district" },
      ]}
      tickerNames={["TIF Districts"]}
    />
  );
}

describe("HomePageClient", () => {
  const html = render();
  const text = html.replace(/<[^>]+>/g, "");

  it("opens with the same words as /start", () => {
    const start = renderToStaticMarkup(<StartPageClient />).replace(/<[^>]+>/g, "");
    const opening = text.slice(0, text.indexOf("Browse Programs"));
    expect(opening).toContain("Free funding lookup for Chicago businesses");
    expect(opening).toContain("What could your address unlock?");
    expect(start.startsWith(opening)).toBe(true);
  });

  it("drops the green-dot count line and the one-address section", () => {
    expect(text).not.toContain("community areas · free");
    expect(text).not.toContain("The full picture.");
    expect(html).not.toContain("bg-emerald");
  });

  it("explains what each coverage number counts", () => {
    expect(text).toContain("What you can look up here");
    expect(text).toContain("24Incentive programsGrants, loans, tax breaks");
    expect(text).toContain("12Community areasEvery official Chicago community area");
  });

  it("has exactly one target for every homepage tour stop", () => {
    for (const step of SPOTLIGHT_HOME_STEPS) {
      const attribute = step.selector.slice(1, -1);
      expect(html.split(attribute).length - 1, step.key).toBe(1);
    }
  });

  it("ends on the cream dome and never links to the sunset quiz", () => {
    expect(html).toContain("/facade/dome-paper.webp");
    expect(html).not.toContain('href="/qualify"');
  });
});
