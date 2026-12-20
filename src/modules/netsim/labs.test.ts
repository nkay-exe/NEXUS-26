import { describe, expect, it } from "vitest";
import { LABS, getLab, runChecks, shapeProblem } from "./labs";
import { topologySchema, type Topology } from "./topology";

const lab = (slug: string) => getLab(slug)!;
const setIp = (t: Topology, name: string, ip: string, prefix = 24) => {
  const d = t.devices.find((x) => x.name === name)!;
  d.ifaces[0].ip = ip;
  d.ifaces[0].prefix = prefix;
};
const id = (t: Topology, name: string) =>
  t.devices.find((x) => x.name === name)!.id;

describe("lab definitions", () => {
  it("start valid and with every task incomplete", () => {
    for (const l of LABS) {
      const t = l.start();
      expect(topologySchema.safeParse(t).success, l.slug).toBe(true);
      const results = runChecks(l, t, []);
      expect(
        Object.values(results).some((r) => r.ok),
        l.slug,
      ).toBe(false);
      expect(new Set(l.tasks.map((x) => x.id)).size).toBe(l.tasks.length);
    }
  });
});

describe("first-network", () => {
  it("passes every check once cabled, addressed and pinged", () => {
    const l = lab("first-network");
    const t = l.start();
    t.links.push(
      {
        id: "a",
        a: { device: id(t, "PC1"), iface: "eth0" },
        b: { device: id(t, "SW1"), iface: "port 1" },
      },
      {
        id: "b",
        a: { device: id(t, "PC2"), iface: "eth0" },
        b: { device: id(t, "SW1"), iface: "port 2" },
      },
    );
    setIp(t, "PC1", "192.168.1.10");
    setIp(t, "PC2", "192.168.1.20");
    const r = runChecks(l, t, [{ from: id(t, "PC1"), to: "192.168.1.20" }]);
    expect(Object.values(r).every((x) => x.ok)).toBe(true);
  });

  it("rejects different subnets, duplicates and network addresses with a hint", () => {
    const l = lab("first-network");
    const t = l.start();
    setIp(t, "PC1", "192.168.1.10");
    setIp(t, "PC2", "192.168.2.20");
    expect(runChecks(l, t, []).address.hint).toMatch(/different subnets/);
    setIp(t, "PC2", "192.168.1.10");
    expect(runChecks(l, t, []).address.hint).toMatch(/same address/);
    setIp(t, "PC2", "192.168.1.0");
    expect(runChecks(l, t, []).address.hint).toMatch(/network address/);
    setIp(t, "PC2", "192.168.1.255");
    expect(runChecks(l, t, []).address.hint).toMatch(/broadcast address/);
  });

  it("does not count a ping that failed", () => {
    const l = lab("first-network");
    const t = l.start();
    setIp(t, "PC1", "192.168.1.10");
    setIp(t, "PC2", "192.168.1.20");
    expect(
      runChecks(l, t, [{ from: id(t, "PC1"), to: "192.168.1.20" }]).ping.ok,
    ).toBe(false);
  });
});

describe("mac-learning", () => {
  it("needs every PC to have sent a frame before the table is full", () => {
    const l = lab("mac-learning");
    const t = l.start();
    const h = [
      { from: id(t, "PC1"), to: "10.0.0.12" },
      { from: id(t, "PC3"), to: "10.0.0.11" },
    ];
    let r = runChecks(l, t, h);
    expect(r["first-ping"].ok && r["second-ping"].ok).toBe(true);
    expect(r["full-table"].ok).toBe(false);
    expect(r["full-table"].hint).toMatch(/PC4/);
    r = runChecks(l, t, [...h, { from: id(t, "PC4"), to: "10.0.0.11" }]);
    expect(r["full-table"].ok).toBe(true);
  });
});

describe("default-gateway", () => {
  it("fails the ping until both gateways are set", () => {
    const l = lab("default-gateway");
    const t = l.start();
    const h = [{ from: id(t, "PC1"), to: "192.168.2.20" }];
    t.devices.find((d) => d.name === "PC1")!.gateway = "192.168.1.1";
    expect(runChecks(l, t, h).ping.ok).toBe(false);
    t.devices.find((d) => d.name === "PC2")!.gateway = "192.168.2.1";
    const r = runChecks(l, t, h);
    expect(Object.values(r).every((x) => x.ok)).toBe(true);
  });

  it("explains a gateway on the wrong subnet", () => {
    const l = lab("default-gateway");
    const t = l.start();
    t.devices.find((d) => d.name === "PC1")!.gateway = "192.168.2.1";
    expect(runChecks(l, t, []).gw1.hint).toMatch(/isn't R1's address/);
  });
});

