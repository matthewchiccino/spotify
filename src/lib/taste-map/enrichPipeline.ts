/**
 * Spotify taste-map pipeline: treat /me/top/artists as seeds, enrich with GET /artists/{id},
 * then normalize into cluster-friendly rows (keyword buckets only — no ML).
 */

import type { SpotifyArtist, SpotifyArtistFull } from "@/types/spotify";
import { stableHash } from "./mockLayout";
import type { NormalizedTasteArtist, TasteMapEnrichmentSummary } from "./types";

/** Ordered rules: first match wins. Keywords are checked as substrings on lowercased genres. */
const BROAD_BUCKET_RULES: { keywords: string[]; bucket: string }[] = [
  { keywords: ["hip hop", "rap", "trap"], bucket: "hip-hop" },
  { keywords: ["r&b", "neo soul", "soul"], bucket: "rnb-soul" },
  { keywords: ["indie", "alternative", "bedroom pop"], bucket: "indie-alt" },
  { keywords: ["post-punk", "garage rock", "rock"], bucket: "rock" },
  { keywords: ["shoegaze", "dream pop", "slowcore"], bucket: "dream-pop-shoegaze" },
  { keywords: ["electronic", "house", "techno", "ambient"], bucket: "electronic" },
  { keywords: ["jazz"], bucket: "jazz" },
];

function broadBucketFromGenres(genres: string[]): string {
  if (!genres.length) return "other";
  const lowered = genres.map((g) => g.toLowerCase());
  for (const rule of BROAD_BUCKET_RULES) {
    for (const genre of lowered) {
      for (const kw of rule.keywords) {
        if (genre.includes(kw)) return rule.bucket;
      }
    }
  }
  return "other";
}

