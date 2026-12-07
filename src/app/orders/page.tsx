import type { Metadata } from "next";
import { NewOrder } from "@/components/NewOrder";
import { wide } from "@/lib/styles";

export const metadata: Metadata = { title: "New order" };

export default function OrdersPage() {
  return (
    <div className={wide}>
      <NewOrder />
    </div>
  );
}
