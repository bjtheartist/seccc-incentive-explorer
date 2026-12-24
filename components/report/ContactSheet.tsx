"use client";

// ─── Contact Sheet (spec v2 deliverable 8, the review's highest-value new
// surface) — ONE shared component wired into BOTH ReportDisplay forks.
// Consolidates program-administrator, support-organization, and
// capital-partner contacts, persona-ordered, every row carrying a
// structurally-derived why-relevant line. Printable — no interaction
// required to read it.

import { trackEvent } from "@/lib/analytics-events";
import { buildContactSheetRows } from "@/lib/report-contact-sheet";
import type { GeneratedReport } from "@/lib/report-engine";
import type { PersonaId } from "@/lib/personas";

const CONTACT_GROUPS = [
  { kind: "organization", title: "Community resources" },
  { kind: "financing", title: "Financial resources" },
  { kind: "program", title: "Program resources" },
] as const;

/** In-page anchor for the Contact Sheet section, so PART 02 can point at it
 *  without adding a second source of truth for where the sheet lives. */
export const CONTACT_SHEET_ANCHOR = "contact-sheet";

/** Short, readable form of a link: the host, without "www." */
function linkHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

const CONTACT_LINK = "text-[#2563EB] hover:underline print-url [overflow-wrap:anywhere]";

export function ContactSheet({
  report: lensed,
  persona,
}: {
  /** The already-lensed report (persona reorder + hard filter applied). */
  report: GeneratedReport;
  persona: PersonaId;
}) {
  const rows = buildContactSheetRows(lensed, persona);

  return (
    <section id={CONTACT_SHEET_ANCHOR} data-testid="contact-sheet" className="scroll-mt-24">
      {rows.length === 0 ? (
        <p className="pt-4 text-[15px] leading-relaxed text-[#4F5B70]">
          No direct contact was published in this report. Switch to All for the full public record and source links.
        </p>
      ) : (
        CONTACT_GROUPS.map((group) => {
          const groupRows = rows.filter((row) => row.kind === group.kind);
          if (groupRows.length === 0) return null;
          return (
            <section key={group.kind} data-testid={`contact-sheet-${group.kind}`} className="border-b border-[#0C1B33]/15 pb-2 pt-5 last:border-b-0">
              <h3 className="text-sm font-semibold text-[#0C1B33]">{group.title}</h3>
              <ul className="grid gap-x-8 md:grid-cols-3">
                {groupRows.map((row) => {
                  const onLink = () =>
                    trackEvent("support_resource_clicked", {
                      reportType: lensed.reportType,
                      source: "contact_sheet",
                      address: lensed.metadata?.address || null,
                      metadata: { contactName: row.name, contactKind: row.kind, persona },
                    });
                  return (
                    <li key={`${row.kind}-${row.name}`} className="flex min-w-0 flex-col gap-1.5 py-4">
                      <span className="font-editorial text-[21px] leading-tight text-[#0C1B33]">{row.name}</span>
                      <p className="text-sm leading-relaxed text-[#4F5B70]">{row.services ?? row.whyLine}</p>
                      {!row.phone && !row.services && row.detail && (
                        <p className="text-sm text-[#4F5B70]">{row.detail}</p>
                      )}
                      <div className="mt-auto flex flex-col">
                        {row.phone && (
                          <a href={`tel:${row.phone.replace(/[^\d+]/g, "")}`} onClick={onLink} className={`text-xl font-medium ${CONTACT_LINK}`}>
                            {row.phone}
                          </a>
                        )}
                        {row.url && (
                          <a
                            href={row.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={onLink}
                            className={`${row.phone ? "text-sm" : "text-xl font-medium"} ${CONTACT_LINK}`}
                          >
                            {linkHost(row.url)}
                          </a>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })
      )}
    </section>
  );
}
