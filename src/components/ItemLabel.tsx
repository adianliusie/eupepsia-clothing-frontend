import type { Catalogue, Item } from "@/lib/api";
import { Swatch } from "@/components/ui";
import { colourOf, knitLabel, productByStyle } from "@/lib/garments";

/** Swatch, garment name, then colour · size · knit · style code. */
export function ItemLabel({ catalogue, item }: { catalogue: Catalogue; item: Item }) {
  const p = productByStyle(catalogue, item.style);
  const c = p && colourOf(catalogue, p.fabric, item.colour);
  return (
    <div className="flex min-w-0 items-center gap-3">
      {c && <Swatch hex={c.hex} size={30} />}
      <div className="min-w-0">
        <div className="truncate font-medium">{p?.name ?? item.style}</div>
        <div className="text-[13px] text-muted">
          {c?.name ?? item.colour} · {item.size}
          {item.knit && ` · ${knitLabel(catalogue, item.knit)}`} · {item.style}
        </div>
      </div>
    </div>
  );
}
