"use client";

import { useState } from "react";

/**
 * "Pack the packet": the learner wraps 1,000 bytes of HTTP data in the right headers, in the right
 * order, then watches the receiver unwrap it. Sizes follow RFC 9293 (TCP, 20-byte minimum header),
 * RFC 791 (IPv4, 20-byte minimum header) and IEEE 802.3 (14-byte header + 4-byte FCS).
 */

type Layer = { id: "tcp" | "ip" | "eth"; name: string; unit: string; adds: number; reads: string; colour: string };

const LAYERS: Layer[] = [
  { id: "tcp", name: "TCP header", unit: "segment", adds: 20, reads: "ports 51514 → 443", colour: "border-ok/60 bg-ok/10 text-ok" },
  { id: "ip", name: "IPv4 header", unit: "packet", adds: 20, reads: "10.0.1.23 → 172.16.40.10", colour: "border-signal/60 bg-signal/10 text-signal" },
  { id: "eth", name: "Ethernet header + FCS", unit: "frame", adds: 18, reads: "MAC → gateway MAC", colour: "border-accent/60 bg-accent/10 text-accent" },
];

const HINTS: Record<Layer["id"], string> = {
  tcp: "",
  ip: "Not yet! IP needs something to carry first. Which layer sits just above IP and adds port numbers?",
  eth: "Ethernet is the outermost wrapper, the last one on. What still has to go inside it?",
};

const BUTTON_ORDER: Layer["id"][] = ["eth", "tcp", "ip"]; // shuffled so the answer is not the button order

export function EncapsulationSim() {
  const [packed, setPacked] = useState<Layer[]>([]);
  const [message, setMessage] = useState("Your browser has 1,000 bytes of HTTP request to send. Wrap it, one layer at a time.");
  const [unpacked, setUnpacked] = useState(0); // receiver: how many layers removed

  const done = packed.length === LAYERS.length;
  const size = 1000 + packed.reduce((n, l) => n + l.adds, 0);

  function add(id: Layer["id"]) {
    const next = LAYERS[packed.length];
    if (!next) return;
    if (id !== next.id) {
      setMessage(packed.some((l) => l.id === id) ? "That one is already on." : HINTS[id] || "Try another layer first.");
      return;
    }
    const now = [...packed, next];
    setPacked(now);
    setMessage(
      now.length === LAYERS.length
        ? "Packed! 1,000 bytes became a 1,058-byte frame. Now press Send and watch the server unwrap it."
        : `Nice. It is now a ${next.unit} of ${(1000 + now.reduce((n, l) => n + l.adds, 0)).toLocaleString("en-GB")} bytes. What wraps it next?`,
    );
  }

  function reset() {
    setPacked([]);
    setUnpacked(0);
    setMessage("Your browser has 1,000 bytes of HTTP request to send. Wrap it, one layer at a time.");
  }

  const visible = done ? packed.slice(0, packed.length - unpacked) : packed;
  const receiving = done && unpacked > 0;

  return (
    <figure className="panel my-1 flex flex-col overflow-hidden" aria-label="Simulation: pack the packet">
      <figcaption className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5 text-sm">
        <span className="flex items-center gap-2 text-muted">
          <span className="led animate-led text-ok" aria-hidden="true" />
          Simulator: pack the packet
        </span>
        <span className="flex items-center gap-3">
          <span className="font-mono text-xs text-muted">
            {done ? (unpacked === LAYERS.length ? "Delivered" : "Ready to send") : `Layer ${packed.length} of ${LAYERS.length}`}
          </span>
          <button type="button" onClick={reset} className="btn btn-ghost btn-sm">
            Start over
          </button>
        </span>
      </figcaption>

      <div className="flex flex-col items-center gap-4 px-4 py-6">
        <p className="font-mono text-xs text-muted">{receiving ? "On the server" : "On your laptop"}</p>
        {/* Nested boxes: outermost layer first. */}
        <Nest layers={[...visible].reverse()} />
        <p className="font-mono text-sm text-accent-strong" aria-live="polite">
          {(receiving ? 1000 + visible.reduce((n, l) => n + l.adds, 0) : size).toLocaleString("en-GB")} bytes
          {visible.length ? `, a ${visible[visible.length - 1].unit}` : ", just data"}
        </p>
      </div>

      <div className="flex flex-col gap-3 border-t border-line px-4 py-3">
        <p className="text-sm text-foreground" aria-live="polite">
          {message}
        </p>
        {!done ? (
          <div className="flex flex-wrap gap-2">
            {BUTTON_ORDER.map((id) => {
              const l = LAYERS.find((x) => x.id === id)!;
              return (
                <button key={id} type="button" className="btn btn-ghost btn-sm" onClick={() => add(id)} disabled={packed.includes(l)}>
                  + {l.name}
                </button>
              );
            })}
          </div>
        ) : unpacked < LAYERS.length ? (
          <button
            type="button"
            className="btn btn-primary btn-sm w-fit"
            onClick={() => {
              const removing = packed[packed.length - 1 - unpacked];
              const left = unpacked + 1;
              setUnpacked(left);
              setMessage(
                left === LAYERS.length
                  ? "The server's TCP removed the last header and handed exactly 1,000 bytes to the web server. Delivered!"
                  : `The server read the ${removing.name} (${removing.reads}), checked it was for itself, and took it off.`,
              );
            }}
          >
            {unpacked === 0 ? "Send it" : "Unwrap the next layer"}
          </button>
        ) : (
          <button type="button" className="btn btn-ghost btn-sm w-fit" onClick={reset}>
            Play again
          </button>
        )}
      </div>
    </figure>
  );
}

function Nest({ layers }: { layers: Layer[] }) {
  if (layers.length === 0) {
    return (
      <div className="rounded-md border border-line-strong bg-surface-2 px-4 py-3 font-mono text-sm text-foreground">
        HTTP data, 1,000 B
      </div>
    );
  }
  const [outer, ...rest] = layers;
  return (
    <div className={`flex flex-col items-center gap-2 rounded-lg border-2 px-3 pb-3 pt-1.5 transition-[color,background-color,border-color] ${outer.colour}`}>
      <span className="font-mono text-xs">
        {outer.name}, +{outer.adds} B
      </span>
      <Nest layers={rest} />
    </div>
  );
}
