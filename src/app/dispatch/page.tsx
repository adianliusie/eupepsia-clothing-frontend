import type { Metadata } from "next";
import { DispatchList } from "@/components/DispatchList";

export const metadata: Metadata = { title: "Dispatch" };

export default function DispatchPage() {
  return <DispatchList />;
}
