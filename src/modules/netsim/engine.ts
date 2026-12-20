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
 *   to its default gateway; a router picks the longest matching prefix (connected or static route)
 *   and lowers the TTL by one.
 * - ICMP (RFC 792): echo request and reply, destination unreachable (network and port), and time
 *   exceeded. Routers never send an ICMP error about an ICMP error (RFC 1812 section 4.3.2.7).
 * - Traceroute: echo requests with TTL 1, 2, 3 and so on; each router where the TTL runs out answers
 *   "time exceeded", which reveals the path (the method Windows tracert uses).
 * - DNS (RFC 1034, RFC 1035): a host asks its DNS server for a name's A record over UDP port 53 and
 *   gets the address or "no such name" (NXDOMAIN). A host with no DNS service answers "port
 *   unreachable".
 *
 * It is a teaching model, not a full stack: no VLANs, spanning tree, ARP or DNS caching timeouts,
 * recursion between DNS servers, or IP options. The same code runs in the browser for the animation
 * and on the server for grading.
 */
import { parseIPv4, toIPv4 } from "@/modules/labs/subnet";
import { linkAt, networkOf, peerOf, type Device, type End, type Iface, type Topology } from "./topology";

export const BROADCAST = "ff:ff:ff:ff:ff:ff";

export type Arp = { op: "request" | "reply"; senderMac: string; senderIp: string; targetMac: string; targetIp: string };
export type IcmpType = "echo-request" | "echo-reply" | "dest-unreachable" | "port-unreachable" | "time-exceeded";
export type Dns = { op: "query" | "response"; name: string; answer: string | null };
/** An IPv4 packet carrying either an ICMP message or a DNS message (UDP port 53). */
export type Packet = { src: string; dst: string; ttl: number; icmp?: IcmpType; dns?: Dns };
export type Frame = { src: string; dst: string; arp?: Arp; ip?: Packet };

export type Tone = "info" | "ok" | "warn" | "error";
export type SimEvent =
  | { tick: number; kind: "frame"; link: string; from: End; to: End; frame: Frame; label: string }
  | { tick: number; kind: "note"; device: string; text: string; tone: Tone };

/** What the network remembers between runs: switch MAC tables and ARP caches. */
export type SimState = {
  mac: Record<string, Record<string, string>>;
  arp: Record<string, Record<string, string>>;
};

export const emptyState = (): SimState => ({ mac: {}, arp: {} });

export type TraceHop = { ttl: number; address: string | null; device: string | null };

export type PingResult = {
  ok: boolean;
  /** One plain sentence on what happened. */
  summary: string;
  events: SimEvent[];
  state: SimState;
  /** Router names in the order the probe passed through them. */
  hops: string[];
  /** The address a name resolved to, when the target was a name. */
  resolved?: string;
  /** Traceroute's answers, one per TTL tried. */
  trace?: TraceHop[];
};

export type Command = "ping" | "traceroute";

const MAX_EVENTS = 600;
const isIcmpError = (p: Packet) => p.icmp === "dest-unreachable" || p.icmp === "port-unreachable" || p.icmp === "time-exceeded";
export const isAddress = (s: string) => parseIPv4(s) !== null;
export const normaliseName = (s: string) => s.trim().toLowerCase().replace(/\.$/, "");

const describe = (f: Frame): string => {
  if (f.arp) {
    return f.arp.op === "request"
      ? `ARP request: who has ${f.arp.targetIp}? Tell ${f.arp.senderIp}`
      : `ARP reply: ${f.arp.senderIp} is at ${f.arp.senderMac}`;
  }
  const p = f.ip!;
  if (p.dns) {
    if (p.dns.op === "query") return `DNS query ${p.src} → ${p.dst}: address of ${p.dns.name}?`;
    return p.dns.answer
      ? `DNS response ${p.src} → ${p.dst}: ${p.dns.name} is ${p.dns.answer}`
      : `DNS response ${p.src} → ${p.dst}: no such name (NXDOMAIN)`;
  }
  const name = {
    "echo-request": "ICMP echo request",
    "echo-reply": "ICMP echo reply",
    "dest-unreachable": "ICMP destination unreachable",
    "port-unreachable": "ICMP port unreachable",
    "time-exceeded": "ICMP time exceeded",
  }[p.icmp!];
  return `${name} ${p.src} → ${p.dst} (TTL ${p.ttl})`;
};

const clone = (s: SimState): SimState => JSON.parse(JSON.stringify(s));

export type Route = { network: number; prefix: number; iface: Iface; nextHop: string | null; connected: boolean };

