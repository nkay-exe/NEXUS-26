import type { ReactNode } from "react";
import { BlockSizeSim } from "./block-size";
import { EncapsulationSim } from "./encapsulation";
import { MacDecoderSim } from "./mac-decoder";
import { MaskAndSim } from "./mask-and";

/** In-lesson simulations, placed in lesson Markdown with a fenced block: ```sim followed by the name. */
export const SIMS: Record<string, (() => ReactNode) | undefined> = {
  "block-size": () => <BlockSizeSim />,
  encapsulation: () => <EncapsulationSim />,
  "mac-decoder": () => <MacDecoderSim />,
  "mask-and": () => <MaskAndSim />,
};
