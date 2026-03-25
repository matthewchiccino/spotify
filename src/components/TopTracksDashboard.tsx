"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import type { SpotifyTrack, SpotifyUser } from "@/types/spotify";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ok"; user: SpotifyUser; tracks: SpotifyTrack[] };

export function TopTracksDashboard() {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [meRes, topRes] = await Promise.all([
          fetch("/api/me", { credentials: "include" }),
          fetch("/api/top-tracks?limit=20&time_range=medium_term", {
            credentials: "include",
          }),
        ]);

        if (!meRes.ok) {
          const body = await meRes.json().catch(() => ({}));
          const msg =
            meRes.status === 401
              ? "Not signed in or session expired. Please log in again."
              : (body as { error?: string }).error ?? meRes.statusText;
          if (!cancelled) setState({ status: "error", message: msg });
          return;
        }
        if (!topRes.ok) {
          const body = await topRes.json().catch(() => ({}));
          const msg = (body as { error?: string }).error ?? topRes.statusText;
          if (!cancelled) setState({ status: "error", message: msg });
          return;
        }

        const user = (await meRes.json()) as SpotifyUser;
        const top = (await topRes.json()) as { items: SpotifyTrack[] };
        if (!cancelled) setState({ status: "ok", user, tracks: top.items });
      } catch (e) {
        if (!cancelled) {
          setState({
            status: "error",
            message: e instanceof Error ? e.message : "Something went wrong",
          });
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.status === "loading") {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <p className="font-mono text-sm text-[var(--vault-muted)]">Loading…</p>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div
        className="rounded-lg border border-[var(--vault-border)] bg-[var(--vault-surface)] px-4 py-3 text-sm text-[var(--vault-danger)]"
        role="alert"
      >
        {state.message}
        <a
          href="/api/auth/login"
          className="mt-2 block font-mono text-xs text-[var(--vault-accent)] underline"
        >
          Log in again
        </a>
      </div>
    );
  }

  const { user, tracks } = state;
  const displayName = user.display_name ?? "Listener";

  return (
    <div className="space-y-8">
      <header className="border-b border-[var(--vault-border)] pb-4">
        <p className="font-mono text-xs text-[var(--vault-muted)]">/top-songs</p>
        <h1 className="mt-1 text-lg font-medium tracking-tight text-[var(--vault-text)]">
          {displayName}
        </h1>
        <p className="mt-0.5 font-mono text-xs text-[var(--vault-muted)]">
          Top tracks · medium term
        </p>
      </header>

      <ol className="space-y-0 divide-y divide-[var(--vault-border)] rounded-lg border border-[var(--vault-border)] bg-[var(--vault-surface)]">
        {tracks.map((track, i) => {
          const cover = track.album.images?.[0]?.url;
          const artists = track.artists.map((a) => a.name).join(", ");
          return (
            <li
              key={track.id}
              className="flex gap-4 px-4 py-3 transition-colors hover:bg-[var(--vault-hover)]"
            >
              <span className="w-6 shrink-0 pt-0.5 font-mono text-xs text-[var(--vault-muted)]">
                {i + 1}
              </span>
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded border border-[var(--vault-border)] bg-[var(--vault-bg)]">
                {cover ? (
                  <Image
                    src={cover}
                    alt=""
                    width={48}
                    height={48}
                    className="h-full w-full object-cover"
                    unoptimized
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-[10px] text-[var(--vault-muted)]">
                    —
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-[var(--vault-text)]">{track.name}</p>
                <p className="truncate text-sm text-[var(--vault-muted)]">{artists}</p>
                <p className="truncate font-mono text-xs text-[var(--vault-faint)]">
                  {track.album.name}
                </p>
              </div>
              <span className="shrink-0 font-mono text-xs text-[var(--vault-muted)] tabular-nums">
                {track.popularity}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
