"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getCatalogue, linesOf, listItems, updateItems, type Catalogue, type Item, type Status } from "@/lib/api";
import { Button, FiltersButton, Modal, Notice, PageHead, StatusSelect, tab } from "@/components/ui";
import { NewOrder } from "@/components/NewOrder";
import { ItemLabel } from "@/components/ItemLabel";
import { ColourMenu, FabricMenu, GarmentMenu, SizeMenu } from "@/components/CatalogueMenus";
import { ChevronIcon } from "@/components/Dropdown";
import { FABRICS, allSizes, describePieces, fabricsOf, fit, garmentsOf, sizesOf, type Choice, type Garment } from "@/lib/garments";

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
  const [added, setAdded] = useState<string | null>(null);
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

  const [showFilters, setShowFilters] = useState(false); // phones only
  const filterCount = [garment, fabric, colour, size].filter(Boolean).length;
  const reserved = items?.filter((i) => i.customer).length ?? 0;
  // One row per garment, colour and size, whoever it is for.
  const lines = linesOf((items ?? []).filter((i) => hold === "All" || (hold === "Reserved") === Boolean(i.customer)), () => []);

  return (
    <>
      <PageHead title="Stock" action={<Button onClick={() => setAdding(true)}>Add stock</Button>} />

      {adding && (
        <Modal title="Add stock" onClose={() => setAdding(false)}>
          <NewOrder
            mode="stock"
            onDone={(message) => {
              setAdding(false);
              setAdded(message);
              setStatus(TABS[0].value);
              refresh();
            }}
          />
        </Modal>
      )}

      {added && (
        <div className="mb-4">
          <Notice kind="success" onClose={() => setAdded(null)}>
            {added}
          </Notice>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1 border-y border-line py-2.5">
        {TABS.map((t) => (
          <button key={t.value} type="button" onClick={() => setStatus(t.value)} className={tab(t.value === status)}>
            {t.label}
          </button>
        ))}
        {/* Phones: who it's for and the Filters button on a second line. */}
        <span className="flex w-full items-center gap-1 lg:ml-auto lg:w-auto">
          {HOLDS.map((h) => (
            <button key={h} type="button" onClick={() => setHold(h)} className={tab(h === hold)}>
              {h}
            </button>
          ))}
          <span className="ml-auto lg:hidden">
            <FiltersButton size="sm" open={showFilters} count={filterCount} onClick={() => setShowFilters((o) => !o)} />
          </span>
        </span>
      </div>

      {catalogue && (
        <div className={`${showFilters ? "grid" : "hidden"} mt-3 grid-cols-2 gap-2 lg:grid lg:grid-cols-[minmax(0,1.4fr)_120px_minmax(0,1.1fr)_104px]`}>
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
                    <StatusSelect value={l.status} busy={busy} what={describePieces(catalogue, l, l.quantity)} onChange={(s) => move(l.items, s)} />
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
                          {i.batch && <span className="ml-2">{i.batch}</span>}
                          {i.note && <span className="ml-2 italic">“{i.note}”</span>}
                        </span>
                        <StatusSelect value={i.status} busy={busy} what={describePieces(catalogue, i, 1)} onChange={(s) => move([i], s)} />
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
