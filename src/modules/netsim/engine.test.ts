import { describe, expect, it } from "vitest";
import { BROADCAST, emptyState, lookup, ping, replay } from "./engine";
import { newDevice, type Device, type Topology } from "./topology";

function pc(
  n: number,
  name: string,
  ip: string | null,
  prefix = 24,
  gateway: string | null = null,
): Device {
  const d = newDevice("pc", n, name, 0, 0);
  d.ifaces[0].ip = ip;
  d.ifaces[0].prefix = ip ? prefix : null;
  d.gateway = gateway;
  return d;
}
const sw = (n: number, name = `SW${n}`) => newDevice("switch", n, name, 0, 0);
function router(n: number, name: string, addrs: (string | null)[]): Device {
  const d = newDevice("router", n, name, 0, 0);
  addrs.forEach((a, i) => {
    if (a) {
      const [ip, p] = a.split("/");
      d.ifaces[i].ip = ip;
      d.ifaces[i].prefix = Number(p);
    }
  });
  return d;
}
let linkNo = 0;
const cable = (a: Device, ai: string, b: Device, bi: string) => ({
  id: `l-${++linkNo}`,
  a: { device: a.id, iface: ai },
  b: { device: b.id, iface: bi },
});

function lan(): Topology {
  const a = pc(1, "PC1", "192.168.1.10");
  const b = pc(2, "PC2", "192.168.1.20");
  const c = pc(3, "PC3", "192.168.1.30");
  const s = sw(10);
  return {
    devices: [a, b, c, s],
    links: [
      cable(a, "eth0", s, "port 1"),
      cable(b, "eth0", s, "port 2"),
      cable(c, "eth0", s, "port 3"),
    ],
  };
}

function routed(
  gw1: string | null = "192.168.1.1",
  gw2: string | null = "192.168.2.1",
): Topology {
  const a = pc(1, "PC1", "192.168.1.10", 24, gw1);
  const b = pc(2, "PC2", "192.168.2.20", 24, gw2);
  const s1 = sw(10, "SW1");
  const s2 = sw(11, "SW2");
  const r = router(20, "R1", ["192.168.1.1/24", "192.168.2.1/24"]);
  return {
    devices: [a, b, s1, s2, r],
    links: [
      cable(a, "eth0", s1, "port 1"),
      cable(s1, "port 2", r, "Gi0/0"),
      cable(r, "Gi0/1", s2, "port 1"),
      cable(s2, "port 2", b, "eth0"),
    ],
  };
}

describe("switching and ARP on one LAN", () => {
  it("pings across a switch: ARP request flooded, reply and echo forwarded", () => {
    const t = lan();
    const r = ping(t, emptyState(), "pc-1", "192.168.1.20");
    expect(r.ok).toBe(true);
    const frames = r.events.filter((e) => e.kind === "frame");
    // The broadcast ARP request reaches PC2 and PC3, so it crosses 3 cables.
    const arpReq = frames.filter(
      (e) => e.kind === "frame" && e.frame.arp?.op === "request",
    );
    expect(arpReq).toHaveLength(3);
    expect(
      arpReq.every((e) => e.kind === "frame" && e.frame.dst === BROADCAST),
    ).toBe(true);
    // The ARP reply is unicast: PC2 to switch, switch to PC1 only.
    const arpRep = frames.filter(
      (e) => e.kind === "frame" && e.frame.arp?.op === "reply",
    );
    expect(arpRep).toHaveLength(2);
    // The switch has learned PC1 and PC2 but never heard from PC3.
    expect(Object.keys(r.state.mac["switch-10"]).sort()).toEqual(
      [t.devices[0].ifaces[0].mac, t.devices[1].ifaces[0].mac].sort(),
    );
    expect(r.state.mac["switch-10"][t.devices[0].ifaces[0].mac]).toBe("port 1");
    // Both ends now have each other in their ARP caches; PC3 does not (RFC 826: only the target adds).
    expect(r.state.arp["pc-1"]["192.168.1.20"]).toBe(
      t.devices[1].ifaces[0].mac,
    );
    expect(r.state.arp["pc-2"]["192.168.1.10"]).toBe(
      t.devices[0].ifaces[0].mac,
    );
    expect(r.state.arp["pc-3"] ?? {}).toEqual({});
  });

  it("does not ARP again once the cache is warm", () => {
    const t = lan();
    const first = ping(t, emptyState(), "pc-1", "192.168.1.20");
    const second = ping(t, first.state, "pc-1", "192.168.1.20");
    expect(second.ok).toBe(true);
    expect(second.events.some((e) => e.kind === "frame" && e.frame.arp)).toBe(
      false,
    );
    // Echo request and reply each cross two cables.
    expect(second.events.filter((e) => e.kind === "frame")).toHaveLength(4);
  });

  it("does not change the state it was given", () => {
    const s = emptyState();
    ping(lan(), s, "pc-1", "192.168.1.20");
    expect(s).toEqual(emptyState());
  });

  it("fails with no reply when the target is not there", () => {
    const r = ping(lan(), emptyState(), "pc-1", "192.168.1.99");
    expect(r.ok).toBe(false);
    expect(r.summary).toMatch(/no ARP reply/i);
  });

  it("explains an unplugged cable", () => {
    const t = lan();
    t.links = t.links.slice(1);
    const r = ping(t, emptyState(), "pc-1", "192.168.1.20");
    expect(r.ok).toBe(false);
    expect(r.summary).toMatch(/no cable/i);
  });

  it("refuses to ping from a PC with no address", () => {
    const t = lan();
    t.devices[0].ifaces[0].ip = null;
    t.devices[0].ifaces[0].prefix = null;
    expect(ping(t, emptyState(), "pc-1", "192.168.1.20").summary).toMatch(
      /no IP address/,
    );
  });

  it("detects a broadcast storm from a switching loop", () => {
    const t = lan();
    const s2 = sw(11);
    t.devices.push(s2);
    t.links.push(
      cable(t.devices[3], "port 4", s2, "port 1"),
      cable(t.devices[3], "port 5", s2, "port 2"),
    );
    const r = ping(t, emptyState(), "pc-1", "192.168.1.20");
    expect(r.summary).toMatch(/storm/i);
  });
});

