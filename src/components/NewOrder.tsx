"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { addStock, createOrder, getCatalogue, listCustomers, money, type Catalogue, type Customer, type Product } from "@/lib/api";
import { Button, Input, Notice, PageHead, Stepper, Swatch } from "@/components/ui";
import { CustomerPicker, type CustomerChoice } from "@/components/CustomerPicker";
import { setCurrentUser, useCurrentUser } from "@/lib/currentUser";
import { ColourMenu, FabricMenu, GarmentMenu, KnitMenu, SizeMenu } from "@/components/CatalogueMenus";
import { GarmentPhoto } from "@/components/GarmentPhoto";
import { GarmentIcon } from "@/components/GarmentIcon";
import { MILL, colourOf, fabricLabel, fabricsOf, fit, garmentsOf, knitsOf, sizesOf, versionFor, type Choice, type Garment } from "@/lib/garments";

// A row starts empty and fills in left to right: garment, fabric, knit, colour, size. A knit that is the only option is picked for you.
type Row = Choice & { key: number; garment: string | null; quantity: number; note: string; noteOpen: boolean; customer?: CustomerChoice | null };

const FIELDS = ["garment", "fabric", "knit", "colour", "size"] as const;
// Desktop: one row. Phone: a card (garment | photo | note · remove, then fabric · knit · size, then colour · qty · price);
// the wrappers below are `lg:contents`, so on desktop their children sit in this grid directly.
const ROW_GRID = "lg:grid-cols-[44px_minmax(0,1.9fr)_88px_100px_minmax(0,1fr)_74px_80px_28px_52px_28px]";
// Stock: a customer per row in place of the price.
const STOCK_GRID = "lg:grid-cols-[44px_minmax(0,1.9fr)_88px_100px_minmax(0,1fr)_74px_80px_28px_180px_28px]";

let nextKey = Date.now(); // not 1, so a hot reload never reuses a key still on screen
const emptyRow = (): Row => ({ key: nextKey++, garment: null, fabric: null, knit: null, colour: null, size: null, quantity: 1, note: "", noteOpen: false });

