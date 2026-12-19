/**
 * A small, deterministic network simulator for the labs. It models what the Network Fundamentals
 * course teaches, frame by frame:
 *
 * - Ethernet switching: a switch learns the source MAC of every frame on the port it arrived on,
 *   forwards frames for known MACs out of one port, and floods broadcasts and unknown destinations
 *   out of every other port (transparent bridging, IEEE 802.1D).
 * - ARP (RFC 826): a broadcast request "who has this IP?", a unicast reply, and the receiver's
 *   "merge" rule for its cache. A packet waiting on ARP is queued, as RFC 1122 section 2.3.2.2 asks.
 * - IPv4 forwarding (RFC 791, RFC 1812): a host sends directly to its own subnet and everything else
 *   to its default gateway; a router picks the longest matching prefix and lowers the TTL by one.
 * - ICMP (RFC 792): echo request and reply, destination unreachable, and time exceeded.
 *
 * It is a teaching model, not a full stack: no VLANs, spanning tree, ARP ageing or IP options.
 * The same code runs in the browser for the animation and on the server for grading.
 */
import { parseIPv4, toIPv4 } from "@/modules/labs/subnet";
import {
  linkAt,
  networkOf,
  peerOf,
  type Device,
  type End,
  type Iface,
  type Topology,
} from "./topology";

export const BROADCAST = "ff:ff:ff:ff:ff:ff";

export type Arp = {
  op: "request" | "reply";
  senderMac: string;
  senderIp: string;
  targetMac: string;
  targetIp: string;
};
export type IcmpType =
  | "echo-request"
  | "echo-reply"
  | "dest-unreachable"
  | "time-exceeded";
export type Packet = { src: string; dst: string; ttl: number; icmp: IcmpType };
export type Frame = { src: string; dst: string; arp?: Arp; ip?: Packet };

export type Tone = "info" | "ok" | "warn" | "error";
export type SimEvent =
  | {
      tick: number;
      kind: "frame";
      link: string;
      from: End;
      to: End;
      frame: Frame;
      label: string;
    }
  | { tick: number; kind: "note"; device: string; text: string; tone: Tone };

/** What the network remembers between runs: switch MAC tables and ARP caches. */
export type SimState = {
  mac: Record<string, Record<string, string>>;
  arp: Record<string, Record<string, string>>;
};

export const emptyState = (): SimState => ({ mac: {}, arp: {} });

export type PingResult = {
  ok: boolean;
  /** One plain sentence on what happened. */
  summary: string;
  events: SimEvent[];
  state: SimState;
  /** Router names in the order the echo request passed through them. */
  hops: string[];
};

const MAX_EVENTS = 600;

const describe = (f: Frame): string => {
  if (f.arp) {
    return f.arp.op === "request"
      ? `ARP request: who has ${f.arp.targetIp}? Tell ${f.arp.senderIp}`
      : `ARP reply: ${f.arp.senderIp} is at ${f.arp.senderMac}`;
  }
  const p = f.ip!;
  const name = {
    "echo-request": "ICMP echo request",
    "echo-reply": "ICMP echo reply",
    "dest-unreachable": "ICMP destination unreachable",
    "time-exceeded": "ICMP time exceeded",
  }[p.icmp];
  return `${name} ${p.src} → ${p.dst} (TTL ${p.ttl})`;
};

const clone = (s: SimState): SimState => JSON.parse(JSON.stringify(s));

type Route = {
  network: number;
  prefix: number;
  iface: Iface;
  nextHop: string | null;
  connected: boolean;
};

/** The routes a device uses: connected subnets of its addressed ports, then static routes (or the default gateway). */
export function routesOf(d: Device): Route[] {
  const connected: Route[] = [];
  for (const i of d.ifaces) {
    const ip = i.ip ? parseIPv4(i.ip) : null;
    if (ip !== null && i.prefix !== null)
      connected.push({
        network: networkOf(ip, i.prefix),
        prefix: i.prefix,
        iface: i,
        nextHop: null,
        connected: true,
      });
  }
  const viaConnected = (hop: string) => {
    const n = parseIPv4(hop);
    return n === null
      ? undefined
      : connected.find((r) => networkOf(n, r.prefix) === r.network)?.iface;
  };
  const extra: Route[] = [];
  if (d.kind === "router") {
    for (const r of d.routes) {
      const net = parseIPv4(r.network);
      const iface = viaConnected(r.nextHop);
      if (net !== null && iface)
        extra.push({
          network: networkOf(net, r.prefix),
          prefix: r.prefix,
          iface,
          nextHop: r.nextHop,
          connected: false,
        });
    }
  } else if (d.gateway) {
    const iface = viaConnected(d.gateway);
    if (iface)
      extra.push({
        network: 0,
        prefix: 0,
        iface,
        nextHop: d.gateway,
        connected: false,
      });
  }
  return [...connected, ...extra];
}

