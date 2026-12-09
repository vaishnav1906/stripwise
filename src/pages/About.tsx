import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { asOfText, data } from "../lib/data";
import { BRANDS_CREDIT, LISTED_MRP_LABEL } from "../lib/sources";
import { useTitle } from "../lib/useTitle";

const REPO = "https://github.com/vaishnav1906/stripwise";

export default function About() {
  useTitle("About and how it works");
  const { hash } = useLocation();
  // jump to a section (/about#data) once the page is drawn
  useEffect(() => {
    if (!hash) return;
    document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <div className="stack">
      <h1>About StripWise</h1>
      <p className="lead muted">
        StripWise helps you see what the same medicine costs as an official Jan Aushadhi generic. It is information, not medical
        advice, and it never tells you to change a medicine.
      </p>

      <section className="card" id="data">
        <h2>Where the prices come from</h2>
        <p>
          The Jan Aushadhi product and MRP list published by the Pharmaceuticals &amp; Medical Devices Bureau of India (PMBI), downloaded on{" "}
          <strong>{asOfText()}</strong>: {data.meta.count.toLocaleString("en-IN")} medicines.{" "}
          <a href={data.meta.sourceUrl} target="_blank" rel="noopener noreferrer">See the official list</a>. We reproduce it as published and
          credit PMBI. StripWise is independent and is not affiliated with or endorsed by PMBI, Jan Aushadhi, NPPA or any pharmacy.
        </p>
        <p>
          Brand names, manufacturers and their listed MRPs come from the{" "}
          <a href={BRANDS_CREDIT.url} target="_blank" rel="noopener noreferrer">{BRANDS_CREDIT.name}</a> by {BRANDS_CREDIT.author}, licensed{" "}
          <a href={BRANDS_CREDIT.licenceUrl} target="_blank" rel="noopener noreferrer">{BRANDS_CREDIT.licence}</a>. These are the{" "}
          <strong>{LISTED_MRP_LABEL}</strong>, not today's shop prices. {BRANDS_CREDIT.changes} Our derived medicine data is shared
          under the same {BRANDS_CREDIT.licence} licence.
        </p>
        <p className="small muted" style={{ marginBottom: 0 }}>
          Prices change. The official price is for Jan Aushadhi Kendras. What a shop charges you today is printed on your strip.
        </p>
      </section>

      <section className="card" id="matching">
        <h2>How we decide it's “the same”</h2>
        <p>We only call a medicine an <strong>equivalent</strong> when all four match exactly:</p>
        <ol>
          <li>the same active ingredient(s),</li>
          <li>the same strength of each,</li>
          <li>the same form (tablet, capsule, syrup, injection…), and</li>
          <li>the same release type (ordinary, slow-release, gastro-resistant…).</li>
        </ol>
        <p>
          Everything else, such as the same ingredient at a different strength, is shown separately and labelled <em>not interchangeable</em>. A
          combination is only matched to the same combination. Where the list gives only a combined strength, the match is marked
          “probable” and asks you to check each part.
        </p>
        <p className="small muted" style={{ marginBottom: 0 }}>
          Some medicines carry an extra caution (for example, ones where small differences between brands can matter, like thyroid or
          blood-thinning medicines). That list is illustrative, not complete: a missing warning is never a green light. Ask your pharmacist.
        </p>
      </section>

      <section className="card" id="live">
        <h2>Live lookup (beta)</h2>
        <p>
          When a brand isn't in our list, you can ask us to look it up live. A private browser opens a pharmacy's public page and reads the
          composition and the price it lists right now. We then show the official generic with the same composition, if our list has one.
        </p>
        <ul>
          <li>It first reads the site's <code>robots.txt</code> and obeys it, identifies itself as <code>StripWiseBot</code>, and stops at the first sign of a block. It never tries to get around one.</li>
          <li>Prices read live are the pharmacy's listing and are <strong>not verified</strong>. Right now one source is used: MedPlus Mart.</li>
          <li>If it can't find the medicine, you get a “sorry” message and other ways to check: short Google searches, a question you can paste into any AI, or your own strip.</li>
          <li>Answers are kept for a few hours to avoid asking the pharmacy again and again.</li>
        </ul>
      </section>

      <section className="card" id="accessibility">
        <h2>Accessibility</h2>
        <p>
          StripWise aims to meet the Web Content Accessibility Guidelines (WCAG) 2.1 at level AA, the standard behind India's
          GIGW 3.0. Pages work with a keyboard and screen readers, prices have text labels, colour is never the only signal,
          motion is turned off when your device asks for reduced motion, and the site works in English, Hindi and Marathi.
          Known gaps: some medicine names and compositions are only in English, as printed on strips; the Hindi and Marathi
          pages have not yet been tested with a screen reader. If something doesn't work for you,{" "}
          <a href={`${REPO}/issues/new`} target="_blank" rel="noopener noreferrer">tell us</a>.
        </p>
      </section>

      <section className="card" id="privacy">
        <h2>Privacy</h2>
        <p><Link to="/privacy">Read the full privacy notice</Link> (English, हिन्दी, मराठी).</p>
        <ul>
          <li>No accounts and no tracking. My medicines is saved only in your browser, on this device.</li>
          <li>Photos of a strip are read on your own device and are never uploaded or saved. The reading engine is served from this site.</li>
          <li>The copy-and-paste question contains only medicine facts, nothing about you.</li>
          <li>The live lookup sends only the medicine name you typed to our server and, from there, to the pharmacy. Our host may keep ordinary server logs.</li>
          <li>
            Nearby stores: your location is used only when you tap "Use my location", and only after your browser asks you.
            It is rounded to about 1 km, then sent to OpenStreetMap's public map service (Overpass API) to list pharmacies
            near you. Results are kept for 15 minutes in this browser tab, then forgotten. A PIN code you type stays on this
            device: we look it up in our own Kendra list. Directions and calls open Google Maps or your phone app, which have
            their own privacy terms.
          </li>
          <li>Also saved only in this browser: your language choice, and any prices you report. Clearing your browser data removes them.</li>
        </ul>
      </section>

      <section className="card" id="safety">
        <h2>Safety</h2>
        <p>
          Don't start, stop or change a medicine because of a price. A different brand can differ in ways a strip doesn't show. Ask your
          doctor or pharmacist, and show them the <Link to="/list/print">list of compositions</Link> from My medicines. Injections should be
          given by a health professional.
        </p>
      </section>

      <section className="card">
        <h2>Something wrong?</h2>
        <p style={{ marginBottom: 0 }}>
          Every medicine page has a “Tell us” link. You can also{" "}
          <a href={`${REPO}/issues/new`} target="_blank" rel="noopener noreferrer">open an issue</a>. The code is open source:{" "}
          <a href={REPO} target="_blank" rel="noopener noreferrer">github.com/vaishnav1906/stripwise</a>.
        </p>
      </section>
    </div>
  );
}
