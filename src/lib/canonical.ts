// The canonical equivalence key: two medicines with the same key have the same ingredients, the same strength of
// each, the same form and the same release type, so they are interchangeable AT THE FORMULATION LEVEL (the
// caution flags for narrow-therapeutic-index and modified-release medicines still apply on top).
// A medicine whose strength can't be read gets NO key, so it can never be offered as an equivalent.
import { comparableStrength as normaliseStrength, sortedComponents } from "./normalise";
import type { Parsed, Strength } from "./types";

/** Two independent 53-bit hashes joined (~106 bits): a collision here would mean calling different medicines the same. */
function hash(text: string): string {
  const mix = (seed: number) => {
    let h1 = 0xdeadbeef ^ seed;
    let h2 = 0x41c6ce57 ^ seed;
    for (let i = 0; i < text.length; i++) {
      const ch = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36).padStart(11, "0");
  };
  return `${mix(0)}${mix(0x9e3779b9)}`;
}

// "30 mg" in a syrup could be per 5 ml or per 10 ml, and "1.5 mg" in a gel says nothing about concentration.
// For these forms a strength only counts when it is a concentration: per volume/weight, or a percentage.
const LIQUID = new Set(["syrup", "suspension", "solution", "drops", "emulsion", "liquid", "mouthwash"]);
const TOPICAL = new Set(["cream", "ointment", "gel", "lotion", "shampoo"]);
const isConcentration = (s?: Strength) => Boolean(s && (s.per || s.unit.startsWith("%")));

/** The readable text the key is made from: handy in reports and tests. null when any strength is missing. */
export function canonicalDescriptor(p: Parsed): string | null {
  const parts = sortedComponents(p);
  if (parts.length === 0) return null;
  if (LIQUID.has(p.form) || TOPICAL.has(p.form)) {
    const strengths = parts.every((c) => c.strength) ? parts.map((c) => c.strength) : [p.total];
    if (!strengths.every(isConcentration)) return null;
  }
  const withStrength = parts.every((c) => c.strength);
  let strengths: string;
  if (withStrength) {
    strengths = parts.map((c) => `${c.salt}=${normaliseStrength(c.strength as Strength)}`).join("; ");
  } else if (p.total && parts.every((c) => !c.strength)) {
    // a combination that gives one combined strength: only ever equal to the same combination with the same total
    strengths = `${parts.map((c) => c.salt).join("; ")}=TOTAL ${normaliseStrength(p.total)}`;
  } else {
    return null;
  }
  // the route the label states is part of what the medicine IS: ear drops are never the same medicine as eye drops.
  // Drops with no stated route get no key at all (the import holds them back), so they can never be offered as equal.
  if (p.form === "drops" && !p.route) return null;
  return p.route ? `${strengths} | ${p.form} | ${p.release} | ${p.route}` : `${strengths} | ${p.form} | ${p.release}`;
}

export function canonicalKey(p: Parsed): string | null {
  const d = canonicalDescriptor(p);
  return d === null ? null : hash(d);
}

/** The key for a descriptor: lets the build guard prove every shard group's key matches its composition. */
export function keyFromDescriptor(descriptor: string): string {
  return hash(descriptor);
}

/** Which shard file holds a key: its last two characters (the low digits of the hash are evenly spread). */
export function shardOf(key: string): string {
  return key.slice(-2);
}
