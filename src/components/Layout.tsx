import { ListChecks, MapPin, ScanLine, Search } from "lucide-react";
import { Suspense, useEffect, useRef } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { OfflineNote } from "./OfflineNote";
import { asOfText, data } from "../lib/data";
import { useMyList } from "../lib/useMyList";
import { useT } from "../lib/i18n";
import { stopSpeaking } from "../lib/speech";
import { LanguageSwitcher } from "./LanguageSwitcher";

const REPO = "https://github.com/vaishnav1906/stripwise";

/** A capsule, half filled: the mark. The wordmark is set in the display serif. */
function Logo() {
  return (
    <Link to="/" className="logo" aria-label="StripWise home">
      <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
        <g transform="rotate(-40 15 15)">
          <rect x="4" y="10" width="22" height="10" rx="5" fill="none" stroke="var(--text)" strokeWidth="1.8" />
          <path d="M15 10h6a5 5 0 0 1 0 10h-6z" fill="var(--brand)" />
        </g>
      </svg>
      <span>
        Strip<b>Wise</b>
      </span>
    </Link>
  );
}

export function Layout() {
  const list = useMyList();
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const t = useT();

  // each page names its own address for search engines and link previews (index.html carries the home page's)
  useEffect(() => {
    const url = `https://stripwise-info.vercel.app${pathname}`;
    document.querySelector('link[rel="canonical"]')?.setAttribute("href", url);
    document.querySelector('meta[property="og:url"]')?.setAttribute("content", url);
  }, [pathname]);

  // a new page: start at the top and move focus to the content, so keyboard and screen-reader users aren't stranded
  useEffect(() => {
    if (!window.location.hash) window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
    stopSpeaking(); // a new page: stop reading the old one aloud
  }, [pathname]);

  return (
    <>
      <a className="skip-link" href="#main">
        {t("skip")}
      </a>
      {data.meta.sample && (
        <div className="sample-banner" role="alert">
          SAMPLE DATA: these are test values, not real prices. Do not rely on them.
        </div>
      )}
      <header className="site-header no-print">
        <div className="wrap">
          <Logo />
          {/* one navigation: a top bar on wide screens, an app-style tab bar on phones */}
          <nav className="nav" aria-label="Main">
            <NavLink to="/" end>
              <Search aria-hidden="true" />
              {t("nav.search")}
            </NavLink>
            <NavLink to="/check">
              <ScanLine aria-hidden="true" />
              {t("nav.check")}
            </NavLink>
            <NavLink to="/stores">
              <MapPin aria-hidden="true" />
              {t("nav.stores")}
            </NavLink>
            <NavLink to="/list">
              <ListChecks aria-hidden="true" />
              {t("nav.list")} {list.length > 0 && <span className="badge" aria-label={`${list.length}`}>{list.length}</span>}
            </NavLink>
          </nav>
          <LanguageSwitcher />
        </div>
      </header>
      <main id="main" ref={main} tabIndex={-1} className="wrap">
        {/* keyed by path: each page arrives with a soft rise */}
        <div key={pathname} className="page-enter">
          <OfflineNote />
          <Suspense fallback={<p className="muted" role="status" data-testid="page-loading">{t("common.loading")}</p>}>
            <Outlet />
          </Suspense>
        </div>
      </main>
      <footer className="site-footer">
        <div className="wrap footer-grid">
          <div>
            <p className="footer-brand">StripWise</p>
            <p className="made-by" data-testid="made-by">
              Made by{" "}
              <a href="https://github.com/vaishnav1906" target="_blank" rel="noopener noreferrer">
                Vaishnav
              </a>
            </p>
            <p data-testid="footer-disclaimer">
              <strong>{t("footer.disclaimer")}</strong>
            </p>
            <p>{t("footer.names")}</p>
            <p className="small" data-testid="footer-affiliation">{t("footer.affiliation")}</p>
            <p>
              Prices: Jan Aushadhi product and MRP list, PMBI, as of {asOfText()} (
              <a href={data.meta.sourceUrl} target="_blank" rel="noopener noreferrer">
                source
              </a>
              ). Independent: not affiliated with or endorsed by PMBI, Jan Aushadhi, NPPA or any pharmacy.
            </p>
          </div>
          <div className="footer-links">
            <Link to="/photo">{t("nav.photo")}</Link>
            <Link to="/strip">{t("strip.title")}</Link>
            <Link to="/conditions">{t("cond.title")}</Link>
            <Link to="/coverage">{t("nav.coverage")}</Link>
            <Link to="/about">{t("nav.about")}</Link>
            <Link to="/privacy" data-testid="footer-privacy">{t("nav.privacy")}</Link>
            <a href={`${REPO}/issues/new`} target="_blank" rel="noopener noreferrer" title={t("common.githubNote")} data-testid="footer-report">
              {t("footer.report")}
            </a>
            <a href={REPO} target="_blank" rel="noopener noreferrer">
              {t("footer.openSource")}
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
