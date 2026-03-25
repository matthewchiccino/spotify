import type { Metadata } from "next";
import { HomeVault } from "@/components/HomeVault";
import { hasSpotifySession } from "@/lib/spotify/session";

export const metadata: Metadata = {
  title: "Taste vault",
  description: "Spotify listening — top artists, top songs, and 3D taste map",
};

type SearchParams = { error?: string; signed_out?: string };

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const loggedIn = await hasSpotifySession();

  return (
    <HomeVault
      loggedIn={loggedIn}
      oauthError={sp.error}
      signedOut={sp.signed_out === "1" || sp.signed_out === "true"}
    />
  );
}
