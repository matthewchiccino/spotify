"use client";

import { Line } from "@react-three/drei";
import { useMemo } from "react";
import type { TasteMapNode } from "@/lib/taste-map/types";
import { CLUSTER_HEX_DIM } from "./clusterColors";

type Props = {
  nodes: TasteMapNode[];
  pairs: [string, string][];
};

export function TasteMapEdges({ nodes, pairs }: Props) {
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  return (
    <group>
      {pairs.map(([a, b]) => {
        const na = byId.get(a);
        const nb = byId.get(b);
        if (!na || !nb) return null;

        const sameCluster =
          na.clusterId && nb.clusterId
            ? na.clusterId === nb.clusterId
            : na.cluster === nb.cluster;
        const color = sameCluster
          ? CLUSTER_HEX_DIM[na.cluster % CLUSTER_HEX_DIM.length]!
          : "#404040";

        return (
          <Line
            key={`${a}|${b}`}
            points={[
              [na.x, na.y, na.z],
              [nb.x, nb.y, nb.z],
            ]}
            color={color}
            opacity={sameCluster ? 0.18 : 0.07}
            transparent
            lineWidth={sameCluster ? 1.0 : 0.5}
            toneMapped={false}
          />
        );
      })}
    </group>
  );
}
