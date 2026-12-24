import { humanizeTransportationName, type GeneratedReport, type ReportItem } from "@/lib/report-engine";
import type { MobilityAccessPoint } from "@/lib/mobility-access";

interface FactRow {
  label: string;
  value: string;
  note?: string;
  url?: string;
}

function miles(value: number): string {
  if (value < 0.1) return "<0.1 mi";
  return `${value.toFixed(1)} mi`;
}

function point(prefix: string, points?: MobilityAccessPoint[]): FactRow[] {
  const nearest = points?.[0];
  if (!nearest) return [];
  const name = humanizeTransportationName(nearest.name);
  return [{ label: prefix ? `${prefix}, ${name}` : name, value: miles(nearest.miles) }];
}

/** The nearest stop, station, ramp and airport, read from the mapped access data. */
function accessRows(report: GeneratedReport): FactRow[] {
  const access = report.locationContext?.site?.mobilityAccess?.value;
  if (!access) return [];
  const ramp = access.expressways?.[0];
  return [
    ...point("CTA Bus", access.busStops),
    ...point("Metra", access.metraStations),
    ...point("CTA Rail", access.ctaRailStations),
    ...(ramp ? [{ label: humanizeTransportationName(ramp.name), value: miles(ramp.miles) }] : []),
    ...point("", access.airports),
  ];
}

/** Dollar amount from a record's own published "NOF …: $123" line. */
function awardAmount(facts: string[]): string | null {
  for (const fact of facts) {
    const amount = fact.match(/\$[\d,]+/)?.[0];
    if (amount) return amount;
  }
  return null;
}

function dollars(amount: string | null): number {
  return amount ? Number(amount.replace(/[^\d]/g, "")) : -1;
}

function FactList({ rows }: { rows: FactRow[] }) {
  return (
    <dl>
      {rows.map((row, index) => (
        <div
          key={`${row.label}-${index}`}
          className="flex justify-between gap-3.5 border-b border-[#0C1B33]/15 py-[11px] text-[15px]"
        >
          <dt className="min-w-0">
            {row.url ? (
              <a href={row.url} target="_blank" rel="noopener noreferrer" className="hover:text-[#2563EB] hover:underline">
                {row.label}
              </a>
            ) : (
              row.label
            )}
            {row.note && <span className="block text-sm text-[#4F5B70]">{row.note}</span>}
          </dt>
          {/* Short values (an amount, a distance) never break; long ones wrap. */}
          <dd className={`text-right font-semibold ${row.value.length <= 14 ? "shrink-0 whitespace-nowrap" : "max-w-[60%] [overflow-wrap:anywhere]"}`}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Site facts beside the city grants already funded nearby. */
export function SiteStandingFacts({
  report,
  title,
  items,
}: {
  report: GeneratedReport;
  title: string;
  items: ReportItem[];
}) {
  const facts: FactRow[] = [
    ...items.map((item) => ({ label: item.label, value: item.value, note: item.detail, url: item.url })),
    ...accessRows(report),
  ];
  const awards = report.locationContext?.site?.siteSignals?.value?.records?.nofAwards;
  // Largest first; a record without a published amount shows its distance, last.
  const grants: FactRow[] = (awards?.records ?? [])
    .map((record) => ({ record, amount: awardAmount(record.facts) }))
    .sort((a, b) => dollars(b.amount) - dollars(a.amount))
    .map(({ record, amount }) => ({
      label: record.name,
      value: amount ?? miles(record.miles),
      url: record.sourceUrl ?? undefined,
    }));

  return (
    <div className="text-[#0C1B33]">
      <div className={`grid gap-x-11 ${facts.length > 0 && grants.length > 0 ? "md:grid-cols-2" : ""}`}>
        {(facts.length > 0 || grants.length === 0) && (
          <div className="min-w-0">
            <h3 className="mb-1.5 mt-[22px] font-editorial text-[22px] leading-tight">{title}</h3>
            {facts.length > 0 ? (
              <FactList rows={facts} />
            ) : (
              <p className="text-[15px] text-[#4F5B70]">Site records could not be loaded for this address.</p>
            )}
          </div>
        )}
        {grants.length > 0 && (
          <div className="min-w-0" data-testid="nearby-nof-grants">
            <h3 className="mb-1.5 mt-[22px] font-editorial text-[22px] leading-tight">NOF grants funded within 1/2 mi</h3>
            <FactList rows={grants} />
            {awards && awards.truncated > 0 && (
              <p className="pt-2.5 text-sm text-[#4F5B70]">and {awards.truncated} more within the same radius</p>
            )}
          </div>
        )}
      </div>
      <p className="mt-3.5 text-[13px] text-[#4F5B70]">
        Public-data proximity signals only. Distances are straight-line; verify travel time and site access before relying on them.
      </p>
    </div>
  );
}
