import { readFileSync } from "node:fs";
import { createShardReader } from "C:/Users/Admin/Documents/stripwise/src/lib/shards";
import { data } from "C:/Users/Admin/Documents/stripwise/src/lib/data";
import { conditionsFor } from "C:/Users/Admin/Documents/stripwise/src/lib/conditions";
const r = createShardReader(async (p) => JSON.parse(readFileSync(`C:/Users/Admin/Documents/stripwise/public/data${p.replace(/^\/data/, "")}`, "utf8")));
(async () => {
  const qs = ["पैरासिटामोल", "डोलो 650", "पॅरासिटामॉल", "मेटफॉर्मिन", "दवा बुखार", "कब्ज", "बद्धकोष्ठता", "ताप", "pet dard", "sardi khansi", "sugar ki dawa", "bp ki goli", "crocin", "PCM", "ORS", "B12", "D3", "HCQ", "ASA", "CPM"];
  for (const q of qs) {
    const b = await r.searchNames(q, 5); const g = data.search.search(q); const c = conditionsFor(q);
    console.log(`${q.padEnd(16)} brands ${String(b.length).padStart(2)} | generics ${String(g.length).padStart(2)} | conditions ${c.map((x) => x.id).join(",") || "-"} | first: ${b[0]?.name ?? g[0]?.name ?? "-"}`);
  }
})();
