"use client";

import { useEffect, useRef, useState } from "react";
import { listCustomers, type Customer } from "@/lib/api";
import { setCurrentUser, useCurrentUser } from "@/lib/currentUser";
import { CustomerPicker, initials } from "@/components/CustomerPicker";
import { ChevronIcon, menuPanel, useDismiss } from "@/components/Dropdown";

/** Top right of the header: who is using this browser. Pick a name once; it's remembered. */
export function UserMenu() {
  const { user, ready } = useCurrentUser();
  const [open, setOpen] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, () => setOpen(false));

  useEffect(() => {
    if (open) listCustomers().then(setCustomers, () => {});
  }, [open]);

  if (!ready) return <div className="h-10 w-10" />; // the name lives in localStorage: nothing to show until the client reads it

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={user ? `Signed in as ${user.first_name} ${user.last_name}. Switch` : "Choose your name"}
        className="flex min-h-10 items-center gap-2 rounded-full py-1 pr-2 pl-1 text-sm hover:bg-tint"
      >
        {user ? (
          <>
            <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-sky text-[11px] font-semibold text-azure-deep">{initials(user)}</span>
            {/* Phones: just the initials, beside the logo. */}
            <span className="max-w-[180px] truncate font-medium max-sm:hidden">
              {user.first_name} {user.last_name}
            </span>
          </>
        ) : (
          <>
            {/* Phones: an empty avatar where the initials will go. */}
            <span className="grid h-8 w-8 flex-none place-items-center rounded-full border border-dashed border-azure/60 text-azure-deep sm:hidden">
              <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                <circle cx="8" cy="5.5" r="2.75" />
                <path d="M2.75 14c.6-2.6 2.7-4 5.25-4s4.65 1.4 5.25 4" />
              </svg>
            </span>
            <span className="pl-2 font-medium text-azure-deep max-sm:hidden">Choose your name</span>
          </>
        )}
        <ChevronIcon />
      </button>

      {open && (
        <div className={`${menuPanel.replace("left-0", "right-0")} w-[300px] max-w-[calc(100vw-24px)] p-2.5`}>
          <p className="px-1 pb-2 text-[12.5px] text-muted">{user ? "Not you? Pick your name." : "Who's using this browser? It's remembered here."}</p>
          <CustomerPicker
            customers={customers}
            value={null}
            onChange={(c) => {
              if (c) setCurrentUser(c);
              setOpen(false);
            }}
            invalid={false}
            focusSignal={0}
            inline
          />
          {user && (
            <button
              type="button"
              onClick={() => {
                setCurrentUser(null);
                setOpen(false);
              }}
              className="mt-1.5 w-full rounded-md border-t border-line px-2.5 pt-2.5 pb-1 text-left text-[13.5px] text-muted hover:text-ink"
            >
              Sign out
            </button>
          )}
        </div>
      )}
    </div>
  );
}
