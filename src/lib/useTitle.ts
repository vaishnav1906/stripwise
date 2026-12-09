import { useEffect } from "react";

/** Sets the browser tab title (and tells screen readers the page changed). */
export function useTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · StripWise` : "StripWise: same medicine, smaller price";
  }, [title]);
}
