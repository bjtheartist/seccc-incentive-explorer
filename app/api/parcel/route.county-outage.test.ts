import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// December 2026: Cook County's CookViewer server stopped answering (requests
// hung, or came back "HTTP Error 500.37 - ASP.NET Core app failed to start").
// The route retried each hung query three times at 10s apiece — 33s for the
// point query alone, longer than the route's own 30s ceiling — so production
// answered /api/parcel with a platform 504 at 30s and every report waited on
// it. Outside the platform (CI, `next start`) nothing killed it: a searched
// address ran the point query AND the buffer query, 66s, and the sample-report
// browser tests failed their 45s wait in every browser.

const { cachedMock, getSQLMock, sqlMock } = vi.hoisted(() => ({
  cachedMock: vi.fn(),
  getSQLMock: vi.fn(),
  sqlMock: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ getSQL: getSQLMock }));
vi.mock("@/lib/redis", () => ({
  roundCoord: (value: number) => value,
  cached: cachedMock,
}));

import { GET } from "./route";

/** The route declares `maxDuration = 30`; it has to answer well inside it. */
const ROUTE_CEILING_MS = 30_000;
/** What the report page can afford to wait on one lookup. */
const ACCEPTABLE_OUTAGE_ANSWER_MS = 15_000;
/** How long the unresponsive upstream holds a connection before it drops it. */
const UPSTREAM_HANG_MS = 10_000;

const SAMPLE_REPORT_PARCEL_URL =
  "http://localhost/api/parcel?lat=41.73683&lon=-87.57776&address=8701%20S%20Bennett%20Ave%2C%20Chicago%2C%20IL";

type FetchCall = { url: string };

/** A server that accepts the connection and never answers. */
function hangingFetch(calls: FetchCall[]) {
  return vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input) });
    return new Promise<Response>((_resolve, reject) => {
      const giveUp = setTimeout(
        () => reject(new DOMException("The operation timed out", "TimeoutError")),
        UPSTREAM_HANG_MS,
      );
      init?.signal?.addEventListener("abort", () => {
        clearTimeout(giveUp);
        reject(init.signal?.reason ?? new DOMException("Aborted", "AbortError"));
      });
    });
  });
}

/** Drive the request on the fake clock; report when (in fake ms) it settled. */
async function timeRequest(url: string) {
  const started = Date.now();
  let settledAfterMs: number | null = null;
  const pending = GET(new NextRequest(url)).then((response) => {
    settledAfterMs = Date.now() - started;
    return response;
  });
  await vi.advanceTimersByTimeAsync(180_000);
  const response = await pending;
  return { response, settledAfterMs: settledAfterMs as number | null };
}

const isBufferQuery = (call: FetchCall) => new URL(call.url).searchParams.has("distance");

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("PARCEL_DB_LOOKUPS_ENABLED", "false");
  cachedMock
    .mockReset()
    .mockImplementation(async (_key: string, _ttl: unknown, loader: () => Promise<unknown>) =>
      loader(),
    );
  getSQLMock.mockReset().mockReturnValue(sqlMock);
  sqlMock.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("GET /api/parcel while the County server is not answering", () => {
  it("answers a searched-address lookup well inside its own 30s ceiling", async () => {
    const calls: FetchCall[] = [];
    vi.stubGlobal("fetch", hangingFetch(calls));

    const { response, settledAfterMs } = await timeRequest(SAMPLE_REPORT_PARCEL_URL);

    expect(settledAfterMs).not.toBeNull();
    expect(settledAfterMs!).toBeLessThan(ROUTE_CEILING_MS);
    expect(settledAfterMs!).toBeLessThanOrEqual(ACCEPTABLE_OUTAGE_ANSWER_MS);
    // "We could not find out" is the honest answer: no parcel, no error page.
    expect(response.status).toBe(204);
  });

  it("does not start the buffer search once the County budget is spent", async () => {
    const calls: FetchCall[] = [];
    vi.stubGlobal("fetch", hangingFetch(calls));

    await timeRequest(SAMPLE_REPORT_PARCEL_URL);

    expect(calls.length).toBeGreaterThan(0);
    expect(calls.filter(isBufferQuery)).toHaveLength(0);
  });

  it("bounds a PIN lookup the same way", async () => {
    const calls: FetchCall[] = [];
    vi.stubGlobal("fetch", hangingFetch(calls));

    const { response, settledAfterMs } = await timeRequest(
      "http://localhost/api/parcel?pin=20123456789012",
    );

    expect(settledAfterMs!).toBeLessThanOrEqual(ACCEPTABLE_OUTAGE_ANSWER_MS);
    expect(response.status).toBe(204);
  });
});

describe("GET /api/parcel when the County server fails fast", () => {
  it("still retries and still runs the address-verified buffer search", async () => {
    // A quick 503 leaves plenty of budget, so nothing about the healthy-but-
    // flaky path changes: three tries at the point query, then three at the
    // buffer query that rescues right-of-way geocodes.
    const calls: FetchCall[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        calls.push({ url: String(input) });
        return { ok: false, status: 503, json: async () => ({}) } as Response;
      }),
    );

    const { response } = await timeRequest(SAMPLE_REPORT_PARCEL_URL);

    expect(response.status).toBe(204);
    expect(calls.filter((call) => !isBufferQuery(call))).toHaveLength(3);
    expect(calls.filter(isBufferQuery)).toHaveLength(3);
  });

  it("aborts every 5xx response it throws away, so a stalled error body cannot linger", async () => {
    // A server can send 503 headers and then stall on the body. The route
    // never reads that body, so nothing but an abort releases the connection;
    // without one, each retry during an outage leaves another socket open
    // past the deadline.
    const signals: AbortSignal[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.signal) signals.push(init.signal);
        return { ok: false, status: 503, json: async () => ({}) } as Response;
      }),
    );

    await timeRequest(SAMPLE_REPORT_PARCEL_URL);

    expect(signals).toHaveLength(6);
    expect(signals.every((signal) => signal.aborted)).toBe(true);
  });
});
