const BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

export type Fabric = "cotton" | "wool";
export type Status = "ordered" | "ready" | "delivered" | "cancelled";

export type Knit = "jersey" | "float" | "birdseye";
export type Product = { style: string; name: string; customer_name: string; type: string; variant: string | null; length: string | null; fabric: Fabric; knits: Knit[]; sizes: string[]; price: number };
export type Colour = { code: string; name: string; display_name: string | null; hex: string };
export type Catalogue = { products: Product[]; colours: Record<Fabric, Colour[]>; knits: { code: Knit; name: string }[] };
export type Customer = { id: string; first_name: string; last_name: string };

/** One physical garment. `customer` and `order` come with GET /items; inside an order they are the order's own. */
export type Item = {
  id: string;
  style: string;
  colour: string;
  size: string;
  knit: Knit | null;
  unit_price: number;
  status: Status;
  note: string | null;
  created_at: string;
  customer?: Customer | null;
  order?: { id: string; order_number: string } | null;
  batch?: string | null; // STK-YYMM-NNN, free stock added together
};
/** Identical items shown as one row. */
export type Line = Item & { quantity: number; items: Item[] };
export function linesOf(items: Item[], same: (i: Item) => unknown[] = (i) => [i.note]): Line[] {
  const lines = new Map<string, Line>();
  for (const i of items) {
    const key = [i.style, i.colour, i.size, i.knit, i.status, ...same(i)].join("|");
    const line = lines.get(key);
    if (line) {
      line.items.push(i);
      line.quantity++;
    } else lines.set(key, { ...i, quantity: 1, items: [i] });
  }
  return [...lines.values()];
}
export type Order = {
  id: string;
  order_number: string;
  customer: Customer;
  status: Status;
  items: Item[];
  total: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type NewOrder = {
  first_name: string;
  last_name: string;
  items: { style: string; colour: string; size: string; knit?: Knit; quantity: number; note?: string }[];
  notes?: string;
};

export const STATUSES: Status[] = ["ordered", "ready", "delivered", "cancelled"];

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...init?.headers },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.success === false) throw new Error(body.message ?? `Request failed (${res.status})`);
  return body.data as T;
}

let cataloguePromise: Promise<Catalogue> | null = null;
export function getCatalogue(): Promise<Catalogue> {
  cataloguePromise ??= request<Catalogue>("/catalogue");
  return cataloguePromise;
}

export type OrderQuery = {
  status?: string; // one status, several comma-separated, or "all"
  q?: string;
  customer_id?: string;
  type?: string;
  fabric?: Fabric | "";
  style?: string; // one code, or several comma-separated
  colour?: string;
  size?: string;
  sort?: string; // "-created_at" etc
  page?: number;
  page_size?: number;
};
export type Page<T> = { items: T[]; page: number; page_size: number; total: number };

function queryString(query: object) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== "" && v !== null) qs.set(k, String(v));
  const s = qs.toString();
  return s ? `?${s}` : "";
}

export const listOrders = (query: OrderQuery = {}) => request<Page<Order>>(`/orders${queryString(query)}`);
export const getOrder = (id: string) => request<Order>(`/orders/${id}`);
export const listCustomers = () => request<Customer[]>("/users");
export const createOrder = (body: NewOrder) => request<Order>("/orders", { method: "POST", body: JSON.stringify(body) });
export const updateStatus = (id: string, status: Status) =>
  request<Order>(`/orders/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });

export type ItemQuery = { status?: string; undispatched?: boolean; fabric?: Fabric | ""; style?: string; colour?: string; size?: string };
export const listItems = (query: ItemQuery = {}) => request<{ items: Item[]; total: number }>(`/items${queryString(query)}`);
/** Finished pieces, ready now. Lines with a customer become one order per customer; the rest share a stock batch number. */
export type StockLine = NewOrder["items"][number] & { first_name?: string; last_name?: string };
export const addStock = (items: StockLine[]) => request<Item[]>("/items", { method: "POST", body: JSON.stringify({ items }) });
export const updateItems = (ids: string[], change: { status?: Status; note?: string | null }) =>
  request<Item[]>("/items", { method: "PATCH", body: JSON.stringify({ ids, ...change }) });

export type DispatchKind = "consignment" | "sale";
/** A saved sheet of ready items. They become delivered when the drop-off is confirmed (`delivered_at`). */
export type Dispatch = { id: string; reference: string; kind: DispatchKind; note: string | null; items: Item[]; created_at: string; delivered_at: string | null };
export const listDispatches = () => request<Dispatch[]>("/dispatches");
export const createDispatch = (body: { kind: DispatchKind; item_ids: string[]; note?: string }) =>
  request<Dispatch>("/dispatches", { method: "POST", body: JSON.stringify(body) });
export const deliverDispatch = (id: string) => request<Dispatch>(`/dispatches/${id}/deliver`, { method: "POST" });
export const deleteDispatch = (id: string) => request<null>(`/dispatches/${id}`, { method: "DELETE" });

export const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
