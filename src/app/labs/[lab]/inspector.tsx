"use client";

import { useState } from "react";
import { parseCidr, parseIPv4 } from "@/modules/labs/subnet";
import {
  isName,
  normaliseName,
  routesOf,
  toIPv4,
  type SimState,
} from "@/modules/netsim/engine";
import {
  LIMITS,
  linkAt,
  networkOf,
  peerOf,
  type Device,
  type StaticRoute,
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

/** A short form with two inputs and an add button, used for routes and DNS records. */
function AddRow({
  id,
  first,
  second,
  button,
  disabled,
  onAdd,
}: {
  id: string;
  first: { label: string; placeholder: string; max: number };
  second: { label: string; placeholder: string; max: number };
  button: string;
  disabled: boolean;
  /** Returns an error sentence, or null when the row was added. */
  onAdd: (a: string, b: string) => string | null;
}) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = () => {
    const problem = onAdd(a.trim(), b.trim());
    setError(problem);
    if (!problem) {
      setA("");
      setB("");
    }
  };
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="grid grid-cols-2 gap-2">
        {[
          [first, a, setA, `${id}-a`] as const,
          [second, b, setB, `${id}-b`] as const,
        ].map(([f, v, set, fid]) => (
          <div key={fid} className="flex min-w-0 flex-col gap-1">
            <label htmlFor={fid} className="text-sm text-muted">
              {f.label}
            </label>
            <input
              id={fid}
              value={v}
              placeholder={f.placeholder}
              disabled={disabled}
              spellCheck={false}
              autoComplete="off"
              maxLength={f.max}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-error` : undefined}
              onChange={(e) => set(e.target.value)}
              className="min-w-0 px-3 py-1.5 font-mono text-sm disabled:opacity-60"
            />
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3">
        {error ? (
          <p id={`${id}-error`} className="text-sm text-danger">
            {error}
          </p>
        ) : (
          <span />
        )}
        <button
          type="submit"
          className="btn btn-ghost btn-sm shrink-0"
          disabled={disabled}
        >
          {button}
        </button>
      </div>
    </form>
  );
}

/** The router's routing table: connected networks it knows by itself, then the static routes you add. */
function RoutingTable({
  device: d,
  disabled,
  onUpdate,
}: {
  device: Device;
  disabled: boolean;
  onUpdate: (d: Device) => void;
}) {
  const used = routesOf(d);
  const connected = used.filter((r) => r.connected);
  const isUsed = (r: StaticRoute) =>
    used.some(
      (u) =>
        !u.connected &&
        u.nextHop === r.nextHop &&
        u.prefix === r.prefix &&
        toIPv4(u.network) === r.network,
    );
  const add = (dest: string, hop: string): string | null => {
    const c = parseCidr(dest);
    if (!c) return "Write the destination as network/prefix, for example 10.3.0.0/24.";
    if (parseIPv4(hop) === null)
      return "Write the next hop as an IPv4 address, for example 10.0.12.2.";
    const net = toIPv4(networkOf(c.address, c.prefix));
    if (net !== dest.split("/")[0])
      return `That address has host bits set. Did you mean ${net}/${c.prefix}?`;
    if (d.routes.some((r) => r.network === net && r.prefix === c.prefix))
      return "There is already a route to that network. Remove it first.";
    if (d.routes.length >= LIMITS.routes)
      return `A router here holds at most ${LIMITS.routes} static routes.`;
    onUpdate({
      ...d,
      routes: [...d.routes, { network: net, prefix: c.prefix, nextHop: hop }],
    });
    return null;
  };
  return (
    <section className="flex flex-col gap-2" aria-live="polite">
      <h4 className="text-sm font-medium">Routing table</h4>
      <p className="text-sm text-muted">
        The router picks the most specific matching network (longest prefix,
        RFC 1812). Connected networks come from its own port addresses.
      </p>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            <th className="border-b py-1 pr-3 text-left">Destination</th>
            <th className="border-b py-1 pr-3 text-left">Via</th>
            <th className="border-b py-1 pr-3" aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {connected.map((r) => (
            <tr key={`c-${r.iface.name}`}>
              <td className="border-b py-1 pr-3 font-mono text-xs">
                {toIPv4(r.network)}/{r.prefix}
              </td>
              <td className="border-b py-1 pr-3 text-xs text-muted">
                connected, {r.iface.name}
              </td>
              <td className="border-b py-1 pr-3" />
            </tr>
          ))}
          {d.routes.map((r, n) => (
            <tr key={`s-${r.network}-${r.prefix}`}>
              <td className="border-b py-1 pr-3 align-top font-mono text-xs">
                {r.network}/{r.prefix}
              </td>
              <td className="border-b py-1 pr-3 align-top text-xs">
                <span className="font-mono">{r.nextHop}</span>
                {isUsed(r) ? null : (
                  <span className="block text-signal">
                    Not used: no connected network contains this next hop.
                  </span>
                )}
              </td>
              <td className="border-b py-1 pr-3 text-right align-top">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={disabled}
                  aria-label={`Remove route to ${r.network}/${r.prefix}`}
                  onClick={() =>
                    onUpdate({
                      ...d,
                      routes: d.routes.filter((_, i) => i !== n),
                    })
                  }
                >
                  Remove
                </button>
              </td>
            </tr>
          ))}
          {connected.length + d.routes.length === 0 ? (
            <tr>
              <td colSpan={3} className="py-2 text-sm text-muted">
                Empty. Give a port an address and its network appears here.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
      {disabled ? null : (
        <AddRow
          id={`${d.id}-route`}
          first={{
            label: "Destination network",
            placeholder: "10.3.0.0/24",
            max: 18,
          }}
          second={{ label: "Next hop", placeholder: "10.0.12.2", max: 15 }}
          button="Add route"
          disabled={disabled}
          onAdd={add}
        />
      )}
    </section>
  );
}

/** A DNS server's A records (RFC 1035 section 3.4.1). */
function Records({
  device: d,
  disabled,
  onUpdate,
}: {
  device: Device;
  disabled: boolean;
  onUpdate: (d: Device) => void;
}) {
  const records = d.records ?? [];
  const add = (nameText: string, ip: string): string | null => {
    const name = normaliseName(nameText);
    if (!isName(name))
      return "Write a name like files.lab, using letters, digits, dots and hyphens.";
    if (parseIPv4(ip) === null)
      return "Write the address as IPv4, for example 10.0.0.81.";
    if (records.some((r) => r.name === name))
      return "That name already has a record. Remove it first.";
    if (records.length >= LIMITS.routes)
      return `This server holds at most ${LIMITS.routes} records.`;
    onUpdate({ ...d, records: [...records, { name, ip }] });
    return null;
  };
  return (
    <section className="flex flex-col gap-2" aria-live="polite">
      <h4 className="text-sm font-medium">DNS records</h4>
      <p className="text-sm text-muted">
        Each A record maps a name to an IPv4 address. A server with no records
        does not answer DNS at all.
      </p>
      {records.length === 0 ? (
        <p className="text-sm text-muted">No records yet.</p>
      ) : (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className="border-b py-1 pr-3 text-left">Name</th>
              <th className="border-b py-1 pr-3 text-left">Address</th>
              <th className="border-b py-1 pr-3" aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {records.map((r) => (
              <tr key={r.name}>
                <td className="border-b py-1 pr-3 font-mono text-xs">{r.name}</td>
                <td className="border-b py-1 pr-3 font-mono text-xs">{r.ip}</td>
                <td className="border-b py-1 pr-3 text-right">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={disabled}
                    aria-label={`Remove record for ${r.name}`}
                    onClick={() =>
                      onUpdate({
                        ...d,
                        records: records.filter((x) => x.name !== r.name),
                      })
                    }
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {disabled ? null : (
        <AddRow
          id={`${d.id}-record`}
          first={{ label: "Name", placeholder: "files.lab", max: 63 }}
          second={{ label: "Address", placeholder: "10.0.0.81", max: 15 }}
          button="Add record"
          disabled={disabled}
          onAdd={add}
        />
      )}
    </section>
  );
}

const KIND_TEXT: Record<Device["kind"], string> = {
  pc: "PC",
  server: "Server",
  switch: "Switch, layer 2",
  router: "Router, layer 3",
};

export function Inspector({
  topology,
  device: d,
  locked,
  addressesLocked = false,
  state,
  onUpdate,
  onUnplug,
}: {
  topology: Topology;
  device: Device;
  locked: boolean;
  /** Addresses are fixed but other settings (routes, DNS) are yours. */
  addressesLocked?: boolean;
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
        <span className="chip">{KIND_TEXT[d.kind]}</span>
      </div>
      {locked ? (
        <p className="text-sm text-muted">
          This device is set up for you in this lab, so its settings are
          read-only.
        </p>
      ) : addressesLocked ? (
        <p className="text-sm text-muted">
          Addresses are set for you in this lab. The other settings are yours
          to change.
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
                disabled={locked || addressesLocked}
                onApply={(t) => setIface(n, t)}
              />
            ) : null,
          )}
          {d.kind === "pc" || d.kind === "server" ? (
            <>
              <AddressField
                id={`${d.id}-gw`}
                label="Default gateway"
                value={d.gateway ?? ""}
                placeholder="192.168.1.1"
                cidr={false}
                disabled={locked || addressesLocked}
                onApply={(t) => onUpdate({ ...d, gateway: t || null })}
              />
              <AddressField
                id={`${d.id}-dns`}
                label="DNS server"
                value={d.dnsServer ?? ""}
                placeholder="10.0.0.53"
                cidr={false}
                disabled={locked}
                onApply={(t) => onUpdate({ ...d, dnsServer: t || null })}
              />
            </>
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-muted">
          A switch has no IP addresses to set. It forwards frames by MAC
          address, using the table below.
        </p>
      )}

      {d.kind === "router" ? (
        <RoutingTable device={d} disabled={locked} onUpdate={onUpdate} />
      ) : null}
      {d.kind === "server" ? (
        <Records device={d} disabled={locked} onUpdate={onUpdate} />
      ) : null}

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
                  <th className="border-b py-1 pr-3 text-left">MAC address</th>
                  <th className="border-b py-1 pr-3 text-left">Port</th>
                  <th className="border-b py-1 pr-3 text-left">Device</th>
                </tr>
              </thead>
              <tbody>
                {macTable.map(([mac, port]) => (
                  <tr key={mac}>
                    <td className="border-b py-1 pr-3 font-mono text-xs">{mac}</td>
                    <td className="border-b py-1 pr-3 font-mono text-xs">{port}</td>
                    <td className="border-b py-1 pr-3 text-xs text-muted">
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
                  <th className="border-b py-1 pr-3 text-left">IPv4 address</th>
                  <th className="border-b py-1 pr-3 text-left">MAC address</th>
                </tr>
              </thead>
              <tbody>
                {arpCache.map(([ip, mac]) => (
                  <tr key={ip}>
                    <td className="border-b py-1 pr-3 font-mono text-xs">{ip}</td>
                    <td className="border-b py-1 pr-3 font-mono text-xs">{mac}</td>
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
