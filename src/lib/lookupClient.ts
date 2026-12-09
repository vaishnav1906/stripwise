import type { LookupEvent } from "../../api/_lib/types";

export type { LookupEvent, LookupMatch, StepState } from "../../api/_lib/types";

type FetchLike = (input: string, init?: { signal?: AbortSignal }) => Promise<{ ok?: boolean; body: ReadableStream<Uint8Array> | null }>;

/**
 * Reads the live lookup as it streams in (one JSON object per line) and hands over each event as it arrives,
 * so the screen can show real progress instead of a blank spinner.
 */
export async function* streamLookup(query: string, signal?: AbortSignal, fetchFn: FetchLike = fetch as unknown as FetchLike): AsyncGenerator<LookupEvent> {
  const res = await fetchFn(`/api/lookup?q=${encodeURIComponent(query)}`, { signal });
  if (!res.body) throw new Error("no response");
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const parse = (line: string): LookupEvent | null => {
    try {
      const value = JSON.parse(line) as LookupEvent;
      return value && typeof value === "object" && "type" in value ? value : null;
    } catch {
      return null; // a broken line is skipped, never fatal
    }
  };
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let newline: number;
    while ((newline = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      const event = line ? parse(line) : null;
      if (event) yield event;
    }
  }
  const rest = buffer.trim();
  const last = rest ? parse(rest) : null;
  if (last) yield last;
}

let statusPromise: Promise<boolean> | null = null;

/**
 * Is the live lookup switched on? Asked once per visit. Any failure counts as "off", so the app never offers a
 * button that can only end in "switched off".
 */
export function liveLookupEnabled(fetchFn: typeof fetch = fetch): Promise<boolean> {
  // a slow or hanging answer counts as "off" after 4 seconds
  statusPromise ??= fetchFn("/api/lookup?status=1", { signal: AbortSignal.timeout?.(4000) })
    .then((r) => (r.ok ? r.text() : ""))
    .then((t) => {
      const e = JSON.parse(t.trim().split(/\r?\n/)[0] || "{}");
      return e?.type === "status" && e.enabled === true;
    })
    .catch(() => false);
  return statusPromise;
}

/** For tests */
export function resetLiveStatus() {
  statusPromise = null;
}
