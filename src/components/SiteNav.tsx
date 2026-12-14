"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const icon = (d: ReactNode) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);

const LINKS = [
  { href: "/orders", label: "New order", short: "Order", icon: icon(<><circle cx="12" cy="12" r="8.5" /><path d="M12 8v8M8 12h8" /></>) },
  { href: "/track", label: "Track orders", short: "Track", icon: icon(<><path d="M8 6.5h11M8 12h11M8 17.5h11" /><circle cx="4.5" cy="6.5" r=".6" fill="currentColor" /><circle cx="4.5" cy="12" r=".6" fill="currentColor" /><circle cx="4.5" cy="17.5" r=".6" fill="currentColor" /></>) },
  { href: "/stock", label: "Stock", short: "Stock", icon: icon(<><path d="M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4z" /><path d="M3.5 7.5 12 11.5l8.5-4M12 11.5v9" /></>) },
  { href: "/dispatch", label: "Dispatch", short: "Dispatch", icon: icon(<><path d="M2.5 6.5h11v10h-11zM13.5 10h4l3 3.5v3h-7" /><circle cx="6.5" cy="17.5" r="1.7" fill="white" /><circle cx="17" cy="17.5" r="1.7" fill="white" /></>) },
  { href: "/colours", label: "Colours", short: "Colours", icon: icon(<><circle cx="12" cy="12" r="8.5" /><circle cx="8.5" cy="10" r="1.2" /><circle cx="12" cy="7.5" r="1.2" /><circle cx="15.5" cy="10" r="1.2" /><path d="M12 20.5c-1.5 0-2-1-2-2s1-1.5 2-1.5 2-.8 2-2" /></>) },
];

// /orders/<id> redirects to /track/<id>, so only the new-order form itself is "New order".
const isActive = (path: string, href: string) => (href === "/orders" ? path === "/orders" : path === href || path.startsWith(`${href}/`));

/** Desktop: links in the header. */
export function HeaderNav() {
  const path = usePathname();
  return (
    <nav className="ml-auto hidden items-center gap-7 text-sm lg:flex">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} aria-current={isActive(path, l.href) ? "page" : undefined} className="inline-flex min-h-10 items-center hover:text-azure aria-[current=page]:font-medium aria-[current=page]:text-azure-deep">
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

/** Phones: a tab bar fixed to the bottom of the screen, in thumb reach. */
export function TabBar() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <div className="grid grid-cols-5">
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={isActive(path, l.href) ? "page" : undefined}
            className="flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] text-muted aria-[current=page]:font-medium aria-[current=page]:text-azure-deep"
          >
            {l.icon}
            {l.short}
          </Link>
        ))}
      </div>
    </nav>
  );
}
