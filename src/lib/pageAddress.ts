// The title and address each page gives browsers, search engines and link previews. The build writes the same ones into
// each page's HTML (scripts/build-pages.ts), so they hold before the app runs too.
export const SITE = "https://stripwise-info.vercel.app";

export const pageTitle = (title: string) => (title ? `${title} · StripWise` : "StripWise: same medicine, smaller price");

/** Pages that ask not to be listed name no address of their own (the same pages as the noindex rules in vercel.json) */
export const canonicalFor = (pathname: string): string | null => (/^\/(search|list|stores|lookup)(\/|$)/.test(pathname) ? null : SITE + pathname);

/** Puts the page's address in the head: replaces the one there, adds it if missing, removes it for unlisted pages */
export function setPageAddress(pathname: string, doc: Document = document) {
  const url = canonicalFor(pathname);
  const put = (selector: string, make: () => HTMLElement, attr: string) => {
    const el = doc.querySelector(selector);
    if (url === null) return el?.remove();
    (el ?? doc.head.appendChild(make())).setAttribute(attr, url);
  };
  put('link[rel="canonical"]', () => Object.assign(doc.createElement("link"), { rel: "canonical" }), "href");
  put('meta[property="og:url"]', () => {
    const m = doc.createElement("meta");
    m.setAttribute("property", "og:url");
    return m;
  }, "content");
}
