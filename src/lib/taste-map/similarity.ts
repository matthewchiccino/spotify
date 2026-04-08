/**
 * Real artist similarity and clustering based on weighted Last.fm tags.
 *
 * Pipeline:
 *   enriched artists → normalize tags → build weighted vectors →
 *   cosine similarity matrix → agglomerative clustering → output
 *
 * Designed to run after `runArtistEnrichmentPipeline`. Does not touch
 * the enrichment pipeline or mock layout code.
 */

import type {
  ArtistTag,
  NormalizedTasteArtist,
  SimilarityOutput,
  ArtistSimilarityResult,
  ClusterInfo,
  SimilarityPair,
} from "./types";

/* ════════════════════════════════════════════════════════════════════
 * §1  TAG NORMALIZATION
 * ════════════════════════════════════════════════════════════════════ */

/**
 * Canonical forms for tags that appear under multiple spellings.
 * Extend this map as new equivalences surface in your data.
 */
const TAG_MERGE: Record<string, string> = {
  "hip hop": "hip-hop",
  hiphop: "hip-hop",
  "r&b": "rnb",
  "r and b": "rnb",
  "rhythm and blues": "rnb",
  "post punk": "post-punk",
  "synth pop": "synth-pop",
  synthpop: "synth-pop",
  "trip hop": "trip-hop",
  triphop: "trip-hop",
  "lo fi": "lo-fi",
  lofi: "lo-fi",
  "drum n bass": "drum-and-bass",
  "drum and bass": "drum-and-bass",
  dnb: "drum-and-bass",
  "new wave": "new-wave",
  newwave: "new-wave",
};

function normalizeTagName(raw: string): string {
  const lower = raw.toLowerCase().trim();
  return TAG_MERGE[lower] ?? lower;
}

/* ════════════════════════════════════════════════════════════════════
 * §2  TAG CATEGORIZATION & WEIGHTING
 * ════════════════════════════════════════════════════════════════════ */

type TagCategory = "specific" | "broad" | "era" | "noisy";

/** Non-sonic / demographic / meta tags that add noise to similarity. */
const NOISY_TAGS = new Set([
  "seen live",
  "favorites",
  "favourite",
  "favourites",
  "love",
  "beautiful",
  "awesome",
  "cool",
  "sexy",
  "under 2000 listeners",
  "spotify",
  "female vocalists",
  "male vocalists",
  "female vocalist",
  "male vocalist",
  "british",
  "american",
  "canadian",
  "australian",
  "swedish",
  "german",
  "french",
  "japanese",
  "korean",
  "irish",
  "scottish",
  "brazilian",
  "nigerian",
]);

/** Broad genre umbrellas that appear on nearly everything in their space. */
const BROAD_TAGS = new Set([
  "rock",
  "pop",
  "indie",
  "alternative",
  "electronic",
  "experimental",
  "singer-songwriter",
  "vocal",
  "instrumental",
  "classic",
  "classics",
]);

const ERA_RE = /^\d{2}s$/; // "80s", "90s", "00s"

function categorizeTag(normalized: string): TagCategory {
  if (NOISY_TAGS.has(normalized)) return "noisy";
  if (BROAD_TAGS.has(normalized)) return "broad";
  if (ERA_RE.test(normalized)) return "era";
  return "specific";
}

/**
 * Multipliers per category.  Tweak these to rebalance what drives similarity.
 *
 *  specific  1.0  — "dream pop", "shoegaze", "neo soul"
 *  broad     0.3  — "indie", "rock", "pop"
 *  era       0.15 — "90s", "80s"
 *  noisy     0.05 — "seen live", "female vocalists"
 */
const CATEGORY_WEIGHT: Record<TagCategory, number> = {
  specific: 1.0,
  broad: 0.3,
  era: 0.15,
  noisy: 0.05,
};

/* ════════════════════════════════════════════════════════════════════
 * §3  TAG VECTOR CONSTRUCTION
 * ════════════════════════════════════════════════════════════════════ */

/** Sparse weighted vector: normalized-tag → weight (sums to 1 per artist). */
type TagVector = Map<string, number>;

/**
 * Build a unit-normalized, log-softened tag vector for one artist.
 *
 * Weight for each tag =  log(count + 1)  ×  category_multiplier
 * Then the whole vector is L1-normalized so weights sum to 1.
 */
