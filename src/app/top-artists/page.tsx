import type { Metadata } from "next";
import { TopArtistsDashboard } from "@/components/TopArtistsDashboard";
import { VaultShell } from "@/components/VaultShell";

export const metadata: Metadata = {
  title: "Top artists",
  description: "Your top artists on Spotify",
};

export default function TopArtistsPage() {
  return (
    <VaultShell pathLabel="/top-artists">
      <TopArtistsDashboard />
    </VaultShell>
  );
}

