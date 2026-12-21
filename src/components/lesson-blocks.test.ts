import { describe, expect, it } from "vitest";
import { parseSteps, rehypeLessonBlocks, textOf } from "./lesson-blocks";
import { HOSTS, arpReducer, initialArp } from "./sims/arp-lab";
import { readBlock } from "./sims/block-size";
import { CORE_ROUTES, lookup } from "./sims/route-lookup";
import { portReport, showInterface } from "./sims/port-counters";
import { checkLink } from "./sims/link-builder";
import { closetCheck } from "./sims/closet";
import { tcpScript } from "./sims/tcp-handshake";
import { traceProbe } from "./sims/traceroute";
import { readMac } from "./sims/mac-decoder";
import { describeIPv4 } from "./sims/mask-and";

const t = (value: string) => ({ type: "text" as const, value });
const el = (tagName: string, children: unknown[], properties: Record<string, unknown> = {}) =>
  ({ type: "element" as const, tagName, properties, children }) as never;

describe("rehypeLessonBlocks", () => {
  it("marks a labelled blockquote and hides the answer in details", () => {
    const bq = el("blockquote", [
      t("\n"),
      el("p", [el("strong", [t("Quick check:")]), t(" what is 2 + 2?")]),
      t("\n"),
      el("p", [el("strong", [t("Answer:")]), t(" four.")]),
    ]);
    const tree = { type: "root" as const, children: [bq] };
    rehypeLessonBlocks()(tree);
    const b = tree.children[0] as unknown as { properties: Record<string, unknown>; children: { tagName?: string }[] };
    expect(b.properties.dataCallout).toBe("quick-check");
    const details = b.children.find((c) => c.tagName === "details") as never;
    expect(textOf(details)).toBe("Show answerFour.");
    expect(textOf(b as never)).toContain("Quick check What is 2 + 2?");
  });

  it("leaves ordinary blockquotes alone", () => {
    const bq = el("blockquote", [el("p", [t("Just a quote.")])]);
    const tree = { type: "root" as const, children: [bq] };
    rehypeLessonBlocks()(tree);
    expect((tree.children[0] as unknown as { properties: object }).properties).toEqual({});
  });
});

describe("parseSteps", () => {
  it("splits title and body and skips blank lines", () => {
    expect(parseSteps("A | first\n\nB | second | with bar\n")).toEqual([
      { title: "A", body: "first" },
      { title: "B", body: "second | with bar" },
    ]);
  });
});

describe("readMac", () => {
  it("reads the U/L and I/G bits", () => {
    expect(readMac("5a:1c:7e:04:9b:e2")).toMatchObject({ local: true, group: false });
    expect(readMac("00-00-5E-00-53-2A")).toMatchObject({ local: false, group: false });
    expect(readMac("01:00:5e:00:00:fb")).toMatchObject({ group: true });
    expect(readMac("ff:ff:ff:ff:ff:ff")).toMatchObject({ broadcast: true });
    expect(readMac("not a mac")).toBeNull();
  });
});

describe("describeIPv4", () => {
  it("names the special-purpose ranges from the lesson", () => {
    expect(describeIPv4("169.254.37.112")).toMatch(/^Link-local/);
    expect(describeIPv4("172.20.9.9")).toMatch(/^Private/);
    expect(describeIPv4("172.32.0.1")).toMatch(/^Public/);
    expect(describeIPv4("172.15.4.1")).toMatch(/^Public/);
    expect(describeIPv4("192.169.1.1")).toMatch(/^Public/);
    expect(describeIPv4("100.127.255.1")).toMatch(/^Shared/);
    expect(describeIPv4("100.128.0.1")).toMatch(/^Public/);
    expect(describeIPv4("127.0.0.1")).toMatch(/^Loopback/);
    expect(describeIPv4("203.0.113.9")).toMatch(/^Documentation/);
    expect(describeIPv4("239.1.1.1")).toMatch(/^Multicast/);
    expect(describeIPv4("255.255.255.255")).toMatch(/^Limited broadcast/);
    expect(describeIPv4("300.1.1.1")).toBeNull();
  });
});

