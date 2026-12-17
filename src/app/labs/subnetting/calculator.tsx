"use client";

import { useState } from "react";
import { parseCidr, subnetInfo } from "@/modules/labs/subnet";

/** The address as 32 bits, split at the prefix: network bits in cyan, host bits in amber. */
function BitStrip({ address, prefix }: { address: number; prefix: number }) {
  const bits = Array.from({ length: 32 }, (_, i) => (address >>> (31 - i)) & 1);
  return (
    <div className="flex flex-col gap-2">
      <p className="sr-only">
        {prefix} network bits and {32 - prefix} host bits.
      </p>
      <div className="grid grid-cols-4 gap-1.5 sm:gap-3" aria-hidden="true">
        {[0, 1, 2, 3].map((o) => (
          <div key={o} className="flex flex-col gap-1">
            <div className="grid grid-cols-8 gap-px overflow-hidden rounded-md border border-line">
              {bits.slice(o * 8, o * 8 + 8).map((b, j) => {
                const net = o * 8 + j < prefix;
                return (
                  <span
                    key={j}
                    className={`py-1.5 text-center font-mono text-xs transition-colors sm:text-sm ${net ? "bg-accent/15 text-accent" : "bg-signal/10 text-signal"}`}
                  >
                    {b}
                  </span>
                );
              })}
            </div>
            <span className="text-center font-mono text-xs text-muted">{(address >>> (24 - o * 8)) & 255}</span>
          </div>
        ))}
      </div>
      <p className="flex flex-wrap gap-4 text-xs text-muted" aria-hidden="true">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-accent" /> Network bits ({prefix})
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-signal" /> Host bits ({32 - prefix})
        </span>
      </p>
    </div>
  );
}

export function Calculator() {
  const [cidr, setCidr] = useState("192.168.10.77/26");
  const info = subnetInfo(cidr);
  const parsed = parseCidr(cidr);
  const rows: [string, string][] = info
    ? [
        ["Network address", info.network],
        ["Broadcast address", info.broadcast],
        ["First usable host", info.firstHost],
        ["Last usable host", info.lastHost],
        ["Subnet mask", info.mask],
        ["Wildcard mask", info.wildcard],
        ["Total addresses", info.totalAddresses.toLocaleString("en")],
        ["Usable hosts", info.usableHosts.toLocaleString("en")],
        ["Private (RFC 1918)", info.isPrivate ? "Yes" : "No"],
      ]
    : [];
  return (
    <section aria-labelledby="calc-title" className="flex flex-col gap-3 panel p-5 sm:p-6">
      <h2 id="calc-title" className="text-lg font-semibold">
        Calculator
      </h2>
      <div className="flex flex-col gap-1">
        <label htmlFor="cidr" className="text-sm font-medium">
          Address and prefix
        </label>
        <input
          id="cidr"
          value={cidr}
          onChange={(e) => setCidr(e.target.value)}
          spellCheck={false}
          autoComplete="off"
          aria-describedby="cidr-hint"
          className="px-3 py-2 font-mono"
        />
        <p id="cidr-hint" className="text-sm text-muted">
          For example 10.20.37.5/20
        </p>
      </div>
      {info && parsed ? <BitStrip address={parsed.address} prefix={parsed.prefix} /> : null}
      {info ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm" aria-live="polite">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted">{k}</dt>
              <dd className="font-mono">{v}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm text-danger" aria-live="polite">
          Enter an IPv4 address and prefix, like 192.168.1.0/24.
        </p>
      )}
    </section>
  );
}
