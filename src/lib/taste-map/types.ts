/**
 * Display node for the 3D taste map.
 * Coordinates are mock-generated today; swap `x/y/z` (and `cluster`) when you add real layout math.
 */
export type TasteMapNode = {
  id: string;
  name: string;
  image?: string;
  genres: string[];
  weight: number;
  x: number;
  y: number;
  z: number;
  cluster: number;
};

/** Reserved for future similarity-weighted links between artists */
export type TasteMapEdge = {
  fromId: string;
  toId: string;
  weight: number;
};
