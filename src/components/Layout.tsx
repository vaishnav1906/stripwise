import { useEffect, useRef } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { asOfText, data } from "../lib/data";
import { useMyList } from "../lib/useMyList";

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

  // a new page: start at the top and move focus to the content, so keyboard and screen-reader users aren't stranded
  useEffect(() => {
    if (!window.location.hash) window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to the content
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
              Search
            </NavLink>
            <NavLink to="/photo">Photo</NavLink>
            <NavLink to="/check">Check my strip</NavLink>
            <NavLink to="/list">
              My medicines {list.length > 0 && <span className="badge" aria-label={`${list.length} saved`}>{list.length}</span>}
            </NavLink>
            <NavLink to="/coverage">What's covered</NavLink>
            <NavLink to="/about">About</NavLink>
          </nav>
        </div>
      </header>
      <main id="main" ref={main} tabIndex={-1} className="wrap">
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="wrap">
          <p>
            <strong>Information only, not medical advice.</strong> StripWise compares prices. It never tells you to change a
            medicine. Ask your doctor or pharmacist before you switch.
          </p>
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