/** The routes a device uses: connected subnets of its addressed ports, then static routes (or the default gateway). */
export function routesOf(d: Device): Route[] {
  const connected: Route[] = [];
  for (const i of d.ifaces) {
    const ip = i.ip ? parseIPv4(i.ip) : null;
    if (ip !== null && i.prefix !== null) connected.push({ network: networkOf(ip, i.prefix), prefix: i.prefix, iface: i, nextHop: null, connected: true });
  }
  const viaConnected = (hop: string) => {
    const n = parseIPv4(hop);
    return n === null ? undefined : connected.find((r) => networkOf(n, r.prefix) === r.network)?.iface;
  };
  const extra: Route[] = [];
  if (d.kind === "router") {
    for (const r of d.routes) {
      const net = parseIPv4(r.network);
      const iface = viaConnected(r.nextHop);
      if (net !== null && iface) extra.push({ network: networkOf(net, r.prefix), prefix: r.prefix, iface, nextHop: r.nextHop, connected: false });
    }
  } else if (d.gateway) {
    const iface = viaConnected(d.gateway);
    if (iface) extra.push({ network: 0, prefix: 0, iface, nextHop: d.gateway, connected: false });
  }
  return [...connected, ...extra];
}

/** Longest-prefix match (RFC 1812 section 5.2.4.3). */
export function lookup(d: Device, dst: string): Route | undefined {
  const n = parseIPv4(dst);
  if (n === null) return undefined;
  let best: Route | undefined;
  for (const r of routesOf(d)) {
    if (networkOf(n, r.prefix) === r.network && (!best || r.prefix > best.prefix)) best = r;
  }
  return best;
}

/** What came back to the device that sent the first packet, if anything. */
type Arrival = { packet: Packet; from: string };
type Delivery = { events: SimEvent[]; state: SimState; arrival: Arrival | null; problem: string | null; storm: boolean; hops: string[] };

/**
 * Sends one packet from a device and runs the network until nothing is left to deliver. Records
 * every frame on every cable, and what (if anything) came back to the sender.
 */
