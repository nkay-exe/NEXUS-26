/**
 * The network a learner builds in a lab: devices, their interfaces, and the cables between them.
 * Plain data, so it can be saved as JSON, sent to the server and re-simulated there for grading.
 */
import { z } from "zod";
import { maskFor, parseIPv4 } from "@/modules/labs/subnet";

export type DeviceKind = "pc" | "server" | "switch" | "router";

/** A DNS A record: a name and the IPv4 address it stands for (RFC 1035). */
export type DnsRecord = { name: string; ip: string };

export type Iface = {
  /** Port name shown to the learner, such as "eth0", "Gi0/1" or "port 3". */
  name: string;
  mac: string;
  /** IPv4 address and prefix length. Switch ports have none. */
  ip: string | null;
  prefix: number | null;
};

export type StaticRoute = { network: string; prefix: number; nextHop: string };

export type Device = {
  id: string;
  kind: DeviceKind;
  name: string;
  x: number;
  y: number;
  ifaces: Iface[];
  /** Default gateway, for PCs. */
  gateway: string | null;
  /** Static routes, for routers. */
  routes: StaticRoute[];
  /** The DNS server a PC or server asks to look up names. */
  dnsServer?: string | null;
  /** A records this device answers for, if it runs a DNS server. */
  records?: DnsRecord[];
};

export type End = { device: string; iface: string };
export type Link = { id: string; a: End; b: End };
export type Topology = { devices: Device[]; links: Link[] };

export const LIMITS = { devices: 16, links: 24, routes: 8 } as const;
export const CANVAS = { width: 960, height: 520 } as const;

/** How many ports each kind of device has, and what they are called. */
export const PORTS: Record<DeviceKind, (i: number) => string> = {
  pc: () => "eth0",
  server: () => "eth0",
  switch: (i) => `port ${i + 1}`,
  router: (i) => `Gi0/${i}`,
};
export const PORT_COUNT: Record<DeviceKind, number> = {
  pc: 1,
  server: 1,
  switch: 6,
  router: 3,
};

const id = z.string().regex(/^[a-z0-9-]{1,24}$/);
const ipText = z
  .string()
  .max(15)
  .refine((s) => parseIPv4(s) !== null, "Not an IPv4 address");
const mac = z.string().regex(/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/);

export const topologySchema = z
  .object({
    devices: z
      .array(
        z.object({
          id,
          kind: z.enum(["pc", "server", "switch", "router"]),
          name: z.string().min(1).max(24),
          x: z.number().min(0).max(CANVAS.width),
          y: z.number().min(0).max(CANVAS.height),
          ifaces: z
            .array(
              z.object({
                name: z.string().min(1).max(12),
                mac,
                ip: ipText.nullable(),
                prefix: z.number().int().min(0).max(32).nullable(),
              }),
            )
            .min(1)
            .max(6),
          gateway: ipText.nullable(),
          dnsServer: ipText.nullable().optional(),
          records: z
            .array(z.object({ name: z.string().regex(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/).max(63), ip: ipText }))
            .max(LIMITS.routes)
            .optional(),
          routes: z
            .array(
              z.object({
                network: ipText,
                prefix: z.number().int().min(0).max(32),
                nextHop: ipText,
              }),
            )
            .max(LIMITS.routes),
        }),
      )
      .max(LIMITS.devices),
    links: z
      .array(
        z.object({
          id,
          a: z.object({ device: id, iface: z.string().max(12) }),
          b: z.object({ device: id, iface: z.string().max(12) }),
        }),
      )
      .max(LIMITS.links),
  })
  .superRefine((t, ctx) => {
    const ids = new Set<string>();
    for (const d of t.devices) {
      if (ids.has(d.id))
        ctx.addIssue({ code: "custom", message: `Duplicate device ${d.id}` });
      ids.add(d.id);
    }
    const used = new Set<string>();
    for (const l of t.links) {
      for (const end of [l.a, l.b]) {
        const d = t.devices.find((x) => x.id === end.device);
        if (!d || !d.ifaces.some((i) => i.name === end.iface))
          ctx.addIssue({ code: "custom", message: "Cable to a missing port" });
        const key = `${end.device}/${end.iface}`;
        if (used.has(key))
          ctx.addIssue({ code: "custom", message: "Two cables in one port" });
        used.add(key);
      }
    }
  });

/** A locally administered unicast MAC (the 0x02 bit of the first octet, IEEE 802), unique per device and port. */
export function makeMac(deviceNumber: number, port: number): string {
  const bytes = [
    0x02,
    0x00,
    0x5e,
    (deviceNumber >> 8) & 255,
    deviceNumber & 255,
    port & 255,
  ];
  return bytes.map((b) => b.toString(16).padStart(2, "0")).join(":");
}

export function newDevice(
  kind: DeviceKind,
  number: number,
  name: string,
  x: number,
  y: number,
): Device {
  return {
    id: `${kind}-${number}`,
    kind,
    name,
    x,
    y,
    ifaces: Array.from({ length: PORT_COUNT[kind] }, (_, i) => ({
      name: PORTS[kind](i),
      mac: makeMac(number, i),
      ip: null,
      prefix: null,
    })),
    gateway: null,
    routes: [],
  };
}

export const device = (t: Topology, idOrName: string) =>
  t.devices.find((d) => d.id === idOrName || d.name === idOrName);

export function linkAt(t: Topology, end: End): Link | undefined {
  return t.links.find(
    (l) =>
      (l.a.device === end.device && l.a.iface === end.iface) ||
      (l.b.device === end.device && l.b.iface === end.iface),
  );
}

export function peerOf(link: Link, end: End): End {
  return link.a.device === end.device && link.a.iface === end.iface
    ? link.b
    : link.a;
}

export const freePort = (t: Topology, d: Device) =>
  d.ifaces.find((i) => !linkAt(t, { device: d.id, iface: i.name }));

/** Network address of an IP and prefix, as a number. */
export function networkOf(ip: number, prefix: number): number {
  return (ip & maskFor(prefix)) >>> 0;
}

export function sameSubnet(a: string, b: string, prefix: number): boolean {
  const x = parseIPv4(a);
  const y = parseIPv4(b);
  return (
    x !== null && y !== null && networkOf(x, prefix) === networkOf(y, prefix)
  );
}

/** True when two devices are joined by a cable, directly. */
export function cabled(t: Topology, a: string, b: string): boolean {
  return t.links.some(
    (l) =>
      (l.a.device === a && l.b.device === b) ||
      (l.a.device === b && l.b.device === a),
  );
}
