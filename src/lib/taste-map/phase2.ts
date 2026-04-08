/**
 * Planned: real similarity embeddings, export, etc.
 * Types and mock layout live in `types.ts` and `mockLayout.ts`.
 */
export type {
  ArtistTag,
  NormalizedTasteArtist,
  TasteMapEdge,
  TasteMapEnrichmentSummary,
  TasteMapNode,
} from "./types";
export {
  parseTopArtistsResponse,
  runArtistEnrichmentPipeline,
} from "./enrichPipeline";
export { assignMockCluster, buildMockEdges, buildTasteMapNodes, stableHash } from "./mockLayout";
