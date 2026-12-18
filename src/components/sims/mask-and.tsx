"use client";

import { useId, useState } from "react";
import { ADDRESS_VIEWBOX, AddressCubes } from "@/components/diagrams/address";
import { maskFor, parseIPv4, subnetInfo, toIPv4 } from "@/modules/labs/subnet";

/**
 * "Find the network": type an IPv4 address, slide the prefix length, and watch the mask AND the
 * address bit by bit. Ranges and their meanings follow RFC 6890 and the RFCs named in each entry.
 */

const EXAMPLES: { label: string; address: string; prefix: number }[] = [
  { label: "Helpdesk laptop", address: "169.254.37.112", prefix: 16 },
  { label: "Next desk", address: "10.20.0.45", prefix: 24 },
  { label: "Worked example", address: "192.168.10.77", prefix: 26 },
  { label: "Home router WAN", address: "100.72.4.9", prefix: 10 },
];

/** Special-purpose ranges, most specific first. */
const RANGES: { base: string; prefix: number; kind: string }[] = [
  { base: "255.255.255.255", prefix: 32, kind: "Limited broadcast: every host on this link. Routers never forward it." },
  { base: "0.0.0.0", prefix: 8, kind: "\"This network\" (0.0.0.0/8). Only used as a source while a host has no address yet." },
  { base: "127.0.0.0", prefix: 8, kind: "Loopback: this machine talking to itself. It never leaves the host." },
  { base: "169.254.0.0", prefix: 16, kind: "Link-local (RFC 3927): the host gave itself this address, which usually means DHCP failed." },
  { base: "10.0.0.0", prefix: 8, kind: "Private (RFC 1918, 10.0.0.0/8): an internal network that reaches the Internet through NAT." },
  { base: "172.16.0.0", prefix: 12, kind: "Private (RFC 1918, 172.16.0.0/12): an internal network that reaches the Internet through NAT." },
  { base: "192.168.0.0", prefix: 16, kind: "Private (RFC 1918, 192.168.0.0/16): an internal network that reaches the Internet through NAT." },
  { base: "100.64.0.0", prefix: 10, kind: "Shared address space (RFC 6598): your provider is using carrier-grade NAT." },
  { base: "192.0.2.0", prefix: 24, kind: "Documentation (RFC 5737, TEST-NET-1): for examples only, never on a real network." },
  { base: "198.51.100.0", prefix: 24, kind: "Documentation (RFC 5737, TEST-NET-2): for examples only, never on a real network." },
  { base: "203.0.113.0", prefix: 24, kind: "Documentation (RFC 5737, TEST-NET-3): for examples only, never on a real network." },
  { base: "224.0.0.0", prefix: 4, kind: "Multicast (RFC 5771): one sender, a group of receivers." },
  { base: "240.0.0.0", prefix: 4, kind: "Reserved (240.0.0.0/4): not used on real networks." },
];

/** What a special-purpose range tells you about an address, or that it is an ordinary public one. */
export function describeIPv4(address: string): string | null {
  const value = parseIPv4(address);
  if (value === null) return null;
  for (const r of RANGES) {
    const base = parseIPv4(r.base)!;
    if (((value & maskFor(r.prefix)) >>> 0) === base) return r.kind;
  }
  return "Public: a globally routable address, reachable from the Internet unless a firewall stops it.";
}

function bits(value: number) {
  return (value >>> 0).toString(2).padStart(32, "0").split("");
}

function BitRow({ label, value, prefix, tone }: { label: string; value: number; prefix: number; tone: "address" | "mask" | "result" }) {
  const b = bits(value);
  return (
    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
      <span className="w-20 shrink-0 text-sm text-muted">{label}</span>
      <span className="flex flex-wrap gap-x-2 gap-y-1 font-mono text-sm sm:gap-x-2.5" aria-hidden="true">
        {[0, 1, 2, 3].map((o) => (
          <span key={o} className="flex">
            {b.slice(o * 8, o * 8 + 8).map((bit, i) => {
              const n = o * 8 + i;
              const net = n < prefix;
              const dimmed = tone === "result" && !net;
              return (
                <span
                  key={n}
                  className={`flex h-7 w-4 items-center sm:w-[1.15rem] justify-center border-y border-r first:rounded-l first:border-l last:rounded-r ${
                    net ? "border-accent/50 bg-accent/15 text-foreground" : "border-cyan/40 bg-cyan/10 text-cyan"
                  } ${dimmed ? "opacity-60" : ""}`}
                >
                  {bit}
                </span>
              );
            })}
          </span>
        ))}
      </span>
      <span className="font-mono text-sm text-foreground sm:ml-1">{toIPv4(value)}</span>
    </div>
  );
}

