/**
 * Display node for the 3D taste map.
 * Coordinates are mock-generated today; swap `x/y/z` (and `cluster`) when you add real layout math.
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
};

/** Reserved for future similarity-weighted links between artists */
export type TasteMapEdge = {
  fromId: string;
  toId: string;
  weight: number;
};

/**
 * One row after parsing top artists, merging GET /artists/{id}, and bucketing.
 * Safe for visualization and clustering (no ML on audio).
 */
export type NormalizedTasteArtist = {
  id: string;
  name: string;
  spotifyUrl: string | null;
  imageUrl: string | null;
  genres: string[];
  followers: number | null;
  popularity: number | null;
  primaryGenre: string | null;
  broadBucket: string;
  /** Genre bucket + primary genre, or `fallback::0`…`fallback::3` when genres are missing (use for alternate UI styling). */
  clusterKey: string;
  weight: number;
  completenessScore: number;
};

export type TasteMapEnrichmentSummary = {
  totalArtists: number;
  enrichedArtists: number;
  artistsWithGenres: number;
  artistsUsingFallbackCluster: number;
  bucketCounts: Record<string, number>;
};