/** Longest-prefix match (RFC 1812 section 5.2.4.3). */
export function lookup(d: Device, dst: string): Route | undefined {
  const n = parseIPv4(dst);
  if (n === null) return undefined;
  let best: Route | undefined;
  for (const r of routesOf(d)) {
    if (
      networkOf(n, r.prefix) === r.network &&
      (!best || r.prefix > best.prefix)
    )
      best = r;
  }
  return best;
}

/**
 * Sends one ping (a single ICMP echo request) from a device to an IPv4 address and records every
 * frame on every cable. The state passed in is not changed; the result carries the new state.
 */
export function ping(
  topology: Topology,
  before: SimState,
  fromId: string,
  target: string,
  ttl = 64,
): PingResult {
  const state = clone(before);
  const events: SimEvent[] = [];
  const hops: string[] = [];
  const devices = new Map(topology.devices.map((d) => [d.id, d]));
  const origin = devices.get(fromId);
  const queue: { tick: number; to: End; frame: Frame }[] = [];
  const pending = new Map<string, { iface: Iface; packets: Packet[] }>();
  let outcome: { ok: boolean; summary: string } | null = null;
  let firstProblem: string | null = null;
  let storm = false;

  const note = (
    tick: number,
    device: Device,
    text: string,
    tone: Tone = "info",
  ) => {
    events.push({
      tick,
      kind: "note",
      device: device.id,
      text: `${device.name}: ${text}`,
      tone,
    });
    if ((tone === "error" || tone === "warn") && !firstProblem)
      firstProblem = `${device.name}: ${text}`;
  };

  const transmit = (
    tick: number,
    device: Device,
    iface: Iface,
    frame: Frame,
  ) => {
    if (events.length > MAX_EVENTS) {
      storm = true;
      return;
    }
    const from = { device: device.id, iface: iface.name };
    const link = linkAt(topology, from);
    if (!link) {
      note(
        tick,
        device,
        `${iface.name} has no cable, so the frame goes nowhere.`,
        "warn",
      );
      return;
    }
    const to = peerOf(link, from);
    events.push({
      tick,
      kind: "frame",
      link: link.id,
      from,
      to,
      frame,
      label: describe(frame),
    });
    queue.push({ tick: tick + 1, to, frame });
  };

  const cacheOf = (d: Device) => (state.arp[d.id] ??= {});

  /** Hands a packet to the link layer: straight out if the next hop's MAC is known, otherwise after ARP. */
  const resolveAndSend = (
    tick: number,
    d: Device,
    iface: Iface,
    nextHop: string,
    packet: Packet,
  ) => {
    const known = cacheOf(d)[nextHop];
    if (known) {
      transmit(tick, d, iface, { src: iface.mac, dst: known, ip: packet });
      return;
    }
    const key = `${d.id}|${nextHop}`;
    const waiting = pending.get(key);
    if (waiting) {
      waiting.packets.push(packet);
      return;
    }
    pending.set(key, { iface, packets: [packet] });
    note(
      tick,
      d,
      `doesn't know the MAC address for ${nextHop}, so it asks with ARP and holds the packet.`,
    );
    transmit(tick, d, iface, {
      src: iface.mac,
      dst: BROADCAST,
      arp: {
        op: "request",
        senderMac: iface.mac,
        senderIp: iface.ip!,
        targetMac: "00:00:00:00:00:00",
        targetIp: nextHop,
      },
    });
  };

  /** Routes a packet that starts at, or passes through, a device. */
  const sendIp = (tick: number, d: Device, packet: Packet) => {
    const route = lookup(d, packet.dst);
    if (!route) {
      if (d.kind === "router") {
        note(
          tick,
          d,
          `has no route to ${packet.dst}, so it drops the packet.`,
          "error",
        );
        if (packet.icmp === "echo-request") {
          const back = lookup(d, packet.src);
          if (back)
            sendIp(tick, d, {
              src: back.iface.ip!,
              dst: packet.src,
              ttl: 64,
              icmp: "dest-unreachable",
            });
        }
      } else if (d.gateway) {
        note(
          tick,
          d,
          `${packet.dst} is not on its subnet, and its gateway ${d.gateway} is not on its subnet either.`,
          "error",
        );
      } else {
        note(
          tick,
          d,
          `${packet.dst} is not on its own subnet and it has no default gateway, so it can't send.`,
          "error",
        );
      }
      return;
    }
    const nextHop = route.nextHop ?? packet.dst;
    if (
      d.kind === "pc" &&
      packet.src === route.iface.ip &&
      packet.icmp === "echo-request"
    ) {
      note(
        tick,
        d,
        route.connected
          ? `${packet.dst} is on its own subnet, so it sends directly.`
          : `${packet.dst} is on another subnet, so it sends to its default gateway ${nextHop}.`,
      );
    }
    resolveAndSend(tick, d, route.iface, nextHop, packet);
  };

  const ownsIp = (d: Device, ip: string) => d.ifaces.some((i) => i.ip === ip);

  const receiveIp = (tick: number, d: Device, iface: Iface, packet: Packet) => {
    if (ownsIp(d, packet.dst)) {
      if (packet.icmp === "echo-request") {
        note(
          tick,
          d,
          `received the echo request and answers with an echo reply.`,
          "ok",
        );
        sendIp(tick, d, {
          src: packet.dst,
          dst: packet.src,
          ttl: 64,
          icmp: "echo-reply",
        });
      } else if (d.id === origin?.id) {
        if (packet.icmp === "echo-reply")
          outcome = {
            ok: true,
            summary: `Reply from ${packet.src}. The ping worked.`,
          };
        else if (packet.icmp === "time-exceeded")
          outcome = {
            ok: false,
            summary: `${packet.src} reported the TTL ran out before reaching ${target}.`,
          };
        else
          outcome = {
            ok: false,
            summary: `${packet.src} reported ${target} is unreachable.`,
          };
        note(tick, d, outcome.summary, outcome.ok ? "ok" : "error");
      }
      return;
    }
    if (d.kind !== "router") {
      note(
        tick,
        d,
        `got a packet for ${packet.dst}, which isn't its address. Hosts don't forward, so it drops it.`,
        "warn",
      );
      return;
    }
    if (
      packet.icmp === "echo-request" &&
      packet.src === origin?.ifaces[0]?.ip &&
      !hops.includes(d.name)
    )
      hops.push(d.name);
    const ttlLeft = packet.ttl - 1;
    if (ttlLeft <= 0) {
      note(
        tick,
        d,
        `the TTL reached 0, so it drops the packet and reports "time exceeded".`,
        "warn",
      );
      if (packet.icmp === "echo-request")
        sendIp(tick, d, {
          src: iface.ip!,
          dst: packet.src,
          ttl: 64,
          icmp: "time-exceeded",
        });
      return;
    }
    note(tick, d, `routes ${packet.dst} and lowers the TTL to ${ttlLeft}.`);
    sendIp(tick, d, { ...packet, ttl: ttlLeft });
  };

  const receiveArp = (tick: number, d: Device, iface: Iface, arp: Arp) => {
    if (!iface.ip) return;
    const cache = cacheOf(d);
    // RFC 826: update an existing entry for the sender; add one only if the request is for us.
    const merge = arp.senderIp in cache;
    if (merge) cache[arp.senderIp] = arp.senderMac;
    if (arp.targetIp !== iface.ip) {
      if (arp.op === "request")
        note(
          tick,
          d,
          `sees the ARP request is for ${arp.targetIp}, not its address, and ignores it.`,
        );
      return;
    }
    if (!merge) {
      cache[arp.senderIp] = arp.senderMac;
      note(tick, d, `learns ${arp.senderIp} is at ${arp.senderMac}.`);
    }
    if (arp.op === "request") {
      transmit(tick, d, iface, {
        src: iface.mac,
        dst: arp.senderMac,
        arp: {
          op: "reply",
          senderMac: iface.mac,
          senderIp: iface.ip,
          targetMac: arp.senderMac,
          targetIp: arp.senderIp,
        },
      });
    }
    const key = `${d.id}|${arp.senderIp}`;
    const waiting = pending.get(key);
    if (waiting) {
      pending.delete(key);
      for (const p of waiting.packets)
        transmit(tick, d, waiting.iface, {
          src: waiting.iface.mac,
          dst: arp.senderMac,
          ip: p,
        });
    }
  };

  const receive = (tick: number, to: End, frame: Frame) => {
    const d = devices.get(to.device)!;
    const iface = d.ifaces.find((i) => i.name === to.iface)!;
    if (d.kind === "switch") {
      const table = (state.mac[d.id] ??= {});
      if (table[frame.src] !== iface.name) {
        note(tick, d, `learns ${frame.src} is on ${iface.name}.`);
        table[frame.src] = iface.name;
      }
      const out = frame.dst === BROADCAST ? undefined : table[frame.dst];
      if (out === iface.name) {
        note(
          tick,
          d,
          `${frame.dst} is on the port the frame came from, so it filters (drops) it.`,
        );
      } else if (out) {
        note(
          tick,
          d,
          `knows ${frame.dst} is on ${out}, so it forwards out of that port only.`,
        );
        transmit(tick, d, d.ifaces.find((i) => i.name === out)!, frame);
      } else {
        note(
          tick,
          d,
          frame.dst === BROADCAST
            ? "floods the broadcast out of every other port."
            : `doesn't know ${frame.dst} yet, so it floods the frame out of every other port.`,
        );
        for (const port of d.ifaces)
          if (
            port.name !== iface.name &&
            linkAt(topology, { device: d.id, iface: port.name })
          )
            transmit(tick, d, port, frame);
      }
      return;
    }
    if (frame.dst !== BROADCAST && frame.dst !== iface.mac) {
      note(
        tick,
        d,
        `the frame is for ${frame.dst}, not its MAC, so its network card ignores it.`,
      );
      return;
    }
    if (frame.arp) receiveArp(tick, d, iface, frame.arp);
    else if (frame.ip) receiveIp(tick, d, iface, frame.ip);
  };

  // Start.
  if (!origin)
    return {
      ok: false,
      summary: "Pick a device to ping from.",
      events,
      state,
      hops,
    };
  if (parseIPv4(target) === null)
    return {
      ok: false,
      summary: `"${target}" is not an IPv4 address.`,
      events,
      state,
      hops,
    };
  const src =
    origin.kind === "router"
      ? lookup(origin, target)?.iface.ip
      : origin.ifaces[0]?.ip;
  if (origin.kind === "switch")
    return {
      ok: false,
      summary: "A switch has no IP address to ping from here. Ping from a PC.",
      events,
      state,
      hops,
    };
  if (!origin.ifaces.some((i) => i.ip && i.prefix !== null)) {
    return {
      ok: false,
      summary: `${origin.name} has no IP address yet. Give it one first.`,
      events,
      state,
      hops,
    };
  }
  if (ownsIp(origin, target))
    return {
      ok: true,
      summary: `${target} is ${origin.name}'s own address, so it answers itself.`,
      events,
      state,
      hops,
    };
  if (!src) {
    note(0, origin, `has no route to ${target}.`, "error");
    return {
      ok: false,
      summary: firstProblem ?? `No route to ${target}.`,
      events,
      state,
      hops,
    };
  }
  sendIp(0, origin, { src, dst: target, ttl, icmp: "echo-request" });

  while (queue.length && !storm) {
    queue.sort((a, b) => a.tick - b.tick);
    const next = queue.shift()!;
    receive(next.tick, next.to, next.frame);
  }

  const endTick = events.reduce((m, e) => Math.max(m, e.tick), 0);
  for (const [key, w] of pending) {
    const d = devices.get(key.split("|")[0])!;
    note(
      endTick + 1,
      d,
      `got no ARP reply for ${key.split("|")[1]}, so it gives up and drops the packet.`,
      "error",
    );
    void w;
  }
  if (storm) {
    outcome = {
      ok: false,
      summary:
        "Broadcast storm: frames loop forever between switches. Remove the extra cable that makes a loop.",
    };
  }
  outcome ??= {
    ok: false,
    summary: firstProblem ? `No reply. ${firstProblem}` : "No reply came back.",
  };
  return { ...outcome, events, state, hops };
}

/** Runs a series of pings from a fresh network, as the grader does with the learner's history. */
export function replay(
  topology: Topology,
  runs: { from: string; to: string }[],
): { state: SimState; results: PingResult[] } {
  let state = emptyState();
  const results: PingResult[] = [];
  for (const r of runs) {
    const res = ping(topology, state, r.from, r.to);
    state = res.state;
    results.push(res);
  }
  return { state, results };
}

export { toIPv4 };