export function MaskAndSim() {
  const [address, setAddress] = useState("192.168.10.77");
  const [prefix, setPrefix] = useState(26);
  const id = useId();
  const value = parseIPv4(address);
  const info = value === null ? null : subnetInfo(`${address.trim()}/${prefix}`);
  const mask = maskFor(prefix);
  const kind = describeIPv4(address);
  const hostBits = 32 - prefix;

  return (
    <figure className="panel my-1 flex flex-col overflow-hidden" aria-label="Simulation: find the network">
      <figcaption className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-sm text-muted">
        <span className="led animate-led text-ok" aria-hidden="true" />
        Simulator: find the network
      </figcaption>

      <div className="flex flex-col gap-5 px-4 py-5">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-addr`} className="text-sm font-medium">
              IPv4 address
            </label>
            <input
              id={`${id}-addr`}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              spellCheck={false}
              autoComplete="off"
              inputMode="decimal"
              aria-invalid={value === null ? true : undefined}
              aria-describedby={`${id}-out`}
              className="w-44 px-3 py-2 font-mono"
            />
          </div>
          <div className="flex min-w-56 flex-1 flex-col gap-1.5">
            <label htmlFor={`${id}-len`} className="text-sm font-medium">
              Prefix length: <span className="font-mono">/{prefix}</span>
              <span className="text-muted"> ({toIPv4(mask)})</span>
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn btn-ghost btn-sm min-w-11"
                aria-label="One bit shorter"
                onClick={() => setPrefix((p) => Math.max(0, p - 1))}
                disabled={prefix === 0}
              >
                −
              </button>
              <input
                id={`${id}-len`}
                type="range"
                min={0}
                max={32}
                value={prefix}
                onChange={(e) => setPrefix(Number(e.target.value))}
                aria-valuetext={`/${prefix}, mask ${toIPv4(mask)}`}
                className="h-11 flex-1 accent-[var(--accent)]"
              />
              <button
                type="button"
                className="btn btn-ghost btn-sm min-w-11"
                aria-label="One bit longer"
                onClick={() => setPrefix((p) => Math.min(32, p + 1))}
                disabled={prefix === 32}
              >
                +
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((e) => (
            <button
              key={e.label}
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setAddress(e.address);
                setPrefix(e.prefix);
              }}
            >
              {e.label}
            </button>
          ))}
        </div>

        <div id={`${id}-out`} aria-live="polite" className="flex flex-col gap-4">
          {value !== null && info ? (
            <>
              <svg viewBox={ADDRESS_VIEWBOX} aria-hidden="true" className="mx-auto hidden sm:block w-full max-w-md">
                <AddressCubes value={value} prefix={prefix} />
              </svg>
              <div className="flex flex-col gap-2 overflow-x-auto">
                <BitRow label="Address" value={value} prefix={prefix} tone="address" />
                <BitRow label="Mask" value={mask} prefix={prefix} tone="mask" />
                <div className="border-t border-line-strong pt-2">
                  <BitRow label="AND" value={(value & mask) >>> 0} prefix={prefix} tone="result" />
                </div>
                <p className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-sm text-muted">
                  <span>
                    <span className="mr-1.5 inline-block size-3 rounded-sm border border-accent/50 bg-accent/15 align-[-1px]" aria-hidden="true" />
                    Network part, {prefix} {prefix === 1 ? "bit" : "bits"}
                  </span>
                  <span>
                    <span className="mr-1.5 inline-block size-3 rounded-sm border border-cyan/40 bg-cyan/10 align-[-1px]" aria-hidden="true" />
                    Host part, {hostBits} {hostBits === 1 ? "bit" : "bits"}
                  </span>
                </p>
              </div>

              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                <dt className="text-muted">Network</dt>
                <dd className="font-mono">
                  {info.network}/{prefix}
                </dd>
                <dt className="text-muted">Broadcast</dt>
                <dd className="font-mono">{prefix >= 31 ? "none (RFC 3021 and /32)" : info.broadcast}</dd>
                <dt className="text-muted">Hosts</dt>
                <dd>
                  <span className="font-mono">
                    {info.firstHost} to {info.lastHost}
                  </span>
                  <span className="text-muted">
                    {" "}
                    ({info.usableHosts.toLocaleString("en-GB")} usable of {info.totalAddresses.toLocaleString("en-GB")})
                  </span>
                </dd>
              </dl>
              <p className="border-l-2 border-accent pl-3 text-foreground">{kind}</p>
            </>
          ) : (
            <p className="text-danger">That isn&apos;t an IPv4 address yet: it needs four numbers from 0 to 255 with dots between them, like 192.168.10.77.</p>
          )}
        </div>
      </div>
    </figure>
  );
}