function buildTagVector(tags: ArtistTag[]): TagVector {
  const vec: TagVector = new Map();

  for (const tag of tags) {
    const name = normalizeTagName(tag.name);
    if (!name) continue;

    const logWeight = Math.log1p(tag.count); // log(count+1), smooths raw counts
    const catMul = CATEGORY_WEIGHT[categorizeTag(name)];
    const w = logWeight * catMul;

    vec.set(name, (vec.get(name) ?? 0) + w); // merge if normalization collapsed two tags
  }

  const total = [...vec.values()].reduce((s, v) => s + v, 0);
  if (total > 0) {
    for (const [k, v] of vec) vec.set(k, v / total);
  }
  return vec;
}

/* ════════════════════════════════════════════════════════════════════
 * §4  COSINE SIMILARITY
 * ════════════════════════════════════════════════════════════════════ */

function cosineSimilarity(a: TagVector, b: TagVector): number {
  let dot = 0;
  let normASq = 0;
  let normBSq = 0;

  for (const [tag, wa] of a) {
    normASq += wa * wa;
    const wb = b.get(tag);
    if (wb !== undefined) dot += wa * wb;
  }
  for (const [, wb] of b) {
    normBSq += wb * wb;
  }

  const denom = Math.sqrt(normASq) * Math.sqrt(normBSq);
  return denom === 0 ? 0 : dot / denom;
}

/* ════════════════════════════════════════════════════════════════════
 * §5  AGGLOMERATIVE CLUSTERING  (average linkage)
 * ════════════════════════════════════════════════════════════════════ */

type DendrogramMerge = {
  step: number;
  mergedA: number;
  mergedB: number;
  similarity: number;
};

/**
 * Bottom-up hierarchical clustering.
 * Merges the two most-similar clusters at each step until the best
 * inter-cluster similarity drops below `threshold`.
 *
 * Returns sequential 0-based cluster assignments and an optional merge log.
 */
function agglomerativeClustering(
  simMatrix: number[][],
  threshold: number,
): { assignments: number[]; merges: DendrogramMerge[] } {
  const n = simMatrix.length;
  if (n === 0) return { assignments: [], merges: [] };

  // Each item starts as its own cluster; use a map so we can delete merged ones.
  const members = new Map<number, number[]>();
  for (let i = 0; i < n; i++) members.set(i, [i]);

  const clusterOf = Array.from({ length: n }, (_, i) => i);
  const merges: DendrogramMerge[] = [];
  let nextId = n;
  let step = 0;

  for (;;) {
    const ids = [...members.keys()];
    if (ids.length <= 1) break;

    let bestSim = -Infinity;
    let bestA = -1;
    let bestB = -1;

    // Find most similar pair (average linkage).
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const mA = members.get(ids[i]!)!;
        const mB = members.get(ids[j]!)!;

        let sum = 0;
        for (const a of mA) {
          for (const b of mB) sum += simMatrix[a]![b]!;
        }
        const avg = sum / (mA.length * mB.length);

        if (avg > bestSim) {
          bestSim = avg;
          bestA = ids[i]!;
          bestB = ids[j]!;
        }
      }
    }

    if (bestSim < threshold) break;

    const merged = [...members.get(bestA)!, ...members.get(bestB)!];
    const newId = nextId++;
    members.delete(bestA);
    members.delete(bestB);
    members.set(newId, merged);
    for (const idx of merged) clusterOf[idx] = newId;

    merges.push({ step: step++, mergedA: bestA, mergedB: bestB, similarity: bestSim });
  }

  // Remap to sequential 0-based ids.
  const unique = [...new Set(clusterOf)];
  const remap = new Map(unique.map((c, i) => [c, i]));
  return { assignments: clusterOf.map((c) => remap.get(c)!), merges };
}

/* ════════════════════════════════════════════════════════════════════
 * §6  CLUSTER LABELING
 * ════════════════════════════════════════════════════════════════════ */

/**
 * Pick a human-readable label for a cluster by finding the
 * highest-weighted *specific* tag across its members.
 * Falls back to broad tags, then "mixed".
 */
