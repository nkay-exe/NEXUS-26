"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";

/** Soft violet orb shown while three.js loads, and in place of the 3D scene if WebGL is unavailable. */
function Glow() {
  return (
    <div aria-hidden="true" className="absolute inset-0 grid place-items-center">
      <div className="aspect-square w-[62%] rounded-full bg-[radial-gradient(circle_at_35%_30%,#e2b8ff_0%,#8d63ff_28%,#3b4fd8_58%,transparent_72%)] opacity-70 blur-2xl" />
    </div>
  );
}

const SculptureCanvas = dynamic(() => import("./sculpture-canvas"), { ssr: false, loading: () => <Glow /> });

/** Decorative 3D sculpture for the home hero. Hidden from assistive technology. */
export function Sculpture() {
  const [failed, setFailed] = useState(false);
  const onFail = useCallback(() => setFailed(true), []);
  return (
    <div className="relative aspect-square w-full" aria-hidden="true">
      {/* Light pooled behind the object, as in a studio shot. */}
      <div className="absolute inset-[12%] rounded-full bg-[radial-gradient(circle,rgb(140_90_255/0.45),transparent_65%)] blur-3xl" />
      {failed ? <Glow /> : <SculptureCanvas onFail={onFail} />}
    </div>
  );
}
