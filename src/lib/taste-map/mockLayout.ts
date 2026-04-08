/**
 * This file creates a FAKE (mock) 3D map of artists.
 *
 * Think of it like:
 * - Artists = dots in space
 * - Clusters = groups of similar artists
 * - Edges = lines connecting nearby artists
 *
 * ⚠️ Important:
 * This is NOT real AI clustering — it's just a visual trick for now.
 */

import type { SpotifyArtist } from "@/types/spotify";
import type { TasteMapNode } from "./types";

/**
 * We will split artists into 4 groups (clusters)
 */
const CLUSTER_COUNT = 4;

/**
 * These are fixed positions in 3D space.
 * Each cluster has a "center point".
 *
 * Think of these like 4 planets in space 🌍
 */
const CLUSTER_CENTERS: readonly [number, number, number][] = [
  [0, 3, 4],  // red
  [0, 5, -3],  // blue
  [0, -6, 6],  // green
  [0, -2, -6],  // yellow
];

/**
 * Turns a string (like artist ID or genre) into a number.
 *
 * Why?
 * So we can generate "random-looking" numbers that are actually stable.
 *
 * Same input → same output every time ✅
 */
export function stableHash(str: string, salt = 0): number {
  let h = salt >>> 0; // start with a number

  for (let i = 0; i < str.length; i++) {
    // multiply and add character codes
    h = (Math.imul(31, h) + str.charCodeAt(i)) >>> 0;
  }

  return h;
}

/**
 * Converts the hash into a number between 0 and 1.
 *
 * Example output:
 * 0.2345, 0.9182, etc.
 *
 * We use this to fake randomness.
 */
function unitFloat(id: string, salt: number): number {
  return (stableHash(id, salt) % 10000) / 10000;
}

/**
 * Assigns an artist to a cluster (0–3).
 *
 * Current logic:
 * - Use their first genre
 * - Hash it → turn into cluster index
 *
 * If no genre:
 * - fallback to artist ID
 *
 * ⚠️ This is VERY basic and fake.
 * Later you’ll replace this with real similarity.
 */
export function assignMockCluster(artist: SpotifyArtist): number {
  const primary = (artist.genres ?? [])[0]?.toLowerCase() ?? "";

  // If no genre, fallback to ID
  if (!primary) {
    return stableHash(artist.id, 7) % CLUSTER_COUNT;
  }

  // Hash genre → assign cluster
  return stableHash(primary, 42) % CLUSTER_COUNT;
}

/**
 * Calculates squared distance between two nodes.
 *
 * Why squared?
 * - Faster than real distance (no sqrt)
 * - Still works for comparison
 */
function distSq(a: TasteMapNode, b: TasteMapNode): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;

  return dx * dx + dy * dy + dz * dz;
}

/**
 * MAIN FUNCTION
 *
 * Converts Spotify artists → 3D positioned nodes
 */
export function buildTasteMapNodes(artists: SpotifyArtist[]): TasteMapNode[] {
  return artists.map((artist) => {
    // 1. Decide which cluster this artist belongs to
    const cluster = assignMockCluster(artist);

    // 2. Get that cluster's center point
    const [cx, cy, cz] = CLUSTER_CENTERS[cluster]!;

    const { id } = artist;

    // 3. Generate 3 "random" numbers (but stable)
    const u1 = unitFloat(id, 1);
    const u2 = unitFloat(id, 2);
    const u3 = unitFloat(id, 3);

    /**
     * 4. Convert those into a random 3D offset
     *
     * This uses spherical coordinates:
     * - radius = distance from center
     * - theta/phi = angles
     *
     * Don't worry too much about the math —
     * just know it spreads points evenly in a sphere.
     */
    const radius = 1.1 + u1 * 2.9; // distance from center
    const theta = u2 * Math.PI * 2; // horizontal angle
    const phi = Math.acos(2 * u3 - 1); // vertical angle

    // Convert spherical → Cartesian (x, y, z)
    const ox = radius * Math.sin(phi) * Math.cos(theta);
    const oy = radius * Math.sin(phi) * Math.sin(theta);
    const oz = radius * Math.cos(phi);

    /**
     * 5. Weight = how "important" the artist is
     * (based on popularity)
     */
    const weight =
      typeof artist.popularity === "number" && !Number.isNaN(artist.popularity)
        ? artist.popularity
        : 50;

    /**
     * 6. Final node object
     */
    return {
      id: artist.id,
      name: artist.name,
      image: artist.images?.[0]?.url,
      genres: artist.genres ?? [],
      weight,

      // Final position = cluster center + offset
      x: cx + ox,
      y: cy + oy,
      z: cz + oz,

      cluster,
    };
  });
}

/**
 * Creates connections (edges) between artists.
 *
 * Each artist connects to its 2 closest neighbors.
 */
export function buildMockEdges(nodes: TasteMapNode[]): [string, string][] {
  if (nodes.length < 2) return [];

  const edges = new Set<string>(); // avoid duplicates

  for (const a of nodes) {
    /**
     * Find all OTHER nodes and measure distance
     */
    const nearest = nodes
      .filter((b) => b.id !== a.id)
      .map((b) => ({
        id: b.id,
        d: distSq(a, b), // distance
      }))
      .sort((u, v) => u.d - v.d); // closest first

    /**
     * Pick the 2 closest nodes
     */
    const k = Math.min(2, nearest.length);

    for (let i = 0; i < k; i++) {
      const bid = nearest[i]!.id;

      /**
       * Create a unique key so we don't duplicate edges
       *
       * Example:
       * "a|b" and "b|a" should be the same edge
       */
      const key = a.id < bid ? `${a.id}|${bid}` : `${bid}|${a.id}`;

      edges.add(key);
    }
  }

  /**
   * Convert "a|b" → ["a", "b"]
   */
  return [...edges].map((pair) => pair.split("|") as [string, string]);
}