describe("readBlock", () => {
  it("follows the block size method from the subnetting lesson", () => {
    expect(readBlock("10.20.37.5", 20)).toMatchObject({ octet: 2, blockSize: 16, blockStart: 32, network: "10.20.32.0", broadcast: "10.20.47.255" });
    expect(readBlock("172.16.45.200", 21)).toMatchObject({ octet: 2, blockSize: 8, blockStart: 40, network: "172.16.40.0", broadcast: "172.16.47.255" });
    expect(readBlock("192.168.40.20", 24)).toMatchObject({ octet: 3, blockSize: 256, blockStart: 0, network: "192.168.40.0", broadcast: "192.168.40.255" });
    expect(readBlock("192.168.40.20", 32)).toMatchObject({ octet: 3, blockSize: 1, blockStart: 20 });
    expect(readBlock("192.168.40.20", 25)).toMatchObject({ octet: 3, blockSize: 128, blockStart: 0, broadcast: "192.168.40.127" });
    expect(readBlock("10.30.10.150", 26)).toMatchObject({ blockStart: 128, network: "10.30.10.128", broadcast: "10.30.10.191" });
    expect(readBlock("nope", 24)).toBeNull();
  });
});

describe("arpReducer", () => {
  it("ARPs for the gateway, not the remote server, and caches the answer", () => {
    const s1 = arpReducer(initialArp, { type: "send", to: "remote" });
    expect(s1.cache).toEqual({ [HOSTS.gateway.ip]: HOSTS.gateway.mac });
    expect(s1.log.some((e) => e.kind === "broadcast" && e.text.includes(`Who has ${HOSTS.gateway.ip}?`))).toBe(true);
    const s2 = arpReducer(s1, { type: "send", to: "remote" });
    expect(s2.log.some((e) => e.kind === "broadcast")).toBe(false);
    expect([s1.scene, s2.scene]).toEqual(["exchange", "to-gateway"]);
  });

  it("is poisoned by a forged reply unless dynamic ARP inspection is on", () => {
    const poisoned = arpReducer(initialArp, { type: "spoof" });
    expect(poisoned.cache[HOSTS.gateway.ip]).toBe(HOSTS.rogue.mac);
    const guarded = arpReducer(arpReducer(initialArp, { type: "dai" }), { type: "spoof" });
    expect(guarded.cache[HOSTS.gateway.ip]).toBeUndefined();
    expect(guarded.log.some((e) => e.kind === "dropped")).toBe(true);
    expect(guarded.scene).toBe("blocked");
    expect(arpReducer(poisoned, { type: "send", to: "remote" }).scene).toBe("intercepted");
  });
});

describe("lookup", () => {
  const before = CORE_ROUTES.filter((r) => !r.fix);
  it("picks the longest matching prefix", () => {
    expect(lookup("10.30.8.50", before)?.best?.prefix).toBe("10.30.0.0/16");
    expect(lookup("10.30.8.50", CORE_ROUTES)?.best?.prefix).toBe("10.30.8.0/22");
    expect(lookup("10.30.1.20", CORE_ROUTES)?.best?.hop).toBe("annex");
    expect(lookup("10.20.5.10", CORE_ROUTES)?.best?.hop).toBe("finance");
    expect(lookup("198.51.100.7", CORE_ROUTES)?.hits.map((r) => r.prefix)).toEqual(["0.0.0.0/0"]);
    expect(lookup("10.30.10.193", CORE_ROUTES)?.best?.prefix).toBe("10.30.10.192/31");
  });
});

