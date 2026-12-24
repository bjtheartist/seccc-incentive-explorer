"use client";

import { FIRST_VISIT_GUIDE_OPEN_EVENT } from "@/lib/first-visit-guide";

export function SiteTourButton({ className }: { className: string }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(FIRST_VISIT_GUIDE_OPEN_EVENT))}
      className={className}
    >
      Site Tour
    </button>
  );
}