// mode="stock" is the Stock page's "Add stock": pieces go straight to ready, each row optionally for a customer.
export function NewOrder({ mode = "order", onDone }: { mode?: "order" | "stock"; onDone?: (message: string) => void }) {
  const stock = mode === "stock";
  const grid = stock ? STOCK_GRID : ROW_GRID;
  const router = useRouter();
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  // Orders are for whoever is using this browser (picked once, shown in the header).
  const { user: customer, ready: userReady } = useCurrentUser();
  const [rows, setRows] = useState<Row[]>(() => [emptyRow()]);
  const [selected, setSelected] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getCatalogue()
      .then(setCatalogue)
      .catch((e) => setError(e.message));
    listCustomers()
      .catch((): Customer[] => [])
      .then(setCustomers);
  }, []);

  const garments = useMemo(() => (catalogue ? garmentsOf(catalogue) : []), [catalogue]);
  // Resolve each row's garment and product once per render, and what it still needs (in fill order).
  const resolved = rows.map((r) => {
    const garment = garments.find((g) => g.id === r.garment) ?? null;
    const missing = FIELDS.filter((f) => !r[f]);
    return { row: r, garment, product: versionFor(garment, r.fabric, r.knit), missing, next: missing[0] };
  });
  // "Still needed" list, shown before submitting.
  const todo = [
    ...(customer || stock ? [] : ["name"]),
    ...(rows.length ? [] : ["an item"]),
    ...resolved.flatMap((x, i) => (x.missing.length ? [`${rows.length > 1 ? `item ${i + 1}` : "item"}: ${x.missing.join(", ")}`] : [])),
  ];

  const noteButton = (r: Row, className: string) => (
    <button
      type="button"
      aria-label={r.note ? "Edit note" : "Add a note"}
      aria-expanded={r.noteOpen}
      title={r.note || "Add a note"}
      onClick={() => update(r.key, (row) => ({ ...row, noteOpen: !row.noteOpen }))}
      className={`relative grid h-8 w-7 place-items-center rounded-lg hover:text-azure-deep ${r.noteOpen || r.note ? "text-azure-deep" : "text-muted"} ${className}`}
    >
      <NoteIcon />
      {r.note && !r.noteOpen && <span className="absolute bottom-1 left-0.5 h-1.5 w-1.5 rounded-full bg-azure" />}
    </button>
  );

  function update(key: number, fn: (r: Row) => Row) {
    setSelected(key);
    setRows((rs) => rs.map((r) => (r.key === key ? fn(r) : r)));
  }

  function addRow() {
    const r = emptyRow();
    setRows((rs) => [...rs, r]);
    setSelected(r.key);
  }

  // Keep what still applies; a fabric or size that's the only option is chosen for you.
  const settle = (r: Row): Row => (catalogue ? { ...r, ...fit(catalogue, garments.find((g) => g.id === r.garment) ?? null, r, true) } : r);

  const pieces = rows.reduce((n, r) => n + r.quantity, 0);
  const total = resolved.reduce((s, x) => s + (x.product?.price ?? 0) * x.row.quantity, 0);
  const preview = resolved.find((x) => x.row.key === selected) ?? resolved[0];

  const lines = () =>
    resolved.map(({ row, product }) => ({ style: product!.style, knit: row.knit!, colour: row.colour!, size: row.size!, quantity: row.quantity, note: row.note.trim() || undefined }));

  async function submit() {
    if (stock) return submitStock();
    if (!customer) return; // the form only shows once a name is chosen
    if (todo.length) return; // the footer already lists what is still needed
    setSubmitting(true);
    setError(null);
    try {
      const order = await createOrder({
        first_name: customer.first_name,
        last_name: customer.last_name,
        items: lines(),
      });
      router.push(`/track?placed=${order.id}`);
    } catch (e) {
      setError((e as Error).message);
      setSubmitting(false);
    }
  }

  async function submitStock() {
    if (todo.length) return;
    setSubmitting(true);
    setError(null);
    try {
      await addStock(lines().map((l, i) => ({ ...l, first_name: rows[i].customer?.first_name, last_name: rows[i].customer?.last_name })));
      const named = new Set(rows.flatMap((r) => (r.customer ? [`${r.customer.first_name} ${r.customer.last_name}`.toLowerCase()] : []))).size;
      onDone?.(`Added ${pieces} ${pieces === 1 ? "piece" : "pieces"}${named ? `, with ${named} customer ${named === 1 ? "order" : "orders"}` : ""}.`);
    } catch (e) {
      setError((e as Error).message);
      setSubmitting(false);
    }
  }

  return (
    <>
      {!stock && userReady && customer && (
        // Who's ordering is set once in this browser; changed from the name in the header.
        <PageHead title={`Welcome, ${customer.first_name} ${customer.last_name}`} />
      )}

      {!stock && userReady && !customer && (
        // No name yet: ask for one before showing the form.
        <div className="mx-auto mt-6 flex max-w-[440px] flex-col items-center gap-2 rounded-xl border border-line px-6 py-10 text-center sm:mt-12">
          <h1 className="text-[22px] font-semibold tracking-tight">Welcome</h1>
          <p id="name-label" className="mb-4 text-[14.5px] text-muted">
            Choose your name to start an order. This browser will remember you.
          </p>
          <div className="w-full text-left [&>div]:sm:w-full [&_label]:sm:w-full">
            <CustomerPicker customers={customers} value={null} onChange={(c) => c && setCurrentUser(c)} invalid={false} focusSignal={0} />
          </div>
        </div>
      )}

      {!catalogue && !error && (stock || customer) && <p className="py-16 text-center text-[13.5px] text-muted">Loading catalogue…</p>}

      {catalogue && (stock || (userReady && customer)) && (
        <div className={`flex flex-wrap items-start gap-8 ${stock ? "mt-6 lg:mt-7" : "mt-1 lg:mt-2"}`}>
          <section className="flex min-w-0 flex-[999_1_680px] flex-col gap-6">
            {/* Desktop: one table. Phones: each item is its own card, with a gap between them. */}
            <div className="flex flex-col gap-3 lg:block lg:rounded-xl lg:border lg:border-line">
              <div className={`hidden ${grid} items-center gap-2.5 border-b border-line px-3.5 py-2.5 text-[11.5px] font-medium uppercase tracking-[0.05em] text-muted lg:grid`}>
                <span />
                <span>Garment</span>
                <span>Fabric</span>
                <span>Knit</span>
                <span>Colour</span>
                <span>Size</span>
                <span>Qty</span>
                <span />
                <span className={stock ? "" : "text-right"}>{stock ? "For customer" : "Price"}</span>
                <span />
              </div>

              {resolved.map(({ row: r, garment: g, product: p, next }) => (
                <div
                  key={r.key}
                  className={`grid grid-cols-[minmax(0,1fr)_44px_auto] items-center gap-2.5 border-line px-3.5 py-3 max-lg:rounded-xl max-lg:border max-lg:shadow-[0_1px_2px_rgba(16,33,63,0.06)] lg:border-b lg:py-2.5 ${grid} ${
                    // Phones: the card being edited gets a blue outline.
                    r.key === preview?.row.key ? "bg-tint max-lg:border-azure/60 max-lg:ring-1 max-lg:ring-azure/25" : "bg-white max-lg:border-edge"
                  }`}
                >
                  {/* Phones: the photo sits right of the garment, so every field starts at the same left edge. */}
                  <button type="button" aria-label="Preview item" onClick={() => setSelected(r.key)} className="col-start-2 row-start-1 h-11 w-11 overflow-hidden rounded-lg lg:col-auto lg:row-auto">
                    {g ? (
                      <GarmentPhoto garment={g} fabric={r.fabric} colour={r.colour} className="h-11 w-11 object-[center_25%]" />
                    ) : (
                      <span className="grid h-11 w-11 place-items-center bg-gradient-to-b from-box to-tint text-edge">
                        <HangerIcon />
                      </span>
                    )}
                  </button>

                  <GarmentMenu
                    garments={garments}
                    value={g}
                    attention={next === "garment"}
                    onPick={(x) => x && update(r.key, (row) => settle({ ...row, garment: x.id }))}
                  />
                  {/* Phones: fabric · knit · size on one line (short values), then colour with qty, note and price. */}
                  <div className="col-span-3 flex flex-wrap gap-2.5 lg:contents">
                  <div className="min-w-0 w-[calc((100%-20px)/3)] flex-none lg:contents">
                  <FabricMenu
                    placeholder="Fabric"
                    value={r.fabric}
                    available={g ? fabricsOf(g) : []}
                    disabled={!g}
                    attention={next === "fabric"}
                    onPick={(f) => update(r.key, (row) => settle({ ...row, fabric: f }))}
                  />
                  </div>
                  <div className="min-w-0 w-[calc((100%-20px)/3)] flex-none lg:contents">
                  <KnitMenu
                    catalogue={catalogue}
                    knits={g && r.fabric ? knitsOf(g, r.fabric) : []}
                    value={r.knit ?? null}
                    disabled={!r.fabric}
                    attention={next === "knit"}
                    onPick={(k) => update(r.key, (row) => settle({ ...row, knit: k }))}
                  />
                  </div>
                  <div className="order-1 min-w-0 flex-1 basis-[120px] lg:contents">
                  <ColourMenu
                    placeholder="Colour"
                    catalogue={catalogue}
                    fabrics={r.fabric ? [r.fabric] : []}
                    value={r.colour}
                    disabled={!r.fabric}
                    attention={next === "colour"}
                    onPick={(c) => update(r.key, (row) => ({ ...row, colour: c }))}
                  />
                  </div>
                  <div className="min-w-0 w-[calc((100%-20px)/3)] flex-none lg:contents">
                  <SizeMenu
                    sizes={g ? sizesOf(g, r.fabric) : []}
                    value={r.size}
                    disabled={!g}
                    attention={next === "size"}
                    onPick={(s) => update(r.key, (row) => ({ ...row, size: s }))}
                  />
                  </div>
                  <div className={`order-1 flex items-center gap-2.5 lg:contents ${stock ? "basis-full" : "flex-none"}`}>
                    <Stepper max={99} value={r.quantity} onChange={(quantity) => update(r.key, (row) => ({ ...row, quantity }))} />
                    {noteButton(r, "max-lg:hidden")}
                    {stock ? (
                      <CustomerPicker customers={customers} value={r.customer ?? null} onChange={(c) => update(r.key, (row) => ({ ...row, customer: c }))} invalid={false} focusSignal={0} optional />
                    ) : (
                      <span className={`min-w-6 text-right text-[14.5px] font-semibold ${p ? "" : "text-muted/50"}`}>{p ? money(p.price * r.quantity) : "—"}</span>
                    )}
                  </div>
                  </div>

                  {/* Phones: the note and remove buttons share the garment line. */}
                  <div className="col-start-3 row-start-1 flex items-center justify-end lg:col-auto lg:row-auto">
                    {noteButton(r, "lg:hidden")}
                    <button
                      type="button"
                      aria-label="Remove item"
                      onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                      className="grid h-8 w-7 place-items-center rounded-lg text-muted hover:text-danger"
                    >
                      ✕
                    </button>
                  </div>

                  {r.noteOpen && (
                    <Input
                      autoFocus
                      aria-label="Note for this item"
                      value={r.note}
                      maxLength={500}
                      onChange={(e) => update(r.key, (row) => ({ ...row, note: e.target.value }))}
                      onKeyDown={(e) => (e.key === "Enter" || e.key === "Escape") && update(r.key, (row) => ({ ...row, noteOpen: false }))}
                      placeholder="Note for this item, e.g. shorten sleeves"
                      className="col-span-full lg:col-start-2"
                    />
                  )}
                </div>
              ))}

              <button
                type="button"
                onClick={addRow}
                className={`group flex w-full items-center gap-2.5 px-3.5 text-left hover:bg-tint max-lg:rounded-xl max-lg:border max-lg:border-dashed max-lg:border-edge lg:rounded-b-xl ${rows.length ? "py-2.5" : "py-5"}`}
              >
                <span className="grid h-11 w-11 flex-none place-items-center rounded-lg border border-dashed border-edge text-[22px] font-light leading-none text-azure-deep group-hover:border-azure group-hover:bg-white">
                  +
                </span>
                <span className="flex flex-col">
                  <span className="text-[14.5px] font-medium">{rows.length ? "Add another item" : "Add an item"}</span>
                  {!rows.length && <span className="text-[13px] text-muted">Choose a garment, then its fabric, colour and size.</span>}
                </span>
              </button>
            </div>

            {error && <Notice onClose={() => setError(null)}>{error}</Notice>}

            <div className="flex flex-wrap items-center justify-end gap-x-5 gap-y-3 border-t border-line pt-5">
              <p className={`w-full text-[13.5px] sm:mr-auto sm:w-auto ${todo.length ? "text-pla-fg" : "text-est-fg"}`}>
                {todo.length ? (
                  <>
                    <span className="font-semibold">Still needed:</span> {todo.join(" · ")}
                  </>
                ) : (
                  stock ? "✓ Ready to add" : "✓ Ready to place"
                )}
              </p>
              <span className="text-[13.5px] text-muted">
                {rows.length} {rows.length === 1 ? "item" : "items"} · {pieces} {pieces === 1 ? "piece" : "pieces"}
              </span>
              <span className="text-[26px] font-semibold tracking-tight">{money(total)}</span>
              <Button onClick={submit} disabled={submitting} className="h-12 w-full px-7 text-[15px] sm:w-auto">
                {stock ? (submitting ? "Adding…" : `Add ${pieces} to stock`) : submitting ? "Placing order…" : "Place order"}
              </Button>
            </div>
          </section>

          {preview && !stock && <Preview catalogue={catalogue} garment={preview.garment} product={preview.product} row={preview.row} index={resolved.indexOf(preview) + 1} />}
        </div>
      )}
    </>
  );
}

