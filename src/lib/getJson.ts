// Every medicine data file is read through here. A plain fetch() has no time limit: a request that hangs left the page on
// its loading outline for good (QA batch 7B). So a request that sends nothing for STALL_MS is given up and asked for once
// more, as is one that fails; then the page says so and offers "Try again".
export type GetJsonOptions = { stallMs?: number; retryAfterMs?: number; fetchFn?: typeof fetch };

/** Silence, not total time: a slow connection that is still receiving is never cut off */
export const STALL_MS = 8_000;
const RETRY_AFTER_MS = 400;

const offline = () => typeof navigator !== "undefined" && navigator.onLine === false;

async function once(path: string, stallMs: number, fetchFn: typeof fetch): Promise<unknown> {
  const stop = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stalled: (e: Error) => void = () => undefined;
  const silence = new Promise<never>((_, reject) => (stalled = reject));
  silence.catch(() => undefined);
  const heard = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      stalled(new Error(`${path} stopped answering`));
      stop.abort();
    }, stallMs);
  };
  const read = async (): Promise<unknown> => {
    const res = await fetchFn(path, { signal: stop.signal });
    if (res.status === 404) return null; // no such file: an answer, not a failure
    if (!res.ok) throw new Error(`Couldn't load ${path} (${res.status})`);
    if (!res.body) return res.json();
    heard();
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let text = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      heard();
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  };
  heard();
  try {
    // raced, so that giving up doesn't depend on the browser (or the service worker) reacting to the abort
    return await Promise.race([read(), silence]);
  } finally {
    clearTimeout(timer);
  }
}

/** The file's contents; null when there is no such file. Throws after the second failure (at once when offline). */
export async function getJson(path: string, { stallMs = STALL_MS, retryAfterMs = RETRY_AFTER_MS, fetchFn = fetch }: GetJsonOptions = {}): Promise<unknown> {
  try {
    return await once(path, stallMs, fetchFn);
  } catch (err) {
    if (offline()) throw err;
    await new Promise((r) => setTimeout(r, retryAfterMs));
    return once(path, stallMs, fetchFn);
  }
}