function deliver(topology: Topology, before: SimState, origin: Device, first: Packet): Delivery {
  const state = clone(before);
  const events: SimEvent[] = [];
  const hops: string[] = [];
  const devices = new Map(topology.devices.map((d) => [d.id, d]));
  const queue: { tick: number; to: End; frame: Frame }[] = [];
  const pending = new Map<string, { iface: Iface; packets: Packet[] }>();
  let arrival: Arrival | null = null;
  let problem: string | null = null;
  let storm = false;

  const note = (tick: number, device: Device, text: string, tone: Tone = "info") => {
    events.push({ tick, kind: "note", device: device.id, text: `${device.name}: ${text}`, tone });
    if ((tone === "error" || tone === "warn") && !problem) problem = `${device.name}: ${text}`;
  };

  const transmit = (tick: number, device: Device, iface: Iface, frame: Frame) => {
    if (events.length > MAX_EVENTS) {
      storm = true;
      return;
    }
    const from = { device: device.id, iface: iface.name };
    const link = linkAt(topology, from);
    if (!link) {
      note(tick, device, `${iface.name} has no cable, so the frame goes nowhere.`, "warn");
      return;
    }
    const to = peerOf(link, from);
    events.push({ tick, kind: "frame", link: link.id, from, to, frame, label: describe(frame) });
    queue.push({ tick: tick + 1, to, frame });
  };

  const cacheOf = (d: Device) => (state.arp[d.id] ??= {});

  /** Hands a packet to the link layer: straight out if the next hop's MAC is known, otherwise after ARP. */
  const resolveAndSend = (tick: number, d: Device, iface: Iface, nextHop: string, packet: Packet) => {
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
    note(tick, d, `doesn't know the MAC address for ${nextHop}, so it asks with ARP and holds the packet.`);
    transmit(tick, d, iface, {
      src: iface.mac,
      dst: BROADCAST,
      arp: { op: "request", senderMac: iface.mac, senderIp: iface.ip!, targetMac: "00:00:00:00:00:00", targetIp: nextHop },
    });
  };

  /** Sends an ICMP error about `packet` back to its source, unless the packet is itself an ICMP error. */
  const icmpError = (tick: number, d: Device, from: string | null | undefined, packet: Packet, type: IcmpType) => {
    if (isIcmpError(packet) || !from) return;
    sendIp(tick, d, { src: from, dst: packet.src, ttl: 64, icmp: type });
  };

  /** Routes a packet that starts at, or passes through, a device. */
  const sendIp = (tick: number, d: Device, packet: Packet) => {
    const route = lookup(d, packet.dst);
    if (!route) {
      if (d.kind === "router") {
        note(tick, d, `has no route to ${packet.dst}, so it drops the packet.`, "error");
        icmpError(tick, d, lookup(d, packet.src)?.iface.ip, packet, "dest-unreachable");
      } else if (d.gateway) {
        note(tick, d, `${packet.dst} is not on its subnet, and its gateway ${d.gateway} is not on its subnet either.`, "error");
      } else {
        note(tick, d, `${packet.dst} is not on its own subnet and it has no default gateway, so it can't send.`, "error");
      }
      return;
    }
    const nextHop = route.nextHop ?? packet.dst;
    if (d.id === origin.id && packet === first) {
      note(
        tick,
        d,
        route.connected
          ? `${packet.dst} is on its own subnet, so it sends directly.`
          : d.kind === "router"
            ? `its route to ${packet.dst} goes through ${nextHop}.`
            : `${packet.dst} is on another subnet, so it sends to its default gateway ${nextHop}.`,
      );
    }
    resolveAndSend(tick, d, route.iface, nextHop, packet);
  };

  const ownsIp = (d: Device, ip: string) => d.ifaces.some((i) => i.ip === ip);

  const receiveIp = (tick: number, d: Device, iface: Iface, packet: Packet) => {
    if (ownsIp(d, packet.dst)) {
      if (packet.icmp === "echo-request") {
        note(tick, d, `received the echo request and answers with an echo reply.`, "ok");
        sendIp(tick, d, { src: packet.dst, dst: packet.src, ttl: 64, icmp: "echo-reply" });
      } else if (packet.dns?.op === "query") {
        const records = d.records ?? [];
        if (records.length === 0) {
          note(tick, d, `isn't running a DNS server, so it answers "port unreachable".`, "warn");
          icmpError(tick, d, packet.dst, packet, "port-unreachable");
          return;
        }
        const name = normaliseName(packet.dns.name);
        const answer = records.find((r) => normaliseName(r.name) === name)?.ip ?? null;
        note(tick, d, answer ? `looks up ${name} and finds ${answer}.` : `has no record for ${name}, so it answers "no such name".`, answer ? "ok" : "warn");
        sendIp(tick, d, { src: packet.dst, dst: packet.src, ttl: 64, dns: { op: "response", name, answer } });
      } else if (d.id === origin.id) {
        arrival = { packet, from: packet.src };
      }
      return;
    }
    if (d.kind !== "router") {
      note(tick, d, `got a packet for ${packet.dst}, which isn't its address. Hosts don't forward, so it drops it.`, "warn");
      return;
    }
    if (packet.src === first.src && !isIcmpError(packet)) hops.push(d.name);
    const ttlLeft = packet.ttl - 1;
    if (ttlLeft <= 0) {
      note(tick, d, `the TTL reached 0, so it drops the packet and reports "time exceeded".`, "warn");
      icmpError(tick, d, iface.ip, packet, "time-exceeded");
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
      if (arp.op === "request") note(tick, d, `sees the ARP request is for ${arp.targetIp}, not its address, and ignores it.`);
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
        arp: { op: "reply", senderMac: iface.mac, senderIp: iface.ip, targetMac: arp.senderMac, targetIp: arp.senderIp },
      });
    }
    const key = `${d.id}|${arp.senderIp}`;
    const waiting = pending.get(key);
    if (waiting) {
      pending.delete(key);
      for (const p of waiting.packets) transmit(tick, d, waiting.iface, { src: waiting.iface.mac, dst: arp.senderMac, ip: p });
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
        note(tick, d, `${frame.dst} is on the port the frame came from, so it filters (drops) it.`);
      } else if (out) {
        note(tick, d, `knows ${frame.dst} is on ${out}, so it forwards out of that port only.`);
        transmit(tick, d, d.ifaces.find((i) => i.name === out)!, frame);
      } else {
        note(tick, d, frame.dst === BROADCAST ? "floods the broadcast out of every other port." : `doesn't know ${frame.dst} yet, so it floods the frame out of every other port.`);
        for (const port of d.ifaces) if (port.name !== iface.name && linkAt(topology, { device: d.id, iface: port.name })) transmit(tick, d, port, frame);
      }
      return;
    }
    if (frame.dst !== BROADCAST && frame.dst !== iface.mac) {
      note(tick, d, `the frame is for ${frame.dst}, not its MAC, so its network card ignores it.`);
      return;
    }
    if (frame.arp) receiveArp(tick, d, iface, frame.arp);
    else if (frame.ip) receiveIp(tick, d, iface, frame.ip);
  };

  sendIp(0, origin, first);
  while (queue.length && !storm) {
    queue.sort((a, b) => a.tick - b.tick);
    const next = queue.shift()!;
    receive(next.tick, next.to, next.frame);
  }
  const endTick = events.reduce((m, e) => Math.max(m, e.tick), 0);
  for (const key of pending.keys()) {
    const [id, ip] = key.split("|");
    note(endTick + 1, devices.get(id)!, `got no ARP reply for ${ip}, so it gives up and drops the packet.`, "error");
  }
  return { events, state, arrival, problem, storm, hops };
}

