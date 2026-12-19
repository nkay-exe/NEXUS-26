"use client";

import { useState } from "react";
import { TRACE_PATH, TRACE_VIEWBOX, TraceScene } from "@/components/diagrams/trace";

/**
 * "Traceroute, one probe at a time": send probes with TTL 1, 2, 3… along the hostel-to-portal path
 * and see who answers (RFC 792, RFC 1812). Two switches recreate the lesson's fault: big probes with
 * don't-fragment set, and a campus firewall that drops ICMP "destination unreachable" messages, which
 * turns path MTU discovery (RFC 1191) into a black hole.
 */

const MS = [0, 2, 0, 9, 11, 13, 14]; // round-trip times for each device, made up but realistic
const SILENT = 2; // the provider's router doesn't send time exceeded
const FIREWALL = 3;
const CORE = 4;
const SERVER = TRACE_PATH.length - 1;
const NARROW_MTU = 1400; // the tunnel from the core router to the datacentre router
export const MAX_TTL = 8;

export type Probe = {
  ttl: number;
  reached: number;
  outcome: "time-exceeded" | "reply" | "frag-needed" | "silent";
  lostAt: number | null;
  line: string;
  why: string;
};

export function traceProbe(ttl: number, { big, blocks }: { big: boolean; blocks: boolean }): Probe {
  const reached = Math.min(ttl, SERVER);
  const h = TRACE_PATH[reached];
  const pad = String(ttl).padStart(2, " ");
  const tunnel = NARROW_MTU.toLocaleString("en-GB");
  // A big don't-fragment probe that still has TTL left at the core router has to enter the tunnel, and can't.
  // (A router checks TTL before it tries to forward, so a probe that expires at the core gets "time exceeded".)
  if (big && ttl > CORE) {
    const core = TRACE_PATH[CORE];
    if (blocks)
      return { ttl, reached: CORE, outcome: "frag-needed", lostAt: FIREWALL, line: `${pad}  * * *`, why: `The probe is too big for the core router's ${tunnel}-byte tunnel and can't be fragmented. The core router sends "fragmentation needed" (type 3, code 4), but the campus firewall drops it. Your laptop hears nothing at all: a black hole.` };
    return { ttl, reached: CORE, outcome: "frag-needed", lostAt: null, line: `${pad}  ${core.ip}  !F-${NARROW_MTU}`, why: `The core router can't send a 1,500-byte packet with don't-fragment set into its ${tunnel}-byte tunnel, so it replies "fragmentation needed" (type 3, code 4) with the MTU it needs. Your laptop now knows to send smaller packets.` };
  }
  if (ttl < SERVER) {
    if (reached === SILENT)
      return { ttl, reached, outcome: "silent", lostAt: null, line: `${pad}  * * *`, why: `The ${h.name.toLowerCase()}'s router drops the probe at TTL 0 but is set up not to send "time exceeded", so nothing comes back. Later hops can still answer.` };
    return { ttl, reached, outcome: "time-exceeded", lostAt: null, line: `${pad}  ${h.ip}  ${MS[reached]} ms`, why: `TTL runs out at the ${h.name.toLowerCase()} (${h.ip}), which sends back ICMP type 11, "time exceeded". That reveals hop ${ttl}.` };
  }
  return { ttl, reached: SERVER, outcome: "reply", lostAt: null, line: `${pad}  ${h.ip}  ${MS[SERVER]} ms`, why: `The probe reaches the portal server itself, which answers with an echo reply (type 0). The trace is complete.` };
}

export function TracerouteSim() {
  const [big, setBig] = useState(false);
  const [blocks, setBlocks] = useState(true);
  const [probes, setProbes] = useState<Probe[]>([]);
  const last = probes.at(-1);
  const done = Boolean(last && (last.outcome === "reply" || last.ttl >= MAX_TTL || (last.outcome === "frag-needed" && !last.lostAt)));

  const reset = () => setProbes([]);
  const next = () => setProbes((p) => [...p, traceProbe(p.length + 1, { big, blocks })]);
  const all = () => {
    const out: Probe[] = [];
    for (let t = 1; t <= MAX_TTL; t++) {
      const p = traceProbe(t, { big, blocks });
      out.push(p);
      if (p.outcome === "reply" || (p.outcome === "frag-needed" && !p.lostAt)) break;
    }
    setProbes(out);
  };

  const toggle = (on: boolean, set: (v: boolean) => void, label: string, state: string) => (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      className={`btn btn-ghost btn-sm h-auto py-2 text-left whitespace-normal ${on ? "border-signal/60 text-signal" : ""}`}
      onClick={() => {
        set(!on);
        reset();
      }}
    >
      <span className={`inline-block size-2.5 shrink-0 rounded-full ${on ? "bg-signal" : "bg-line-strong"}`} aria-hidden="true" />
      {label}: {state}
    </button>
  );

  return (
    <figure className="panel my-1 flex flex-col overflow-hidden" aria-label="Simulation: traceroute, one probe at a time">
      <figcaption className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-sm text-muted">
        <span className="led animate-led text-ok" aria-hidden="true" />
        Simulator: traceroute, one probe at a time
      </figcaption>

      <div className="flex flex-col gap-5 px-4 py-5">
        <div className="flex flex-wrap gap-2">
          {toggle(big, setBig, "Probe size", big ? "1,500 bytes, don't fragment" : "60 bytes")}
          {toggle(blocks, setBlocks, "Campus firewall drops ICMP unreachable", blocks ? "yes" : "no")}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary btn-sm" onClick={next} disabled={done}>
            {done ? "Trace finished" : `Send probe with TTL ${probes.length + 1}`}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={all} disabled={done}>
            Run the whole trace
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={reset} disabled={!probes.length}>
            Start again
          </button>
        </div>

        <svg viewBox={TRACE_VIEWBOX} aria-hidden="true" className="mx-auto hidden w-full max-w-xl sm:block">
          <TraceScene reached={last?.reached ?? null} outcome={last?.outcome} lostAt={last?.lostAt ?? null} silent={probes.filter((p) => p.outcome === "silent").map((p) => p.reached)} />
        </svg>

        <div aria-live="polite" className="flex flex-col gap-3">
          <pre className="m-0 overflow-x-auto rounded-lg border border-line bg-black/30 p-3 font-mono text-sm leading-relaxed">
            {`$ traceroute -I ${big ? "-F " : ""}${TRACE_PATH.at(-1)!.ip}${big ? " 1500" : ""}\n`}
            {probes.length ? probes.map((p) => p.line).join("\n") : "   (no probes sent yet)"}
            {done && last?.outcome !== "reply" && last?.ttl === MAX_TTL ? "\n   … and so on, up to 30 hops" : ""}
          </pre>
          {last ? <p className={`border-l-2 pl-3 ${last.lostAt !== null ? "border-danger" : last.outcome === "reply" ? "border-ok" : "border-accent"}`}>{last.why}</p> : null}
        </div>
      </div>
    </figure>
  );
}
