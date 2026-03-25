import type { Metadata } from "next";
import { TasteMapExplorer } from "@/components/taste-map/TasteMapExplorer";

export const metadata: Metadata = {
  title: "3D taste map",
  description: "Mock 3D explorer for your top artists",
};

export default function TasteMapPage() {
  return <TasteMapExplorer />;
}
