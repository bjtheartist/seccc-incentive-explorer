/**
 * Mobile map overlay layout contract.
 *
 * The address search sits in the page header, so the top of the map on phones
 * holds one row of controls (Layers and the tour button, `top-3` + `h-11`).
 * Whatever opens below that row (the location dossier card, the snapshot
 * sheet) must clear it; components/map/__tests__/map-mobile-layout.test.tsx
 * checks the arithmetic.
 */

/** Bottom edge of the control row: `top-3` (0.75rem) + `h-11` (2.75rem). */
export const MOBILE_CONTROLS_BOTTOM_REM = 3.5;

/** Mobile dossier-card wrapper, just below the control row. */
export const MOBILE_DOSSIER_WRAPPER_CLASS = "absolute inset-x-3 top-16 z-30";

/** Desktop dossier-card wrapper: centered. */
export const DESKTOP_DOSSIER_WRAPPER_CLASS =
  "absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2";

/** Parse the numeric spacing token from a Tailwind class like `top-16` → 4 (rem). */
export function tailwindSpacingRem(classes: string, prefix: "top" | "h"): number | null {
  const token = classes.split(/\s+/).find((value) => new RegExp(`^${prefix}-\\d+$`).test(value));
  return token ? Number(token.split("-")[1]) / 4 : null;
}