const STORM = "Broadcast storm: frames loop forever between switches. Remove the extra cable that makes a loop.";

/** The checks every command makes before sending: a real source device with an address. */
function start(topology: Topology, fromId: string): { origin: Device } | { error: string } {
  const origin = topology.devices.find((d) => d.id === fromId);
  if (!origin) return { error: "Pick a device to send from." };
  if (origin.kind === "switch") return { error: "A switch has no IP address to send from here. Use a PC, server or router." };
  if (!origin.ifaces.some((i) => i.ip && i.prefix !== null)) return { error: `${origin.name} has no IP address yet. Give it one first.` };
  return { origin };
}

const sourceFor = (origin: Device, target: string) => (origin.kind === "router" ? lookup(origin, target)?.iface.ip : origin.ifaces[0]?.ip) ?? null;

/** Appends a later run's events after the ones already shown, so they play in order. */
function append(into: SimEvent[], more: SimEvent[]) {
  const offset = into.length ? into.reduce((m, e) => Math.max(m, e.tick), 0) + 1 : 0;
  for (const e of more) into.push({ ...e, tick: e.tick + offset });
}

function sendEcho(topology: Topology, before: SimState, origin: Device, target: string, ttl: number) {
  const src = sourceFor(origin, target);
  if (!src) return null;
  return deliver(topology, before, origin, { src, dst: target, ttl, icmp: "echo-request" });
}

/**
 * Sends one ping (a single ICMP echo request) from a device to an IPv4 address and records every
 * frame on every cable. The state passed in is not changed; the result carries the new state.
 */
export function ping(topology: Topology, before: SimState, fromId: string, target: string, ttl = 64): PingResult {
  const empty = { events: [], state: before, hops: [] };
  const s = start(topology, fromId);
  if ("error" in s) return { ok: false, summary: s.error, ...empty };
  if (!isAddress(target)) return { ok: false, summary: `"${target}" is not an IPv4 address.`, ...empty };
  if (s.origin.ifaces.some((i) => i.ip === target)) return { ok: true, summary: `${target} is ${s.origin.name}'s own address, so it answers itself.`, ...empty };
  const d = sendEcho(topology, before, s.origin, target, ttl);
  if (!d) return { ok: false, summary: `${s.origin.name} has no route to ${target}.`, ...empty };
  const { events, state, hops } = d;
  if (d.storm) return { ok: false, summary: STORM, events, state, hops };
  const a = d.arrival as Arrival | null;
  if (a?.packet.icmp === "echo-reply") return { ok: true, summary: `Reply from ${a.from}. The ping worked.`, events, state, hops };
  if (a?.packet.icmp === "time-exceeded") return { ok: false, summary: `${a.from} reported the TTL ran out before reaching ${target}.`, events, state, hops };
  if (a?.packet.icmp === "dest-unreachable") return { ok: false, summary: `${a.from} reported ${target} is unreachable.`, events, state, hops };
  return { ok: false, summary: d.problem ? `No reply. ${d.problem}` : "No reply came back.", events, state, hops };
}

/**
 * Traceroute: sends echo requests with TTL 1, 2, 3 and so on, up to `maxHops`, and lists who answered
 * each one. Stops at the destination's echo reply or a "destination unreachable".
 */
