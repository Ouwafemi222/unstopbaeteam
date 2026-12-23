"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/** Renders overlays on document.body so a blurred or scrolling parent cannot clip them. */
export function OverlayPortal({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  if (!ready) return null;
  return createPortal(children, document.body);
}
