"use client";

import { useId, useState } from "react";
import { LINK_VIEWBOX, LinkScene, type LinkFault, type LinkState } from "@/components/diagrams/physical";

/**
 * "Build the library uplink": choose a cable, a port or transceiver for each end and a length, and see
 * whether the link comes up and why. Reaches and media follow IEEE 802.3 (1000BASE-T, 10GBASE-T,
 * 10GBASE-SR, 10GBASE-LR) and the TIA-568 100-metre channel for twisted pair.
 */

export type Medium = "cat5e" | "cat6" | "cat6a" | "om3" | "om4" | "os2";
export type Port = "1000BASE-T" | "10GBASE-T" | "10GBASE-SR" | "10GBASE-LR";

export const MEDIA: Record<Medium, { label: string; kind: "copper" | "multimode" | "singlemode" }> = {
  cat5e: { label: "Cat5e twisted pair", kind: "copper" },
  cat6: { label: "Cat6 unshielded twisted pair", kind: "copper" },
  cat6a: { label: "Cat6a twisted pair", kind: "copper" },
  om3: { label: "OM3 multimode fibre", kind: "multimode" },
  om4: { label: "OM4 multimode fibre", kind: "multimode" },
  os2: { label: "OS2 single-mode fibre", kind: "singlemode" },
};

export const PORTS: Record<Port, { label: string; copper: boolean }> = {
  "1000BASE-T": { label: "1000BASE-T, RJ45, 1 Gb/s", copper: true },
  "10GBASE-T": { label: "10GBASE-T, RJ45, 10 Gb/s", copper: true },
  "10GBASE-SR": { label: "10GBASE-SR, multimode", copper: false },
  "10GBASE-LR": { label: "10GBASE-LR, single-mode", copper: false },
};

export type LinkResult = { state: LinkState; fault?: LinkFault; headline: string; why: string };

const fmt = (m: number) => `${m.toLocaleString("en-GB")} m`;

export function checkLink({
  medium,
  a,
  b,
  metres,
  crossed,
}: {
  medium: Medium;
  a: Port;
  b: Port;
  metres: number;
  crossed: boolean;
}): LinkResult {
  const m = MEDIA[medium];
  const copperCable = m.kind === "copper";
  for (const p of [a, b]) {
    if (PORTS[p].copper !== copperCable)
      return {
        state: "down",
        fault: "plug",
        headline: "It doesn't even plug in",
        why: copperCable
          ? `${p} is a fibre transceiver with an LC socket. A twisted-pair cable ends in an RJ45 plug, so it can't go in.`
          : `${p} is an RJ45 copper port. Fibre ends in LC connectors and carries light, so you'd need a fibre transceiver instead.`,
      };
  }
  if (copperCable && metres > 100)
    return {
      state: "down",
      fault: "length",
        headline: "Too long for twisted pair",
      why: `Twisted-pair Ethernet is specified for a channel of up to 100 m (90 m of fixed cable plus 10 m of patch cords). At ${fmt(metres)} the signal is too weak and too distorted, so expect no link or a flood of errors. Use fibre between buildings.`,
    };
  if (a !== b) {
    if (copperCable)
      return {
        state: "warn",
        fault: "speed",
        headline: "Link up at 1 Gb/s, not 10",
        why: "Twisted-pair ports negotiate the fastest speed both ends support. Most 10GBASE-T ports also do 1000BASE-T, so the link comes up, but only at 1 Gb/s.",
      };
    return {
      state: "down",
      fault: "mismatch",
        headline: "No link: the two ends don't match",
      why: "10GBASE-SR sends 850 nm light for multimode fibre and 10GBASE-LR sends 1310 nm light for single-mode. Each end only understands its own kind, so both ends must use the same type.",
    };
  }
  if (copperCable) {
    if (a === "10GBASE-T" && medium === "cat5e")
      return {
        state: "warn",
        fault: "speed",
        headline: "Not specified for 10 Gb/s",
        why: "10GBASE-T isn't specified on Cat5e. A short run might work, but it may fall back to a slower speed or show errors. Use Cat6a for 10 Gb/s.",
      };
    if (a === "10GBASE-T" && medium === "cat6" && metres > 55)
      return {
        state: "warn",
        fault: "speed",
        headline: "Beyond 55 m on unshielded Cat6",
        why: `Unshielded Cat6 carries 10GBASE-T only up to about 55 m, because of crosstalk between neighbouring cables. At ${fmt(metres)}, expect errors or a fall back to a slower speed. Cat6a reaches the full 100 m.`,
      };
    return {
      state: "up",
      headline: `Link up at ${a === "10GBASE-T" ? "10" : "1"} Gb/s`,
      why: `${MEDIA[medium].label} carries ${a} for ${fmt(metres)}, inside its reach. Modern ports swap the transmit and receive pairs automatically (auto MDI-X), so a straight-through cable is fine.`,
    };
  }
  const needs = a === "10GBASE-SR" ? "multimode" : "singlemode";
  if (m.kind !== needs)
    return {
      state: "down",
      fault: "fibre",
        headline: "No link: wrong kind of fibre",
      why:
        a === "10GBASE-SR"
          ? "10GBASE-SR needs multimode fibre (50 µm core). Single-mode fibre has a core about 9 µm wide, so almost none of the transceiver's light gets in."
          : "10GBASE-LR is made for single-mode fibre. On multimode fibre the standard doesn't specify it, and many modes of light spreading in the wide core smear the signal.",
    };
  if (crossed)
    return {
      state: "down",
      fault: "polarity",
        headline: "No light received",
      why: "Each end's transmitter is connected to the other end's transmitter, so neither receiver sees any light. Swap the two fibres of the duplex pair at one end (fix the polarity).",
    };
  const reach = medium === "om3" ? 300 : medium === "om4" ? 400 : 10000;
  if (metres > reach)
    return {
      state: "down",
      fault: "length",
        headline: "Too long for this fibre and transceiver",
      why: `${a} on ${MEDIA[medium].label} reaches ${fmt(reach)}. At ${fmt(metres)} the light pulses spread out and fade too much to read reliably.`,
    };
  return {
    state: "up",
    headline: "Link up at 10 Gb/s",
    why: `${a} on ${MEDIA[medium].label} reaches ${fmt(reach)}, and this run is ${fmt(metres)}. Light from each transmitter arrives at the other end's receiver.`,
  };
}

