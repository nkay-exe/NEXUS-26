"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Interactive diagram for the home page: a small campus network. Select a device to read what it
 * does, or trace a packet from your laptop to the lab server and watch each hop explain itself.
 * The content is a teaching illustration, not live data.
 */

type Kind = "host" | "switch" | "router" | "firewall" | "server";

type Device = {
  id: string;
  name: string;
  kind: Kind;
  x: number;
  y: number;
  address: string;
  layer: string;
  about: string;
};

const DEVICES: Device[] = [
  {
    id: "laptop",
    name: "Your laptop",
    kind: "host",
    x: 70,
    y: 240,
    address: "10.0.1.23/24",
    layer: "End host",
    about:
      "Sends traffic. It compares each destination with its own subnet to decide whether to deliver locally or hand the packet to its default gateway.",
  },
  {
    id: "peer",
    name: "Classmate’s PC",
    kind: "host",
    x: 70,
    y: 80,
    address: "10.0.1.42/24",
    layer: "End host",
    about: "On the same subnet as your laptop, so the two talk through the switch without involving the router.",
  },
  {
    id: "switch",
    name: "Access switch",
    kind: "switch",
    x: 200,
    y: 160,
    address: "No address in the data path",
    layer: "Layer 2, data link",
    about:
      "Forwards Ethernet frames by MAC address using a table it learns from traffic. It does not read IP addresses.",
  },
  {
    id: "router",
    name: "Gateway router",
    kind: "router",
    x: 330,
    y: 160,
    address: "10.0.1.1 / 172.16.40.1",
    layer: "Layer 3, network",
    about:
      "Joins the two subnets. It reads the destination IP address, looks up its routing table and lowers the packet’s TTL by one.",
  },
  {
    id: "firewall",
    name: "Firewall",
    kind: "firewall",
    x: 455,
    y: 160,
    address: "Inline, filtering",
    layer: "Layers 3 and 4",
    about:
      "Allows or drops traffic by rules on addresses, protocols and ports. Here it allows HTTPS (TCP 443) to the lab server.",
  },
  {
    id: "server",
    name: "Lab server",
    kind: "server",
    x: 575,
    y: 80,
    address: "172.16.40.10/24",
    layer: "End host",
    about:
      "Hosts the service you are reaching. It replies to 10.0.1.23 and the return trip follows the same logic in reverse.",
  },
  {
    id: "dns",
    name: "DNS server",
    kind: "server",
    x: 575,
    y: 240,
    address: "172.16.40.53/24",
    layer: "End host",
    about:
      "Turns names into addresses. Your laptop would have asked it for the lab server’s address before sending anything.",
  },
];

const LINKS: [string, string][] = [
  ["laptop", "switch"],
  ["peer", "switch"],
  ["switch", "router"],
  ["router", "firewall"],
  ["firewall", "server"],
  ["firewall", "dns"],
];

const PATH = ["laptop", "switch", "router", "firewall", "server"];

const HOP_NOTES: Record<string, string> = {
  laptop: "172.16.40.10 is outside 10.0.1.0/24, so the laptop sends the frame to its gateway, 10.0.1.1.",
  switch: "The switch looks up the gateway’s MAC address and forwards the frame out of that one port.",
  router: "The router reads the IP header, lowers TTL from 64 to 63 and routes toward 172.16.40.0/24.",
  firewall: "The firewall matches a rule: TCP 443 to 172.16.40.10 is allowed.",
  server: "The lab server receives the packet. Delivered in 4 hops.",
};

const byId = new Map(DEVICES.map((d) => [d.id, d]));

function Icon({ kind }: { kind: Kind }) {
  const s = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  } as const;
  switch (kind) {
    case "host":
      return (
        <g {...s}>
          <rect x={-9} y={-8} width={18} height={12} rx={1.5} />
          <path d="M-12 8h24" />
        </g>
      );
    case "switch":
      return (
        <g {...s}>
          <path d="M-9 -4h16m-4 -4 4 4-4 4" />
          <path d="M9 4H-7m4 -4-4 4 4 4" />
        </g>
      );
    case "router":
      return (
        <g {...s}>
          <circle r={10} />
          <path d="M-5 0h10M0 -5v10" />
        </g>
      );
    case "firewall":
      return (
        <g {...s}>
          <rect x={-10} y={-8} width={20} height={16} rx={1} />
          <path d="M-10 0h20M-3 -8v8M4 0v8" />
        </g>
      );
    case "server":
      return (
        <g {...s}>
          <rect x={-9} y={-10} width={18} height={8} rx={1.5} />
          <rect x={-9} y={2} width={18} height={8} rx={1.5} />
          <path d="M-5 -6h.01M-5 6h.01" strokeWidth={2.4} />
        </g>
      );
  }
}

