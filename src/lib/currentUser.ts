"use client";

import { useSyncExternalStore } from "react";
import type { CustomerChoice } from "@/components/CustomerPicker";

// Who is using this browser: picked once, remembered in localStorage, shown in the header. No login.
// Same key the order form used for "last name used", so browsers that already picked someone keep them.
const KEY = "eupepsia:last-customer";
const EVENT = "eupepsia:current-user";

let cachedRaw: string | null = null;
let cached: CustomerChoice | null = null;

function read(): CustomerChoice | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {}
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cached = raw ? (JSON.parse(raw) as CustomerChoice) : null;
    } catch {
      cached = null;
    }
  }
  return cached;
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange); // other tabs
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function setCurrentUser(user: CustomerChoice | null) {
  try {
    if (user) localStorage.setItem(KEY, JSON.stringify({ id: user.id, first_name: user.first_name, last_name: user.last_name }));
    else localStorage.removeItem(KEY);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

/** The current user, or null. `ready` is false during server render and the first client render. */
export function useCurrentUser(): { user: CustomerChoice | null; ready: boolean } {
  const user = useSyncExternalStore(subscribe, read, () => null);
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  return { user, ready };
}
