# New Facade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Execution: native, in one session; the owner said to start building.

**Goal:** Put the approved look on the homepage, Start, Programs, Map and Report, and retire the CSIM name.

**Architecture:** Restyle existing components in place; data, routing, analytics and state logic are untouched. New shared units are `BrandMark`, `LakefrontSlider` and `DomeDrawing`. `AddressSearch` gains a `tone` prop.

**Tech Stack:** Next.js 16, React, Tailwind, framer-motion, Vitest, Playwright.

**Spec:** docs/superpowers/specs/2026-12-23-new-facade-design.md

## Global Constraints

- Navy `#0C1B33`, warm white `#FAF9F6`, blue `#2563EB`, soft text `#4F5B70`; square corners.
- Live copy stays verbatim except: Start h1 "What could your address unlock?", Start label "Free funding lookup for Chicago businesses", CSIM removed.
- Keep every `data-tour` anchor, analytics event and the `csim.pendingReport` storage key.
- Counts come from live data.

## Review Focus

- Reduced motion: the video must not autoplay and the slider must not nudge itself.
- A phone swipe up over the slider scrolls the page instead of moving the slider.
- Keyboard: footer links in the "Today" layer are never reachable twice.
- An address search error is readable on the light Start page.
- Old `/howto.webm`, one-pager and deck URLs do not show outdated material.

## Tasks

- [ ] **1. Shared pieces.** `components/brand/BrandMark.tsx` (`BrandMark({className})`), `components/brand/LakefrontSlider.tsx`, `components/brand/DomeDrawing.tsx` (`DomeDrawing({tone:"navy"|"paper"})`), Header, Footer, `app/icon.svg`, `app/apple-icon.png`, redirects. Test: `components/layout/__tests__/brand-facade.test.tsx` asserts no "CSIM" in Header, Footer or Start; slider only on `/`; redirects present.
- [ ] **2. Homepage.** `HomePageClient.tsx`, `HowItWorksVideo.tsx`. Test: video source is only `/facade/howto.mp4`, poster set, live stats rendered, every previous href still present.
- [ ] **3. Start.** `StartPageClient.tsx`, `AddressSearch` `tone="light"`. Test: h1 and label text; no `/chicago-map-hero.png`.
- [ ] **4. Programs.** `ProgramsCatalog.tsx` and siblings. Existing `app/programs/page.test.tsx` stays green.
- [ ] **5. Map.** `app/map/page.tsx` and panel chrome only. Existing map tests stay green.
- [ ] **6. Report.** `ReportDisplay.tsx` and section chrome only. Existing report tests stay green.
- [ ] **7. Verify.** Lint, types, unit tests, build, browser tests; link and section diff against live; phone, tablet and desktop checks; slider by touch in the iPhone simulator; preview link for the owner.
