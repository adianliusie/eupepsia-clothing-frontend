import type { Catalogue, Colour, Fabric, Knit, Product } from "@/lib/api";

/** Preferred menu order. Types the catalogue has but this list lacks still show, after these. */
const TYPE_ORDER = ["Tunic", "Dress", "Cardigan", "Sweater", "Hoodie", "Pants", "Top", "Shawl", "Beanie"];
export const FABRICS: Fabric[] = ["wool", "cotton"];
export const fabricLabel = (f: Fabric) => (f === "wool" ? "Wool" : "Cotton");
export const MILL: Record<Fabric, string> = { wool: "Zegna Baruffa Cashwool merino", cotton: "Maurice Brassard combed cotton" };
export const sizeLabel = (s: string) => (s === "One Size" ? "One" : s);
export const knitLabel = (c: Catalogue, k: Knit) => c.knits.find((x) => x.code === k)?.name ?? k;

export const productByStyle = (c: Catalogue, style: string) => c.products.find((p) => p.style === style);
export const colourOf = (c: Catalogue, fabric: Fabric, code: string | null | undefined): Colour | undefined =>
  code ? c.colours[fabric].find((x) => x.code === code) : undefined;
/** Every size in the catalogue, in catalogue order. */
/** "3 × Cardigan, Carota, M": what a status change or a dispatch line refers to. */
export function describePieces(c: Catalogue, piece: { style: string; colour: string; size: string }, n: number) {
  const p = productByStyle(c, piece.style);
  return `${n} × ${p?.name ?? piece.style}, ${(p && colourOf(c, p.fabric, piece.colour)?.name) ?? piece.colour}, ${piece.size}`;
}
export const allSizes = (c: Catalogue) => [...new Set(c.products.flatMap((p) => p.sizes))];

/**
 * A garment is one cut, whatever the fabric or knit: same type, variant and length. Each fabric it comes in is its own
 * style code, and some fabrics have one code per knit (wool hoodie HF/HJ), so a fabric can have several versions.
 * `label` is its line under the type heading ("Straight, long sleeve · 30""), `title` the full name ("Tunic, straight — long sleeve · 30"").
 */
export type Garment = { id: string; type: string; label: string; title: string; versions: Product[] };

export const fabricsOf = (g: Garment) => g.versions.map((v) => v.fabric);
/** The knits garment `g` comes in, for one fabric (or any fabric when none is chosen). */
export const knitsOf = (g: Garment, fabric?: Fabric | null | "") => [
  ...new Set(g.versions.filter((v) => !fabric || v.fabric === fabric).flatMap((v) => v.knits)),
];
/** The style for a fabric and knit. Without a knit, the fabric's first version (same price and sizes either way). */
export function versionFor(g: Garment | null, fabric: Fabric | null | "", knit?: Knit | null): Product | null {
  const options = g && fabric ? g.versions.filter((v) => v.fabric === fabric) : [];
  return (knit ? options.find((v) => v.knits.includes(knit)) : options[0]) ?? null;
}
export const sizesOf = (g: Garment, fabric?: Fabric | null | "") => (versionFor(g, fabric ?? null) ?? g.versions[0]).sizes;

const join = (...parts: (string | null)[]) => parts.filter(Boolean).join(" · ");

/** The garment types present, in TYPE_ORDER first and then catalogue order. */
export function typesOf(garments: Garment[]): string[] {
  const rank = (t: string) => (TYPE_ORDER.includes(t) ? TYPE_ORDER.indexOf(t) : TYPE_ORDER.length);
  return [...new Set(garments.map((g) => g.type))].sort((a, b) => rank(a) - rank(b));
}

export function garmentsOf(c: Catalogue): Garment[] {
  const byId = new Map<string, Garment>();
  for (const p of c.products) {
    const id = [p.type, p.variant, p.length].join("|");
    const g = byId.get(id);
    if (g) g.versions.push(p);
    else byId.set(id, { id, type: p.type, label: join(p.variant, p.length) || p.name, title: join(p.name, p.length), versions: [p] });
  }
  return [...byId.values()];
}

export type Choice = { fabric: Fabric | null; knit?: Knit | null; colour: string | null; size: string | null };

/**
 * Drop the fabric, knit, colour and size that no longer fit garment `g` (any garment when null) and each other.
 * With `autoPick`, a fabric, knit or size that is the only option is chosen too (the order form does this; filters don't).
 */
export function fit(c: Catalogue, g: Garment | null, choice: Choice, autoPick = false): Choice {
  const fabrics = g ? fabricsOf(g) : FABRICS;
  const fabric = choice.fabric && fabrics.includes(choice.fabric) ? choice.fabric : autoPick && fabrics.length === 1 ? fabrics[0] : null;
  const knits = g && fabric ? knitsOf(g, fabric) : [];
  const knit = choice.knit && knits.includes(choice.knit) ? choice.knit : autoPick && knits.length === 1 ? knits[0] : null;
  const colourFabrics = fabric ? [fabric] : fabrics;
  const colour = choice.colour && colourFabrics.some((f) => colourOf(c, f, choice.colour)) ? choice.colour : null;
  const sizes = g ? sizesOf(g, fabric) : allSizes(c);
  const size = choice.size && sizes.includes(choice.size) ? choice.size : autoPick && sizes.length === 1 ? sizes[0] : null;
  return { fabric, knit, colour, size };
}
