"use client";

import { OrbitControls } from "@react-three/drei";
import { Suspense, useMemo } from "react";
import type { TasteMapNode } from "@/lib/taste-map/types";
import { ArtistNode } from "./ArtistNode";
import { SpaceGrid } from "./SpaceGrid";
import { TasteMapEdges } from "./TasteMapEdges";

/** Match app vault (`globals.css` --vault-bg) */
const VAULT_BG = "#1e1e1e";

type Props = {
  nodes: TasteMapNode[];
  edges: [string, string][];
  selectedId: string | null;
  hoveredId: string | null;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
};

export function TasteMapScene({
  nodes,
  edges,
  selectedId,
  hoveredId,
  onSelect,
  onHover,
}: Props) {
  const center = useMemo(() => {
    if (nodes.length === 0) return [0, 0, 0] as [number, number, number];
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (const n of nodes) {
      sx += n.x;
      sy += n.y;
      sz += n.z;
    }
    const inv = 1 / nodes.length;
    return [sx * inv, sy * inv, sz * inv] as [number, number, number];
  }, [nodes]);

  return (
    <>
      <color attach="background" args={[VAULT_BG]} />
      <fog attach="fog" args={[VAULT_BG, 38, 118]} />

      <ambientLight intensity={0.22} />
      <hemisphereLight intensity={0.38} color="#5c5c5c" groundColor="#121212" />
      <directionalLight position={[18, 22, 14]} intensity={0.55} color="#e5e5e5" />
      <directionalLight position={[-14, 10, -16]} intensity={0.18} color="#d4d4d4" />

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        rotateSpeed={0.5}
        zoomSpeed={0.35}
        panSpeed={0.4}
        minDistance={8}
        maxDistance={100}
        target={center}
        enablePan
      />

      <SpaceGrid />

      <group position={[-center[0], -center[1], -center[2]]}>
        <TasteMapEdges nodes={nodes} pairs={edges} />
        <Suspense fallback={null}>
          {nodes.map((node) => (
            <ArtistNode
              key={node.id}
              node={node}
              selected={selectedId === node.id}
              hovered={hoveredId === node.id}
              onSelect={onSelect}
              onHover={onHover}
            />
          ))}
        </Suspense>
      </group>
    </>
  );
}
