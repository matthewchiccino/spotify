"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import type { SpotifyArtist, SpotifyUser } from "@/types/spotify";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ok"; user: SpotifyUser; artists: SpotifyArtist[] };

/**
 * Client-side: calls our Next.js API routes (cookies sent automatically; tokens stay httpOnly).
 */
export function TopArtistsDashboard() {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [meRes, topRes] = await Promise.all([
          fetch("/api/me", { credentials: "include" }),
          fetch("/api/top-artists?limit=20&time_range=medium_term", {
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
        const top = (await topRes.json()) as { items: SpotifyArtist[] };
        if (!cancelled) setState({ status: "ok", user, artists: top.items });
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
        <p className="font-medium text-[var(--vault-text)]">Could not load data</p>
        <p className="mt-1 text-[var(--vault-muted)]">{state.message}</p>
        <a
          href="/api/auth/login"
          className="mt-3 inline-block font-mono text-xs text-[var(--vault-accent)] underline underline-offset-2"
        >
          Try logging in again
        </a>
      </div>
    );
  }

  const { user, artists } = state;
  const displayName = user.display_name ?? "Listener";
  const avatar = user.images?.[0]?.url;

  return (
    <div className="space-y-8">
      <header className="border-b border-[var(--vault-border)] pb-4">
        <p className="font-mono text-xs text-[var(--vault-muted)]">/top-artists</p>
        <div className="mt-3 flex min-w-0 items-center gap-4">
          {avatar ? (
            // Profile avatars can come from various CDNs; avoid hard-coding every hostname in next.config.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatar}
              alt=""
              width={56}
              height={56}
              className="h-14 w-14 rounded-full border border-[var(--vault-border)] object-cover"
            />
          ) : (
            <div
              className="flex h-14 w-14 items-center justify-center rounded-full border border-[var(--vault-border)] bg-[var(--vault-surface)] text-lg font-semibold text-[var(--vault-muted)]"
              aria-hidden
            >
              {displayName.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div>
            <h1 className="text-lg font-medium tracking-tight text-[var(--vault-text)]">
              {displayName}
            </h1>
            <p className="font-mono text-xs text-[var(--vault-muted)]">Top artists · medium term</p>
          </div>
        </div>
      </header>

      <ul className="grid gap-3 sm:grid-cols-2">
        {artists.map((artist) => {
          const genres = artist.genres ?? [];
          const cover = artist.images?.[0]?.url;
          return (
            <li
              key={artist.id}
              className="overflow-hidden rounded-lg border border-[var(--vault-border)] bg-[var(--vault-surface)] transition hover:border-[var(--vault-accent)]/35"
            >
              <div className="relative aspect-square w-full bg-[var(--vault-bg)]">
                {cover ? (
                  <Image
                    src={cover}
                    alt=""
                    fill
                    className="object-cover"
                    sizes="(max-width: 640px) 100vw, 50vw"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center font-mono text-xs text-[var(--vault-faint)]">
                    —
                  </div>
                )}
              </div>
              <div className="space-y-1.5 p-3">
                <h2 className="font-medium text-[var(--vault-text)]">{artist.name}</h2>
                <p className="font-mono text-[11px] text-[var(--vault-muted)]">
                  Popularity{" "}
                  <span className="tabular-nums text-[var(--vault-text)]">{artist.popularity}</span>
                  <span className="text-[var(--vault-faint)]"> / 100</span>
                </p>
                {genres.length > 0 ? (
                  <p className="text-xs leading-snug text-[var(--vault-muted)]">{genres.join(" · ")}</p>
                ) : (
                  <p className="text-xs text-[var(--vault-faint)]">No genres listed</p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
