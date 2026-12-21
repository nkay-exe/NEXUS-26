import type { ReactNode } from "react";
import { ArpLabSim } from "./arp-lab";
import { BlockSizeSim } from "./block-size";
import { ClosetSim } from "./closet";
import { EncapsulationSim } from "./encapsulation";
import { LinkBuilderSim } from "./link-builder";
import { MacDecoderSim } from "./mac-decoder";
import { MaskAndSim } from "./mask-and";
import { PortCountersSim } from "./port-counters";
import { RouteLookupSim } from "./route-lookup";
import { TcpHandshakeSim } from "./tcp-handshake";
import { TracerouteSim } from "./traceroute";

/** In-lesson simulations, placed in lesson Markdown with a fenced block: ```sim followed by the name. */
export const SIMS: Record<string, (() => ReactNode) | undefined> = {
  "arp-lab": () => <ArpLabSim />,
  "block-size": () => <BlockSizeSim />,
  closet: () => <ClosetSim />,
  encapsulation: () => <EncapsulationSim />,
  "link-builder": () => <LinkBuilderSim />,
  "mac-decoder": () => <MacDecoderSim />,
  "mask-and": () => <MaskAndSim />,
  "port-counters": () => <PortCountersSim />,
  "route-lookup": () => <RouteLookupSim />,
  "tcp-handshake": () => <TcpHandshakeSim />,
  traceroute: () => <TracerouteSim />,
};
