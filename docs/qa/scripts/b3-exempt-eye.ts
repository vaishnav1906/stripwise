import { readFileSync, readdirSync } from "node:fs";
import { scheduleFor } from "C:/Users/Admin/Documents/stripwise/src/lib/schedules";
const ROOT = "C:/Users/Admin/Documents/stripwise";
const by = new Map<string, { n: number; ex: string }>(); let eye = 0, skin = 0;
for (const f of readdirSync(`${ROOT}/public/data/shards`)) {
  for (const [, v] of Object.entries(JSON.parse(readFileSync(`${ROOT}/public/data/shards/${f}`, "utf8")).g) as [string, [string, never, string, number, [string, number, string][]]][]) {
    const [desc, form, , , items] = v;
    const ss = desc.split(" | ")[0].split("; ").map((c) => c.split("=")[0]);
    const r = scheduleFor(ss, form);
    if (r.kind !== "external-exempt") continue;
    const eyeish = items.some((i) => /\beye|\bear\b|nasal|ophthalm/i.test(i[2]));
    if (eyeish) { eye += items.length; const k = ss.join("+"); const e = by.get(k) ?? { n: 0, ex: items[0][2] }; e.n += items.length; by.set(k, e); } else skin += items.length;
  }
}
console.log(`external-exempt products: eye/ear/nose ${eye}, other (skin etc.) ${skin}`);
for (const [k, v] of [...by.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 25)) console.log(`  ${String(v.n).padStart(4)} ${k} (e.g. ${v.ex})`);
