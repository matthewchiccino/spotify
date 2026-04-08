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

export type ArtistTag = {
  name: string;
  count: number;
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
