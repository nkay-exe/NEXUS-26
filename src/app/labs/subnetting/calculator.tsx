"use client";

import { useState } from "react";
import { subnetInfo } from "@/modules/labs/subnet";

export function Calculator() {
  const [cidr, setCidr] = useState("192.168.10.77/26");
  const info = subnetInfo(cidr);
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
    <section aria-labelledby="calc-title" className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5">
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
          className="rounded-md border border-line bg-surface px-3 py-2 font-mono outline-none focus-visible:ring-2 focus-visible:ring-accent"
        />
        <p id="cidr-hint" className="text-sm text-muted">
          For example 10.20.37.5/20
        </p>
      </div>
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
