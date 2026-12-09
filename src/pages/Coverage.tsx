import { Link } from "react-router-dom";
import { asOfText, data } from "../lib/data";
import { BRANDS_CREDIT, LISTED_MRP_LABEL, PMBI_CREDIT } from "../lib/sources";
import { useTitle } from "../lib/useTitle";

export default function Coverage() {
  useTitle("What's covered");
  const total = data.catalog.length;
  const priced = data.catalog.filter((m) => m.mrp > 0).length;

  return (
    <div className="stack">
      <h1>What's covered</h1>
      <div className="callout warn">
        <span>
          StripWise covers the <strong>official Jan Aushadhi range</strong>, not every medicine sold in India. Most brands aren't in it, and no single open
          list of every brand and price exists. For anything missing, use <Link to="/check">Check my strip</Link> or the live lookup.
        </span>
      </div>

      <section className="grid two">
        <div className="stat"><div className="big" data-testid="cov-total">{total.toLocaleString("en-IN")}</div>official medicines</div>
        <div className="stat"><div className="big" data-testid="cov-priced">{priced.toLocaleString("en-IN")}</div>with a price today</div>
        <div className="stat"><div className="big">{data.groups.length}</div>groups</div>
        <div className="stat"><div className="big" style={{ fontSize: "1.2rem" }}>{asOfText()}</div>list downloaded</div>
      </section>

      <section className="card">
        <h2>By group</h2>
        <div className="table-scroll">
          <table data-testid="coverage-table">
            <thead>
              <tr><th scope="col">Group</th><th scope="col" className="num">Medicines</th><th scope="col" className="num">With a price</th><th scope="col">Forms</th></tr>
            </thead>
            <tbody>
              {data.groups.map((g) => (
                <tr key={g.group}>
                  <th scope="row" style={{ textTransform: "none", letterSpacing: 0, fontSize: "0.95rem", color: "var(--text)" }}>{g.group}</th>
                  <td className="num">{g.total}</td>
                  <td className="num">{g.priced}</td>
                  <td className="small muted">{[...g.forms.entries()].sort((a, b) => b[1] - a[1]).map(([f, n]) => `${f} ${n}`).join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted" style={{ marginBottom: 0 }}>
          “Without a price” means the official list says the price is still being processed. Groups are the official Jan Aushadhi groups.
        </p>
      </section>

      <section className="card" id="sources" data-testid="sources">
        <h2>Sources and licences</h2>
        <ul>
          <li>
            <strong>Official generics and prices:</strong>{" "}
            <a href={PMBI_CREDIT.url} target="_blank" rel="noopener noreferrer">{PMBI_CREDIT.name}</a>, {PMBI_CREDIT.author}, as of {asOfText()}.
          </li>
          <li>
            <strong>Brands and manufacturers:</strong>{" "}
            <a href={BRANDS_CREDIT.url} target="_blank" rel="noopener noreferrer">{BRANDS_CREDIT.name}</a> by {BRANDS_CREDIT.author},{" "}
            <a href={BRANDS_CREDIT.licenceUrl} target="_blank" rel="noopener noreferrer">{BRANDS_CREDIT.licence}</a>. Prices shown from it are the{" "}
            {LISTED_MRP_LABEL}. {BRANDS_CREDIT.changes} The derived data is shared under {BRANDS_CREDIT.licence}.
          </li>
        </ul>
        <p className="small muted" style={{ marginBottom: 0 }}>
          StripWise is independent and not affiliated with any of these sources or with any pharmacy.
        </p>
      </section>
    </div>
  );
}
