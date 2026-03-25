import type { Metadata } from "next";
import { TopTracksDashboard } from "@/components/TopTracksDashboard";
import { VaultShell } from "@/components/VaultShell";

export const metadata: Metadata = {
  title: "Top songs",
  description: "Your top tracks on Spotify",
};

export default function TopSongsPage() {
  return (
    <VaultShell pathLabel="/top-songs">
      <TopTracksDashboard />
    </VaultShell>
  );
}
