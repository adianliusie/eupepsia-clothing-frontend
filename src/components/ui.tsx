"use client";

import { useState, type ReactNode, type InputHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { STATUSES, type Status } from "@/lib/api";

/** Amber "fill this in next" look, switched on with `data-attention="true"`. A variant, so it wins over the base border and background. */
export const attention = "data-[attention=true]:border-pla-fg/50 data-[attention=true]:bg-pla-bg/60 data-[attention=true]:hover:border-pla-fg";

// Every fillable control is white with a visible border.
export const control = `h-11 w-full rounded-lg border border-edge bg-white px-3 text-[14px] text-ink outline-none placeholder:text-muted/60 hover:border-ink focus:border-azure focus:ring-1 focus:ring-azure disabled:opacity-50 ${attention}`;

export const label = "text-[12.5px] font-medium text-muted";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${control} ${props.className ?? ""}`} />;
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  ...props
}: { children: ReactNode; variant?: "primary" | "outline" | "ghost"; size?: "md" | "sm" } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const styles = {
    primary: "bg-azure text-white hover:bg-azure-deep",
    outline: "border border-edge bg-white text-ink hover:border-ink",
    ghost: "text-muted hover:text-ink",
  };
  const sizes = { md: "h-11 px-5 text-[14px]", sm: "h-8 px-3 text-[13px]" };
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center whitespace-nowrap rounded-lg font-medium disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${sizes[size]} ${props.className ?? ""}`}
    >
      {children}
    </button>
  );
}

const statusStyle: Record<Status, string> = {
  ordered: "bg-pla-bg text-pla-fg",
  ready: "bg-est-bg text-est-fg",
  cancelled: "bg-unp-bg text-unp-fg",
  delivered: "bg-ink text-white",
};

export function StatusPill({ status }: { status: Status }) {
  return <span className={`inline-flex h-7 items-center rounded-full px-3 text-[13px] font-medium capitalize ${statusStyle[status]}`}>{status}</span>;
}

/** Every change is confirmed first. `what` names the thing being moved, e.g. "3 × Cardigan, Carota, M". */
export function StatusSelect({ value, onChange, busy, what }: { value: Status; onChange: (s: Status) => void; busy?: boolean; what?: string }) {
  const [next, setNext] = useState<Status | null>(null);
  return (
    <>
      <select
        value={value}
        disabled={busy}
        onChange={(e) => setNext(e.target.value as Status)}
        onClick={(e) => e.stopPropagation()}
        className={`h-8 cursor-pointer appearance-none rounded-full border-0 py-0 px-3 text-[13px] font-medium capitalize outline-none ring-azure focus:ring-2 disabled:opacity-50 ${statusStyle[value]}`}
      >
        {STATUSES.map((s) => (
          <option key={s} value={s} className="text-ink">
            {s}
          </option>
        ))}
      </select>
      {next && (
        <Confirm
          title="Change status?"
          action={`Mark ${next}`}
          onCancel={() => setNext(null)}
          onConfirm={() => {
            setNext(null);
            onChange(next);
          }}
        >
          {what && <p className="mb-3 text-ink">{what}</p>}
          <p className="flex items-center gap-2">
            <StatusPill status={value} /> → <StatusPill status={next} />
          </p>
        </Confirm>
      )}
    </>
  );
}

export function PageHead({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 pb-4 md:items-end md:pb-6">
      <h1 className="text-[26px] font-normal leading-[1.1] tracking-[-0.02em] sm:text-[32px] md:text-[40px] md:leading-[1.05]">{title}</h1>
      {action}
    </div>
  );
}