describe("traceProbe", () => {
  const small = { big: false, blocks: true };
  it("reveals one hop per TTL, with a silent hop and an echo reply at the end", () => {
    expect(traceProbe(1, small)).toMatchObject({ reached: 1, outcome: "time-exceeded" });
    expect(traceProbe(2, small)).toMatchObject({ outcome: "silent", line: " 2  * * *" });
    expect(traceProbe(5, small)).toMatchObject({ reached: 5, outcome: "time-exceeded" });
    expect(traceProbe(6, small)).toMatchObject({ reached: 6, outcome: "reply" });
  });
  it("turns big don't-fragment probes into a black hole when the firewall drops ICMP unreachable", () => {
    expect(traceProbe(4, { big: true, blocks: true })).toMatchObject({ outcome: "time-exceeded" });
    expect(traceProbe(5, { big: true, blocks: true })).toMatchObject({ outcome: "frag-needed", lostAt: 3, line: " 5  * * *" });
    expect(traceProbe(5, { big: true, blocks: false })).toMatchObject({ outcome: "frag-needed", lostAt: null, line: " 5  10.1.1.1  !F-1400" });
  });
});

describe("tcpScript", () => {
  it("opens with a three-way handshake whose numbers line up", () => {
    const [syn, synAck, ack] = tcpScript("staff");
    expect([syn.flags, synAck.flags, ack.flags]).toEqual(["SYN", "SYN, ACK", "ACK"]);
    expect(synAck.ack).toBe(syn.seq! + 1);
    expect(ack.ack).toBe(synAck.seq! + 1);
    expect(ack.server).toBe("ESTABLISHED");
  });

  it("acknowledges every byte of the upload without loss", () => {
    const s = tcpScript("staff");
    const data = s.filter((x) => x.flags === "data" && x.dir === "out");
    expect(data).toHaveLength(5);
    expect(s.filter((x) => x.fate !== "ok")).toHaveLength(0);
    const lastAck = s.filter((x) => x.dir === "back" && x.flags === "ACK").at(-1)!;
    expect(lastAck.ack).toBe(data.at(-1)!.seq! + data.at(-1)!.len!);
  });

  it("sends three duplicate ACKs, then fast-retransmits the lost segment", () => {
    const s = tcpScript("staff", { lose: true });
    const lost = s.find((x) => x.fate === "lost")!;
    const dups = s.filter((x) => x.dir === "back" && x.flags === "ACK" && x.ack === lost.seq);
    expect(dups).toHaveLength(4); // one normal ACK, then three duplicates
    const resend = s.findIndex((x, i) => i > s.indexOf(lost) && x.seq === lost.seq && x.flags === "data");
    expect(s.indexOf(dups[3])).toBeLessThan(resend);
    expect(s[resend + 1].ack).toBe(1001 + 5000);
  });

  it("closes with FIN in both directions and leaves the client in TIME-WAIT", () => {
    const s = tcpScript("staff");
    expect(s.filter((x) => x.flags.includes("FIN"))).toHaveLength(2);
    expect(s.at(-1)).toMatchObject({ client: "TIME-WAIT", server: "CLOSED" });
  });

  it("answers a SYN to a closed port with a reset", () => {
    const s = tcpScript("library");
    expect(s.map((x) => x.flags)).toEqual(["SYN", "RST, ACK"]);
    expect(s[1].ack).toBe(s[0].seq! + 1);
  });

  it("completes the handshake once Efua's fix is applied", () => {
    for (const sc of ["library", "science"] as const) {
      const s = tcpScript(sc, { fixed: true });
      expect(s.map((x) => x.flags)).toEqual(["SYN", "SYN, ACK", "ACK"]);
      expect(s.every((x) => x.fate === "ok")).toBe(true);
      expect(s.at(-1)!.server).toBe("ESTABLISHED");
    }
  });

  it("retries a dropped SYN six times with doubling waits, then gives up", () => {
    const s = tcpScript("science");
    const syns = s.filter((x) => x.flags === "SYN");
    expect(syns).toHaveLength(7);
    expect(syns.every((x) => x.fate === "dropped")).toBe(true);
    expect(syns.map((x) => x.at)).toEqual(["0 s", "1 s", "3 s", "7 s", "15 s", "31 s", "63 s"]);
    expect(s.at(-1)!.at).toBe("127 s");
  });
});

