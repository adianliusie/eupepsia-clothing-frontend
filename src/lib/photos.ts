import type { Fabric } from "@/lib/api";
import type { Garment } from "@/lib/garments";

/**
 * Product photos in public/catalogue/garments/photos, 800×1000, named `<STYLE>-<COLOUR>.jpg`
 * (or just `<STYLE>.jpg` when the colour isn't a catalogue colour).
 * Originals: ../hbs-brain/media (boutique site shots of 2026-11-19, and our own photos of 2026-10-28).
 */

/** Styles photographed in every wool colour (the boutique site's front shots). */
const EVERY_COLOUR = new Set(["HBS-WL-TCA30L", "HBS-WL-DS37L", "HBS-WL-C31", "HBS-WL-HJ"]);

/** Single style + colour photos for the rest. */
const COLOUR_PHOTOS = new Set([
  "HBS-WL-TC30L-008768", // tunic straight, Rosso
  "HBS-WL-TC30L-028125", // Verde Bosco
]);

/** The photo a garment shows until a colour is picked, keyed by any of its style codes (the boutique site's main shot). */
const REPRESENTATIVE: Record<string, string> = {
  "HBS-WL-TCA30L": "HBS-WL-TCA30L-099070",
  "HBS-WL-DS37L": "HBS-WL-DS37L-028384",
  "HBS-WL-C31": "HBS-WL-C31-029777",
  "HBS-WL-HJ": "HBS-WL-HJ-029777",
  "HBS-WL-TC30L": "HBS-WL-TC30L-008768",
  "HBS-CT-TC30S": "HBS-CT-TC30S", // black, not a catalogue colour
  "HBS-WL-JJ": "HBS-WL-JJ", // knit not recorded
  "HBS-WL-BF": "HBS-WL-BF", // light blue; fit not recorded, so it stands in for both fits
  "HBS-WL-BL": "HBS-WL-BF",
};

const photo = (name: string) => `/catalogue/garments/photos/${name}.jpg`;
const hasPhoto = (style: string, colour: string) => EVERY_COLOUR.has(style) || COLOUR_PHOTOS.has(`${style}-${colour}`);

/**
 * Photo for a garment: the chosen colour on any of the chosen fabric's styles (so the float hoodie borrows the jersey
 * hoodie's shots), else the garment's representative one, else null (no photo yet; shown as an empty frame).
 */
export function garmentPhoto(g: Garment, fabric?: Fabric | null | "", colour?: string | null): string | null {
  if (fabric && colour) {
    const v = g.versions.find((v) => v.fabric === fabric && hasPhoto(v.style, colour));
    if (v) return photo(`${v.style}-${colour}`);
  }
  const rep = g.versions.map((v) => REPRESENTATIVE[v.style]).find(Boolean);
  return rep ? photo(rep) : null;
}
