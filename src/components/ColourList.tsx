"use client";

import { useEffect, useState } from "react";
import {
  getCatalogue,
  type Catalogue,
  type Colour,
} from "@/lib/api";
import { Notice, PageHead, Swatch, control } from "@/components/ui";
import { FABRICS, fabricLabel } from "@/lib/garments";

const COLS =
  "grid grid-cols-[26px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5 px-3 md:grid-cols-[26px_minmax(0,1.2fr)_minmax(0,1fr)_90px_minmax(0,1fr)] md:whitespace-nowrap";
// "Divine white – purifying" → ["Divine white", "purifying"]
const split = (c: Colour) => (c.display_name ?? "").split(" – ");

export function ColourList() {
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    getCatalogue()
      .then(setCatalogue)
      .catch((e) => setError(e.message));
  }, []);

  // Typing what the cone sticker says ("col. 028775") finds the colour.
  const q = query
    .toLowerCase()
    .replace(/^col\.?\s*/, "")
    .trim();
  const groups = FABRICS.map((f) => ({
    f,
    colours: (catalogue?.colours[f] ?? []).filter((c) =>
      [c.code, c.name, c.display_name ?? ""].some((v) =>
        v.toLowerCase().includes(q),
      ),
    ),
  })).filter((g) => g.colours.length);

  return (
    <>
      <PageHead
        title="Colours"
        action={
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search a colour code or name"
            className={`${control} w-full sm:max-w-[300px]`}
          />
        }
      />
      {error && <Notice onClose={() => setError(null)}>{error}</Notice>}

      {groups.map(({ f, colours }) => (
        <section key={f} className="mb-10">
          <h2 className="mb-2 text-[16px] font-semibold">
            {fabricLabel(f)}
            <span className="font-normal text-muted">
              {" "}
              · {colours.length} {colours.length === 1 ? "colour" : "colours"}
            </span>
          </h2>
          <div className="overflow-hidden rounded-xl border border-line">
            <div
              className={`${COLS} hidden border-b border-line bg-tint py-2 text-[12px] font-medium uppercase tracking-[0.05em] text-muted md:grid`}
            >
              <span />
              <span>Eupepsia colour</span>
              <span>{f === "wool" ? "Zegna name" : "Brassard name"}</span>
              <span>Code</span>
              <span>Attribute</span>
            </div>
            <ul className="text-[14px]">
              {colours.map((c) => {
                const [name, attribute] = split(c);
                return (
                  <li
                    key={c.code}
                    className={`${COLS} border-b border-line py-1.5 last:border-0`}
                  >
                    <Swatch hex={c.hex} size={24} />
                    <span className="font-medium">{name || c.name}</span>
                    <span className="col-start-2 md:col-start-auto">
                      {c.name}
                    </span>
                    <span className="col-start-3 row-start-1 font-mono text-[13.5px] font-semibold md:col-start-auto md:row-start-auto">
                      {c.code}
                    </span>
                    <span className="col-start-2 capitalize text-muted md:col-start-auto">
                      {attribute}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      ))}
      {catalogue && !groups.length && (
        <p className="py-16 text-center text-[13.5px] text-muted">
          No colour matches “{query}”.
        </p>
      )}
    </>
  );
}
