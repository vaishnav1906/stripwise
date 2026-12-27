import { useEffect } from "react";
import { pageTitle } from "./pageAddress";

/** Sets the browser tab title (and tells screen readers the page changed). */
export function useTitle(title: string) {
  useEffect(() => {
    document.title = pageTitle(title);
  }, [title]);
}
