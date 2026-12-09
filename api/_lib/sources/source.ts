import type { Browser } from "puppeteer-core";
import type { LookupEvent, LookupMatch } from "../types.js";

export type SourceContext = {
  emit: (e: LookupEvent) => void;
  /** Starts the browser the first time it is needed (a site that refuses us never costs a browser launch). */
  browser: () => Promise<Browser>;
  /** robots.txt check for our bot */
  isAllowed: (url: string) => Promise<boolean>;
  aborted: () => boolean;
};

export type SourceResult =
  | { status: "ok"; matches: LookupMatch[] }
  | { status: "blocked" | "not_found" | "error"; message: string };

export type Source = {
  id: string;
  name: string;
  lookup: (query: string, ctx: SourceContext) => Promise<SourceResult>;
};