const PRESETS: { label: string; medium: Medium; a: Port; b: Port; metres: number; crossed: boolean }[] = [
  { label: "Why not copper?", medium: "cat6a", a: "10GBASE-T", b: "10GBASE-T", metres: 238, crossed: false },
  { label: "Spare optics", medium: "os2", a: "10GBASE-SR", b: "10GBASE-SR", metres: 238, crossed: false },
  { label: "Right optics", medium: "os2", a: "10GBASE-LR", b: "10GBASE-LR", metres: 238, crossed: true },
  { label: "Fixed", medium: "os2", a: "10GBASE-LR", b: "10GBASE-LR", metres: 238, crossed: false },
];

export function LinkBuilderSim() {
  const id = useId();
  const [medium, setMedium] = useState<Medium>("cat6a");
  const [a, setA] = useState<Port>("10GBASE-T");
  const [b, setB] = useState<Port>("10GBASE-T");
  const [metres, setMetres] = useState(238);
  const [crossed, setCrossed] = useState(false);
  const r = checkLink({ medium, a, b, metres, crossed });
  const fibre = MEDIA[medium].kind !== "copper";
  const select = "h-11 rounded-lg border border-line bg-black/30 px-3 text-sm";

  return (
    <figure className="panel my-1 flex flex-col overflow-hidden" aria-label="Simulation: build the library uplink">
      <figcaption className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-sm text-muted">
        <span className="led animate-led text-ok" aria-hidden="true" />
        Simulator: build the library uplink
      </figcaption>

      <div className="flex flex-col gap-5 px-4 py-5">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">Replay Efua&rsquo;s afternoon</span>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => {
              const on = p.medium === medium && p.a === a && p.b === b && p.metres === metres && p.crossed === crossed;
              return (
                <button
                  key={p.label}
                  type="button"
                  aria-pressed={on}
                  className={`btn btn-ghost btn-sm ${on ? "border-accent/60 text-accent-strong" : ""}`}
                  onClick={() => {
                    setMedium(p.medium);
                    setA(p.a);
                    setB(p.b);
                    setMetres(p.metres);
                    setCrossed(p.crossed);
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-medium`} className="text-sm font-medium">
              Cable in the duct
            </label>
            <select id={`${id}-medium`} className={select} value={medium} onChange={(e) => setMedium(e.target.value as Medium)}>
              {(Object.keys(MEDIA) as Medium[]).map((k) => (
                <option key={k} value={k}>
                  {MEDIA[k].label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-len`} className="text-sm font-medium">
              Length of the run: {fmt(metres)}
            </label>
            <input
              id={`${id}-len`}
              type="range"
              min={10}
              max={600}
              step={1}
              value={metres}
              onChange={(e) => setMetres(Number(e.target.value))}
              className="h-11 accent-[var(--accent)]"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-a`} className="text-sm font-medium">
              Library switch port
            </label>
            <select id={`${id}-a`} className={select} value={a} onChange={(e) => setA(e.target.value as Port)}>
              {(Object.keys(PORTS) as Port[]).map((k) => (
                <option key={k} value={k}>
                  {PORTS[k].label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-b`} className="text-sm font-medium">
              Core switch port
            </label>
            <select id={`${id}-b`} className={select} value={b} onChange={(e) => setB(e.target.value as Port)}>
              {(Object.keys(PORTS) as Port[]).map((k) => (
                <option key={k} value={k}>
                  {PORTS[k].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={fibre && crossed}
          disabled={!fibre}
          className={`btn btn-ghost btn-sm h-auto self-start py-2 text-left whitespace-normal disabled:opacity-50 ${fibre && crossed ? "border-signal/60 text-signal" : ""}`}
          onClick={() => setCrossed(!crossed)}
        >
          <span className={`inline-block size-2.5 shrink-0 rounded-full ${fibre && crossed ? "bg-signal" : "bg-line-strong"}`} aria-hidden="true" />
          {fibre
            ? `Fibre pair crossed at one end (transmit to transmit): ${crossed ? "yes" : "no"}`
            : "Fibre pair crossed: only applies to fibre"}
        </button>

        <svg viewBox={LINK_VIEWBOX} aria-hidden="true" className="mx-auto hidden w-full max-w-lg sm:block">
          <LinkScene
            state={r.state}
            fault={r.fault}
            medium={MEDIA[medium].label}
            length={`${fmt(metres)} duct`}
            portA={a}
            portB={b}
          />
        </svg>

        <div
          role="status"
          aria-atomic="true"
          className={`border-l-2 pl-3 ${r.state === "up" ? "border-ok" : r.state === "warn" ? "border-signal" : "border-danger"}`}
        >
          <p className={`m-0 font-semibold ${r.state === "up" ? "text-ok" : r.state === "warn" ? "text-signal" : "text-danger"}`}>
            {r.headline}
          </p>
          <p className="m-0 mt-1">{r.why}</p>
        </div>
      </div>
    </figure>
  );
}
