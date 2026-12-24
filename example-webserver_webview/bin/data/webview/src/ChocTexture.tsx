import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";

declare global {
  interface Window {
    ofxChoc?: {
      bindTexture(name: string, image: HTMLImageElement): () => void;
    };
  }
}

export function ChocTexture({ name, style }: { name: string; style?: CSSProperties }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (image.current) return window.ofxChoc?.bindTexture(name, image.current);
  }, [name]);

  return (
    <img ref={image} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", ...style }} />
  );
}