function Preview({ catalogue, garment, product, row, index }: { catalogue: Catalogue; garment: Garment | null; product: Product | null; row: Row; index: number }) {
  const c = row.fabric ? colourOf(catalogue, row.fabric, row.colour) : undefined;
  return (
    <aside className="hidden w-full max-w-[300px] flex-[1_1_280px] overflow-hidden rounded-[14px] border border-line lg:block">
      <div className="relative">
        {garment ? (
          <GarmentPhoto garment={garment} fabric={row.fabric} colour={row.colour} className="aspect-[4/5] w-full" caption />
        ) : (
          <div className="grid aspect-[4/5] w-full place-items-center bg-box text-edge">
            <GarmentIcon type="Tunic" size={96} />
          </div>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[12px] font-medium">Item {index}</span>
      </div>
      <div className="flex flex-col gap-3.5 px-[18px] pt-4 pb-[18px]">
        {!garment ? (
          <p className="text-[14px] text-muted">Choose a garment to see it here.</p>
        ) : (
          <>
            <div>
              <div className="text-[17px] font-semibold tracking-tight">{garment.title}</div>
              <div className="mt-0.5 text-[13px] text-muted">
                {product ? `${fabricLabel(product.fabric)} · ${product.style} · ${money(product.price)} each` : "Choose wool or cotton"}
              </div>
            </div>
            {c && row.fabric ? (
              <div className="flex items-center gap-3 rounded-[10px] bg-box p-2.5">
                <Swatch hex={c.hex} size={52} />
                <span className="min-w-0">
                  <span className="block text-[14px] font-semibold">{c.name}</span>
                  <span className="block text-[12.5px] text-muted">
                    Shade {c.code} · {MILL[row.fabric]}
                  </span>
                </span>
              </div>
            ) : (
              <div className="rounded-[10px] border border-dashed border-edge p-3 text-[13px] text-muted">No colour chosen yet</div>
            )}
            <div className="grid grid-cols-3 gap-2 text-[13px]">
              <div>
                <div className="text-muted">Size</div>
                <div className="mt-0.5 font-semibold">{row.size ?? "—"}</div>
              </div>
              <div>
                <div className="text-muted">Qty</div>
                <div className="mt-0.5 font-semibold">{row.quantity}</div>
              </div>
              <div>
                <div className="text-muted">Line total</div>
                <div className="mt-0.5 font-semibold">{product ? money(product.price * row.quantity) : "—"}</div>
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}

// Pencil writing on a sheet ("write a note"); path shapes follow Lucide's square-pen (ISC).
function NoteIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z" />
    </svg>
  );
}

function HangerIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 9V8a2 2 0 1 0-2-2" />
      <path d="M12 9l8.5 6.2a1 1 0 0 1-.6 1.8H4.1a1 1 0 0 1-.6-1.8z" />
    </svg>
  );
}
