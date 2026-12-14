"use client";

import { useEffect, useRef, useState } from "react";
import type { Customer } from "@/lib/api";
import { Button, Input, attention } from "@/components/ui";
import { Option, SearchIcon, ChevronIcon, menuPanel, useDismiss } from "@/components/Dropdown";

// A customer picked from the list has an id; a new one is just a name until the order creates it.
export type CustomerChoice = Pick<Customer, "first_name" | "last_name"> & { id?: string };

export const initials = (c: CustomerChoice) => `${c.first_name[0] ?? ""}${c.last_name[0] ?? ""}`.toUpperCase();


/**
 * "Name: [ Search or add a name ]". With no customer it's a search box; once chosen it shows the name in the
 * same field shape, and clicking it brings the search back.
 */
export function CustomerPicker({
  customers,
  value,
  onChange,
  invalid,
  focusSignal,
  optional,
  inline,
}: {
  customers: Customer[];
  value: CustomerChoice | null;
  onChange: (c: CustomerChoice | null) => void;
  invalid: boolean;
  focusSignal: number;
  optional?: boolean; // the compact per-row picker on Add stock: offers "No customer" and doesn't grab focus
  inline?: boolean; // inside another menu (the header's "Switch"): always a search box with its list open below
}) {
  const [changing, setChanging] = useState(false); // a customer is set but the box is open to change it
  const [openState, setOpen] = useState(false);
  const open = inline || openState;
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState<{ first: string; last: string } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const showInput = inline || !value || changing;

  // Focus on load, and again when "Place order" finds no customer.
  useEffect(() => {
    if (optional) return;
    const id = requestAnimationFrame(() => input.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [focusSignal, optional]);
  const box = optional || inline ? "h-11 text-[14px]" : "h-12 sm:w-[360px] text-[16px]";

  useDismiss(ref, openState && !inline, () => {
    setOpen(false);
    setCreating(null);
    setChanging(false);
  });

  const query = q.trim().toLowerCase();
  const matches = customers.filter((c) => !query || `${c.first_name} ${c.last_name}`.toLowerCase().includes(query)).slice(0, 8);

  function startCreate() {
    const [first = "", ...rest] = q.trim().split(/\s+/);
    setCreating({ first, last: rest.join(" ") });
    setOpen(true);
  }

  function pick(c: CustomerChoice | null) {
    onChange(c);
    setOpen(false);
    setQ("");
    setCreating(null);
    setChanging(false);
  }

  return (
    <div ref={ref} className={inline ? "min-w-0" : `relative min-w-0 flex-1 ${optional ? "" : "sm:flex-none"}`}>
      {!showInput && value ? (
        <button
          type="button"
          aria-label={`Name: ${value.first_name} ${value.last_name}. Change`}
          onClick={() => {
            setChanging(true);
            setOpen(true);
            requestAnimationFrame(() => input.current?.focus());
          }}
          className={`flex ${box} w-full items-center gap-2.5 rounded-lg border border-edge bg-white px-3 text-left font-medium text-ink hover:border-ink focus:border-azure focus:outline-none focus:ring-1 focus:ring-azure`}
        >
          <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-sky text-[11px] font-semibold text-azure-deep">{initials(value)}</span>
          <span className="min-w-0 flex-1 truncate">
            {value.first_name} {value.last_name}
          </span>
          <ChevronIcon />
        </button>
      ) : (
        <label
          data-attention={!value && !invalid && !optional && !inline}
          className={`flex ${box} w-full items-center gap-2.5 rounded-lg border bg-white px-3.5 focus-within:ring-1 ${attention} ${
            invalid ? "border-danger ring-1 ring-danger focus-within:ring-danger" : "border-edge focus-within:border-azure focus-within:ring-azure"
          }`}
        >
          <span className="text-muted">
            <SearchIcon />
          </span>
          <input
            ref={input}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setCreating(null);
              setOpen(true);
            }}
            onClick={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (matches.length === 1) pick(matches[0]);
                else if (!matches.length && query) startCreate();
              }
            }}
            {...(optional ? { "aria-label": "Customer for this item" } : inline ? { "aria-label": "Your name" } : { "aria-labelledby": "name-label" })}
            aria-invalid={invalid}
            placeholder={optional ? "Stock" : inline ? "Search for your name" : "Search or add a name"}
            className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted/80"
          />
        </label>
      )}

      {invalid && showInput && !open && <p className="mt-1.5 text-[13px] text-danger">Choose a name for this order.</p>}

      {open && (
        <div className={inline ? "mt-1.5" : optional ? `${menuPanel.replace("left-0", "right-0")} w-[280px]` : `${menuPanel} w-full sm:w-[360px]`}>
          {creating ? (
            <form
              className="flex flex-col gap-2.5 p-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                if (creating.first.trim() && creating.last.trim()) pick({ first_name: creating.first.trim(), last_name: creating.last.trim() });
              }}
            >
              <span className="text-[13px] font-semibold">New customer</span>
              <div className="grid grid-cols-2 gap-2">
                <Input autoFocus placeholder="First name" value={creating.first} onChange={(e) => setCreating({ ...creating, first: e.target.value })} />
                <Input placeholder="Last name" value={creating.last} onChange={(e) => setCreating({ ...creating, last: e.target.value })} />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setCreating(null)}>
                  Back
                </Button>
                <Button type="submit" size="sm" disabled={!creating.first.trim() || !creating.last.trim()}>
                  Use customer
                </Button>
              </div>
            </form>
          ) : (
            <>
              {optional && (
                <Option selected={!value} onClick={() => pick(null)} className="mb-1 border-b border-line py-2 text-[14px]">
                  No customer (free stock)
                </Option>
              )}
              {matches.map((c) => (
                <Option key={c.id} selected={value?.id === c.id} onClick={() => pick(c)} className="py-2 text-[14px]">
                  <span className="grid h-[26px] w-[26px] flex-none place-items-center rounded-full bg-sky text-[10px] font-semibold text-azure-deep">{initials(c)}</span>
                  {c.first_name} {c.last_name}
                </Option>
              ))}
              {/* One line: why there's nothing to pick (if so) and the create action. */}
              <div className={matches.length ? "mt-1 border-t border-line pt-1" : ""}>
                <Option onClick={startCreate} className="py-2 text-[14px]">
                  {!matches.length && (
                    <span className="truncate font-normal text-muted">{query ? `No “${q.trim()}” yet` : "No names yet"}</span>
                  )}
                  <span className={`whitespace-nowrap text-azure-deep ${matches.length ? "" : "ml-auto"}`}>+ {query && matches.length ? `Create new “${q.trim()}”` : "Create new"}</span>
                </Option>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
