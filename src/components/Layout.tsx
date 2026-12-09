import { useEffect, useRef } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { asOfText, data } from "../lib/data";
import { useMyList } from "../lib/useMyList";
import { useT } from "../lib/i18n";
import { stopSpeaking } from "../lib/speech";
import { LanguageSwitcher } from "./LanguageSwitcher";

const REPO = "https://github.com/vaishnav1906/stripwise";

function Logo() {
  return (
    <Link to="/" className="logo" aria-label="StripWise home">
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
        <rect width="34" height="34" rx="9" fill="var(--brand)" />
        <rect x="6" y="9" width="22" height="16" rx="4" fill="none" stroke="var(--on-brand)" strokeWidth="2" />
        <circle cx="12" cy="17" r="3" fill="var(--on-brand)" />
        <circle cx="22" cy="17" r="3" fill="none" stroke="var(--on-brand)" strokeWidth="2" />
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
          <nav className="nav" aria-label="Main">
            <NavLink to="/" end>
              {t("nav.search")}
            </NavLink>
            <NavLink to="/photo">{t("nav.photo")}</NavLink>
            <NavLink to="/check">{t("nav.check")}</NavLink>
            <NavLink to="/list">
              {t("nav.list")} {list.length > 0 && <span className="badge" aria-label={`${list.length}`}>{list.length}</span>}
            </NavLink>
            <NavLink to="/stores">{t("nav.stores")}</NavLink>
            <NavLink to="/coverage">{t("nav.coverage")}</NavLink>
            <NavLink to="/about">{t("nav.about")}</NavLink>
          </nav>
          <LanguageSwitcher />
        </div>
      </header>
      <main id="main" ref={main} tabIndex={-1} className="wrap">
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="wrap">
          <p data-testid="footer-disclaimer">
            <strong>{t("footer.disclaimer")}</strong>
          </p>
          <p className="small">{t("footer.names")}</p>
          <p>
            Prices: Jan Aushadhi product and MRP list, Pharmaceuticals &amp; Medical Devices Bureau of India (PMBI), as of{" "}
            {asOfText()}.{" "}
            <a href={data.meta.sourceUrl} target="_blank" rel="noopener noreferrer">
              Source
            </a>
            . StripWise is an independent project and is not affiliated with or endorsed by PMBI, Jan Aushadhi, NPPA or any
            pharmacy.
          </p>
          <p>
            <Link to="/about">How it works</Link> · <Link to="/strip">How to read a strip</Link> ·{" "}
            <a href={`${REPO}/issues/new`} target="_blank" rel="noopener noreferrer">
              Report a problem
            </a>{" "}
            ·{" "}
            <a href={REPO} target="_blank" rel="noopener noreferrer">
              Open source
            </a>
          </p>
        </div>
      </footer>
    </>
  );
}
