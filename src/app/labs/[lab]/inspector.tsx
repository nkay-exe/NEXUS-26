"use client";

import { useState } from "react";
import { parseCidr, parseIPv4 } from "@/modules/labs/subnet";
import type { SimState } from "@/modules/netsim/engine";
import {
  linkAt,
  peerOf,
  type Device,
  type Topology,
} from "@/modules/netsim/topology";

/** One address field that applies on Enter or when focus leaves, and explains a bad value. */
function AddressField({
  id,
  label,
  value,
  placeholder,
  cidr,
  disabled,
  onApply,
}: {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  cidr: boolean;
  disabled: boolean;
  onApply: (text: string) => void;
}) {
  const [text, setText] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const [synced, setSynced] = useState(value);
  if (synced !== value) {
    setSynced(value);
    setText(value);
    setError(null);
  }
  const apply = () => {
    const t = text.trim();
    if (t === value) return;
    if (t && (cidr ? !parseCidr(t) : parseIPv4(t) === null)) {
      setError(
        cidr
          ? "Write it as address/prefix, for example 192.168.1.10/24."
          : "Write an IPv4 address, for example 192.168.1.1.",
      );
      return;
    }
    setError(null);
    onApply(t);
  };
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm text-muted">
        {label}
      </label>
      <input
        id={id}
        value={text}
        placeholder={placeholder}
        disabled={disabled}
        spellCheck={false}
        autoComplete="off"
        maxLength={18}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(e) => setText(e.target.value)}
        onBlur={apply}
        onKeyDown={(e) => {
          if (e.key === "Enter") apply();
        }}
        className="px-3 py-1.5 font-mono text-sm disabled:opacity-60"
      />
      {error ? (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function Inspector({
  topology,
  device: d,
  locked,
  state,
  onUpdate,
  onUnplug,
}: {
  topology: Topology;
  device: Device;
  locked: boolean;
  state: SimState;
  onUpdate: (d: Device) => void;
  onUnplug: (linkId: string) => void;
}) {
  const setIface = (index: number, text: string) => {
    const c = parseCidr(text);
    const ifaces = d.ifaces.map((i, n) =>
      n === index
        ? {
            ...i,
            ip: c ? text.split("/")[0] : null,
            prefix: c ? c.prefix : null,
          }
        : i,
    );
    onUpdate({ ...d, ifaces });
  };
  const name = (id: string) =>
    topology.devices.find((x) => x.id === id)?.name ?? id;
  const macTable = Object.entries(state.mac[d.id] ?? {});
  const arpCache = Object.entries(state.arp[d.id] ?? {});
  const ifaceLabel =
    d.kind === "router" ? (n: string) => `${n} address` : () => "IPv4 address";

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-lg font-semibold">{d.name}</h3>
        <span className="chip">
          {d.kind === "pc"
            ? "PC"
            : d.kind === "switch"
              ? "Switch, layer 2"
              : "Router, layer 3"}
        </span>
      </div>
      {locked ? (
        <p className="text-sm text-muted">
          This device is set up for you in this lab, so its settings are
          read-only.
        </p>
      ) : null}

      {d.kind !== "switch" ? (
        <div className="flex flex-col gap-3">
          {d.ifaces.map((i, n) =>
            d.kind === "router" || n === 0 ? (
              <AddressField
                key={i.name}
                id={`${d.id}-${n}`}
                label={ifaceLabel(i.name)}
                value={i.ip ? `${i.ip}/${i.prefix}` : ""}
                placeholder="192.168.1.10/24"
                cidr
                disabled={locked}
                onApply={(t) => setIface(n, t)}
              />
            ) : null,
          )}
          {d.kind === "pc" ? (
            <AddressField
              id={`${d.id}-gw`}
              label="Default gateway"
              value={d.gateway ?? ""}
              placeholder="192.168.1.1"
              cidr={false}
              disabled={locked}
              onApply={(t) => onUpdate({ ...d, gateway: t || null })}
            />
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-muted">
          A switch has no IP addresses to set. It forwards frames by MAC
          address, using the table below.
        </p>
      )}

      <section className="flex flex-col gap-2">
        <h4 className="text-sm font-medium">Ports</h4>
        <ul className="flex flex-col divide-y divide-line rounded-xl border border-line text-sm">
          {d.ifaces.map((i) => {
            const link = linkAt(topology, { device: d.id, iface: i.name });
            const peer = link
              ? peerOf(link, { device: d.id, iface: i.name })
              : null;
            return (
              <li
                key={i.name}
                className="flex items-center justify-between gap-3 px-3 py-2"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="font-mono">{i.name}</span>
                  <span className="truncate font-mono text-xs text-muted">
                    {i.mac}
                  </span>
                </span>
                {link && peer ? (
                  <span className="flex items-center gap-2">
                    <span className="text-muted">
                      to {name(peer.device)} {peer.iface}
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onUnplug(link.id)}
                    >
                      Unplug
                    </button>
                  </span>
                ) : (
                  <span className="text-muted">empty</span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {d.kind === "switch" ? (
        <section className="flex flex-col gap-2" aria-live="polite">
          <h4 className="text-sm font-medium">MAC address table</h4>
          {macTable.length === 0 ? (
            <p className="text-sm text-muted">
              Empty. The switch learns a MAC address when a frame from it
              arrives.
            </p>
          ) : (
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr>
                  <th className="border-b py-1 text-left">MAC address</th>
                  <th className="border-b py-1 text-left">Port</th>
                  <th className="border-b py-1 text-left">Device</th>
                </tr>
              </thead>
              <tbody>
                {macTable.map(([mac, port]) => (
                  <tr key={mac}>
                    <td className="border-b py-1 font-mono text-xs">{mac}</td>
                    <td className="border-b py-1 font-mono text-xs">{port}</td>
                    <td className="border-b py-1 text-xs text-muted">
                      {
                        topology.devices.find((x) =>
                          x.ifaces.some((i) => i.mac === mac),
                        )?.name
                      }
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      ) : (
        <section className="flex flex-col gap-2" aria-live="polite">
          <h4 className="text-sm font-medium">ARP cache</h4>
          {arpCache.length === 0 ? (
            <p className="text-sm text-muted">
              Empty. Entries appear after ARP finds a neighbour&apos;s MAC
              address.
            </p>
          ) : (
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr>
                  <th className="border-b py-1 text-left">IPv4 address</th>
                  <th className="border-b py-1 text-left">MAC address</th>
                </tr>
              </thead>
              <tbody>
                {arpCache.map(([ip, mac]) => (
                  <tr key={ip}>
                    <td className="border-b py-1 font-mono text-xs">{ip}</td>
                    <td className="border-b py-1 font-mono text-xs">{mac}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
    </div>
  );
}
