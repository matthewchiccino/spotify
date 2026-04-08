import { stableHash } from "./mockLayout";

/**
 * Expanded palette so hashed similarity cluster ids map to distinct accents.
 * `ArtistNode` / `TasteMapEdges` index with `node.cluster % CLUSTER_HEX.length`.
 */
export const CLUSTER_HEX = [
  "#a8a29e",
  "#38bdf8",
  "#4ade80",
  "#fbbf24",
  "#f472b6",
  "#a78bfa",
  "#fb923c",
  "#2dd4bf",
  "#e879f9",
  "#facc15",
  "#94a3b8",
  "#f87171",
] as const;

export const CLUSTER_HEX_DIM = [
  "#78716c",
  "#0284c7",
  "#15803d",
  "#b45309",
  "#be185d",
  "#5b21b6",
  "#c2410c",
  "#0f766e",
  "#a21caf",
  "#a16207",
  "#475569",
  "#b91c1c",
] as const;

/** Stable palette slot for a similarity cluster id (e.g. `cluster-2`). */
export function clusterPaletteIndex(clusterId: string): number {
  return stableHash(clusterId, 11) % CLUSTER_HEX.length;
}
