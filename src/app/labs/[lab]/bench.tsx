"use client";

import { useRef } from "react";
import type { Frame } from "@/modules/netsim/engine";
import { CANVAS, type Device, type Topology } from "@/modules/netsim/topology";

/** A frame on its way across a cable: from one device to the other, `progress` from 0 to 1. */
export type Flight = {
  id: string;
  from: string;
  to: string;
  frame: Frame;
  progress: number;
};

/** Packet colours encode the protocol: amber for ARP, violet for echo requests, green for replies, red for errors. */
export function frameColour(f: Frame): string {
  if (f.arp) return "var(--signal)";
  if (f.ip?.dns) return "var(--cyan)";
  switch (f.ip?.icmp) {
    case "echo-request":
      return "var(--accent)";
    case "echo-reply":
      return "var(--ok)";
    default:
      return "var(--danger)";
  }
}

const KIND_LABEL = { pc: "PC", server: "Server", switch: "Switch", router: "Router" } as const;

function Glyph({ d }: { d: Device }) {
  if (d.kind === "server") {
    return (
      <g>
        <rect x={-17} y={-26} width={34} height={50} rx={4} className="nx-dev-body" />
        <path d="M-10 -15h20M-10 -7h20M-10 1h20" className="nx-dev-line" />
        <circle cx={7} cy={14} r={2.5} className="nx-dev-led" />
      </g>
    );
  }
  if (d.kind === "pc") {
    return (
      <g>
        <rect
          x={-24}
          y={-22}
          width={48}
          height={32}
          rx={5}
          className="nx-dev-body"
        />
        <rect
          x={-18}
          y={-16}
          width={36}
          height={20}
          rx={2}
          className="nx-dev-screen"
        />
        <path d="M-8 14h16M0 10v4" className="nx-dev-line" />
      </g>
    );
  }
  if (d.kind === "switch") {
    return (
      <g>
        <rect
          x={-46}
          y={-16}
          width={92}
          height={32}
          rx={7}
          className="nx-dev-body"
        />
        {d.ifaces.map((_, i) => (
          <rect
            key={i}
            x={-37 + i * 13}
            y={-4}
            width={9}
            height={8}
            rx={1.5}
            className="nx-dev-port"
          />
        ))}
      </g>
    );
  }
  return (
    <g>
      <circle r={26} className="nx-dev-body" />
      {/* Four arrows: a router moves packets between networks. */}
      <path
        d="M-14 -4h20l-5 -5M14 4h-20l5 5M-4 -14v20l-5 -5M4 14v-20l5 5"
        className="nx-dev-line"
        transform="rotate(45)"
      />
    </g>
  );
}