export function traceroute(topology: Topology, before: SimState, fromId: string, target: string, maxHops = 8): PingResult {
  const s = start(topology, fromId);
  if ("error" in s) return { ok: false, summary: s.error, events: [], state: before, hops: [] };
  if (!isAddress(target)) return { ok: false, summary: `"${target}" is not an IPv4 address.`, events: [], state: before, hops: [] };
  const owner = (ip: string) => topology.devices.find((d) => d.ifaces.some((i) => i.ip === ip))?.name ?? null;
  const events: SimEvent[] = [];
  const trace: TraceHop[] = [];
  let state = before;
  let hops: string[] = [];
  for (let ttl = 1; ttl <= maxHops; ttl++) {
    const d = sendEcho(topology, state, s.origin, target, ttl);
    if (!d) return { ok: false, summary: `${s.origin.name} has no route to ${target}.`, events, state, hops, trace };
    append(events, [{ tick: 0, kind: "note", device: s.origin.id, text: `${s.origin.name}: sends probe ${ttl} with TTL ${ttl}.`, tone: "info" }, ...d.events]);
    state = d.state;
    hops = d.hops;
    if (d.storm) return { ok: false, summary: STORM, events, state, hops, trace };
    const a = d.arrival as Arrival | null;
    trace.push({ ttl, address: a?.from ?? null, device: a ? owner(a.from) : null });
    if (a?.packet.icmp === "echo-reply") {
      return { ok: true, summary: `Reached ${target} in ${ttl} hop${ttl === 1 ? "" : "s"}.`, events, state, hops, trace };
    }
    if (!a || a.packet.icmp === "dest-unreachable") {
      const why = a ? `${a.from} reported ${target} is unreachable.` : (d.problem ?? "No answer came back.");
      return { ok: false, summary: `Traceroute stopped at hop ${ttl}. ${why}`, events, state, hops, trace };
    }
  }
  const looping = new Set(trace.map((t) => t.address)).size < trace.length;
  return {
    ok: false,
    summary: looping
      ? `Didn't reach ${target} in ${maxHops} hops, and the same routers keep answering: a routing loop.`
      : `Didn't reach ${target} in ${maxHops} hops.`,
    events,
    state,
    hops,
    trace,
  };
}

/** Asks the device's DNS server for a name's address (an A record query over UDP port 53). */
export function resolveName(topology: Topology, before: SimState, fromId: string, name: string): PingResult & { answer: string | null } {
  const fail = (summary: string, extra: Partial<PingResult> = {}) => ({ ok: false, summary, events: [], state: before, hops: [], answer: null, ...extra });
  const s = start(topology, fromId);
  if ("error" in s) return fail(s.error);
  const server = s.origin.dnsServer;
  if (!server) return fail(`${s.origin.name} has no DNS server set, so it can't look up ${name}.`);
  const src = sourceFor(s.origin, server);
  if (!src) return fail(`${s.origin.name} has no route to its DNS server ${server}.`);
  const d = deliver(topology, before, s.origin, { src, dst: server, ttl: 64, dns: { op: "query", name: normaliseName(name), answer: null } });
  const base = { events: d.events, state: d.state, hops: d.hops };
  if (d.storm) return fail(STORM, base);
  const a = d.arrival as Arrival | null;
  if (a?.packet.dns) {
    const answer = a.packet.dns.answer;
    return answer
      ? { ok: true, summary: `${server} says ${normaliseName(name)} is ${answer}.`, ...base, answer }
      : { ok: false, summary: `${server} has no record for ${normaliseName(name)} (NXDOMAIN).`, ...base, answer: null };
  }
  if (a?.packet.icmp === "port-unreachable") return fail(`${server} isn't a DNS server: it answered "port unreachable".`, base);
  if (a?.packet.icmp) return fail(`${a.from} reported the DNS server ${server} is unreachable.`, base);
  return fail(d.problem ? `No answer from the DNS server. ${d.problem}` : "No answer from the DNS server.", base);
}

const NAME = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.?$/i;
export const isName = (s: string) => s.trim().length <= 63 && NAME.test(s.trim()) && !isAddress(s);

/** Runs ping or traceroute to an address or a name; a name is looked up with DNS first. */
export function runCommand(topology: Topology, before: SimState, fromId: string, target: string, command: Command = "ping"): PingResult {
  const go = (t: string, s: SimState) => (command === "traceroute" ? traceroute(topology, s, fromId, t) : ping(topology, s, fromId, t));
  if (isAddress(target)) return go(target, before);
  if (!isName(target)) return { ok: false, summary: `"${target}" is neither an IPv4 address nor a valid name.`, events: [], state: before, hops: [] };
  const found = resolveName(topology, before, fromId, target);
  if (!found.ok || !found.answer) return { ...found, summary: `Couldn't look up the name. ${found.summary}` };
  const then = go(found.answer, found.state);
  const events = [...found.events];
  append(events, then.events);
  return { ...then, events, resolved: found.answer };
}

export type Run = { from: string; to: string; command?: Command };

/** Runs a series of commands from a fresh network, as the grader does with the learner's history. */
export function replay(topology: Topology, runs: Run[]): { state: SimState; results: PingResult[] } {
  let state = emptyState();
  const results: PingResult[] = [];
  for (const r of runs) {
    const res = runCommand(topology, state, r.from, r.to, r.command ?? "ping");
    state = res.state;
    results.push(res);
  }
  return { state, results };
}

export { toIPv4 };
