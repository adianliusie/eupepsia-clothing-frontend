"use client";

import { useEffect, useState } from "react";
import {
  createDispatch,
  deleteDispatch,
  deliverDispatch,
  formatDate,
  getCatalogue,
  linesOf,
  listDispatches,
  listItems,
  updateItems,
  type Catalogue,
  type Dispatch,
  type DispatchKind,
  type Item,
  type Line,
  type Status,
} from "@/lib/api";
import { Button, Confirm, Notice, PageHead, StatusSelect, Stepper, tab } from "@/components/ui";
import { ItemLabel } from "@/components/ItemLabel";
import { describePieces } from "@/lib/garments";
import { downloadSheet } from "@/lib/dispatchSheet";

const KINDS: { value: DispatchKind; label: string }[] = [
  { value: "consignment", label: "Consignment" },
  { value: "sale", label: "Sale" },
];
const ROW = "grid grid-cols-[minmax(0,1fr)_auto_20px] items-center gap-x-3 gap-y-1.5 border-b border-line px-3 py-2.5 last:border-0 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_150px_112px_20px]";
const holder = (i: Item) => (i.customer ? `${i.customer.first_name} ${i.customer.last_name}` : "Stock");
const pieces = (n: number) => `${n} ${n === 1 ? "piece" : "pieces"}`;
const perHolder = (items: Item[]) => linesOf(items, (i) => [i.customer?.id]);


type Ask = { make: Line; n: number } | { deliver: Dispatch } | { remove: Dispatch };