export function Topology() {
  const [selected, setSelected] = useState<string>("router");
  const [hop, setHop] = useState(-1); // index into PATH; -1 = no trace yet
  const [running, setRunning] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
    },
    [],
  );

  function trace() {
    if (timer.current) clearInterval(timer.current);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setHop(PATH.length - 1);
      setRunning(false);
      return;
    }
    setHop(0);
    setRunning(true);
    let i = 0;
    timer.current = setInterval(() => {
      i += 1;
      setHop(i);
      if (i >= PATH.length - 1) {
        if (timer.current) clearInterval(timer.current);
        setRunning(false);
      }
    }, 900);
  }

  const visited = new Set(hop >= 0 ? PATH.slice(0, hop + 1) : []);
  const onPath = (a: string, b: string) => {
    const ia = PATH.indexOf(a);
    const ib = PATH.indexOf(b);
    return ia >= 0 && ib >= 0 && Math.abs(ia - ib) === 1 && Math.max(ia, ib) <= hop;
  };
  const packet = hop >= 0 ? byId.get(PATH[hop])! : null;
  const detail = byId.get(selected)!;

  return (
    <div className="panel overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <p className="flex items-center gap-2 text-sm text-muted">
          <span className="led animate-led text-ok" aria-hidden="true" />
          Campus network, illustrated
        </p>
        <button type="button" onClick={trace} disabled={running} className="btn btn-primary btn-sm">
          {running ? "Tracing…" : hop >= 0 ? "Trace again" : "Trace a packet"}
        </button>
      </div>

      {/* On narrow screens the diagram scrolls sideways rather than shrinking its labels below a readable size. */}
      <div className="overflow-x-auto">
        <svg
          viewBox="0 0 640 320"
          className="block h-auto w-full min-w-[520px]"
          role="group"
          aria-label="Network diagram. Select a device to learn what it does."
        >
          <defs>
            <radialGradient id="nx-packet-glow">
              <stop offset="0" stopColor="var(--accent)" stopOpacity="0.9" />
              <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <text x={135} y={305} textAnchor="middle" className="fill-muted font-mono text-[11px]">
            10.0.1.0/24
          </text>
          <text x={515} y={305} textAnchor="middle" className="fill-muted font-mono text-[11px]">
            172.16.40.0/24
          </text>
          {LINKS.map(([a, b]) => {
            const A = byId.get(a)!;
            const B = byId.get(b)!;
            const lit = onPath(a, b);
            return (
              <line
                key={`${a}-${b}`}
                x1={A.x}
                y1={A.y}
                x2={B.x}
                y2={B.y}
                stroke={lit ? "var(--accent)" : "var(--line-strong)"}
                strokeWidth={lit ? 2 : 1.5}
                strokeDasharray={lit ? undefined : "4 5"}
                className="transition-[stroke] duration-500"
              />
            );
          })}
          {DEVICES.map((d) => {
            const isSel = d.id === selected;
            const isHit = visited.has(d.id);
            return (
              <g
                key={d.id}
                transform={`translate(${d.x} ${d.y})`}
                role="button"
                tabIndex={0}
                aria-pressed={isSel}
                aria-label={`${d.name}, ${d.layer}`}
                onClick={() => setSelected(d.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelected(d.id);
                  }
                }}
                className="group cursor-pointer outline-none"
              >
                <rect
                  x={-24}
                  y={-24}
                  width={48}
                  height={48}
                  rx={12}
                  fill="var(--surface-2)"
                  stroke={isSel ? "var(--accent)" : isHit ? "var(--accent)" : "var(--line-strong)"}
                  strokeOpacity={isSel ? 1 : isHit ? 0.55 : 1}
                  strokeWidth={isSel ? 2 : 1.25}
                  className="transition-[stroke] group-hover:stroke-[var(--accent-strong)] group-focus-visible:stroke-[var(--accent-strong)] group-focus-visible:stroke-[3px]"
                />
                <g className={isSel || isHit ? "text-accent" : "text-foreground"}>
                  <Icon kind={d.kind} />
                </g>
                <text y={42} textAnchor="middle" className="fill-foreground text-[13px] font-medium">
                  {d.name}
                </text>
              </g>
            );
          })}
          {packet ? (
            <g
              style={{ transform: `translate(${packet.x}px, ${packet.y - 34}px)` }}
              className="pointer-events-none transition-transform duration-700 ease-in-out"
              aria-hidden="true"
            >
              <circle r={12} fill="url(#nx-packet-glow)" />
              <circle r={4.5} fill="var(--accent)" />
            </g>
          ) : null}
        </svg>
      </div>

      <div className="grid gap-px border-t border-line bg-line sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 bg-surface px-4 py-3.5" aria-live="polite">
          <p className="font-medium">{detail.name}</p>
          <p className="font-mono text-xs text-accent">{detail.address}</p>
          <p className="text-sm text-muted">
            <span className="text-foreground">{detail.layer}.</span> {detail.about}
          </p>
        </div>
        <div className="flex flex-col gap-1 bg-surface px-4 py-3.5">
          <p className="text-sm font-medium">Packet trace</p>
          {hop < 0 ? (
            <p className="text-sm text-muted">Send one packet from your laptop to the lab server, hop by hop.</p>
          ) : (
            <ol className="flex flex-col gap-1.5 text-sm" aria-live="polite">
              {PATH.slice(0, hop + 1).map((id, i) => (
                <li key={id} className="grid grid-cols-[1.25rem_1fr] gap-2">
                  <span className="font-mono text-accent">{i}</span>
                  <span className="text-muted">{HOP_NOTES[id]}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
