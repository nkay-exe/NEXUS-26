import { describe, expect, it } from "vitest";
import {
  checkAnswer,
  generateProblem,
  parseCidr,
  parseIPv4,
  prefixForHosts,
  subnetInfo,
  toIPv4,
} from "./subnet";

describe("parseIPv4", () => {
  it("parses dotted quads", () => {
    expect(parseIPv4("192.168.1.10")).toBe(0xc0a8010a);
    expect(parseIPv4(" 0.0.0.0 ")).toBe(0);
    expect(parseIPv4("255.255.255.255")).toBe(0xffffffff);
  });
  it.each(["256.1.1.1", "1.2.3", "1.2.3.4.5", "a.b.c.d", "01.2.3.4", "1..3.4", ""])(
    "rejects %s",
    (bad) => expect(parseIPv4(bad)).toBeNull(),
  );
  it("round-trips", () => expect(toIPv4(parseIPv4("10.20.30.40")!)).toBe("10.20.30.40"));
});

describe("parseCidr", () => {
  it("parses address and prefix", () => {
    expect(parseCidr("10.1.2.3/8")).toEqual({ address: 0x0a010203, prefix: 8 });
  });
  it.each(["10.0.0.0/33", "10.0.0.0/-1", "10.0.0.0", "10.0.0.0/", "10.0.0.0/8/1"])("rejects %s", (bad) =>
    expect(parseCidr(bad)).toBeNull(),
  );
});

describe("subnetInfo", () => {
  it("computes a /26", () => {
    expect(subnetInfo("192.168.10.77/26")).toEqual({
      network: "192.168.10.64",
      broadcast: "192.168.10.127",
      firstHost: "192.168.10.65",
      lastHost: "192.168.10.126",
      mask: "255.255.255.192",
      wildcard: "0.0.0.63",
      prefix: 26,
      totalAddresses: 64,
      usableHosts: 62,
      isPrivate: true,
    });
  });
  it("computes a /0", () => {
    const info = subnetInfo("8.8.8.8/0")!;
    expect(info.network).toBe("0.0.0.0");
    expect(info.broadcast).toBe("255.255.255.255");
    expect(info.usableHosts).toBe(4294967294);
    expect(info.isPrivate).toBe(false);
  });
  it("treats /31 as two usable point-to-point addresses (RFC 3021)", () => {
    const info = subnetInfo("10.0.0.1/31")!;
    expect([info.network, info.broadcast, info.firstHost, info.lastHost, info.usableHosts]).toEqual([
      "10.0.0.0",
      "10.0.0.1",
      "10.0.0.0",
      "10.0.0.1",
      2,
    ]);
  });
  it("treats /32 as a single host", () => {
    const info = subnetInfo("172.16.5.4/32")!;
    expect([info.firstHost, info.lastHost, info.usableHosts, info.mask]).toEqual([
      "172.16.5.4",
      "172.16.5.4",
      1,
      "255.255.255.255",
    ]);
  });
  it("knows RFC 1918 ranges", () => {
    expect(subnetInfo("172.31.255.1/24")!.isPrivate).toBe(true);
    expect(subnetInfo("172.32.0.1/24")!.isPrivate).toBe(false);
  });
  it("returns null for bad input", () => expect(subnetInfo("300.1.1.1/24")).toBeNull());
});

describe("prefixForHosts", () => {
  it.each([
    [1, 32],
    [2, 30],
    [50, 26],
    [62, 26],
    [63, 25],
    [254, 24],
    [255, 23],
  ])("%i hosts need /%i", (hosts, prefix) => expect(prefixForHosts(hosts)).toBe(prefix));
  it("rejects impossible counts", () => {
    expect(prefixForHosts(0)).toBeNull();
    expect(prefixForHosts(2 ** 32)).toBeNull();
  });
});

describe("generateProblem", () => {
  it("is repeatable for a seed and checks its own answer", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const a = generateProblem(seed);
      expect(generateProblem(seed)).toEqual(a);
      expect(checkAnswer(a, a.answer).correct).toBe(true);
      expect(a.explanation.length).toBeGreaterThan(20);
    }
  });
  it("covers every kind of question", () => {
    const kinds = new Set(Array.from({ length: 200 }, (_, i) => generateProblem(i + 1).kind));
    expect(kinds).toEqual(
      new Set(["network", "broadcast", "usable_hosts", "mask", "prefix_for_hosts", "same_subnet"]),
    );
  });
});

describe("checkAnswer", () => {
  const problem = generateProblem(7);
  it("rejects a wrong answer and explains", () => {
    const result = checkAnswer(problem, "nonsense");
    expect(result.correct).toBe(false);
    expect(result.explanation).toBe(problem.explanation);
  });
  it("is lenient about spacing, case and a leading slash", () => {
    const masked = { ...problem, kind: "prefix_for_hosts" as const, answer: "/26" };
    expect(checkAnswer(masked, " 26 ").correct).toBe(true);
    expect(checkAnswer(masked, "/26").correct).toBe(true);
    const yesNo = { ...problem, kind: "same_subnet" as const, answer: "yes" };
    expect(checkAnswer(yesNo, "YES").correct).toBe(true);
  });
  it("compares addresses numerically", () => {
    const net = { ...problem, kind: "network" as const, answer: "10.0.0.0" };
    expect(checkAnswer(net, "10.0.0.0").correct).toBe(true);
    expect(checkAnswer(net, "10.00.0.0").correct).toBe(false);
  });
});
