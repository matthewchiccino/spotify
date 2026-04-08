/**
 * 3D positions from similarity clusters: one anchor per cluster on a ring,
 * plus stable spherical jitter per artist (same spirit as mockLayout).
 */

import { stableHash } from "./mockLayout";
import { clusterPaletteIndex } from "./clusterColors";
import type { NormalizedTasteArtist, SimilarityOutput, TasteMapNode } from "./types";

function unitFloat(id: string, salt: number): number {
  return (stableHash(id, salt) % 10000) / 10000;
}

/**
 * Build `TasteMapNode`s and undirected edge pairs from nearest-neighbor links.
 */
export function buildLayoutFromSimilarity(
  artists: NormalizedTasteArtist[],
  similarity: SimilarityOutput,
): { nodes: TasteMapNode[]; edges: [string, string][] } {
  if (artists.length === 0) {
    return { nodes: [], edges: [] };
  }

  const simById = new Map(similarity.artists.map((a) => [a.artistId, a]));
  const labelByClusterId = new Map(similarity.clusters.map((c) => [c.id, c.label]));

  const K = Math.max(1, similarity.clusters.length);
  const clusterIndex = new Map<string, number>();
  similarity.clusters.forEach((c, i) => clusterIndex.set(c.id, i));

  const ringR = 12;

  const nodes: TasteMapNode[] = [];

  for (const artist of artists) {
    const row = simById.get(artist.id);
    const clusterId = row?.clusterId ?? "cluster-0";
    const idx = clusterIndex.get(clusterId) ?? 0;
    const angle = (2 * Math.PI * idx) / K;
    const cx = ringR * Math.cos(angle);
    const cz = ringR * Math.sin(angle);
    const cy = 0;

    const { id } = artist;
    const u1 = unitFloat(id, 1);
    const u2 = unitFloat(id, 2);
    const u3 = unitFloat(id, 3);

    const radius = 1.1 + u1 * 2.9;
    const theta = u2 * Math.PI * 2;
    const phi = Math.acos(2 * u3 - 1);
    const ox = radius * Math.sin(phi) * Math.cos(theta);
    const oy = radius * Math.sin(phi) * Math.sin(theta);
    const oz = radius * Math.cos(phi);

    const jitter = 2.8;
    const x = cx + ox * jitter;
    const y = cy + oy * jitter;
    const z = cz + oz * jitter;

    const weight =
      typeof artist.popularity === "number" && Number.isFinite(artist.popularity)
        ? artist.popularity
        : 50;

    nodes.push({
      id: artist.id,
      name: artist.name,
      image: artist.imageUrl ?? undefined,
      genres: artist.genres,
      weight,
      x,
      y,
      z,
      cluster: clusterPaletteIndex(clusterId),
      clusterId,
      clusterLabel: labelByClusterId.get(clusterId) ?? "mixed",
      nearestNeighbors: row?.nearestNeighbors ?? [],
    });
  }

  const edgeKeys = new Set<string>();
  for (const row of similarity.artists) {
    for (const n of row.nearestNeighbors) {
      const a = row.artistId;
      const b = n.artistId;
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      edgeKeys.add(key);
    }
  }
  const edges = [...edgeKeys].map((k) => k.split("|") as [string, string]);

  return { nodes, edges };
}
