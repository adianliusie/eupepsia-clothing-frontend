"use client";

import { useEffect, useState } from "react";
import { createDispatch, deleteDispatch, deliverDispatch, formatDate, getCatalogue, linesOf, listDispatches, listItems, type Catalogue, type Dispatch, type DispatchKind, type Item } from "@/lib/api";
import { Button, Notice, PageHead, Stepper, tab } from "@/components/ui";
import { ItemLabel } from "@/components/ItemLabel";
import { downloadSheet } from "@/lib/dispatchSheet";

const KINDS: { value: DispatchKind; label: string }[] = [
  { value: "consignment", label: "Consignment" },
  { value: "sale", label: "Sale" },
];
const holder = (i: Item) => (i.customer ? `${i.customer.first_name} ${i.customer.last_name}` : "Stock");
const pieces = (n: number) => `${n} ${n === 1 ? "piece" : "pieces"}`;

export function DispatchList() {
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [dispatches, setDispatches] = useState<Dispatch[] | null>(null);
  const [building, setBuilding] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null); // dispatch awaiting a second click on "delivered"
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    Promise.all([getCatalogue(), listDispatches()])
      .then(([c, d]) => {
        setCatalogue(c);
        setDispatches(d);
      })
      .catch((e) => setError(e.message))
      .finally(() => setBusy(false));
  }, [version]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setConfirming(null);
    try {
      await action();
      setVersion((v) => v + 1);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <>
      <PageHead title="Dispatch" action={<Button onClick={() => setBuilding((b) => !b)}>{building ? "Close" : "New dispatch"}</Button>} />

      {building && catalogue && (
        <NewDispatch
          catalogue={catalogue}
          onCreated={() => {
            setBuilding(false);
            setVersion((v) => v + 1);
          }}
        />
      )}
      {error && <Notice onClose={() => setError(null)}>{error}</Notice>}
      {!dispatches && !error && <p className="py-16 text-center text-[13.5px] text-muted">Loading…</p>}
      {dispatches?.length === 0 && !building && <p className="py-16 text-center text-[13.5px] text-muted">No dispatches yet.</p>}

      {catalogue && (
        <ul className={`flex flex-col gap-3 ${busy ? "opacity-60" : ""}`}>
          {dispatches?.map((d) => (
            <li key={d.id} className="rounded-xl border border-line p-4">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="text-[17px] font-semibold">{d.reference}</span>
                <span className="text-[13.5px] text-muted">
                  <span className="capitalize">{d.kind}</span> · {formatDate(d.created_at)} · {pieces(d.items.length)}
                </span>
                <span className={`rounded-full px-3 py-1 text-[13px] font-medium ${d.delivered_at ? "bg-ink text-white" : "bg-pla-bg text-pla-fg"}`}>
                  {d.delivered_at ? `Delivered ${formatDate(d.delivered_at)}` : "Not delivered yet"}
                </span>
                <span className="ml-auto flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => downloadSheet(d, catalogue).catch((e) => setError(e.message))}>
                    Download .xlsx
                  </Button>
                  {!d.delivered_at &&
                    (confirming === d.id ? (
                      <>
                        <Button size="sm" disabled={busy} onClick={() => run(() => deliverDispatch(d.id))}>
                          Confirm: all {pieces(d.items.length)} delivered
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setConfirming(null)}>
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button size="sm" disabled={busy} onClick={() => setConfirming(d.id)}>
                          Mark delivered
                        </Button>
                        <Button variant="ghost" size="sm" disabled={busy} onClick={() => run(() => deleteDispatch(d.id))}>
                          Delete
                        </Button>
                      </>
                    ))}
                </span>
              </div>
              {d.note && <p className="mt-1 text-[13.5px] italic text-muted">“{d.note}”</p>}
              <ul className="mt-3 grid gap-x-8 gap-y-2 border-t border-line pt-3 text-[14px] md:grid-cols-2">
                {linesOf(d.items, (i) => [i.customer?.id]).map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-3">
                    <ItemLabel catalogue={catalogue} item={l} />
                    <span className="whitespace-nowrap text-[13px] text-muted">
                      {holder(l)} · <span className="font-semibold text-ink">×{l.quantity}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** Pick from what is ready and not already on a sheet. A row is one garment, colour and size for one holder. */
function NewDispatch({ catalogue, onCreated }: { catalogue: Catalogue; onCreated: () => void }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [take, setTake] = useState<Record<string, number>>({}); // pieces taken per row, keyed by the row's first item
  const [kind, setKind] = useState<DispatchKind>("consignment");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listItems({ status: "ready", undispatched: true })
      .then((d) => setItems(d.items))
      .catch((e) => setError(e.message));
  }, []);

  const lines = linesOf(items ?? [], (i) => [i.customer?.id]);
  const chosen = lines.flatMap((l) => l.items.slice(0, take[l.id] ?? 0));
  const allTaken = lines.length > 0 && chosen.length === items?.length;

  async function submit() {
    setBusy(true);
    try {
      await createDispatch({ kind, item_ids: chosen.map((i) => i.id), note: note.trim() || undefined });
      onCreated();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="mb-6 rounded-xl border border-line bg-tint p-3.5">
      <div className="flex flex-wrap items-center gap-2">
        {KINDS.map((k) => (
          <button key={k.value} type="button" onClick={() => setKind(k.value)} className={tab(k.value === kind)}>
            {k.label}
          </button>
        ))}
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Note (optional)" className="h-8 min-w-0 flex-1 rounded-lg border border-edge bg-white px-3 text-[13.5px] outline-none focus:border-azure" />
        <Button variant="outline" size="sm" disabled={!lines.length} onClick={() => setTake(allTaken ? {} : Object.fromEntries(lines.map((l) => [l.id, l.quantity])))}>
          {allTaken ? "Clear" : "Select all"}
        </Button>
      </div>

      {!items && !error && <p className="py-6 text-center text-[13.5px] text-muted">Loading stock…</p>}
      {items && !lines.length && <p className="py-6 text-center text-[13.5px] text-muted">Nothing ready that isn’t already on a dispatch.</p>}
      <ul className="mt-3 rounded-lg bg-white text-[14px]">
        {lines.map((l) => {
          const n = take[l.id] ?? 0;
          return (
            <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-3 py-2.5 last:border-0">
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                <input type="checkbox" checked={n > 0} onChange={(e) => setTake({ ...take, [l.id]: e.target.checked ? l.quantity : 0 })} className="h-4 w-4 accent-azure" />
                <ItemLabel catalogue={catalogue} item={l} />
              </label>
              <span className="text-[13.5px] text-muted">{holder(l)}</span>
              {l.quantity > 1 && n > 0 ? <Stepper max={l.quantity} value={n} onChange={(v) => setTake({ ...take, [l.id]: v })} /> : <span className="w-[80px]" />}
              <span className="w-14 text-right text-[13px] text-muted">of {l.quantity}</span>
            </li>
          );
        })}
      </ul>

      {error && (
        <div className="mt-3">
          <Notice onClose={() => setError(null)}>{error}</Notice>
        </div>
      )}
      <div className="mt-3 flex items-center justify-end gap-4">
        <span className="text-[13.5px] text-muted">{pieces(chosen.length)} selected</span>
        <Button onClick={submit} disabled={!chosen.length || busy}>
          {busy ? "Creating…" : "Create dispatch"}
        </Button>
      </div>
    </div>
  );
}
