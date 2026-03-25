"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { Billboard, Text, useTexture } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { TasteMapNode } from "@/lib/taste-map/types";
import { CLUSTER_HEX, CLUSTER_HEX_DIM } from "./clusterColors";

function nodeRadius(weight: number): number {
  const w = Math.max(0, Math.min(100, weight));
  return 0.18 + (w / 100) * 0.42;
}

type TexturedBallProps = {
  imageUrl: string;
  baseColor: string;
  selected: boolean;
};

function TexturedBallMaterial({ imageUrl, baseColor, selected }: TexturedBallProps) {
  const tex = useTexture(imageUrl);
  const map = useMemo(() => {
    const cloned = tex.clone();
    cloned.needsUpdate = true;
    cloned.colorSpace = THREE.SRGBColorSpace;
    return cloned;
  }, [tex]);

  useEffect(() => {
    return () => {
      map.dispose();
    };
  }, [map]);

  const tint = new THREE.Color(baseColor).multiplyScalar(1.15);
  return (
    <meshStandardMaterial
      map={map}
      color={tint}
      roughness={0.35}
      metalness={0.15}
      emissive={selected ? new THREE.Color(baseColor) : new THREE.Color("#000000")}
      emissiveIntensity={selected ? 0.55 : 0}
    />
  );
}

type Props = {
  node: TasteMapNode;
  selected: boolean;
  hovered: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
};

export function ArtistNode({ node, selected, hovered, onSelect, onHover }: Props) {
  const groupRef = useRef<THREE.Group>(null);
  const r = nodeRadius(node.weight);
  const colorHex = CLUSTER_HEX[node.cluster % CLUSTER_HEX.length]!;
  const glowHex = CLUSTER_HEX_DIM[node.cluster % CLUSTER_HEX_DIM.length]!;

  const scaleTarget = hovered ? 1.18 : selected ? 1.08 : 1;
  useFrame(() => {
    const g = groupRef.current;
    if (!g) return;
    g.scale.x += (scaleTarget - g.scale.x) * 0.12;
    g.scale.y = g.scale.x;
    g.scale.z = g.scale.x;
  });

  return (
    <group ref={groupRef} position={[node.x, node.y, node.z]}>
      {/* Outer glow ring — always visible, brighter on hover/select */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[r + 0.06, r + 0.14, 48]} />
        <meshBasicMaterial
          color={glowHex}
          transparent
          opacity={selected ? 0.55 : hovered ? 0.35 : 0.1}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>

      {/* Main sphere */}
      <mesh
        castShadow
        receiveShadow
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          onSelect(node.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = "pointer";
          onHover(node.id);
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          document.body.style.cursor = "auto";
          onHover(null);
        }}
      >
        <sphereGeometry args={[r, 36, 36]} />
        {node.image ? (
          <Suspense
            fallback={
              <meshStandardMaterial
                color={colorHex}
                roughness={0.4}
                metalness={0.2}
                emissive={selected ? colorHex : "#000"}
                emissiveIntensity={selected ? 0.5 : 0}
              />
            }
          >
            <TexturedBallMaterial
              imageUrl={node.image}
              baseColor={colorHex}
              selected={selected}
            />
          </Suspense>
        ) : (
          <meshStandardMaterial
            color={colorHex}
            roughness={0.4}
            metalness={0.22}
            emissive={selected ? colorHex : "#000"}
            emissiveIntensity={selected ? 0.55 : 0}
          />
        )}
      </mesh>

      {/* Label — appears on hover/select */}
      {(hovered || selected) && (
        <Billboard follow position={[0, r + 0.7, 0]}>
          <Text
            fontSize={0.38}
            color="#dcddde"
            anchorX="center"
            anchorY="bottom"
            outlineWidth={0.035}
            outlineColor="#0a0a0a"
            maxWidth={5.5}
            font={undefined}
          >
            {node.name}
          </Text>
          <Text
            fontSize={0.19}
            color="#8b8b8b"
            anchorX="center"
            anchorY="top"
            position={[0, -0.05, 0]}
            maxWidth={5}
          >
            {node.genres.slice(0, 2).join(" · ") || "no genres"}
          </Text>
        </Billboard>
      )}
    </group>
  );
}
