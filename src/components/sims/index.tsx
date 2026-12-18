import type { ReactNode } from "react";
import { EncapsulationSim } from "./encapsulation";
import { MacDecoderSim } from "./mac-decoder";

/** In-lesson simulations, placed in lesson Markdown with a fenced block: ```sim followed by the name. */
export const SIMS: Record<string, (() => ReactNode) | undefined> = {
  encapsulation: () => <EncapsulationSim />,
  "mac-decoder": () => <MacDecoderSim />,
};
