import { lazy, type ComponentType } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { Layout } from "./components/Layout";
import { useT } from "./lib/i18n";
import Home from "./pages/Home";
import { within } from "./lib/within";
import NotFound from "./pages/NotFound";
import Search from "./pages/Search";

/** Page code is small (under 50 KB): one that hasn't come in this long is treated as failed, or the page would stay empty */
const PAGE_CODE_MS = 15_000;

/**
 * A page fetched when it first opens. If the fetch fails (a new release replaced the file, or the connection dropped) or
 * hangs, reload once to get the current release; if that already happened, say so instead of showing a blank page.
 */
function page<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(() =>
    within(load(), PAGE_CODE_MS).catch(() => {
      const key = `stripwise.reload:${window.location.pathname}`;
      if (navigator.onLine && !sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, "1");
        window.location.reload();
      }
      return { default: PageFailed as unknown as T };
    }),
  );
}

function PageFailed() {
  const t = useT();
  return (
    <div className="callout warn" role="alert" data-testid="page-failed">
      <span>{t("common.pageFailed")} <a href={window.location.href}>{t("common.tryAgain")}</a></span>
    </div>
  );
}

// The home and search pages come with the app; every other page is fetched the first time it opens.
// The service worker saves all of them when the app is first loaded, so they still open offline.
const About = page(() => import("./pages/About"));
const Check = page(() => import("./pages/Check"));
const ConditionPage = page(() => import("./pages/Conditions").then((m) => ({ default: m.ConditionPage })));
const ConditionsIndex = page(() => import("./pages/Conditions").then((m) => ({ default: m.ConditionsIndex })));
const Coverage = page(() => import("./pages/Coverage"));
const Lookup = page(() => import("./pages/Lookup"));
const MedicinePage = page(() => import("./pages/Medicine"));
const MyList = page(() => import("./pages/MyList"));
const Photo = page(() => import("./pages/Photo"));
const Print = page(() => import("./pages/Print"));
const Privacy = page(() => import("./pages/Privacy"));
const ProductPage = page(() => import("./pages/Product"));
const ReadStrip = page(() => import("./pages/ReadStrip"));
const Stores = page(() => import("./pages/Stores"));

/** Old or alternative addresses keep working: they forward to the real page (the server does this too). */
function Forward({ to }: { to: (params: Record<string, string | undefined>) => string }) {
  const params = useParams();
  const { search } = useLocation();
  const target = to(params);
  return <Navigate to={target.includes("#") || !search ? target : `${target}${search}`} replace />;
}

export const routes = (
  <Routes>
    <Route element={<Layout />}>
      <Route index element={<Home />} />
      <Route path="search" element={<Search />} />
      <Route path="m/:id" element={<MedicinePage />} />
      <Route path="p/:shard/:id" element={<ProductPage />} />
      <Route path="lookup" element={<Lookup />} />
      <Route path="check" element={<Check />} />
      <Route path="photo" element={<Photo />} />
      <Route path="list" element={<MyList />} />
      <Route path="list/print" element={<Print />} />
      <Route path="coverage" element={<Coverage />} />
      <Route path="strip" element={<ReadStrip />} />
      <Route path="stores" element={<Stores />} />
      <Route path="conditions" element={<ConditionsIndex />} />
      <Route path="conditions/:id" element={<ConditionPage />} />
      <Route path="about" element={<About />} />
      <Route path="privacy" element={<Privacy />} />
      <Route path="medicine/:id" element={<Forward to={(p) => `/m/${p.id}`} />} />
      <Route path="compare" element={<Forward to={() => "/check"} />} />
      <Route path="my-medicines" element={<Forward to={() => "/list"} />} />
      <Route path="how-it-works" element={<Forward to={() => "/about"} />} />
      <Route path="data" element={<Forward to={() => "/about#data"} />} />
      <Route path="*" element={<NotFound />} />
    </Route>
  </Routes>
);

export default function App() {
  return <BrowserRouter>{routes}</BrowserRouter>;
}
