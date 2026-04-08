/**
 * Barrel – re-exports types, enrichment pipeline, mock layout, and
 * the real similarity/clustering module added in phase 2.
 */
export type {
  ArtistTag,
  NormalizedTasteArtist,
  TasteMapEdge,
  TasteMapEnrichmentSummary,
  TasteMapNode,
  ArtistSimilarityResult,
  ClusterInfo,
  NearestNeighbor,
  SimilarityOutput,
  SimilarityPair,
} from "./types";
export {
  parseTopArtistsResponse,
  runArtistEnrichmentPipeline,
} from "./enrichPipeline";
export { assignMockCluster, buildMockEdges, buildTasteMapNodes, stableHash } from "./mockLayout";
export { computeSimilarityAndClusters } from "./similarity";
export type { SimilarityConfig } from "./similarity";
export { buildLayoutFromSimilarity } from "./layoutFromSimilarity";
export { clusterPaletteIndex } from "./clusterColors";
