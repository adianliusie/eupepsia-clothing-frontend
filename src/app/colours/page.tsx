import type { Metadata } from "next";
import { ColourList } from "@/components/ColourList";

export const metadata: Metadata = { title: "Colours" };

export default function ColoursPage() {
  return <ColourList />;
}
