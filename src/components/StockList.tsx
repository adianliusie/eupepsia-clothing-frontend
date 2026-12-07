"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { addStock, getCatalogue, linesOf, listItems, updateItems, type Catalogue, type Item, type Status } from "@/lib/api";
import { Button, Notice, PageHead, StatusSelect, Stepper, tab } from "@/components/ui";
import { ItemLabel } from "@/components/ItemLabel";
import { ColourMenu, FabricMenu, GarmentMenu, KnitMenu, SizeMenu } from "@/components/CatalogueMenus";
import { ChevronIcon } from "@/components/Dropdown";
import { FABRICS, allSizes, colourOf, fabricsOf, fit, garmentsOf, knitsOf, sizesOf, versionFor, type Choice, type Garment } from "@/lib/garments";

const TABS = [
  { value: "ready", label: "In stock" },
  { value: "ordered", label: "To make" },
  { value: "delivered", label: "Delivered" },
];
const HOLDS = ["All", "Free", "Reserved"] as const;
const NO_CHOICE: Choice = { fabric: null, colour: null, size: null };
const ROW = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 md:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_48px_132px_28px]";

export function StockList() {
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState(TABS[0].value);
  const [hold, setHold] = useState<(typeof HOLDS)[number]>("All");
  const [garmentId, setGarmentId] = useState<string | null>(null);
  const [choice, setChoice] = useState<Choice>(NO_CHOICE);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion((v) => v + 1);

  useEffect(() => {
    getCatalogue().then(setCatalogue).catch((e) => setError(e.message));
  }, []);

  const garments = useMemo(() => (catalogue ? garmentsOf(catalogue) : []), [catalogue]);
  const garment = garments.find((g) => g.id === garmentId) ?? null;
  const { fabric, colour, size } = choice;
  const style = garment?.versions
    .filter((v) => !fabric || v.fabric === fabric)
    .map((v) => v.style)
    .join(",");
  const queryKey = JSON.stringify({ status, colour: colour ?? "", size: size ?? "", ...(style ? { style } : { fabric: fabric ?? "" }) });

  useEffect(() => {
    let live = true;
    listItems(JSON.parse(queryKey))
      .then((d) => {
        if (!live) return;
        setItems(d.items);
        setTotal(d.total);
        setError(null);
      })
      .catch((e) => live && setError(e.message))
      .finally(() => live && setBusy(false));
    return () => {
      live = false;
    };
  }, [queryKey, version]);

  function refine(g: Garment | null, next: Choice) {
    setGarmentId(g?.id ?? null);
    if (catalogue) setChoice(fit(catalogue, g, next));
  }

  async function move(moving: Item[], to: Status) {
    setBusy(true);
    try {
      await updateItems(moving.map((i) => i.id), { status: to });
      refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const reserved = items?.filter((i) => i.customer).length ?? 0;
  // One row per garment, colour and size, whoever it is for.
  const lines = linesOf((items ?? []).filter((i) => hold === "All" || (hold === "Reserved") === Boolean(i.customer)), () => []);

  return (
    <>
      <PageHead title="Stock" action={<Button onClick={() => setAdding((a) => !a)}>{adding ? "Close" : "Add stock"}</Button>} />

      {adding && catalogue && (
        <AddStock
          catalogue={catalogue}
          garments={garments}
          onAdded={() => {
            setStatus(TABS[0].value);
            refresh();
          }}
        />
      )}

      <div className="flex flex-wrap items-center gap-1 border-y border-line py-2.5">
        {TABS.map((t) => (
          <button key={t.value} type="button" onClick={() => setStatus(t.value)} className={tab(t.value === status)}>
            {t.label}
          </button>
        ))}
        <span className="ml-auto flex gap-1">
          {HOLDS.map((h) => (
            <button key={h} type="button" onClick={() => setHold(h)} className={tab(h === hold)}>
              {h}
            </button>
          ))}
        </span>
      </div>

      {catalogue && (
        <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-[minmax(0,1.4fr)_120px_minmax(0,1.1fr)_104px]">
          <GarmentMenu garments={garments} value={garment} onPick={(g) => refine(g, choice)} placeholder="Any garment" anyLabel="Any garment" />
          <FabricMenu value={fabric} available={garment ? fabricsOf(garment) : FABRICS} onPick={(f) => refine(garment, { ...choice, fabric: f })} placeholder="Any fabric" anyLabel="Any fabric" />
          <ColourMenu
            catalogue={catalogue}
            fabrics={fabric ? [fabric] : garment ? fabricsOf(garment) : FABRICS}
            value={colour}
            onPick={(c) => setChoice({ ...choice, colour: c })}
            placeholder="Any colour"
            anyLabel="Any colour"
          />
          <SizeMenu sizes={garment ? sizesOf(garment, fabric) : allSizes(catalogue)} value={size} onPick={(s) => setChoice({ ...choice, size: s })} placeholder="Any size" anyLabel="Any size" />
        </div>
      )}

      {error && (
        <div className="mt-4">
          <Notice onClose={() => setError(null)}>{error}</Notice>
        </div>
      )}

      <p className="mt-4 text-[13px] text-muted">
        {!items ? "Loading…" : `${total} ${total === 1 ? "piece" : "pieces"} · ${total - reserved} free · ${reserved} reserved`}
        {items && total > items.length && ` · showing the newest ${items.length}`}
      </p>

      {catalogue && (
        <ul className={`mt-2 border-t border-line text-[14px] ${busy ? "opacity-60" : ""}`}>
          {lines.map((l) => {
            const expanded = open === l.id;
            return (
              <li key={l.id} className="border-b border-line py-3">
                <div className={ROW}>
                  <ItemLabel catalogue={catalogue} item={l} />
                  <div className="order-3 text-[13.5px] text-muted md:order-none">{holders(l.items)}</div>
                  <span className="text-right font-semibold">×{l.quantity}</span>
                  <span className="order-4 justify-self-end md:order-none md:justify-self-start">
                    <StatusSelect value={l.status} busy={busy} onChange={(s) => move(l.items, s)} />
                  </span>
                  {(l.quantity > 1 || l.items[0].note) && (
                    <button type="button" aria-label="Show each piece" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : l.id)} className="hidden h-8 w-7 place-items-center md:grid">
                      <ChevronIcon className={expanded ? "rotate-180" : ""} />
                    </button>
                  )}
                </div>
                {expanded && (
                  <ul className="mt-2 flex flex-col gap-1.5 pl-[42px]">
                    {l.items.map((i) => (
                      <li key={i.id} className="flex items-center justify-between gap-3 text-[13px] text-muted md:justify-start">
                        <span className="w-72">
                          {i.customer ? `${i.customer.first_name} ${i.customer.last_name}` : "Stock"}
                          {i.order && (
                            <Link href={`/track/${i.order.id}`} className="ml-2 hover:text-azure">
                              {i.order.order_number}
                            </Link>
                          )}
                          {i.note && <span className="ml-2 italic">“{i.note}”</span>}
                        </span>
                        <StatusSelect value={i.status} busy={busy} onChange={(s) => move([i], s)} />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {items && !lines.length && <p className="py-16 text-center text-[13.5px] text-muted">Nothing here.</p>}
    </>
  );
}

/** "2× Adela Khoury · 3× stock" */
function holders(items: Item[]) {
  const counts = new Map<string, number>();
  for (const i of items) {
    const name = i.customer ? `${i.customer.first_name} ${i.customer.last_name}` : "stock";
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].map(([name, n]) => `${n}× ${name}`).join(" · ");
}

/** One garment at a time: pick it, set how many were made, add. The form stays filled for the next colour or size. */
function AddStock({ catalogue, garments, onAdded }: { catalogue: Catalogue; garments: Garment[]; onAdded: () => void }) {
  const [garment, setGarment] = useState<Garment | null>(null);
  const [choice, setChoice] = useState<Choice>(NO_CHOICE);
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const product = versionFor(garment, choice.fabric, choice.knit);
  const ready = product && choice.knit && choice.colour && choice.size;
  const pick = (g: Garment | null, next: Choice) => {
    setGarment(g);
    setChoice(fit(catalogue, g, next, true));
  };

  async function submit() {
    if (!ready) return;
    setBusy(true);
    try {
      await addStock([{ style: product.style, knit: choice.knit!, colour: choice.colour!, size: choice.size!, quantity }]);
      setResult({ ok: true, text: `Added ${quantity} × ${product.name}, ${colourOf(catalogue, product.fabric, choice.colour)?.name}, ${choice.size}.` });
      setQuantity(1);
      onAdded();
    } catch (e) {
      setResult({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-6 rounded-xl border border-line bg-tint p-3.5">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-[minmax(0,1.4fr)_110px_110px_minmax(0,1.1fr)_90px_80px_auto]">
        <GarmentMenu garments={garments} value={garment} onPick={(g) => pick(g, choice)} />
        <FabricMenu placeholder="Fabric" value={choice.fabric} available={garment ? fabricsOf(garment) : []} disabled={!garment} onPick={(f) => pick(garment, { ...choice, fabric: f })} />
        <KnitMenu catalogue={catalogue} knits={garment && choice.fabric ? knitsOf(garment, choice.fabric) : []} value={choice.knit ?? null} disabled={!choice.fabric} onPick={(k) => pick(garment, { ...choice, knit: k })} />
        <ColourMenu placeholder="Colour" catalogue={catalogue} fabrics={choice.fabric ? [choice.fabric] : []} value={choice.colour} disabled={!choice.fabric} onPick={(c) => setChoice({ ...choice, colour: c })} />
        <SizeMenu sizes={garment ? sizesOf(garment, choice.fabric) : []} value={choice.size} disabled={!garment} onPick={(s) => setChoice({ ...choice, size: s })} />
        <Stepper max={99} value={quantity} onChange={setQuantity} />
        <Button onClick={submit} disabled={!ready || busy}>
          {busy ? "Adding…" : `Add ${quantity} to stock`}
        </Button>
      </div>
      {result && (
        <div className="mt-3">
          <Notice kind={result.ok ? "success" : "error"} onClose={() => setResult(null)}>
            {result.text}
          </Notice>
        </div>
      )}
    </div>
  );
}
