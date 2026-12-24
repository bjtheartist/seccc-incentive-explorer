"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

// The width at which the page header (Tailwind `md`) appears. The map's own
// isMobile flag still counts 768px as mobile, so it can't be used here.
const HEADER_SHOWN = "(min-width: 768px)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(HEADER_SHOWN);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * On desktop the address search sits in the page header (#map-search-slot,
 * app/map/page.tsx). On phones, or on any page without that slot, it floats
 * over the map; app/globals.css turns off the floating position in the slot.
 */
export function SearchDock({ children }: { children: ReactNode }) {
  const headerShown = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(HEADER_SHOWN).matches,
    () => false,
  );
  const slot = headerShown ? document.getElementById("map-search-slot") : null;
  return slot ? createPortal(children, slot) : <>{children}</>;
}
