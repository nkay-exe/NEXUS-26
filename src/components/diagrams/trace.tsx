import type { ReactNode } from "react";
import { Device, iso, type Pt } from "./iso";

/**
 * The path from the hostel to the college portal in the ICMP lesson, drawn as a row of devices. A probe
 * is lit as far as it got; the device that answered (or the place an answer was lost) is marked. Shared
 * by the lesson's large diagram and the traceroute simulator.
 */

export type TraceHop = { name: string; ip: string; kind: "laptop" | "router" | "firewall" | "server" };

export const TRACE_PATH: TraceHop[] = [
  { name: "Your laptop", ip: "10.40.0.15", kind: "laptop" },
  { name: "Hostel router", ip: "10.40.0.1", kind: "router" },
  { name: "Provider", ip: "100.64.0.1", kind: "router" },
  { name: "Firewall", ip: "198.51.100.1", kind: "firewall" },
  { name: "Core router", ip: "10.1.1.1", kind: "router" },
  { name: "Datacentre", ip: "10.250.0.2", kind: "router" },
  { name: "Portal server", ip: "10.20.5.80", kind: "server" },
];

export const TRACE_VIEWBOX = "-302 14 568 250";

// Devices run across the screen: x grows while y shrinks, so the row reads left to right.
const STEP = 1.55;
const N = 7;
const Z = (i: number) => (i % 2 ? 1.1 : 0); // every other device sits nearer, so the row has depth
const at = (i: number): Pt => [1 + i * STEP + Z(i), 1 + (N - 1 - i) * STEP + Z(i)];
const TUNNEL = 4; // the link from device 4 (core router) to device 5 (datacentre router)
const port = (i: number): Pt => [1.6 + i * STEP + Z(i), 1.6 + (N - 1 - i) * STEP + Z(i)];

/**
 * `reached`: index of the device the probe got to. `outcome`: what came back from there.
 * "lost-at": index where the answer was dropped on its way back (the firewall), if any.
 */
export function TraceScene({
  reached,
  outcome,
  lostAt,
  silent = [],
  children,
}: {
  reached: number | null;
  outcome?: "time-exceeded" | "reply" | "frag-needed" | "silent";
  lostAt?: number | null;
  /** Devices that dropped a probe without answering: drawn faded, with "no reply". */
  silent?: number[];
  children?: ReactNode;
}) {
  const seg = (i: number, lit: boolean, tone = "var(--accent-strong)") => {
    const [x1, y1] = iso(port(i));
    const [x2, y2] = iso(port(i + 1));
    if (i === TUNNEL)
      return (
        <g key={i}>
          {/* The narrow tunnel: a pipe drawn thinner inside a wide sleeve, with its MTU written on it. */}
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--signal)" strokeOpacity={0.35} strokeWidth={12} strokeLinecap="round" />
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={lit ? tone : "var(--signal)"} strokeWidth={2} strokeLinecap="round" />
        </g>
      );
    return lit ? (
      <g key={i}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={tone} strokeOpacity={0.3} strokeWidth={8} strokeLinecap="round" />
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={tone} strokeWidth={2} strokeLinecap="round" />
      </g>
    ) : (
      <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--line-strong)" strokeWidth={1.5} strokeDasharray="3 4" />
    );
  };
  // The answer travels back from `reached` towards the laptop, offset below the probe line.
  const back = () => {
    if (reached === null || !outcome || outcome === "silent") return null;
    const stop = lostAt ?? 0;
    const [x1, y1] = iso(port(reached));
    const [x2, y2] = iso(port(stop));
    const tone = outcome === "reply" ? "var(--ok)" : outcome === "frag-needed" ? "var(--danger)" : "var(--signal)";
    return <line x1={x1} y1={y1 + 9} x2={x2} y2={y2 + 9} stroke={tone} strokeWidth={2} strokeDasharray="6 4" strokeLinecap="round" />;
  };
  const lost = () => {
    if (lostAt === null || lostAt === undefined) return null;
    const [x, y] = iso(port(lostAt));
    return (
      <g stroke="var(--danger)" strokeLinecap="round">
        <circle cx={x + 30} cy={y - 26} r={11} fill="var(--surface)" strokeWidth={2} />
        <line x1={x + 25} y1={y - 31} x2={x + 35} y2={y - 21} strokeWidth={2.5} />
        <line x1={x + 35} y1={y - 31} x2={x + 25} y2={y - 21} strokeWidth={2.5} />
      </g>
    );
  };
  const strip = [iso([0, 0.2 + (N - 1) * STEP + 0.6]), iso([0.2 + (N - 1) * STEP + 0.6, 0]), iso([2.9 + (N - 1) * STEP + 1.1, 2.7]), iso([2.7, 2.9 + (N - 1) * STEP + 1.1])];
  return (
    <g>
      <polygon
        points={strip.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ")}
        fill="color-mix(in oklab, var(--accent) 6%, transparent)"
        stroke="var(--line)"
        strokeWidth={0.8}
      />
      {children}
      {TRACE_PATH.slice(0, -1).map((_, i) => seg(i, reached !== null && i < reached))}
      {back()}
      {lost()}
      {TRACE_PATH.map((h, i) => (
        <g key={h.ip} opacity={silent.includes(i) ? 0.45 : 1}>
          <Device kind={h.kind} at={at(i)} name={h.name} detail={silent.includes(i) ? "no reply: * * *" : h.ip} label={i % 2 ? "below" : "above"} />
        </g>
      ))}
      {(() => {
        const [x1, y1] = iso(port(TUNNEL));
        const [x2, y2] = iso(port(TUNNEL + 1));
        return (
          <text x={(x1 + x2) / 2 + 34} y={(y1 + y2) / 2 - 30} textAnchor="middle" className="fill-signal font-mono text-[14px] font-semibold">
            MTU 1,400
          </text>
        );
      })()}
    </g>
  );
}

/** A short label in a rounded box, placed next to device `i`. */
export function TraceNote({ i, text, tone, dx = 0, dy = 0, width }: { i: number; text: string; tone: string; dx?: number; dy?: number; width: number }) {
  const [x, y] = iso(port(i));
  return (
    <g>
      <rect x={x + dx - width / 2} y={y + dy - 15} width={width} height={30} rx={8} fill="var(--surface)" stroke={tone} />
      <text x={x + dx} y={y + dy + 5} textAnchor="middle" fill={tone} className="font-mono text-[14px] font-semibold">
        {text}
      </text>
    </g>
  );
}
