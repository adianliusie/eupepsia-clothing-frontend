// Page width: 1028px leaves 964px of content, the width of the order form's table, so every page lines up with it.
export const container = "mx-auto w-full max-w-[1028px] px-5 md:px-8";
// The order form alone also has its 300px preview beside the table: widen it to what a 1360px container would give.
// The 16px keeps clear of a scrollbar.
export const wide = "mx-[calc((min(100vw_-_16px,1028px)_-_min(100vw_-_16px,1360px))/2)]";
// The header spans the widest page (the order form), so it never sits narrower than the content under it.
export const headerContainer = "mx-auto w-full max-w-[1360px] px-5 md:px-8";
export const eyebrow = "text-[11px] font-medium uppercase tracking-[0.06em] text-muted";
