import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
// fonts are self-hosted (no font CDN); Devanagari files load only when Hindi or Marathi text is on screen
import "@fontsource-variable/fraunces";
import "@fontsource-variable/hanken-grotesk";
import "@fontsource-variable/noto-sans-devanagari";
import "@fontsource/tiro-devanagari-hindi/400.css";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Installable app: opens from the home screen and starts fast. Only in the real build, never in development.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  });
}