describe("routing", () => {
  it("pings across a router via the default gateways", () => {
    const t = routed();
    const r = ping(t, emptyState(), "pc-1", "192.168.2.20");
    expect(r.ok).toBe(true);
    expect(r.hops).toEqual(["R1"]);
    // PC1 resolves its gateway, not PC2, with ARP.
    expect(r.state.arp["pc-1"]["192.168.1.1"]).toBe(t.devices[4].ifaces[0].mac);
    expect(r.state.arp["pc-1"]["192.168.2.20"]).toBeUndefined();
    // The echo request leaves PC1 addressed to the router's MAC, with TTL 64, and reaches PC2 with TTL 63.
    const echoes = r.events.filter(
      (e) => e.kind === "frame" && e.frame.ip?.icmp === "echo-request",
    );
    expect(echoes[0].kind === "frame" && echoes[0].frame.dst).toBe(
      t.devices[4].ifaces[0].mac,
    );
    expect(
      echoes.at(-1)!.kind === "frame" && echoes.at(-1)!.kind === "frame"
        ? (echoes.at(-1) as { frame: { ip: { ttl: number } } }).frame.ip.ttl
        : 0,
    ).toBe(63);
  });

  it("fails without a default gateway and says why", () => {
    const r = ping(routed(null), emptyState(), "pc-1", "192.168.2.20");
    expect(r.ok).toBe(false);
    expect(r.summary).toMatch(/no default gateway/);
  });

  it("fails when only the far side lacks a gateway (the reply can't come back)", () => {
    const r = ping(
      routed("192.168.1.1", null),
      emptyState(),
      "pc-1",
      "192.168.2.20",
    );
    expect(r.ok).toBe(false);
    expect(r.summary).toMatch(/PC2.*no default gateway/);
  });

  it("reports time exceeded when the TTL runs out", () => {
    const r = ping(routed(), emptyState(), "pc-1", "192.168.2.20", 1);
    expect(r.ok).toBe(false);
    expect(r.summary).toMatch(/TTL ran out/);
  });

  it("returns destination unreachable from a router with no route", () => {
    const r = ping(routed(), emptyState(), "pc-1", "10.9.9.9");
    expect(r.ok).toBe(false);
    expect(r.summary).toMatch(/unreachable/);
  });

  it("chooses the longest matching prefix", () => {
    const r = router(30, "R9", ["10.0.0.1/30", "10.0.1.1/30"]);
    r.routes = [
      { network: "172.16.0.0", prefix: 16, nextHop: "10.0.0.2" },
      { network: "172.16.5.0", prefix: 24, nextHop: "10.0.1.2" },
    ];
    expect(lookup(r, "172.16.5.9")?.nextHop).toBe("10.0.1.2");
    expect(lookup(r, "172.16.9.9")?.nextHop).toBe("10.0.0.2");
    expect(lookup(r, "8.8.8.8")).toBeUndefined();
  });

  it("replays a history from a fresh state", () => {
    const { state, results } = replay(lan(), [
      { from: "pc-1", to: "192.168.1.20" },
      { from: "pc-3", to: "192.168.1.10" },
    ]);
    expect(results.every((r) => r.ok)).toBe(true);
    expect(Object.keys(state.mac["switch-10"])).toHaveLength(3);
  });
});
