const LASTFM_BASE = "https://ws.audioscrobbler.com/2.0";

function getApiKey(): string {
  const key = process.env.LASTFM_API_KEY;
  if (!key) throw new Error("Missing env: LASTFM_API_KEY");
  return key;
}

export type LastFmTag = {
  name: string;
  count: number;
};

type LastFmTopTagsResponse = {
  toptags?: {
    tag?: { name: string; count: number; url?: string }[];
  };
};

/**
 * Fetch top tags for an artist from Last.fm.
 * Returns an empty array (never throws) when the artist isn't found or the API errors.
 */
export async function fetchArtistTags(artistName: string): Promise<LastFmTag[]> {
  const params = new URLSearchParams({
    method: "artist.getTopTags",
    artist: artistName,
    api_key: getApiKey(),
    format: "json",
  });

  let res: Response;
  try {
    res = await fetch(`${LASTFM_BASE}?${params.toString()}`, { cache: "no-store" });
  } catch {
    return [];
  }

  if (!res.ok) return [];

  let body: LastFmTopTagsResponse;
  try {
    body = (await res.json()) as LastFmTopTagsResponse;
  } catch {
    return [];
  }

  const raw = body?.toptags?.tag;
  if (!Array.isArray(raw)) return [];

  return raw
    .filter((t) => typeof t.name === "string" && typeof t.count === "number" && t.count > 0)
    .map((t) => ({ name: t.name, count: t.count }));
}