export function Bench({
  topology,
  selected,
  connectFrom,
  flights,
  onSelect,
  onMove,
  label,
}: {
  topology: Topology;
  selected: string | null;
  connectFrom: string | null;
  flights: Flight[];
  onSelect: (id: string | null) => void;
  onMove: (id: string, x: number, y: number) => void;
  label: string;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{
    id: string;
    dx: number;
    dy: number;
    moved: boolean;
    x0: number;
    y0: number;
  } | null>(null);
  const pos = new Map(topology.devices.map((d) => [d.id, d]));

  const toSvg = (e: React.PointerEvent) => {
    const m = svg.current!.getScreenCTM()!.inverse();
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    return { x: p.x, y: p.y };
  };

  const clamp = (v: number, max: number) => Math.min(max - 50, Math.max(50, v));

  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`}
      role="group"
      aria-label={label}
      className="nx-bench block h-auto w-full min-w-[720px] select-none"
      onPointerDown={(e) => {
        if (e.target === svg.current) onSelect(null);
      }}
    >
      <defs>
        <pattern
          id="nx-grid"
          width="24"
          height="24"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="1" cy="1" r="1" fill="rgb(255 255 255 / 0.07)" />
        </pattern>
        <filter id="nx-glow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>
      <rect
        width={CANVAS.width}
        height={CANVAS.height}
        fill="url(#nx-grid)"
        pointerEvents="none"
      />

      {topology.links.map((l) => {
        const a = pos.get(l.a.device);
        const b = pos.get(l.b.device);
        if (!a || !b) return null;
        // Port names sit a fixed distance from each end, so short cables stay readable.
        const len = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
        const ux = (b.x - a.x) / len;
        const uy = (b.y - a.y) / len;
        const reach = { pc: 50, server: 52, switch: 80, router: 66 } as const;
        const offA = Math.min(reach[a.kind] + Math.abs(ux) * 8, len / 2 - 4);
        const offB = Math.min(reach[b.kind] + Math.abs(ux) * 8, len / 2 - 4);
        const pa = { x: a.x + ux * offA, y: a.y + uy * offA };
        const pb = { x: b.x - ux * offB, y: b.y - uy * offB };
        return (
          <g key={l.id} aria-hidden="true">
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="nx-cable" />
            <text
              x={pa.x}
              y={pa.y - 10}
              className="nx-port-label"
              textAnchor="middle"
            >
              {l.a.iface}
            </text>
            <text
              x={pb.x}
              y={pb.y - 10}
              className="nx-port-label"
              textAnchor="middle"
            >
              {l.b.iface}
            </text>
          </g>
        );
      })}

      {topology.devices.map((d) => {
        const isSel = selected === d.id;
        const isFrom = connectFrom === d.id;
        const address =
          d.kind === "pc" || d.kind === "server"
            ? d.ifaces[0].ip && `${d.ifaces[0].ip}/${d.ifaces[0].prefix}`
            : null;
        return (
          <g
            key={d.id}
            transform={`translate(${d.x} ${d.y})`}
            className={`nx-dev ${isSel ? "is-selected" : ""} ${isFrom ? "is-from" : ""}`}
            tabIndex={0}
            role="button"
            aria-pressed={isSel}
            aria-label={`${KIND_LABEL[d.kind]} ${d.name}${address ? `, ${address}` : ""}`}
            style={{ touchAction: "none", cursor: "grab" }}
            onPointerDown={(e) => {
              e.stopPropagation();
              (e.currentTarget as Element).setPointerCapture(e.pointerId);
              const p = toSvg(e);
              drag.current = {
                id: d.id,
                dx: d.x - p.x,
                dy: d.y - p.y,
                moved: false,
                x0: p.x,
                y0: p.y,
              };
            }}
            onPointerMove={(e) => {
              const g = drag.current;
              if (!g || g.id !== d.id) return;
              const p = toSvg(e);
              if (!g.moved && Math.hypot(p.x - g.x0, p.y - g.y0) < 4) return;
              g.moved = true;
              onMove(
                d.id,
                clamp(p.x + g.dx, CANVAS.width),
                clamp(p.y + g.dy, CANVAS.height),
              );
            }}
            onPointerUp={() => {
              const g = drag.current;
              drag.current = null;
              if (g && !g.moved) onSelect(d.id);
            }}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 40 : 10;
              const moves: Record<string, [number, number]> = {
                ArrowLeft: [-step, 0],
                ArrowRight: [step, 0],
                ArrowUp: [0, -step],
                ArrowDown: [0, step],
              };
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(d.id);
              } else if (moves[e.key] && isSel) {
                e.preventDefault();
                onMove(
                  d.id,
                  clamp(d.x + moves[e.key][0], CANVAS.width),
                  clamp(d.y + moves[e.key][1], CANVAS.height),
                );
              }
            }}
          >
            <circle r={58} className="nx-dev-halo" />
            <g transform="scale(1.3)">
              <Glyph d={d} />
            </g>
            <text
              y={d.kind === "router" ? 58 : d.kind === "server" ? 54 : 48}
              textAnchor="middle"
              className="nx-dev-name"
            >
              {d.name}
            </text>
            {address ? (
              <text
                y={d.kind === "router" ? 76 : d.kind === "server" ? 72 : 66}
                textAnchor="middle"
                className="nx-dev-addr"
              >
                {address}
              </text>
            ) : null}
          </g>
        );
      })}

      {flights.map((f) => {
        const a = pos.get(f.from);
        const b = pos.get(f.to);
        if (!a || !b) return null;
        const x = a.x + (b.x - a.x) * f.progress;
        const y = a.y + (b.y - a.y) * f.progress;
        const c = frameColour(f.frame);
        return (
          <g
            key={f.id}
            transform={`translate(${x} ${y})`}
            aria-hidden="true"
            pointerEvents="none"
          >
            <circle r={14} fill={c} opacity={0.55} filter="url(#nx-glow)" />
            <circle r={8.5} fill={c} stroke="white" strokeWidth={1.5} />
          </g>
        );
      })}
    </svg>
  );
}
