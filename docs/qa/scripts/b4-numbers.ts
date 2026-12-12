import { data } from "C:/Users/Admin/Documents/stripwise/src/lib/data";
for (const q of ["मेटफॉर्मिन 500", "डोलो 650", "xyz 40", "टेल्मा 40", "40", "500 mg", "पैन 40"]) {
  const g = data.search.search(q);
  console.log(`${q.padEnd(16)} generics ${String(g.length).padStart(2)} | ${g.slice(0, 4).map((m) => m.name.slice(0, 38)).join(" | ")}`);
}