describe("checkLink", () => {
  const base = { medium: "os2" as const, a: "10GBASE-LR" as const, b: "10GBASE-LR" as const, metres: 240, crossed: false };

  it("brings up 10GBASE-LR on single-mode fibre within 10 km", () => {
    expect(checkLink(base).state).toBe("up");
    expect(checkLink({ ...base, metres: 600 }).state).toBe("up");
  });

  it("fails with no light at all when the polarity is reversed", () => {
    expect(checkLink({ ...base, crossed: true })).toMatchObject({ state: "down", headline: "Reversed polarity: no light received", rx: "-40.0 dBm (no light)" });
  });

  it("shows a faint but unusable signal for SR optics on single-mode fibre", () => {
    const r = checkLink({ ...base, a: "10GBASE-SR", b: "10GBASE-SR" });
    expect(r.rx).toMatch(/^-2\d\.\d dBm/);
  });

  it("matches the receive power Efua reads once the link is fixed", () => {
    expect(checkLink(base).rx).toBe("-2.8 dBm");
  });

  it("refuses multimode optics on single-mode fibre and the reverse", () => {
    expect(checkLink({ ...base, a: "10GBASE-SR", b: "10GBASE-SR" }).headline).toBe("No link: wrong kind of fibre");
    expect(checkLink({ ...base, medium: "om4" }).headline).toBe("No link: wrong kind of fibre");
  });

  it("uses the 300 m and 400 m reaches of 10GBASE-SR on OM3 and OM4", () => {
    const sr = { ...base, a: "10GBASE-SR" as const, b: "10GBASE-SR" as const };
    expect(checkLink({ ...sr, medium: "om3", metres: 300 }).state).toBe("up");
    expect(checkLink({ ...sr, medium: "om3", metres: 310 }).state).toBe("down");
    expect(checkLink({ ...sr, medium: "om4", metres: 400 }).state).toBe("up");
  });

  it("needs the same transceiver type at both ends of a fibre", () => {
    expect(checkLink({ ...base, medium: "om4", a: "10GBASE-SR", b: "10GBASE-LR" }).headline).toBe(
      "No link: the two ends don't match",
    );
  });

  it("limits twisted pair to 100 m, and 10GBASE-T on unshielded Cat6 to 55 m", () => {
    const cu = { medium: "cat6a" as const, a: "10GBASE-T" as const, b: "10GBASE-T" as const, metres: 100, crossed: false };
    expect(checkLink(cu).state).toBe("up");
    expect(checkLink({ ...cu, metres: 240 }).headline).toBe("Too long for twisted pair");
    expect(checkLink({ ...cu, b: "1000BASE-T", metres: 240 }).headline).toBe("Too long for twisted pair");
    expect(checkLink({ ...cu, b: "1000BASE-T" }).headline).toBe("Link up at 1 Gb/s, not 10");
    expect(checkLink({ ...cu, medium: "cat6", metres: 55 }).state).toBe("up");
    expect(checkLink({ ...cu, medium: "cat6", metres: 70 }).state).toBe("warn");
    expect(checkLink({ ...cu, medium: "cat5e", metres: 20 }).state).toBe("warn");
    expect(checkLink({ ...cu, medium: "cat5e", a: "1000BASE-T", b: "1000BASE-T" }).state).toBe("up");
  });

  it("won't plug a copper port into fibre or a transceiver into twisted pair", () => {
    expect(checkLink({ ...base, a: "10GBASE-T" }).headline).toBe("It doesn't even plug in");
    expect(checkLink({ ...base, medium: "cat6a" }).headline).toBe("It doesn't even plug in");
  });
});

