export type ArtistTag = {
  name: string;
  count: number;
};

/** Reserved for future similarity-weighted links between artists */
export type TasteMapEdge = {
  fromId: string;
  toId: string;
  weight: number;
};

export type NearestNeighbor = {
  artistId: string;
  artistName: string;
  similarity: number;
};

/**
 * Display node for the 3D taste map.
 * `cluster` is a palette index (from stable hash of similarity cluster id) for materials and edges.
 */
export type TasteMapNode = {
  id: string;
  name: string;
  image?: string;
  genres: string[];
  weight: number;
  x: number;
  y: number;
  z: number;
  cluster: number;
  /** Similarity cluster id, e.g. `cluster-2` */
  clusterId?: string;
  /** Human-readable cluster label from shared tags */
  clusterLabel?: string;
  nearestNeighbors?: NearestNeighbor[];
};

/**
 * One row after parsing top artists and enriching with Last.fm tags.
 * Tags carry weights useful for computing artist similarity later.
 */
export type NormalizedTasteArtist = {
  id: string;
  name: string;
  spotifyUrl: string | null;
  imageUrl: string | null;
  /** Spotify genres (for UI); Last.fm tags drive similarity. */
  genres: string[];
  /** Spotify popularity 0–100; used for node size in the 3D map. */
  popularity: number | null;
  /** Weighted tags from Last.fm (sorted by count descending). */
  tags: ArtistTag[];
  primaryTag: string | null;
  broadBucket: string;
  clusterKey: string;
};

export type TasteMapEnrichmentSummary = {
  totalArtists: number;
  enrichedArtists: number;
  artistsWithTags: number;
  artistsUsingFallbackCluster: number;
  bucketCounts: Record<string, number>;
};

/* ── Similarity & clustering output types ── */

export type ArtistSimilarityResult = {
  artistId: string;
  artistName: string;
  clusterId: string;
  nearestNeighbors: NearestNeighbor[];
};

export type ClusterInfo = {
  id: string;
  label: string;
  artistIds: string[];
};

export type SimilarityPair = {
  a: string;
  b: string;
  similarity: number;
};

export type SimilarityOutput = {
  artists: ArtistSimilarityResult[];
  clusters: ClusterInfo[];
  similarities: SimilarityPair[];
};
