"use client";

import { useId, useState } from "react";

/**
 * "Read a MAC address": type or pick an address and see what its first byte says.
 * Bit meanings follow RFC 9542 and IEEE 802: the least significant bit of the first octet is the
 * individual/group (I/G) bit, the next one is the universal/local (U/L) bit.
 */

const EXAMPLES: { label: string; mac: string }[] = [
  { label: "A laptop's built-in card", mac: "00:00:5e:00:53:2a" },
  { label: "A phone on Wi-Fi", mac: "5a:1c:7e:04:9b:e2" },
  { label: "Broadcast", mac: "ff:ff:ff:ff:ff:ff" },
  { label: "IPv4 multicast", mac: "01:00:5e:00:00:fb" },
  { label: "IPv6 multicast", mac: "33:33:00:00:00:01" },
];

type Reading = {
  bytes: number[];
  group: boolean;
  local: boolean;
  broadcast: boolean;
  kind: string;
};

export function readMac(raw: string): Reading | null {
  const hex = raw.trim().toLowerCase().replace(/[.:-]/g, "");
  if (!/^[0-9a-f]{12}$/.test(hex)) return null;
  const bytes = Array.from({ length: 6 }, (_, i) => parseInt(hex.slice(i * 2, i * 2 + 2), 16));
  const group = (bytes[0] & 1) === 1;
  const local = (bytes[0] & 2) === 2;
  const broadcast = bytes.every((b) => b === 0xff);
  let kind: string;
  if (broadcast) kind = "Broadcast: every device on this network will accept it.";
  else if (hex.startsWith("01005e")) kind = "IPv4 multicast (01:00:5e…, RFC 1112): delivered to a group of listeners.";
  else if (hex.startsWith("3333")) kind = "IPv6 multicast (33:33…, RFC 2464): delivered to a group of listeners.";
  else if (group) kind = "Multicast: meant for a group of devices, not one.";
  else if (local) kind = "Unicast, locally assigned: set by software, often a randomised Wi-Fi address or a virtual machine.";
  else kind = `Unicast, assigned by the manufacturer. The first three bytes (${hex.slice(0, 2)}:${hex.slice(2, 4)}:${hex.slice(4, 6)}) are its OUI, registered with the IEEE.`;
  return { bytes, group, local, broadcast, kind };
}

export function MacDecoderSim() {
  const [value, setValue] = useState("5a:1c:7e:04:9b:e2");
  const id = useId();
  const r = readMac(value);
  const bits = r ? r.bytes[0].toString(2).padStart(8, "0").split("") : [];

  return (
    <figure className="panel my-1 flex flex-col overflow-hidden" aria-label="Simulation: read a MAC address">
      <figcaption className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-sm text-muted">
        <span className="led animate-led text-ok" aria-hidden="true" />
        Simulator: read a MAC address
      </figcaption>

      <div className="flex flex-col gap-4 px-4 py-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id} className="text-sm font-medium">
            MAC address
          </label>
          <input
            id={id}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            spellCheck={false}
            autoComplete="off"
            aria-describedby={`${id}-out`}
            aria-invalid={r ? undefined : true}
            className="w-full max-w-xs px-3 py-2 font-mono"
          />
          <div className="flex flex-wrap gap-2 pt-1">
            {EXAMPLES.map((e) => (
              <button key={e.mac} type="button" className="btn btn-ghost btn-sm" onClick={() => setValue(e.mac)}>
                {e.label}
              </button>
            ))}
          </div>
        </div>

        <div id={`${id}-out`} aria-live="polite" className="flex flex-col gap-3">
          {r ? (
            <>
              <div className="flex flex-wrap items-end gap-4">
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted">First byte in binary</span>
                  <span className="flex gap-1 font-mono text-lg">
                    {bits.map((b, i) => (
                      <span
                        key={i}
                        className={`flex h-9 w-7 items-center justify-center rounded border ${
                          i === 6 ? "border-signal text-signal" : i === 7 ? "border-accent text-accent" : "border-line text-muted"
                        }`}
                      >
                        {b}
                      </span>
                    ))}
                  </span>
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                  <dt className="text-signal">U/L bit = {r.local ? 1 : 0}</dt>
                  <dd>{r.local ? "locally assigned" : "assigned by the manufacturer"}</dd>
                  <dt className="text-accent">I/G bit = {r.group ? 1 : 0}</dt>
                  <dd>{r.group ? "group (multicast or broadcast)" : "individual (unicast)"}</dd>
                </dl>
              </div>
              <p className="text-foreground">{r.kind}</p>
            </>
          ) : (
            <p className="text-danger">That isn&apos;t a MAC address yet: it needs 12 hexadecimal digits, like 00:00:5e:00:53:2a.</p>
          )}
        </div>
      </div>
    </figure>
  );
}