describe("static-routes", () => {
  it("guides each router's route and passes once all three are right", () => {
    const l = lab("static-routes");
    const t = l.start();
    const r = (name: string) => t.devices.find((d) => d.name === name)!;
    expect(runChecks(l, t, []).r1.hint).toMatch(/no route to 10.3.0.0\/24/);
    r("R1").routes = [{ network: "10.3.0.0", prefix: 24, nextHop: "10.0.12.9" }];
    // A next hop that isn't on a connected network is ignored, just like a real router.
    expect(runChecks(l, t, []).r1.ok).toBe(false);
    r("R1").routes = [{ network: "0.0.0.0", prefix: 0, nextHop: "10.0.12.2" }];
    expect(runChecks(l, t, []).r1.ok).toBe(true);
    r("R2").routes = [
      { network: "10.3.0.0", prefix: 24, nextHop: "10.0.23.2" },
      { network: "10.1.0.0", prefix: 24, nextHop: "10.0.12.1" },
    ];
    const h = [{ from: id(t, "PC1"), to: "10.3.0.10" }];
    expect(runChecks(l, t, h).ping.ok).toBe(false);
    r("R3").routes = [{ network: "10.1.0.0", prefix: 24, nextHop: "10.0.23.1" }];
    expect(Object.values(runChecks(l, t, h)).every((x) => x.ok)).toBe(true);
    expect(shapeProblem(l, t)).toBeNull();
    r("R2").ifaces[0].ip = "10.0.12.6";
    expect(shapeProblem(l, t)).toMatch(/addresses are fixed/);
  });
});

describe("traceroute-loop", () => {
  it("needs a traceroute, the fix on R2, and a traceroute that reaches PC2", () => {
    const l = lab("traceroute-loop");
    const t = l.start();
    const h = [{ from: id(t, "PC1"), to: "10.3.0.10", command: "traceroute" as const }];
    let r = runChecks(l, t, h);
    expect(r.trace.ok).toBe(true);
    expect(r.fix.hint).toMatch(/goes to 10.0.12.1/);
    expect(r["trace-ok"].ok).toBe(false);
    t.devices.find((d) => d.name === "R2")!.routes[1].nextHop = "10.0.23.2";
    r = runChecks(l, t, h);
    expect(Object.values(r).every((x) => x.ok)).toBe(true);
    // A plain ping doesn't count as a traceroute.
    expect(runChecks(l, t, [{ from: id(t, "PC1"), to: "10.3.0.10" }])["trace-ok"].ok).toBe(false);
  });
});

describe("dns-lookup", () => {
  it("needs the DNS server, a ping by name, a new record and a second ping by name", () => {
    const l = lab("dns-lookup");
    const t = l.start();
    const pc1 = id(t, "PC1");
    let r = runChecks(l, t, [{ from: pc1, to: "web.lab" }]);
    expect(r["ping-web"].ok).toBe(false);
    t.devices.find((d) => d.name === "PC1")!.dnsServer = "10.0.0.53";
    // Pinging the address doesn't count: the task is about the name.
    r = runChecks(l, t, [{ from: pc1, to: "10.0.0.80" }]);
    expect(r["ping-web"].ok).toBe(false);
    r = runChecks(l, t, [{ from: pc1, to: "web.lab" }]);
    expect(r["dns-server"].ok && r["ping-web"].ok).toBe(true);
    t.devices.find((d) => d.name === "NS1")!.records!.push({ name: "files.lab", ip: "10.0.0.81" });
    r = runChecks(l, t, [
      { from: pc1, to: "web.lab" },
      { from: pc1, to: "files.lab" },
    ]);
    expect(Object.values(r).every((x) => x.ok)).toBe(true);
    expect(shapeProblem(l, t)).toBeNull();
    t.devices.find((d) => d.name === "WEB")!.records = [{ name: "x.lab", ip: "10.0.0.1" }];
    expect(shapeProblem(l, t)).toMatch(/fixed/);
  });
});
