// The menu and the filters, worked out from the catalogue (through store.ts) and nothing else. A kind, a colour or a
// size appears only when a piece has it, so both grow by themselves as the client's range is added. No price filter
// and no price sort: every price is still a placeholder.
import { cutIn, store, WHO, type Product, type Who } from "./store";
import { COLLARS, FITS, JACKET_CHESTS, KIDS_AGES, SLEEVES, TROUSER_WAISTS, UK_SIZES, type Sizes } from "../data/site";

export const slug = (s: string) => s.toLowerCase().replace(/½/g, ".5").replace(/&/g, "and").replace(/[^a-z0-9.]+/g, "-").replace(/^-|-$/g, "");

/** A piece's kind, without the department: "Men's suits" and "Kids' suits" are both Suits. */
export const kindOf = (p: Product) => {
  const t = p.type.replace(/^(Men's|Women's|Kids') /, "");
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const KIND_ORDER = ["Suits", "Jackets", "Trousers", "Waistcoats", "Shirts", "Accessories", "Dresses", "Occasion wear", "Prom dresses", "Bridal", "Made to measure"];
const byKind = (a: string, b: string) => {
  const i = KIND_ORDER.indexOf(a), j = KIND_ORDER.indexOf(b);
  return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || a.localeCompare(b);
};

/** The menu: each department with the kinds it holds (made to measure is its own item in the menu). */
export const menu = () => (Object.keys(WHO) as Who[]).map((who) => {
  const ps = store.products({ who: [who] });
  const kinds = [...new Set(ps.filter((p) => p.kind !== "mtm").map(kindOf))].sort(byKind)
    .map((k) => ({ label: k, to: `/shop/${who}?kind=${slug(k)}`, n: ps.filter((p) => kindOf(p) === k).length }));
  return { who, label: WHO[who], to: `/shop/${who}`, n: ps.length, kinds };
}).filter((d) => d.n > 0);

/** Every size a piece can be chosen in, as [group, value] pairs. These are size runs, never a stock count. */
type SizeGroup = "Chest" | "Jacket length" | "Waist" | "Leg" | "UK size" | "Age" | "Collar" | "Sleeve";
const LEN = { S: "Short", R: "Regular", L: "Long" } as const;
export const sizesOf = (p: Product): [SizeGroup, string][] => {
  const legs = (p.legs ?? [30, 32, 34]).map((l): [SizeGroup, string] => ["Leg", String(l)]);
  const waists = TROUSER_WAISTS.map((w): [SizeGroup, string] => ["Waist", String(w)]);
  switch (p.kind) {
    case "suit": return [...JACKET_CHESTS.map((c): [SizeGroup, string] => ["Chest", String(c)]), ...(p.lengths ?? ["S", "R", "L"]).map((l): [SizeGroup, string] => ["Jacket length", LEN[l]]), ...waists, ...legs];
    case "trousers": return [...waists, ...legs];
    case "womens-suit": case "dress": return UK_SIZES.map((s) => ["UK size", String(s)]);
    case "kids": return KIDS_AGES.map((s) => ["Age", s]);
    case "shirt": return [...COLLARS.map((c): [SizeGroup, string] => ["Collar", c]), ...SLEEVES.map((s): [SizeGroup, string] => ["Sleeve", s])];
    default: return [];
  }
};
const GROUP_ORDER: SizeGroup[] = ["Chest", "Jacket length", "Waist", "Leg", "UK size", "Age", "Collar", "Sleeve"];
const sizeId = (g: string, v: string) => `${slug(g)}-${slug(v)}`;

export type Option = { id: string; label: string; group?: string };
export type FilterKey = "for" | "kind" | "fit" | "colour" | "cloth" | "size";
export type Filter = { key: FilterKey; label: string; options: Option[] };
export type Chosen = Record<FilterKey, string[]> & { mine: boolean };
export const KEYS: FilterKey[] = ["for", "kind", "fit", "colour", "cloth", "size"];

const known = (s: string) => s && s !== "Your choice";
const valuesOf = (p: Product, k: FilterKey): string[] => {
  switch (k) {
    case "for": return [p.for];
    case "kind": return [slug(kindOf(p))];
    case "fit": return p.fit ? [slug(p.fit)] : [];
    case "colour": return known(p.colour) ? [slug(p.colour)] : [];
    case "cloth": return known(p.cloth) ? [slug(p.cloth)] : [];
    case "size": return sizesOf(p).map(([g, v]) => sizeId(g, v));
  }
};

/** The filters a list of pieces can be narrowed by. A filter with fewer than two values in the list is not offered. */
export function filtersFor(base: Product[]): Filter[] {
  const uniq = (xs: Option[]) => [...new Map(xs.map((o) => [o.id, o])).values()];
  const out: Filter[] = [
    { key: "for", label: "For", options: (Object.keys(WHO) as Who[]).filter((w) => base.some((p) => p.for === w)).map((w) => ({ id: w, label: WHO[w] })) },
    { key: "kind", label: "Kind", options: [...new Set(base.map(kindOf))].sort(byKind).map((k) => ({ id: slug(k), label: k })) },
    { key: "fit", label: "Fit", options: FITS.filter((f) => base.some((p) => p.fit === f)).map((f) => ({ id: slug(f), label: f })) },
    { key: "colour", label: "Colour", options: uniq(base.filter((p) => known(p.colour)).map((p) => ({ id: slug(p.colour), label: p.colour }))).sort((a, b) => a.label.localeCompare(b.label)) },
    { key: "cloth", label: "Cloth", options: uniq(base.filter((p) => known(p.cloth)).map((p) => ({ id: slug(p.cloth), label: p.cloth }))).sort((a, b) => a.label.localeCompare(b.label)) },
    { key: "size", label: "Size", options: uniq(base.flatMap(sizesOf).map(([g, v]) => ({ id: sizeId(g, v), label: v, group: g })))
      .sort((a, b) => GROUP_ORDER.indexOf(a.group as SizeGroup) - GROUP_ORDER.indexOf(b.group as SizeGroup)) },
  ];
  return out.filter((f) => f.options.length >= 2);
}

/** Whether a piece passes one filter. Several values in one filter widen it (any of them). Sizes go by group: a piece
    is kept when, in each chosen group it is sized by, it is made in one of the chosen sizes (a 40 chest and a 32 leg
    keeps suits in both and trousers in a 32 leg). */
function passes(p: Product, k: FilterKey, chosen: string[]): boolean {
  if (!chosen.length) return true;
  const have = valuesOf(p, k);
  if (k !== "size") return chosen.some((c) => have.includes(c));
  const groups = new Map<string, string[]>();
  for (const id of chosen) { const g = id.slice(0, id.lastIndexOf("-")); groups.set(g, [...(groups.get(g) ?? []), id]); }
  const mine = [...groups].filter(([g]) => have.some((h) => h.startsWith(`${g}-`)));
  return mine.length > 0 && mine.every(([, ids]) => ids.some((id) => have.includes(id)));
}

export const apply = (base: Product[], c: Chosen, sizes: Sizes | null, skip?: FilterKey) =>
  base.filter((p) => KEYS.every((k) => k === skip || passes(p, k, c[k])) && (!c.mine || !sizes || cutIn(p, sizes) === true));

/** How many pieces a value would show, with the other filters as they are. */
export const countFor = (base: Product[], c: Chosen, sizes: Sizes | null, k: FilterKey, id: string) =>
  apply(base, { ...c, [k]: [id] }, sizes, undefined).length;

// The address holds the choice (?kind=suits,shirts&colour=navy&mine=1), so a filtered list can be shared and Back
// returns to it. Unknown values are dropped.
export const EMPTY: Chosen = { for: [], kind: [], fit: [], colour: [], cloth: [], size: [], mine: false };
export function readChosen(q: URLSearchParams, filters: Filter[]): Chosen {
  const c: Chosen = { ...EMPTY };
  for (const k of KEYS) {
    const f = filters.find((x) => x.key === k);
    c[k] = f ? (q.get(k) ?? "").split(",").filter((v) => f.options.some((o) => o.id === v)) : [];
  }
  c.mine = q.get("mine") === "1";
  return c;
}
export function writeChosen(c: Chosen): string {
  const q = new URLSearchParams();
  for (const k of KEYS) if (c[k].length) q.set(k, c[k].join(","));
  if (c.mine) q.set("mine", "1");
  const s = q.toString().replace(/%2C/g, ",");
  return s ? `?${s}` : "";
}
export const appliedCount = (c: Chosen) => KEYS.reduce((n, k) => n + c[k].length, 0) + (c.mine ? 1 : 0);
/** Whether "in my saved sizes" means anything for this list: it holds men's suits or trousers. */
export const sizeAware = (base: Product[]) => base.some((p) => p.kind === "suit" || p.kind === "trousers");
