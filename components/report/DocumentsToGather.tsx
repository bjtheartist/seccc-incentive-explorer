"use client";

import { useState, useSyncExternalStore } from "react";
import { ArrowRight, ExternalLink } from "lucide-react";
import { trackEvent } from "@/lib/analytics-events";
import { DOCUMENT_PREPARATION_COST_CAVEAT } from "@/lib/document-preparation-cost";
import {
  buildProgramLinkedDocumentsToGather,
  documentOwnerLabel,
  type DocumentToGatherRow,
} from "@/lib/report-documents-to-gather";
import type { GeneratedReport } from "@/lib/report-engine";
import { PersonaReportSection } from "@/components/report/PersonaReportChrome";

const PREP_LABELS = { "?": "Undetermined", "$": "Usually low / no fee", "$$": "May need fees / help", "$$$": "Specialist work" };

const CHECKS_CHANGED = "cie-document-readiness";
// Used when browser storage is blocked, so ticks still work for the visit.
const unsavedChecks = new Map<string, string>();

function subscribeToChecks(onChange: () => void) {
  window.addEventListener(CHECKS_CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHECKS_CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readChecks(key: string): string {
  if (unsavedChecks.has(key)) return unsavedChecks.get(key)!;
  try {
    return window.localStorage.getItem(key) ?? "[]";
  } catch {
    return "[]";
  }
}

function parseChecks(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/** Ticks are kept in this browser only, per address. */
function useDocumentChecks(address: string | undefined) {
  const key = `cie-document-readiness:${address ?? "report"}`;
  const checked = parseChecks(useSyncExternalStore(subscribeToChecks, () => readChecks(key), () => "[]"));
  const toggle = (title: string) => {
    const next = JSON.stringify(
      checked.includes(title) ? checked.filter((id) => id !== title) : [...checked, title],
    );
    try {
      window.localStorage.setItem(key, next);
      unsavedChecks.delete(key);
    } catch {
      unsavedChecks.set(key, next);
    }
    window.dispatchEvent(new Event(CHECKS_CHANGED));
  };
  return { checked, toggle };
}

function DocumentRow({ row, checked, onToggle }: { row: DocumentToGatherRow; checked: boolean; onToggle: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <li data-testid="document-readiness-row" className="border-b border-[#0C1B33]/15">
      <div className="grid grid-cols-[minmax(0,1fr)] items-baseline gap-x-3 py-[11px] text-[15px] min-[721px]:grid-cols-[minmax(0,1fr)_auto]">
        <label className="grid cursor-pointer grid-cols-[20px_minmax(0,1fr)] items-baseline gap-3">
          <input type="checkbox" checked={checked} onChange={onToggle} className="relative top-[3px] h-[18px] w-[18px] accent-[#2563EB]" />
          <span className={checked ? "text-[#4F5B70] line-through" : "text-[#0C1B33]"}>{row.title}</span>
        </label>
        <button
          type="button"
          aria-expanded={open}
          aria-label={`${PREP_LABELS[row.preparationCost.tier]}. Preparation details for ${row.title}`}
          data-cost-tier={row.preparationCost.tier}
          onClick={() => setOpen(!open)}
          className="justify-self-start py-1 pl-8 text-left text-[13px] text-[#4F5B70] hover:text-[#2563EB] hover:underline min-[721px]:py-0 min-[721px]:pl-0 min-[721px]:text-right"
        >
          {PREP_LABELS[row.preparationCost.tier]}
        </button>
      </div>
      <div hidden={!open} className="pb-4 pl-8 text-sm leading-relaxed text-[#4F5B70]">
        {row.source === "shared" && <p>{row.description}</p>}
        {row.owner && row.estimatedWeeks && <p>{documentOwnerLabel(row.owner)} · {row.estimatedWeeks}</p>}
        <div data-testid="document-program-connection" className="mt-2">
          <span className="block font-semibold text-[#0C1B33]">Why this is here</span>
          <p>{row.whyLine}</p>
          {row.programReferences?.map((program) => (
            <span key={program.programId} data-program-id={program.programId} className="mr-2 inline-block text-[#0C1B33]">
              {program.label}
            </span>
          ))}
        </div>
        <div className="mt-2">
          <span className="block font-semibold text-[#0C1B33]">Preparation cost</span>
          <p>{row.preparationCost.basis}</p>
        </div>
      </div>
    </li>
  );
}

interface DocumentPacket {
  id: string;
  label: string;
  sourceUrl?: string;
  rows: DocumentToGatherRow[];
}

export function DocumentsToGather({ report }: { report: GeneratedReport }) {
  const { checked, toggle } = useDocumentChecks(report.metadata?.address);
  const rows = buildProgramLinkedDocumentsToGather(report);
  if (rows.length === 0) return null;
  const programItems = new Map(report.sections.flatMap((section) => section.items).filter((item) => item.programId).map((item) => [item.programId!, item]));
  const packets = new Map<string, DocumentPacket>();
  for (const row of rows) {
    const references = row.source === "shared" || !row.programReferences?.length
      ? [{ programId: "shared-preparation", label: "Shared Business File preparation" }]
      : row.programReferences;
    for (const reference of references) {
      const item = programItems.get(reference.programId);
      const packet = packets.get(reference.programId) ?? {
        id: reference.programId, label: reference.label, sourceUrl: item?.sourceUrl || item?.url, rows: [],
      };
      packet.rows.push(row);
      packets.set(packet.id, packet);
    }
  }

  const titles = new Set(rows.map((row) => row.title));
  const ready = checked.filter((title) => titles.has(title)).length;

  return (
    <PersonaReportSection id="document-readiness" title="Document readiness" testId="documents-to-gather" part>
      <div className="mt-4 h-1.5 bg-[#E3E8F0]" aria-hidden="true">
        <div
          className="h-full bg-[#2563EB] transition-[width] duration-300 motion-reduce:transition-none"
          style={{ width: `${(ready / titles.size) * 100}%` }}
        />
      </div>
      <p className="mt-3.5 text-[#4F5B70]" aria-live="polite">
        {ready} of {titles.size} documents ready
      </p>
      {Array.from(packets.values()).map((packet) => (
        <section key={packet.id} data-testid="document-program-packet" data-program-id={packet.id}>
          <h3 className="mb-1 mt-[26px] font-editorial text-[22px] leading-tight text-[#0C1B33]">{packet.label}</h3>
          {packet.id === "shared-preparation" && (
            <p className="text-sm text-[#4F5B70]">Shared preparation, not a program-specific requirement.</p>
          )}
          <ul>
            {packet.rows.map((row) => (
              <DocumentRow key={row.id} row={row} checked={checked.includes(row.title)} onToggle={() => toggle(row.title)} />
            ))}
          </ul>
          {packet.sourceUrl && (
            <a href={packet.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2.5 inline-flex items-center gap-1.5 text-sm text-[#2563EB] hover:underline">
              Open program source
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
        </section>
      ))}
      <p className="mt-4 text-sm text-[#4F5B70]">
        Confirm the current checklist with each program administrator before applying. {DOCUMENT_PREPARATION_COST_CAVEAT}
      </p>
      <a
        href="/workspace/business-file"
        onClick={() => trackEvent("documents_to_gather_tracked", { reportType: report.reportType, source: "documents_to_gather", address: report.metadata?.address || null })}
        className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-[15px] text-[#2563EB] hover:underline"
      >
        Track in Business File
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </a>
    </PersonaReportSection>
  );
}
