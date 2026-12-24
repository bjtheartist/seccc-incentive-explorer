"use client";

import type { ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * On desktop the address search sits in the page header (#map-search-slot,
 * app/map/page.tsx). On phones, or on any page without that slot, it floats
 * over the map; app/globals.css turns off the floating position in the slot. Only rendered after the map has loaded, so never on the server.
 */
export function SearchDock({
  isMobile,
  children,
}: {
  isMobile: boolean;
  children: ReactNode;
}) {
  const slot =
    isMobile || typeof document === "undefined"
      ? null
      : document.getElementById("map-search-slot");
  return slot ? createPortal(children, slot) : <>{children}</>;
}
