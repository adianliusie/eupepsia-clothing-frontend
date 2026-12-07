import { linesOf, type Catalogue, type Dispatch, type DispatchKind } from "@/lib/api";
import { colourOf, knitLabel, productByStyle } from "@/lib/garments";

// Mirrors the "Eupepsia Timeless Collection Dispatch" spreadsheets (List tab), without the wholesale column.
const TITLE: Record<DispatchKind, string> = { consignment: "EUPEPSIA TIMELESS COLLECTION ITEMS ON CONSIGNMENT", sale: "EUPEPSIA TIMELESS COLLECTION SALES" };
const FILE: Record<DispatchKind, string> = { consignment: "Dispatch on Consignment", sale: "Sale" };
const SUBTITLE = "Eupepsia Wellness Boutique  ·  Autumn / Winter 2026  ·  Prices in USD";
const FABRIC = { wool: "100% Extra Fine Merino", cotton: "100% Combed Cotton" };
const COLUMNS = [
  { header: "Style #", width: 16 },
  { header: "Item", width: 32 },
  { header: "Length", width: 11 },
  { header: "Fabric", width: 24 },
  { header: "Knit", width: 11 },
  { header: "Retail", width: 10 },
  { header: "Colour", width: 22 },
  { header: "Size", width: 9 },
  { header: "Qty", width: 6 },
  { header: "Name", width: 22 },
];
const HEAD = 7; // header row; items start on the next one

/** Builds the dispatch's .xlsx in the browser and downloads it. One row per garment, colour, size and customer. */
export async function downloadSheet(d: Dispatch, c: Catalogue) {
  const { Workbook } = await import("exceljs");
  const book = new Workbook();
  const ws = book.addWorksheet("List");
  const date = new Date(d.created_at);
  const last = COLUMNS.length + 1; // the sheet starts in column B

  ws.getColumn(1).width = 3;
  COLUMNS.forEach((col, i) => (ws.getColumn(i + 2).width = col.width));
  Object.assign(ws.getCell(1, last), { value: date, numFmt: "d mmm yyyy" });
  Object.assign(ws.getCell(2, 2), { value: TITLE[d.kind], font: { bold: true, size: 14 } });
  ws.getCell(4, 2).value = SUBTITLE;
  ws.getCell(4, last - 1).value = "Reference";
  Object.assign(ws.getCell(4, last), { value: d.reference, font: { bold: true } });
  if (d.note) ws.getCell(5, 2).value = d.note;

  const row = (n: number, values: (string | number | null)[], bold = false) =>
    values.forEach((v, i) => {
      const cell = ws.getCell(n, i + 2);
      cell.value = v;
      if (bold) Object.assign(cell, { font: { bold: true }, border: { [n === HEAD ? "bottom" : "top"]: { style: "thin" } } });
    });

  row(HEAD, COLUMNS.map((col) => col.header), true);
  const lines = linesOf(d.items, (i) => [i.customer?.id]);
  lines.forEach((l, n) => {
    const p = productByStyle(c, l.style);
    const colour = p && colourOf(c, p.fabric, l.colour);
    row(HEAD + 1 + n, [
      l.style,
      p?.name ?? "",
      p?.length ?? "",
      p ? FABRIC[p.fabric] : "",
      l.knit ? knitLabel(c, l.knit) : "",
      l.unit_price,
      colour ? (colour.display_name ?? colour.name) : l.colour,
      l.size === "One Size" ? "U" : l.size,
      l.quantity,
      [l.customer && `${l.customer.first_name} ${l.customer.last_name}`, l.note].filter(Boolean).join(" · "),
    ]);
  });
  const total = (pick: (l: (typeof lines)[number]) => number) => lines.reduce((sum, l) => sum + pick(l), 0);
  row(HEAD + 1 + lines.length, ["TOTAL", null, null, null, null, total((l) => l.unit_price * l.quantity), null, null, total((l) => l.quantity), null], true);

  const day = date.toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });
  const url = URL.createObjectURL(new Blob([await book.xlsx.writeBuffer()], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  Object.assign(document.createElement("a"), { href: url, download: `Eupepsia Timeless Collection ${FILE[d.kind]} ${day} ${d.reference}.xlsx` }).click();
  URL.revokeObjectURL(url);
}