describe("portReport", () => {
  const good = { cable: "good" as const };
  it("negotiates 1 Gb/s full duplex when both ends are on auto", () => {
    const r = portReport({ sw: "auto", dev: "auto", ...good });
    expect(r.sw).toEqual({ speed: 1000, duplex: "full" });
    expect(r.verdict).toBe("ok");
    expect(showInterface(r)).toContain("Full-duplex, 1000Mb/s");
  });

  it("makes an auto end assume half duplex against a fixed full-duplex end", () => {
    const r = portReport({ sw: "auto", dev: "100-full", ...good });
    expect(r.headline).toBe("Duplex mismatch");
    expect(r.sw).toEqual({ speed: 100, duplex: "half" });
    expect(r.counters.late).toBeGreaterThan(0);
    expect(r.collisionsAt).toBe("switch");
    const flipped = portReport({ sw: "100-full", dev: "auto", ...good });
    expect(flipped.counters.crc).toBeGreaterThan(0);
    expect(flipped.counters.runts).toBeGreaterThan(0);
    expect(flipped.counters.late).toBe(0);
  });

  it("works when an auto end meets a fixed half-duplex end", () => {
    const r = portReport({ sw: "auto", dev: "10-half", ...good });
    expect(r.sw).toEqual({ speed: 10, duplex: "half" });
    expect(r.counters.late).toBe(0);
    expect(r.verdict).toBe("slow");
  });

  it("stops at the device's own top speed on auto", () => {
    const r = portReport({ sw: "auto", dev: "auto", cable: "good", devMax: 100 });
    expect(r.sw).toEqual({ speed: 100, duplex: "full" });
    expect(r.verdict).toBe("ok");
  });

  it("brings the link down when fixed speeds disagree", () => {
    const r = portReport({ sw: "100-full", dev: "10-half", ...good });
    expect(r.up).toBe(false);
    expect(showInterface(r)).toContain("notconnect");
  });

  it("shows CRC errors without collisions on a crushed cable", () => {
    const r = portReport({ sw: "auto", dev: "auto", cable: "crushed" });
    expect(r.counters.crc).toBeGreaterThan(0);
    expect(r.counters.collisions + r.counters.late).toBe(0);
  });

  it("drops to 100 Mb/s with a broken brown pair, and doesn't care at a fixed 100", () => {
    expect(portReport({ sw: "auto", dev: "auto", cable: "brown-open" }).sw?.speed).toBe(100);
    expect(portReport({ sw: "100-full", dev: "100-full", cable: "brown-open" }).verdict).toBe("slow");
    expect(portReport({ sw: "100-full", dev: "100-full", cable: "brown-open" }).counters.crc).toBe(0);
  });
});

describe("closetCheck", () => {
  const found = { reversed: true, blanks: false, poeW: 312, ups: "750" as const };
  it("matches the closet Efua found: a hot inlet and a nearly full UPS", () => {
    const r = closetCheck(found);
    expect(r.loadW).toBe(402);
    expect(r.inletC).toBe(36);
    expect(r.hotC).toBe(36);
    expect(r.upsPct).toBe(80);
    expect(r.runtimeMin).toBe(4);
    expect(r.checks.filter((c) => c.ok === "bad").length).toBeGreaterThanOrEqual(2);
  });

  it("is healthy once the switch is turned round, the gaps are blanked and the UPS is bigger", () => {
    const r = closetCheck({ ...found, reversed: false, blanks: true, ups: "1500" });
    expect(r.inletC).toBe(22);
    expect(r.hotC).toBe(32);
    expect(r.upsPct).toBe(40);
    expect(r.runtimeMin).toBeGreaterThan(10);
    expect(r.checks.every((c) => c.ok === "ok")).toBe(true);
  });

  it("never has the switch breathing air hotter than the air behind the rack", () => {
    for (const reversed of [true, false])
      for (const blanks of [true, false])
        for (const poeW of [0, 150, 312, 370]) {
          const r = closetCheck({ reversed, blanks, poeW, ups: "750" });
          expect(r.hotC).toBeGreaterThanOrEqual(r.inletC);
        }
  });

  it("treats the open gap as a fix while the inlet is too hot", () => {
    const gap = (r: ReturnType<typeof closetCheck>) => r.checks.find((c) => c.text.includes("gap"))!.ok;
    expect(gap(closetCheck(found))).toBe("bad");
    expect(gap(closetCheck({ ...found, reversed: false }))).toBe("warn");
  });

  it("counts PoE power in the UPS load but mostly not in the closet's heat", () => {
    const none = closetCheck({ ...found, poeW: 0 });
    const full = closetCheck(found);
    expect(full.loadW - none.loadW).toBe(312);
    expect(full.heatW - none.heatW).toBeLessThan(100);
    expect(full.btu).toBe(Math.round(full.heatW * 3.412));
  });
});
