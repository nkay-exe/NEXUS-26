"use client";

import { useId, useState } from "react";
import { maskFor, parseIPv4, subnetInfo, toIPv4 } from "@/modules/labs/subnet";

/**
 * "Find the block": the block size method from the subnetting lesson, drawn as a number line for the
 * interesting octet. Pick an address and prefix and see which block the address lands in.
 */

const EXAMPLES: { label: string; address: string; prefix: number }[] = [
  { label: "Worked example", address: "10.20.37.5", prefix: 20 },
  { label: "Quick check", address: "172.16.45.200", prefix: 21 },
  { label: "Printer, as set", address: "192.168.40.20", prefix: 24 },
  { label: "Printer, fixed", address: "192.168.40.20", prefix: 25 },
  { label: "A camera", address: "10.30.10.150", prefix: 26 },
];

const ORDINAL = ["first", "second", "third", "fourth"];

export type BlockReading = {
  /** 0-based index of the octet where the prefix ends. */
  octet: number;
  networkBitsInOctet: number;
  blockSize: number;
  value: number;
  blockStart: number;
  blockEnd: number;
  network: string;
  broadcast: string;
};

/** The block size method, step by step: which octet is interesting, how big the blocks are, which one holds the address. */
export function readBlock(address: string, prefix: number): BlockReading | null {
  const v = parseIPv4(address);
  if (v === null || prefix < 1 || prefix > 32) return null;
  // A prefix on an octet boundary (/8, /16, /24) makes the next octet interesting, as one block of 256.
  const octet = Math.min(3, Math.floor(prefix / 8));
  const networkBitsInOctet = prefix - octet * 8;
  const blockSize = 2 ** (8 - networkBitsInOctet);
  const value = (v >>> (24 - octet * 8)) & 255;
  const blockStart = Math.floor(value / blockSize) * blockSize;
  const info = subnetInfo(`${toIPv4(v)}/${prefix}`)!;
  return {
    octet,
    networkBitsInOctet,
    blockSize,
    value,
    blockStart,
    blockEnd: blockStart + blockSize - 1,
    network: info.network,
    broadcast: info.broadcast,
  };
}

export function BlockSizeSim() {
  const [address, setAddress] = useState("10.20.37.5");
  const [prefix, setPrefix] = useState(20);
  const id = useId();
  const r = readBlock(address, prefix);
  const blocks = r ? 256 / r.blockSize : 0;
  const maskOctet = r ? 256 - r.blockSize : 0;

  return (
    <figure className="panel my-1 flex flex-col overflow-hidden" aria-label="Simulation: find the block">
      <figcaption className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-sm text-muted">
        <span className="led animate-led text-ok" aria-hidden="true" />
        Simulator: find the block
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
              aria-invalid={r ? undefined : true}
              aria-describedby={`${id}-out`}
              className="w-44 px-3 py-2 font-mono"
            />
          </div>
          <div className="flex min-w-56 flex-1 flex-col gap-1.5">
            <label htmlFor={`${id}-len`} className="text-sm font-medium">
              Prefix length: <span className="font-mono">/{prefix}</span>
              <span className="text-muted"> ({toIPv4(maskFor(prefix))})</span>
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn btn-ghost btn-sm min-w-11"
                aria-label="One bit shorter"
                onClick={() => setPrefix((p) => Math.max(1, p - 1))}
                disabled={prefix === 1}
              >
                −
              </button>
              <input
                id={`${id}-len`}
                type="range"
                min={1}
                max={32}
                value={prefix}
                onChange={(e) => setPrefix(Number(e.target.value))}
                aria-valuetext={`/${prefix}, mask ${toIPv4(maskFor(prefix))}`}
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
          {r ? (
            <>
              <ol className="flex flex-col gap-1.5 text-sm">
                <li>
                  <span className="text-muted">Interesting octet: </span>
                  the {ORDINAL[r.octet]}, which holds <span className="font-mono">{r.value}</span>. It has{" "}
                  {r.networkBitsInOctet} network {r.networkBitsInOctet === 1 ? "bit" : "bits"}.
                </li>
                <li>
                  <span className="text-muted">Block size: </span>
                  2^(8 − {r.networkBitsInOctet}) = <span className="font-mono">{r.blockSize}</span>, so the mask octet is
                  256 − {r.blockSize} = <span className="font-mono">{maskOctet}</span>.
                </li>
                <li>
                  <span className="text-muted">Which block: </span>
                  {r.value} falls in{" "}
                  <span className="font-mono text-accent-strong">
                    {r.blockStart}–{r.blockEnd}
                  </span>
                  {blocks > 1 ? `, block ${r.blockStart / r.blockSize + 1} of ${blocks}` : ", the only block"}.
                </li>
              </ol>

              <NumberLine r={r} />

              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                <dt className="text-muted">Network</dt>
                <dd className="font-mono">
                  {r.network}/{prefix}
                </dd>
                <dt className="text-muted">Broadcast</dt>
                <dd className="font-mono">{prefix >= 31 ? "none (/31 and /32 have no broadcast)" : r.broadcast}</dd>
              </dl>
            </>
          ) : (
            <p className="text-danger">That isn&apos;t an IPv4 address yet: it needs four numbers from 0 to 255 with dots between them, like 10.20.37.5.</p>
          )}
        </div>
      </div>
    </figure>
  );
}

/** The interesting octet, 0 to 255, cut into blocks, with the address marked. */
function NumberLine({ r }: { r: BlockReading }) {
  const blocks = 256 / r.blockSize;
  const labelEvery = blocks <= 8 ? 1 : blocks <= 16 ? 2 : blocks <= 32 ? 4 : null; // keep labels at least ~48px apart
  const pct = (n: number) => `${(n / 256) * 100}%`;
  return (
    <div className="pb-6" aria-hidden="true">
      <div className="relative h-10 overflow-hidden rounded-md border border-line">
        {Array.from({ length: blocks }, (_, i) => {
          const start = i * r.blockSize;
          const hit = start === r.blockStart;
          return (
            <div
              key={i}
              style={{ left: pct(start), width: pct(r.blockSize) }}
              className={`absolute inset-y-0 ${blocks <= 64 ? "border-r border-surface" : ""} ${
                hit ? "bg-accent/70" : i % 2 ? "bg-white/10" : "bg-white/5"
              }`}
            />
          );
        })}
        <div style={{ left: pct(r.value + 0.5) }} className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-cyan" />
      </div>
      <div className="relative">
        {labelEvery && blocks < 32 ? <span className="absolute top-1 right-0 font-mono text-xs text-muted">255</span> : null}
        {labelEvery
          ? Array.from({ length: blocks / labelEvery }, (_, i) => {
              const start = i * labelEvery * r.blockSize;
              return (
                <span key={i} style={{ left: pct(start) }} className="absolute top-1 font-mono text-xs text-muted">
                  {start}
                </span>
              );
            })
          : (
              <>
                <span className="absolute top-1 left-0 font-mono text-xs text-muted">0</span>
                <span className="absolute top-1 right-0 font-mono text-xs text-muted">255</span>
              </>
            )}
      </div>
    </div>
  );
}
