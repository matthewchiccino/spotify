"use client";

import { Canvas } from "@react-three/fiber";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { buildMockEdges, buildTasteMapNodes } from "@/lib/taste-map/mockLayout";
import type { SpotifyArtist } from "@/types/spotify";
import { CLUSTER_HEX } from "./clusterColors";
import { TasteMapScene } from "./TasteMapScene";

function useTopArtists() {
  const [artists, setArtists] = useState<SpotifyArtist[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/top-artists?limit=50&time_range=medium_term", {
          credentials: "include",
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const msg =
            res.status === 401
              ? "Sign in required"
              : (body as { error?: string }).error ?? res.statusText;
          if (!cancelled) setError(msg);
          return;
        }
        const data = (await res.json()) as { items: SpotifyArtist[] };
        if (!cancelled) {
          setArtists(data.items ?? []);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Failed to load artists");
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return { artists, error };
}

export function TasteMapExplorer() {
  const { artists, error } = useTopArtists();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const nodes = useMemo(
    () => (artists && artists.length > 0 ? buildTasteMapNodes(artists) : []),
    [artists],
  );
  const edges = useMemo(() => buildMockEdges(nodes), [nodes]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedId) ?? null,
    [nodes, selectedId],
  );

  const onHover = useCallback((id: string | null) => {
    setHoveredId(id);
  }, []);

  /* ---- Error / loading states ---- */

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-[#1e1e1e] px-6 text-center">
        <p className="text-sm text-red-300/80">{error}</p>
        <a
          href="/api/auth/login"
          className="rounded-full bg-[#1ed760] px-6 py-2.5 text-sm font-semibold text-black transition hover:bg-[#1ed760]/90"
        >
          Log in with Spotify
        </a>
        <Link href="/" className="text-xs text-zinc-500 underline">
          Back home
        </Link>
      </div>
    );
  }

  if (!artists) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#1e1e1e]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-700 border-t-zinc-300" />
          <p className="text-sm text-zinc-500">Loading your taste map…</p>
        </div>
      </div>
    );
  }

  if (artists.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#1e1e1e] text-zinc-400">
        <p className="text-sm">No top artists yet. Listen more on Spotify, then try again.</p>
        <Link href="/" className="text-xs text-[#1ed760] underline">
          Back home
        </Link>
      </div>
    );
  }

  /* ---- Main 3D view ---- */

  return (
    <div className="fixed inset-0 bg-[#1e1e1e]">
      {/* ---- Top bar ---- */}
      <header className="pointer-events-none absolute left-0 right-0 top-0 z-10 flex items-start justify-between gap-3 px-5 py-4">
        <div className="pointer-events-auto rounded-xl border border-white/[0.06] bg-white/[0.03] px-4 py-3 backdrop-blur-lg">
          <h1 className="text-[13px] font-semibold tracking-tight text-white/90">
            Taste Map
          </h1>
          <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">
            Drag to orbit · scroll to zoom · click a node
          </p>
        </div>
        <nav className="pointer-events-auto flex items-center gap-2">
          <Link
            href="/"
            className="rounded-lg border border-white/[0.06] bg-white/[0.03] px-3.5 py-2 text-xs text-zinc-300 backdrop-blur-lg transition hover:bg-white/[0.07]"
          >
            Home
          </Link>
          <Link
            href="/top-artists"
            className="rounded-lg border border-white/[0.06] bg-white/[0.03] px-3.5 py-2 text-xs text-zinc-300 backdrop-blur-lg transition hover:bg-white/[0.07]"
          >
            Artists
          </Link>
          <Link
            href="/top-songs"
            className="rounded-lg border border-white/[0.06] bg-white/[0.03] px-3.5 py-2 text-xs text-zinc-300 backdrop-blur-lg transition hover:bg-white/[0.07]"
          >
            Songs
          </Link>
        </nav>
      </header>

      {/* ---- 3D canvas ---- */}
      <Canvas
        className="h-full w-full"
        shadows
        camera={{ position: [0, 6, 42], fov: 44, near: 0.1, far: 250 }}
        onPointerMissed={() => setSelectedId(null)}
        gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
      >
        <TasteMapScene
          nodes={nodes}
          edges={edges}
          selectedId={selectedId}
          hoveredId={hoveredId}
          onSelect={setSelectedId}
          onHover={onHover}
        />
      </Canvas>

      {/* ---- Artist detail card ---- */}
      {selectedNode && (
        <aside className="absolute bottom-5 right-5 z-10 w-72 rounded-2xl border border-white/[0.08] bg-black/60 p-5 shadow-2xl backdrop-blur-2xl">
          <div className="flex gap-3.5">
            {selectedNode.image ? (
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-zinc-800/80">
                <Image
                  src={selectedNode.image}
                  alt=""
                  width={56}
                  height={56}
                  className="h-full w-full object-cover"
                  unoptimized
                />
              </div>
            ) : (
              <div
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-lg font-bold"
                style={{
                  backgroundColor: CLUSTER_HEX[selectedNode.cluster % CLUSTER_HEX.length],
                  color: "#0f172a",
                }}
              >
                {selectedNode.name.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-sm font-semibold text-white">
                {selectedNode.name}
              </h2>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${selectedNode.weight}%`,
                      backgroundColor:
                        CLUSTER_HEX[selectedNode.cluster % CLUSTER_HEX.length],
                    }}
                  />
                </div>
                <span className="shrink-0 text-[10px] tabular-nums text-zinc-400">
                  {selectedNode.weight}
                </span>
              </div>
              <p className="mt-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-600">
                Cluster {selectedNode.cluster + 1}
              </p>
            </div>
          </div>
          {selectedNode.genres.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {selectedNode.genres.slice(0, 5).map((g) => (
                <span
                  key={g}
                  className="rounded-full border border-white/[0.06] bg-white/[0.04] px-2 py-0.5 text-[10px] text-zinc-400"
                >
                  {g}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-[10px] text-zinc-600">No genres listed</p>
          )}
          <button
            type="button"
            className="mt-4 w-full rounded-lg border border-white/[0.06] bg-white/[0.03] py-2 text-[11px] font-medium text-zinc-400 transition hover:bg-white/[0.07] hover:text-zinc-200"
            onClick={() => setSelectedId(null)}
          >
            Dismiss
          </button>
        </aside>
      )}

      {/* ---- Bottom legend ---- */}
      <div className="pointer-events-none absolute bottom-5 left-5 z-10 flex items-center gap-3 rounded-lg border border-white/[0.06] bg-white/[0.03] px-3 py-2 backdrop-blur-lg">
        {CLUSTER_HEX.map((c, i) => (
          <div key={c} className="flex items-center gap-1.5">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: c }}
            />
            <span className="text-[10px] text-zinc-500">
              {i + 1}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
