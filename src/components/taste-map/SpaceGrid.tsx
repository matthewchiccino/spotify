"use client";

import { Grid } from "@react-three/drei";
import * as THREE from "three";

/**
 * Infinite floor grid (drei) + optional horizon ring — matches vault grays.
 *
 * Grid options you can evolve later:
 * - `infiniteGrid` + `fadeDistance`: horizon fade (current)
 * - `sectionSize` / `cellSize`: major vs minor lines
 * - Second rotated `<Grid>` (90° on X) for a “back wall” grid — more engineering-drawing
 * - `followCamera`: keeps grid centered under camera (can feel like CAD software)
 */
export function SpaceGrid() {
  return (
    <group position={[0, -14, 0]}>
      <Grid
        args={[280, 280]}
        cellSize={0.75}
        sectionSize={7.5}
        cellColor="#2e2e2e"
        sectionColor="#454545"
        cellThickness={0.85}
        sectionThickness={1.15}
        fadeDistance={92}
        fadeStrength={1.35}
        fadeFrom={1}
        infiniteGrid
        side={THREE.DoubleSide}
      />
    </group>
  );
}