/** Map follower count to 0–100 (deterministic log scale; no cohort stats needed). */
export function followersToWeightScore(followers: number): number {
  if (!Number.isFinite(followers) || followers < 0) return 50;
  const t = Math.log10(followers + 1);
  const maxT = 8;
  const clamped = Math.min(1, Math.max(0, t / maxT));
  return Math.round(clamped * 100);
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

function readString(v: unknown): string | null {
  return typeof v === "string" && v.length > 0 ? v : null;
}

function readNumber(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/**
 * Safely read GET /v1/me/top/artists JSON.
 * Accepts either `{ items: [...] }` or a raw array (for tests).
 */
export function parseTopArtistsResponse(raw: unknown): SpotifyArtist[] {
  let items: unknown = undefined;
  if (raw && typeof raw === "object" && "items" in raw) {
    items = (raw as { items?: unknown }).items;
  } else if (Array.isArray(raw)) {
    items = raw;
  }
  if (!Array.isArray(items)) return [];

  const out: SpotifyArtist[] = [];
  for (const el of items) {
    if (!el || typeof el !== "object") continue;
    const o = el as Record<string, unknown>;
    const id = readString(o.id);
    const name = readString(o.name);
    if (!id || !name) continue;

    const artist: SpotifyArtist = { id, name };
    const href = readString(o.href);
    if (href) artist.href = href;

    const ext = o.external_urls;
    if (ext && typeof ext === "object") {
      const sp = readString((ext as Record<string, unknown>).spotify);
      if (sp) artist.external_urls = { spotify: sp };
    }

    if (Array.isArray(o.images)) {
      artist.images = o.images.filter(
        (im): im is { url: string; height?: number | null; width?: number | null } =>
          !!im && typeof im === "object" && typeof (im as { url?: unknown }).url === "string",
      ) as SpotifyArtist["images"];
    }

    if (Array.isArray(o.genres)) {
      artist.genres = o.genres.filter((g): g is string => typeof g === "string");
    }

    const pop = readNumber(o.popularity);
    if (pop !== null) artist.popularity = pop;

    out.push(artist);
  }
  return out;
}

/** Pull safe fields from a full GET /artists/{id} body (or null if fetch failed). */
export function parseArtistFull(raw: unknown): SpotifyArtistFull | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const id = readString(o.id);
  const name = readString(o.name);
  if (!id || !name) return null;

  const full: SpotifyArtistFull = { id, name };
  const href = readString(o.href);
  if (href) full.href = href;

  const ext = o.external_urls;
  if (ext && typeof ext === "object") {
    const sp = readString((ext as Record<string, unknown>).spotify);
    if (sp) full.external_urls = { spotify: sp };
  }

  if (Array.isArray(o.images)) {
    full.images = o.images.filter(
      (im): im is { url: string; height?: number | null; width?: number | null } =>
        !!im && typeof im === "object" && typeof (im as { url?: unknown }).url === "string",
    ) as SpotifyArtistFull["images"];
  }

  if (Array.isArray(o.genres)) {
    full.genres = o.genres.filter((g): g is string => typeof g === "string");
  }

  const pop = readNumber(o.popularity);
  if (pop !== null) full.popularity = pop;

  const followers = o.followers;
  if (followers && typeof followers === "object") {
    const total = readNumber((followers as Record<string, unknown>).total);
    if (total !== null) full.followers = { total };
  }

  return full;
}

function mergeSeedWithDetail(seed: SpotifyArtist, detail: SpotifyArtistFull | null): {
  id: string;
  name: string;
  spotifyUrl: string | null;
  imageUrl: string | null;
  genres: string[];
  followers: number | null;
  popularity: number | null;
} {
  const spotifyUrl =
    readString(detail?.external_urls?.spotify) ??
    readString(seed.external_urls?.spotify) ??
    null;

  const imageUrl =
    readString(detail?.images?.[0]?.url) ?? readString(seed.images?.[0]?.url) ?? null;

  const fromDetail = detail?.genres?.length ? [...detail.genres] : [];
  const fromSeed = Array.isArray(seed.genres) ? [...seed.genres] : [];
  const genres = fromDetail.length > 0 ? fromDetail : fromSeed;

  let followers: number | null = null;
  const ft = detail?.followers?.total;
  if (typeof ft === "number" && Number.isFinite(ft)) followers = ft;

  let popularity: number | null = null;
  const pop = detail?.popularity ?? seed.popularity;
  if (typeof pop === "number" && Number.isFinite(pop)) popularity = pop;

  const name = readString(detail?.name) ?? seed.name;
  return { id: seed.id, name, spotifyUrl, imageUrl, genres, followers, popularity };
}

function completenessScore(row: {
  genres: string[];
  popularity: number | null;
  followers: number | null;
  imageUrl: string | null;
}): number {
  let s = 0;
  if (row.genres.length > 0) s += 0.4;
  if (row.popularity !== null) s += 0.3;
  if (row.followers !== null) s += 0.2;
  if (row.imageUrl !== null) s += 0.1;
  return clamp01(s);
}

function weightFrom(row: { popularity: number | null; followers: number | null }): number {
  if (row.popularity !== null) return row.popularity;
  if (row.followers !== null) return followersToWeightScore(row.followers);
  return 50;
}

function clusterKeyFor(
  broadBucket: string,
  genres: string[],
  primaryGenre: string | null,
  artistId: string,
): string {
  if (!genres.length) {
    const slot = stableHash(artistId, 0) % 4;
    return `fallback::${slot}`;
  }
  const tail =
    primaryGenre && primaryGenre.trim().length > 0 ? primaryGenre.trim() : "unclassified";
  return `${broadBucket}::${tail}`;
}

function normalizeOne(seed: SpotifyArtist, detail: SpotifyArtistFull | null): NormalizedTasteArtist {
  const merged = mergeSeedWithDetail(seed, detail);
  const genres = merged.genres ?? [];
  const primaryGenre = genres.length > 0 ? genres[0]! : null;
  const broadBucket = broadBucketFromGenres(genres);
  const clusterKey = clusterKeyFor(broadBucket, genres, primaryGenre, merged.id);

  return {
    id: merged.id,
    name: merged.name,
    spotifyUrl: merged.spotifyUrl,
    imageUrl: merged.imageUrl,
    genres,
    followers: merged.followers,
    popularity: merged.popularity,
    primaryGenre,
    broadBucket,
    clusterKey,
    weight: weightFrom(merged),
    completenessScore: completenessScore(merged),
  };
}

function buildSummary(artists: NormalizedTasteArtist[], enrichedCount: number): TasteMapEnrichmentSummary {
  const bucketCounts: Record<string, number> = {};
  let artistsWithGenres = 0;
  let artistsUsingFallbackCluster = 0;

  for (const a of artists) {
    bucketCounts[a.broadBucket] = (bucketCounts[a.broadBucket] ?? 0) + 1;
    if (a.genres.length > 0) artistsWithGenres += 1;
    if (a.clusterKey.startsWith("fallback::")) artistsUsingFallbackCluster += 1;
  }

  return {
    totalArtists: artists.length,
    enrichedArtists: enrichedCount,
    artistsWithGenres,
    artistsUsingFallbackCluster,
    bucketCounts,
  };
}

/** Limits parallel GET /artists/{id} calls (rate limits + fewer concurrent 401 retries). */
const ENRICH_CONCURRENCY = 5;

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;

  async function worker() {
    while (true) {
      const i = next++;
      if (i >= items.length) break;
      results[i] = await fn(items[i]!, i);
    }
  }

  const workers = Math.min(concurrency, items.length);
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return results;
}

/**
 * Enrich seeds with GET /artists/{id} (caller supplies fetch — keeps tests simple).
 * Preserves input order. Never throws on bad rows.
 */
export async function runArtistEnrichmentPipeline(
  topArtistsPayload: unknown,
  fetchArtistById: (id: string) => Promise<unknown>,
): Promise<{ artists: NormalizedTasteArtist[]; summary: TasteMapEnrichmentSummary }> {
  const seeds = parseTopArtistsResponse(topArtistsPayload);
  if (seeds.length === 0) {
    return {
      artists: [],
      summary: buildSummary([], 0),
    };
  }

  const results = await mapWithConcurrency(seeds, ENRICH_CONCURRENCY, async (seed) => {
    let raw: unknown;
    try {
      raw = await fetchArtistById(seed.id);
    } catch {
      raw = null;
    }
    const detail = parseArtistFull(raw);
    const enrichOk = detail !== null;
    return { seed, detail, enrichOk };
  });

  let enrichedCount = 0;
  const artists: NormalizedTasteArtist[] = [];

  for (const { seed, detail, enrichOk } of results) {
    if (enrichOk) enrichedCount += 1;
    artists.push(normalizeOne(seed, detail));
  }

  return { artists, summary: buildSummary(artists, enrichedCount) };
}
