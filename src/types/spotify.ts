/** Spotify Web API shapes we use in this app (subset of full responses). */

export type SpotifyImage = {
  url: string;
  height: number | null;
  width: number | null;
};

export type SpotifyUser = {
  id: string;
  display_name: string | null;
  email?: string;
  images?: SpotifyImage[];
};

/** Artist payloads from Spotify (top artists or full GET). Fields are often optional on /me/top/artists. */
export type SpotifyArtist = {
  id: string;
  name: string;
  href?: string;
  external_urls?: { spotify?: string };
  images?: SpotifyImage[];
  genres?: string[];
  popularity?: number;
};

/** Full artist object from GET /v1/artists/{id}. */
export type SpotifyArtistFull = {
  id: string;
  name: string;
  href?: string;
  external_urls?: { spotify?: string };
  images?: SpotifyImage[];
  genres?: string[];
  popularity?: number;
  followers?: { total?: number };
};

export type SpotifyTopArtistsResponse = {
  items: SpotifyArtist[];
};

export type SpotifyTrack = {
  id: string;
  name: string;
  popularity: number;
  artists: { name: string }[];
  album: {
    name: string;
    images?: SpotifyImage[];
  };
};

export type SpotifyTopTracksResponse = {
  items: SpotifyTrack[];
};
