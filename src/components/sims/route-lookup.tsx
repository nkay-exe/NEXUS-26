"use client";

import { useId, useState } from "react";
import { RoutingScene, ROUTING_VIEWBOX, type Hop } from "@/components/diagrams/routing";
import { maskFor, parseIPv4 } from "@/modules/labs/subnet";

/**
 * "Longest prefix match": the core router's routing table from the routing lesson. Type a destination,
 * see every route that matches, and which one wins (RFC 1812, RFC 4632 section 5). One switch adds the
 * missing route that fixes the science block.
 */

export type Route = { code: "C" | "S"; prefix: string; via: string; iface: string; hop: Hop; fix?: boolean };

export const CORE_ROUTES: Route[] = [
  { code: "S", prefix: "0.0.0.0/0", via: "203.0.113.1", iface: "Gi0/0", hop: "isp" },
  { code: "C", prefix: "10.1.1.0/24", via: "connected", iface: "Gi0/1", hop: "annex" },
  { code: "C", prefix: "10.20.5.0/24", via: "connected", iface: "Gi0/3", hop: "finance" },
  { code: "S", prefix: "10.30.0.0/16", via: "10.1.1.254", iface: "Gi0/1", hop: "annex" },
  { code: "S", prefix: "10.30.8.0/22", via: "10.30.10.193", iface: "Gi0/2", hop: "science", fix: true },
  { code: "C", prefix: "10.30.10.192/31", via: "connected", iface: "Gi0/2", hop: "science" },
  { code: "C", prefix: "203.0.113.0/30", via: "connected", iface: "Gi0/0", hop: "isp" },
];

const PRESETS: { label: string; ip: string }[] = [
  { label: "Student laptop", ip: "10.30.8.50" },
  { label: "Finance server", ip: "10.20.5.10" },
  { label: "Annex printer", ip: "10.30.1.20" },
  { label: "A website", ip: "198.51.100.7" },
];

const HOP_NAME: Record<Hop, string> = {
  science: "the science block router",
  annex: "the annex router",
  finance: "the finance server LAN",
  isp: "the Internet provider",
};

function matches(ip: number, prefix: string) {
  const [base, len] = prefix.split("/");
  const mask = maskFor(Number(len));
  return ((ip & mask) >>> 0) === ((parseIPv4(base)! & mask) >>> 0);
}

/** Longest prefix match: of the routes that contain the address, the one with the longest prefix. */
export function lookup(dest: string, routes: Route[]) {
  const ip = parseIPv4(dest);
  if (ip === null) return null;
  const hits = routes.filter((r) => matches(ip, r.prefix));
  const best = hits.reduce<Route | null>((a, r) => (!a || Number(r.prefix.split("/")[1]) > Number(a.prefix.split("/")[1]) ? r : a), null);
  return { hits, best };
}

export function RouteLookupSim() {
  const [dest, setDest] = useState("10.30.8.50");
  const [fixed, setFixed] = useState(false);
  const id = useId();
  const routes = CORE_ROUTES.filter((r) => fixed || !r.fix);
  const result = lookup(dest, routes);
  const best = result?.best ?? null;
  // A science-block address sent anywhere but the science block is the lost reply from the story.
  const lost = Boolean(best && result && matches(parseIPv4(dest)!, "10.30.8.0/22") && best.hop !== "science");

  return (
    <figure className="panel my-1 flex flex-col overflow-hidden" aria-label="Simulation: longest prefix match">
      <figcaption className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-sm text-muted">
        <span className="led animate-led text-ok" aria-hidden="true" />
        Simulator: the core router&apos;s routing table
      </figcaption>

      <div className="flex flex-col gap-5 px-4 py-5">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-dest`} className="text-sm font-medium">
              Packet for
            </label>
            <input
              id={`${id}-dest`}
              value={dest}
              onChange={(e) => setDest(e.target.value)}
              spellCheck={false}
              autoComplete="off"
              inputMode="decimal"
              aria-invalid={result ? undefined : true}
              aria-describedby={`${id}-out`}
              className="w-44 px-3 py-2 font-mono"
            />
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={fixed}
            className={`btn btn-ghost btn-sm h-auto py-2 text-left whitespace-normal ${fixed ? "border-ok/60 text-ok" : ""}`}
            onClick={() => setFixed((f) => !f)}
          >
            <span className={`inline-block size-2.5 rounded-full ${fixed ? "bg-ok" : "bg-line-strong"}`} aria-hidden="true" />
            Route 10.30.8.0/22 to the science block: {fixed ? "added" : "missing"}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.ip}
              type="button"
              aria-pressed={dest.trim() === p.ip}
              className={`btn btn-ghost btn-sm ${dest.trim() === p.ip ? "border-accent/60 text-accent-strong" : ""}`}
              onClick={() => setDest(p.ip)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <svg viewBox={ROUTING_VIEWBOX} aria-hidden="true" className="mx-auto hidden sm:block w-full max-w-lg">
          <RoutingScene to={best?.hop ?? null} wrong={lost} caption={result && best ? `${dest.trim()} → ${best.via === "connected" ? best.iface : best.via}` : undefined} />
        </svg>

        <div id={`${id}-out`} aria-live="polite" className="flex flex-col gap-3">
          {result ? (
            <>
              <div className="overflow-x-auto">
                <table className="w-full font-mono text-xs sm:text-sm">
                  <thead>
                    <tr className="text-left text-muted">
                      <th className="py-1.5 pr-3 font-normal">Route</th>
                      <th className="py-1.5 pr-3 font-normal">Next hop</th>
                      <th className="hidden py-1.5 pr-3 font-normal sm:table-cell">Out</th>
                      <th className="py-1.5 font-normal">Matches?</th>
                    </tr>
                  </thead>
                  <tbody>
                    {routes.map((r) => {
                      const hit = result.hits.includes(r);
                      const win = r === best;
                      return (
                        <tr key={r.prefix} className={`border-t border-line ${win ? (lost ? "text-danger" : "text-accent-strong") : hit ? "text-foreground" : "text-muted"}`}>
                          <td className="py-1.5 pr-3 whitespace-nowrap">
                            {r.code} {r.prefix}
                          </td>
                          <td className="py-1.5 pr-3">{r.via}</td>
                          <td className="hidden py-1.5 pr-3 sm:table-cell">{r.iface}</td>
                          <td className="py-1.5 whitespace-nowrap">{win ? `/${r.prefix.split("/")[1]} wins` : hit ? `yes, /${r.prefix.split("/")[1]}` : "no"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {best ? (
                <p className={`border-l-2 pl-3 ${lost ? "border-danger" : "border-accent"}`}>
                  {result.hits.length} {result.hits.length === 1 ? "route matches" : "routes match"}. The longest is{" "}
                  <span className="font-mono">{best.prefix}</span>, so the packet goes to {HOP_NAME[best.hop]}.
                  {lost ? " That's the old annex route: the student never gets this packet." : ""}
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-danger">That isn&apos;t an IPv4 address yet: it needs four numbers from 0 to 255 with dots between them.</p>
          )}
        </div>
      </div>
    </figure>
  );
}
