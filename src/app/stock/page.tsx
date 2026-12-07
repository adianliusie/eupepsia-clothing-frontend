import type { Metadata } from "next";
import { StockList } from "@/components/StockList";

export const metadata: Metadata = { title: "Stock" };

export default function StockPage() {
  return <StockList />;
}