export function DispatchList() {
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [ready, setReady] = useState<Item[] | null>(null);
  const [waiting, setWaiting] = useState<Item[] | null>(null);
  const [dispatches, setDispatches] = useState<Dispatch[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [kind, setKind] = useState<DispatchKind>("consignment");
  const [note, setNote] = useState("");
  const [ask, setAsk] = useState<Ask | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    Promise.all([getCatalogue(), listItems({ status: "ready", undispatched: true }), listItems({ status: "ordered" }), listDispatches()])
      .then(([c, r, w, d]) => {
        setCatalogue(c);
        setReady(r.items);
        setWaiting(w.items);
        setDispatches(d);
      })
      .catch((e) => setError(e.message))
      .finally(() => setBusy(false));
  }, [version]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setAsk(null);
    try {
      await action();
      setVersion((v) => v + 1);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const ids = (items: Item[]) => items.map((i) => i.id);
  const move = (items: Item[], status: Status) => run(() => updateItems(ids(items), { status }));
  /** Put the first `n` pieces of a row on the dispatch and take the rest off. */
  const take = (l: Line, n: number) =>
    setPicked((old) => {
      const next = new Set(old);
      l.items.forEach((i, at) => (at < n ? next.add(i.id) : next.delete(i.id)));
      return next;
    });
  const makeReady = (items: Item[]) =>
    run(async () => {
      await updateItems(ids(items), { status: "ready" });
      setPicked((old) => new Set([...old, ...ids(items)]));
    });

  const chosen = (ready ?? []).filter((i) => picked.has(i.id));
  const allChosen = Boolean(ready?.length) && chosen.length === ready?.length;

  if (!catalogue) return <PageHead title="Dispatch" />;
  return (
    <>
      <PageHead title="Dispatch" />
      <p className="-mt-2 mb-5 max-w-[640px] text-[13.5px] text-muted md:-mt-3 md:text-[14px]">Tick what is going out, then create the sheet. Pieces only become delivered when the sheet is marked delivered after the drop-off.</p>

      {error && <Notice onClose={() => setError(null)}>{error}</Notice>}
      {created && (
        <Notice kind="success" onClose={() => setCreated(null)}>
          {created} created. Download it under Sheets below.
        </Notice>
      )}

      <div className={busy ? "opacity-60" : ""}>
        <Head title="Ready to send" count={ready?.length}>
          {Boolean(ready?.length) && (
            <Button variant="outline" size="sm" onClick={() => setPicked(allChosen ? new Set() : new Set(ids(ready ?? [])))}>
              {allChosen ? "Clear" : "Select all"}
            </Button>
          )}
        </Head>
        <Table empty="Nothing ready. Tick pieces below as they are made, or add finished pieces on the Stock page.">
          {perHolder(ready ?? []).map((l) => {
            const n = l.items.filter((i) => picked.has(i.id)).length;
            return (
              <Row key={l.id} catalogue={catalogue} line={l} checked={n > 0} busy={busy} onCheck={(on) => take(l, on ? l.quantity : 0)} onStatus={(s) => move(l.items, s)}>
                {l.quantity > 1 && n > 0 ? (
                  <span className="flex items-center gap-2">
                    <Stepper max={l.quantity} value={n} onChange={(v) => take(l, v)} />
                    <span className="text-[13px] text-muted">of {l.quantity}</span>
                  </span>
                ) : (
                  <span className="font-semibold">×{l.quantity}</span>
                )}
              </Row>
            );
          })}
        </Table>

        <div className="sticky bottom-3 z-10 mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white p-2.5 shadow-[0_10px_30px_-14px_rgba(16,33,63,0.35)]">
          <span className="px-1.5 text-[14px] font-semibold">{pieces(chosen.length)} selected</span>
          {KINDS.map((k) => (
            <button key={k.value} type="button" onClick={() => setKind(k.value)} className={tab(k.value === kind)}>
              {k.label}
            </button>
          ))}
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Note (optional)" className="h-8 min-w-[140px] flex-1 rounded-lg border border-edge bg-white px-3 text-[13.5px] outline-none focus:border-azure" />
          <Button
            size="sm"
            disabled={!chosen.length || busy}
            onClick={() =>
              run(async () => {
                const d = await createDispatch({ kind, item_ids: ids(chosen), note: note.trim() || undefined });
                setPicked(new Set());
                setNote("");
                setCreated(d.reference);
              })
            }
          >
            Create dispatch
          </Button>
        </div>

        <Head title="Not ready yet" count={waiting?.length} />
        <Table empty="Nothing waiting to be made.">
          {perHolder(waiting ?? []).map((l) => (
            <Row key={l.id} catalogue={catalogue} line={l} checked={false} busy={busy} onCheck={() => setAsk({ make: l, n: l.quantity })} onStatus={(s) => move(l.items, s)}>
              <span className="font-semibold">×{l.quantity}</span>
            </Row>
          ))}
        </Table>

        <Head title="Sheets" />
        {dispatches?.length === 0 && <p className="rounded-xl border border-line px-3 py-6 text-center text-[13.5px] text-muted">No sheets created yet.</p>}
        <ul className="flex flex-col gap-3">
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
                  {!d.delivered_at && (
                    <>
                      <Button size="sm" disabled={busy} onClick={() => setAsk({ deliver: d })}>
                        Mark delivered
                      </Button>
                      <Button variant="ghost" size="sm" disabled={busy} onClick={() => setAsk({ remove: d })}>
                        Delete
                      </Button>
                    </>
                  )}
                </span>
              </div>
              {d.note && <p className="mt-1 text-[13.5px] italic text-muted">“{d.note}”</p>}
              <ul className="mt-3 grid gap-x-8 gap-y-2 border-t border-line pt-3 text-[14px] md:grid-cols-2">
                {perHolder(d.items).map((l) => (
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
      </div>

      {ask && "make" in ask && (
        <Confirm title="Mark ready and add to this dispatch?" action={`Mark ${pieces(ask.n)} ready`} onCancel={() => setAsk(null)} onConfirm={() => makeReady(ask.make.items.slice(0, ask.n))}>
          <p className="text-ink">{describePieces(catalogue, ask.make, ask.n)}</p>
          <p>For {holder(ask.make)}.</p>
          {ask.make.quantity > 1 && (
            <div className="mt-3 flex items-center gap-2">
              <Stepper max={ask.make.quantity} value={ask.n} onChange={(n) => setAsk({ ...ask, n })} />
              of {ask.make.quantity} are made
            </div>
          )}
        </Confirm>
      )}
      {ask && "deliver" in ask && (
        <Confirm title={`Mark ${ask.deliver.reference} delivered?`} action="Mark delivered" onCancel={() => setAsk(null)} onConfirm={() => run(() => deliverDispatch(ask.deliver.id))}>
          All {pieces(ask.deliver.items.length)} on this sheet become delivered.
        </Confirm>
      )}
      {ask && "remove" in ask && (
        <Confirm title={`Delete ${ask.remove.reference}?`} action="Delete sheet" onCancel={() => setAsk(null)} onConfirm={() => run(() => deleteDispatch(ask.remove.id))}>
          Its {pieces(ask.remove.items.length)} go back to Ready to send.
        </Confirm>
      )}
    </>
  );
}

function Head({ title, count, children }: { title: string; count?: number; children?: React.ReactNode }) {
  return (
    <div className="mb-2 mt-8 flex items-center justify-between gap-3">
      <h2 className="text-[16px] font-semibold">
        {title}
        {count !== undefined && <span className="font-normal text-muted"> · {pieces(count)}</span>}
      </h2>
      {children}
    </div>
  );
}

function Table({ empty, children }: { empty: string; children: React.ReactNode[] }) {
  if (!children.length) return <p className="rounded-xl border border-line px-3 py-6 text-center text-[13.5px] text-muted">{empty}</p>;
  return <ul className="rounded-xl border border-line text-[14px]">{children}</ul>;
}

/** Garment, who it is for, how many (the children), status, tick box. */
function Row({ catalogue, line, checked, busy, onCheck, onStatus, children }: { catalogue: Catalogue; line: Line; checked: boolean; busy: boolean; onCheck: (on: boolean) => void; onStatus: (s: Status) => void; children: React.ReactNode }) {
  return (
    <li className={`${ROW} ${checked ? "bg-tint" : ""}`}>
      <ItemLabel catalogue={catalogue} item={line} />
      <span className="order-4 text-[13.5px] text-muted md:order-none">{holder(line)}</span>
      <span className="order-5 justify-self-end md:order-none md:justify-self-start">{children}</span>
      <span className="order-2 justify-self-end md:order-none">
        <StatusSelect value={line.status} busy={busy} what={describePieces(catalogue, line, line.quantity)} onChange={onStatus} />
      </span>
      <input type="checkbox" aria-label="Add to dispatch" checked={checked} disabled={busy} onChange={(e) => onCheck(e.target.checked)} className="order-3 h-4 w-4 cursor-pointer accent-azure md:order-none" />
    </li>
  );
}
