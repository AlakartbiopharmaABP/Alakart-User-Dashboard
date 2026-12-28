import { preload } from "react-dom";

export function preloadHeroImage(src: string | null | undefined): void {
  if (!src) return;
  preload(src, { as: "image", fetchPriority: "high" });
}