/** Phones: the filter dropdowns fold away behind this button; `count` is how many are set. Hidden on desktop. */
export function FiltersButton({ open, count, onClick, size = "md" }: { open: boolean; count: number; onClick: () => void; size?: "md" | "sm" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      className={`inline-flex flex-none items-center gap-1.5 rounded-lg border px-3 font-medium lg:hidden ${size === "md" ? "h-11 text-[14px]" : "h-8 text-[13px]"} ${
        open || count ? "border-ink text-ink" : "border-edge text-ink"
      }`}
    >
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
        <path d="M2 4h12M4.5 8h7M7 12h2" />
      </svg>
      Filters
      {count > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-azure px-1 text-[11px] font-semibold text-white">{count}</span>}
    </button>
  );
}

export function Notice({ kind = "error", children, onClose }: { kind?: "error" | "success"; children: ReactNode; onClose?: () => void }) {
  const styles = kind === "error" ? "border-danger/30 bg-[#fdf1ec] text-danger" : "border-est-fg/20 bg-est-bg text-est-fg";
  return (
    <div className={`flex items-center justify-between gap-4 rounded-lg border px-4 py-2.5 text-[13.5px] ${styles}`}>
      <span>{children}</span>
      {onClose && (
        <button type="button" onClick={onClose} className="text-current opacity-60 hover:opacity-100" aria-label="Dismiss">
          ✕
        </button>
      )}
    </div>
  );
}

/** Quantity box sized to sit in a row of h-11 controls. */
export function Stepper({ value, onChange, max }: { value: number; onChange: (n: number) => void; max?: number }) {
  const btn = "grid h-full w-6 flex-none place-items-center text-[16px] text-muted hover:bg-tint hover:text-ink disabled:opacity-30";
  const clamp = (n: number) => Math.max(1, max === undefined ? n : Math.min(max, n));
  return (
    <div className="flex h-11 w-[80px] overflow-hidden rounded-lg border border-edge bg-white focus-within:border-azure focus-within:ring-1 focus-within:ring-azure">
      <button type="button" aria-label="Fewer" disabled={value <= 1} onClick={() => onChange(value - 1)} className={btn}>
        −
      </button>
      <input
        type="number"
        min={1}
        max={max}
        value={value}
        onChange={(e) => onChange(clamp(Number(e.target.value) || 1))}
        className="w-full min-w-0 border-0 bg-transparent text-center text-[14px] font-semibold outline-none"
      />
      <button type="button" aria-label="More" disabled={max !== undefined && value >= max} onClick={() => onChange(clamp(value + 1))} className={btn}>
        +
      </button>
    </div>
  );
}

export const tab = (on: boolean) =>
  `inline-flex h-8 items-center rounded-lg px-3 text-[13.5px] font-medium ${on ? "bg-ink text-white" : "text-muted hover:bg-tint hover:text-ink"}`;

export function Swatch({ hex, size = 22 }: { hex: string; size?: number }) {
  return <span aria-hidden className="inline-block flex-none rounded-[5px] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.14)]" style={{ background: hex, width: size, height: size }} />;
}

/** A centred panel over the page. Closes only from its own ✕, so a stray click can't lose what was filled in. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-50 overflow-y-auto bg-ink/30 px-4 py-6 md:py-14">
      <div className="mx-auto w-full max-w-[1200px] rounded-2xl bg-white p-5 shadow-[0_24px_60px_-16px_rgba(16,33,63,0.35)] md:p-7">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="text-[22px] font-normal tracking-[-0.01em]">{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-tint hover:text-ink">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** A small yes/no dialog. Rendered at the body so it can be opened from inside table rows and links. */
export function Confirm({ title, action, children, busy, onConfirm, onCancel }: { title: string; action: string; children?: ReactNode; busy?: boolean; onConfirm: () => void; onCancel: () => void }) {
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className="fixed inset-0 z-50 grid place-items-center bg-ink/30 px-4">
      <div className="w-full max-w-[420px] rounded-2xl bg-white p-5 text-left shadow-[0_24px_60px_-16px_rgba(16,33,63,0.35)]">
        <h2 className="text-[19px] font-medium tracking-[-0.01em] text-ink">{title}</h2>
        {children && <div className="mt-2 text-[14px] font-normal text-muted">{children}</div>}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button autoFocus disabled={busy} onClick={onConfirm}>
            {action}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