function labelCluster(vectors: TagVector[], memberIndices: number[]): string {
  const scores = new Map<string, number>();
  for (const idx of memberIndices) {
    for (const [tag, w] of vectors[idx]!) {
      scores.set(tag, (scores.get(tag) ?? 0) + w);
    }
  }

  const byScore = (category: TagCategory) =>
    [...scores.entries()]
      .filter(([tag]) => categorizeTag(tag) === category)
      .sort((a, b) => b[1] - a[1]);

  const specific = byScore("specific");
  if (specific.length > 0) return specific[0]![0];

  const broad = byScore("broad");
  if (broad.length > 0) return broad[0]![0];

  return "mixed";
}

/* ════════════════════════════════════════════════════════════════════
 * §7  PUBLIC API
 * ════════════════════════════════════════════════════════════════════ */

export type SimilarityConfig = {
  /** Minimum average similarity to merge two clusters (0–1).
   *  Higher → more, smaller clusters.  Default 0.3. */
  clusterThreshold?: number;
  /** How many nearest neighbors to report per artist. Default 3. */
  nearestK?: number;
  /** Floor similarity to qualify as a nearest neighbor. Default 0.1. */
  nearestMinSimilarity?: number;
};

const DEFAULTS: Required<SimilarityConfig> = {
  clusterThreshold: 0.3,
  nearestK: 3,
  nearestMinSimilarity: 0.1,
};

/**
 * Main entry point.  Takes enriched artists (with Last.fm tags) and produces:
 *
 *  - per-artist cluster assignment + nearest neighbors
 *  - cluster list with labels
 *  - all non-zero pairwise similarity scores (descending)
 *
 * Pure function — no side-effects, no randomness, fully deterministic.
 */
export function computeSimilarityAndClusters(
  artists: NormalizedTasteArtist[],
  config: SimilarityConfig = {},
): SimilarityOutput {
  const cfg = { ...DEFAULTS, ...config };

  if (artists.length === 0) {
    return { artists: [], clusters: [], similarities: [] };
  }

  // ── 1. Vectorise ───────────────────────────────────────────────
  const vectors = artists.map((a) => buildTagVector(a.tags));

  // ── 2. Pairwise cosine similarity ─────────────────────────────
  const n = artists.length;
  const sim: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const pairs: SimilarityPair[] = [];

  for (let i = 0; i < n; i++) {
    sim[i]![i] = 1;
    for (let j = i + 1; j < n; j++) {
      const s = cosineSimilarity(vectors[i]!, vectors[j]!);
      sim[i]![j] = s;
      sim[j]![i] = s;
      if (s > 0) {
        pairs.push({
          a: artists[i]!.id,
          b: artists[j]!.id,
          similarity: round3(s),
        });
      }
    }
  }
  pairs.sort((a, b) => b.similarity - a.similarity);

  // ── 3. Cluster ─────────────────────────────────────────────────
  const { assignments } = agglomerativeClustering(sim, cfg.clusterThreshold);

  // ── 4. Build cluster groups + labels ───────────────────────────
  const groupByCluster = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const c = assignments[i]!;
    let arr = groupByCluster.get(c);
    if (!arr) {
      arr = [];
      groupByCluster.set(c, arr);
    }
    arr.push(i);
  }

  const clusters: ClusterInfo[] = [];
  const artistClusterId = new Array<string>(n);

  for (const [cNum, memberIdxs] of groupByCluster) {
    const id = `cluster-${cNum}`;
    clusters.push({
      id,
      label: labelCluster(vectors, memberIdxs),
      artistIds: memberIdxs.map((i) => artists[i]!.id),
    });
    for (const i of memberIdxs) artistClusterId[i] = id;
  }

  // ── 5. Nearest neighbors ───────────────────────────────────────
  const artistResults: ArtistSimilarityResult[] = artists.map((artist, i) => {
    const neighbors = [];
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const s = sim[i]![j]!;
      if (s >= cfg.nearestMinSimilarity) {
        neighbors.push({
          artistId: artists[j]!.id,
          artistName: artists[j]!.name,
          similarity: round3(s),
        });
      }
    }
    neighbors.sort((a, b) => b.similarity - a.similarity);

    return {
      artistId: artist.id,
      artistName: artist.name,
      clusterId: artistClusterId[i]!,
      nearestNeighbors: neighbors.slice(0, cfg.nearestK),
    };
  });

  return { artists: artistResults, clusters, similarities: pairs };
}

/* ── helpers ─────────────────────────────────────────────────────── */

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

/* ── Exports for testing / advanced use ──────────────────────────── */

export { buildTagVector, cosineSimilarity, normalizeTagName, categorizeTag };
export type { TagVector, TagCategory };
