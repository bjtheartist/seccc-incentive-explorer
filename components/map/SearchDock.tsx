"use client";

import type { ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * The address search sits in the page header (#map-search-slot,
 * app/map/page.tsx) at every width. It mounts only after the map has loaded in
 * the browser, so the slot can be read while rendering. A page without the slot
 * gets the search above its map instead.
 */
export function SearchDock({ children }: { children: ReactNode }) {
  const slot = document.getElementById("map-search-slot");
  return slot ? createPortal(children, slot) : <>{children}</>;
}
