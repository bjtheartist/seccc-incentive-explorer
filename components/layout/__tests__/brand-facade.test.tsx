import { existsSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "unauthenticated" }),
  signOut: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

import nextConfig from "@/next.config";
import { HowItWorksVideo } from "@/components/home/HowItWorksVideo";
import { StartPageClient } from "@/components/start/StartPageClient";
import { Footer } from "../Footer";
import { Header } from "../Header";

function footerAt(pathname: string) {
  nav.pathname = pathname;
  return renderToStaticMarkup(<Footer />);
}

describe("new facade", () => {
  it("retires the CSIM name from the shared chrome and Start", () => {
    for (const html of [
      renderToStaticMarkup(<Header />),
      footerAt("/"),
      renderToStaticMarkup(<StartPageClient />),
    ]) {
      expect(html).not.toMatch(/csim/i);
    }
  });

  it("closes the homepage on the dome and other pages on the lakefront", () => {
    expect(footerAt("/")).toContain("/facade/dome-navy.webp");
    expect(footerAt("/")).toContain("Civic center proposed in the 1909 Plan of Chicago, never built");
    expect(footerAt("/")).not.toContain("lakefront");
    expect(footerAt("/programs")).toContain("/facade/lakefront-1909.webp");
    expect(footerAt("/programs")).not.toContain("dome-navy");
  });

  it("leads Start with the approved headline and a light ground", () => {
    const text = renderToStaticMarkup(<StartPageClient />);
    expect(text.replace(/<[^>]+>/g, "")).toContain("What could your address unlock?");
    expect(text).toContain("Free funding lookup for Chicago businesses");
    expect(text).not.toContain("chicago-map-hero.png");
  });

  it("serves only the new video, and does not autoplay in markup", () => {
    const html = renderToStaticMarkup(<HowItWorksVideo />);
    expect(html).toContain('src="/facade/howto.mp4"');
    expect(html).toContain('poster="/facade/howto-poster.jpg"');
    expect(html).not.toMatch(/autoplay/i);
    expect(existsSync("public/facade/howto.mp4")).toBe(true);
    expect(existsSync("public/howto.webm")).toBe(false);
    expect(readFileSync("components/home/HomePageClient.tsx", "utf8")).toContain("<HowItWorksVideo />");
  });

  it("redirects every retired file", async () => {
    const sources = (await nextConfig.redirects!()).map((r) => r.source);
    expect(sources).toEqual(
      expect.arrayContaining(["/csim-one-pager.html", "/pitch-deck.html", "/howto.mp4", "/howto.webm"]),
    );
  });
});
