/**
 * The guided network labs: a starting network, the tasks a learner completes on it, and the checks
 * that grade each task. Checks are pure functions of the learner's network and ping history, so the
 * browser can tick tasks off live and the server re-runs the same checks before saving progress.
 * Answer keys for the questions live in answers.ts, which only the server loads.
 */
import { parseIPv4 } from "@/modules/labs/subnet";
import { isAddress, lookup, normaliseName, replay, type Command, type Run } from "./engine";
import {
  cabled,
  newDevice,
  sameSubnet,
  type Device,
  type DeviceKind,
  type Topology,
} from "./topology";

export type { Run };
export type TaskResult = { ok: boolean; hint: string };
export type LabTask = {
  id: string;
  title: string;
  /** What to do, in a sentence or two. */
  detail: string;
  check: (t: Topology, history: Run[]) => TaskResult;
};
export type LabQuestion = { id: string; prompt: string; choices: string[] };
export type LabDef = {
  slug: string;
  title: string;
  summary: string;
  minutes: number;
  /** Lesson slugs in the Network Fundamentals course that this lab practises. */
  lessons: string[];
  /** Standards whose behaviour the lab shows. */
  sources: { label: string; url: string }[];
  /** Short paragraphs shown before the learner starts. */
  briefing: string[];
  /** Kinds of device the learner may add. Empty means the network's devices are fixed. */
  palette: DeviceKind[];
  /** Devices whose settings the learner can see but not change. */
  locked: string[];
  /** Devices whose addresses and gateway are fixed, but whose routes, DNS server and records can change. */
  lockedAddresses?: string[];
  start: () => Topology;
  tasks: LabTask[];
  questions: LabQuestion[];
};

const ok = (hint = "Done.") => ({ ok: true, hint });
const no = (hint: string) => ({ ok: false, hint });

function pc(
  n: number,
  name: string,
  x: number,
  y: number,
  ip: string | null = null,
  gateway: string | null = null,
): Device {
  const d = newDevice("pc", n, name, x, y);
  if (ip) {
    d.ifaces[0].ip = ip;
    d.ifaces[0].prefix = 24;
  }
  d.gateway = gateway;
  return d;
}
const byName = (t: Topology, name: string) =>
  t.devices.find((d) => d.name === name);

/**
 * True if the history, replayed on this network, contains a command from `a` to `b` that worked.
 * `byName` requires the target to have been given as a DNS name rather than an address.
 */
function succeeded(t: Topology, history: Run[], a: string, b: string, opts: { command?: Command; byName?: string } = {}): boolean {
  const from = byName(t, a);
  const to = byName(t, b);
  if (!from || !to) return false;
  const targets = new Set(to.ifaces.map((i) => i.ip).filter(Boolean));
  const { results } = replay(t, history);
  return history.some((r, i) => {
    if (r.from !== from.id || (r.command ?? "ping") !== (opts.command ?? "ping") || !results[i].ok) return false;
    if (opts.byName) return !isAddress(r.to) && normaliseName(r.to) === opts.byName && targets.has(results[i].resolved ?? "");
    return targets.has(r.to) || targets.has(results[i].resolved ?? "");
  });
}
const pinged = (t: Topology, h: Run[], a: string, b: string) => succeeded(t, h, a, b);

/** Whether a router's route to `dst` exists and goes to `nextHop`, with a hint when it doesn't. */
function routeCheck(t: Topology, router: string, dst: string, net: string, nextHop: string, towards: string): TaskResult {
  const r = byName(t, router);
  const route = r ? lookup(r, dst) : undefined;
  if (!route) return no(`${router} has no route to ${net} yet.`);
  if (route.connected) return ok();
  if (route.nextHop !== nextHop) return no(`${router}'s route to ${net} goes to ${route.nextHop}, but the next router towards ${towards} is at ${nextHop}.`);
  return ok();
}

/** A usable host address: inside its subnet and not the network or broadcast address (RFC 919, RFC 922). */
function hostProblem(d: Device): string | null {
  const i = d.ifaces[0];
  if (!i.ip || i.prefix === null) return `${d.name} has no IP address yet.`;
  const ip = parseIPv4(i.ip)!;
  if (i.prefix <= 30) {
    const mask = maskFor(i.prefix);
    const host = ip & ~mask;
    if (host === 0)
      return `${i.ip}/${i.prefix} is the network address itself, which can't be given to a host.`;
    if (host >>> 0 === ~mask >>> 0)
      return `${i.ip}/${i.prefix} is the broadcast address, which can't be given to a host.`;
  }
  return null;
}

function maskFor(prefix: number): number {
  return prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
}

/** PC1 - R1 - R2 - R3 - PC2, addressed, with no static routes. */
function chainStart(): Topology {
  const router = (n: number, name: string, x: number, y: number, a: string, b: string) => {
    const r = newDevice("router", n, name, x, y);
    [a, b].forEach((cidr, i) => {
      const [ip, p] = cidr.split("/");
      r.ifaces[i].ip = ip;
      r.ifaces[i].prefix = Number(p);
    });
    return r;
  };
  const pc1 = pc(1, "PC1", 110, 380, "10.1.0.10", "10.1.0.1");
  const r1 = router(21, "R1", 270, 200, "10.1.0.1/24", "10.0.12.1/30");
  const r2 = router(22, "R2", 480, 130, "10.0.12.2/30", "10.0.23.1/30");
  const r3 = router(23, "R3", 690, 200, "10.0.23.2/30", "10.3.0.1/24");
  const pc2 = pc(2, "PC2", 850, 380, "10.3.0.10", "10.3.0.1");
  return {
    devices: [pc1, r1, r2, r3, pc2],
    links: [
      { id: "l-1", a: { device: pc1.id, iface: "eth0" }, b: { device: r1.id, iface: "Gi0/0" } },
      { id: "l-2", a: { device: r1.id, iface: "Gi0/1" }, b: { device: r2.id, iface: "Gi0/0" } },
      { id: "l-3", a: { device: r2.id, iface: "Gi0/1" }, b: { device: r3.id, iface: "Gi0/0" } },
      { id: "l-4", a: { device: r3.id, iface: "Gi0/1" }, b: { device: pc2.id, iface: "eth0" } },
    ],
  };
}

export const LABS: LabDef[] = [
  {
    slug: "first-network",
    title: "Build your first network",
    summary:
      "Cable two PCs to a switch, give them addresses, and send your first ping.",
    minutes: 10,
    lessons: ["ethernet-and-mac", "ipv4-addresses"],
    sources: [
      {
        label: "RFC 791: Internet Protocol",
        url: "https://www.rfc-editor.org/rfc/rfc791",
      },
      {
        label: "RFC 792: ICMP (ping)",
        url: "https://www.rfc-editor.org/rfc/rfc792",
      },
      { label: "RFC 826: ARP", url: "https://www.rfc-editor.org/rfc/rfc826" },
    ],
    briefing: [
      "Two computers can't talk until something joins them. Here you have two PCs and a switch, sitting unplugged on the bench.",
      "Cable both PCs into the switch, give each PC an IPv4 address on the same subnet, then ping one from the other. Watch the frames move: you'll see ARP find the other PC's MAC address before the ping itself goes out.",
    ],
    palette: [],
    locked: [],
    start: () => ({
      devices: [
        pc(1, "PC1", 170, 260),
        newDevice("switch", 10, "SW1", 480, 260),
        pc(2, "PC2", 790, 260),
      ],
      links: [],
    }),
    tasks: [
      {
        id: "cable",
        title: "Cable both PCs to the switch",
        detail:
          "Use Connect, then click a PC and the switch. Do it for PC1 and PC2.",
        check: (t) => {
          const sw = byName(t, "SW1");
          const missing = ["PC1", "PC2"].filter(
            (n) => !sw || !cabled(t, byName(t, n)?.id ?? "", sw.id),
          );
          return missing.length
            ? no(
                `${missing.join(" and ")} ${missing.length > 1 ? "are" : "is"} not cabled to SW1 yet.`,
              )
            : ok();
        },
      },
      {
        id: "address",
        title: "Give both PCs addresses on the same subnet",
        detail:
          "Select a PC and set its IPv4 address and prefix, for example 192.168.1.10/24 and 192.168.1.20/24.",
        check: (t) => {
          const a = byName(t, "PC1");
          const b = byName(t, "PC2");
          if (!a || !b) return no("PC1 or PC2 is missing.");
          const problem = hostProblem(a) ?? hostProblem(b);
          if (problem) return no(problem);
          const ia = a.ifaces[0];
          const ib = b.ifaces[0];
          if (ia.ip === ib.ip)
            return no(
              "Both PCs have the same address. Each host needs its own.",
            );
          if (
            ia.prefix !== ib.prefix ||
            !sameSubnet(ia.ip!, ib.ip!, ia.prefix!)
          )
            return no(
              "The two addresses are on different subnets. Use the same prefix, and the same network part.",
            );
          return ok();
        },
      },
      {
        id: "ping",
        title: "Ping PC2 from PC1",
        detail:
          "Open Ping, choose PC1 as the source and PC2 as the target, and press Send.",
        check: (t, h) =>
          pinged(t, h, "PC1", "PC2")
            ? ok()
            : no("No successful ping from PC1 to PC2 yet."),
      },
    ],
    questions: [
      {
        id: "why-no-router",
        prompt: "Why could PC1 reach PC2 without any router?",
        choices: [
          "Switches route packets between subnets",
          "Both PCs are on the same subnet, so PC1 sends directly to PC2",
          "Ping doesn't use IP addresses",
          "PC2 forwarded the packet for PC1",
        ],
      },
      {
        id: "first-frame",
        prompt: "What was the very first frame PC1 sent, and why?",
        choices: [
          "An ICMP echo request, straight to PC2's MAC",
          "A broadcast ARP request, because PC1 didn't yet know PC2's MAC address",
          "A DNS query for PC2's name",
          "A frame to the switch's own MAC address",
        ],
      },
    ],
  },
  {
    slug: "mac-learning",
    title: "Watch a switch learn",
    summary:
      "Send traffic through a switch and see its MAC address table fill in, frame by frame.",
    minutes: 12,
    lessons: ["ethernet-and-mac", "arp"],
    sources: [
      {
        label: "IEEE 802.1D: MAC bridges (transparent bridging)",
        url: "https://standards.ieee.org/ieee/802.1D/3387/",
      },
      { label: "RFC 826: ARP", url: "https://www.rfc-editor.org/rfc/rfc826" },
    ],
    briefing: [
      "A switch starts out knowing nothing. Every time a frame arrives, it notes the sender's MAC address and the port it came in on. That list is its MAC address table.",
      "When it knows where a destination lives, it sends the frame out of that one port. When it doesn't, or the frame is a broadcast, it floods the frame out of every other port. Send some pings and watch the table on the right.",
    ],
    palette: [],
    locked: [],
    start: () => {
      const sw = newDevice("switch", 10, "SW1", 480, 260);
      const pcs = [
        pc(1, "PC1", 170, 110, "10.0.0.11"),
        pc(2, "PC2", 790, 110, "10.0.0.12"),
        pc(3, "PC3", 170, 410, "10.0.0.13"),
        pc(4, "PC4", 790, 410, "10.0.0.14"),
      ];
      return {
        devices: [...pcs, sw],
        links: pcs.map((p, i) => ({
          id: `l-${i + 1}`,
          a: { device: p.id, iface: "eth0" },
          b: { device: sw.id, iface: `port ${i + 1}` },
        })),
      };
    },
    tasks: [
      {
        id: "first-ping",
        title: "Ping PC2 from PC1",
        detail:
          "Watch the first frame: a broadcast. Where does the switch send it?",
        check: (t, h) =>
          pinged(t, h, "PC1", "PC2")
            ? ok()
            : no("No successful ping from PC1 to PC2 yet."),
      },
      {
        id: "second-ping",
        title: "Ping PC1 from PC3",
        detail:
          "This time the switch already knows where PC1 is. Compare how the reply travels.",
        check: (t, h) =>
          pinged(t, h, "PC3", "PC1")
            ? ok()
            : no("No successful ping from PC3 to PC1 yet."),
      },
      {
        id: "full-table",
        title: "Make the switch learn every PC",
        detail:
          "Send whatever pings you need until all four PCs are in SW1's MAC address table.",
        check: (t, h) => {
          const sw = byName(t, "SW1");
          const table = sw ? (replay(t, h).state.mac[sw.id] ?? {}) : {};
          const missing = ["PC1", "PC2", "PC3", "PC4"].filter((n) => {
            const mac = byName(t, n)?.ifaces[0].mac;
            return !mac || !table[mac];
          });
          return missing.length
            ? no(
                `SW1 hasn't learned ${missing.join(", ")} yet. A switch only learns a MAC when that PC sends a frame.`,
              )
            : ok();
        },
      },
    ],
    questions: [
      {
        id: "flood",
        prompt:
          "PC1's first frame was a broadcast ARP request. What did SW1 do with it?",
        choices: [
          "Sent it only to PC2",
          "Sent it out of every port except the one it arrived on",
          "Sent it out of every port, including back to PC1",
          "Dropped it, because switches don't forward broadcasts",
        ],
      },
      {
        id: "after-first",
        prompt:
          "Straight after the first ping (PC1 to PC2), which MAC addresses were in SW1's table?",
        choices: ["None", "PC1 only", "PC1 and PC2", "All four PCs"],
      },
      {
        id: "learn-from",
        prompt: "What does a switch learn from, and when?",
        choices: [
          "The destination MAC of frames it forwards",
          "The source MAC of every frame, as it arrives on a port",
          "IP addresses in the packets",
          "A list the administrator types in",
        ],
      },
    ],
  },
  {
    slug: "default-gateway",
    title: "Cross a router with a default gateway",
    summary:
      "Two subnets, one router. Set each PC's default gateway so they can reach each other.",
    minutes: 15,
    lessons: ["routing-basics", "arp", "icmp-and-troubleshooting"],
    sources: [
      {
        label: "RFC 1122: Requirements for Internet hosts",
        url: "https://www.rfc-editor.org/rfc/rfc1122",
      },
      {
        label: "RFC 1812: Requirements for IP version 4 routers",
        url: "https://www.rfc-editor.org/rfc/rfc1812",
      },
      { label: "RFC 792: ICMP", url: "https://www.rfc-editor.org/rfc/rfc792" },
    ],
    briefing: [
      "PC1 is on 192.168.1.0/24 and PC2 is on 192.168.2.0/24. Router R1 has a port on each subnet, but the PCs don't know about it yet.",
      "A host sends to its own subnet directly. Anything else goes to its default gateway: the router's address on its own subnet. Try a ping first to see it fail, then set both gateways and try again.",
    ],
    palette: [],
    locked: ["R1"],
    start: () => {
      const r = newDevice("router", 20, "R1", 480, 140);
      r.ifaces[0].ip = "192.168.1.1";
      r.ifaces[0].prefix = 24;
      r.ifaces[1].ip = "192.168.2.1";
      r.ifaces[1].prefix = 24;
      const s1 = newDevice("switch", 10, "SW1", 250, 270);
      const s2 = newDevice("switch", 11, "SW2", 710, 270);
      const a = pc(1, "PC1", 130, 400, "192.168.1.10");
      const b = pc(2, "PC2", 830, 400, "192.168.2.20");
      return {
        devices: [a, s1, r, s2, b],
        links: [
          {
            id: "l-1",
            a: { device: a.id, iface: "eth0" },
            b: { device: s1.id, iface: "port 1" },
          },
          {
            id: "l-2",
            a: { device: s1.id, iface: "port 2" },
            b: { device: r.id, iface: "Gi0/0" },
          },
          {
            id: "l-3",
            a: { device: r.id, iface: "Gi0/1" },
            b: { device: s2.id, iface: "port 1" },
          },
          {
            id: "l-4",
            a: { device: s2.id, iface: "port 2" },
            b: { device: b.id, iface: "eth0" },
          },
        ],
      };
    },
    tasks: [
      {
        id: "gw1",
        title: "Set PC1's default gateway",
        detail: "It must be R1's address on PC1's subnet.",
        check: (t) => {
          const g = byName(t, "PC1")?.gateway;
          if (!g) return no("PC1 has no default gateway yet.");
          return g === "192.168.1.1"
            ? ok()
            : no(
                `${g} isn't R1's address on PC1's subnet. Select R1 to see its port addresses.`,
              );
        },
      },
      {
        id: "gw2",
        title: "Set PC2's default gateway",
        detail: "Without it, PC2 can't send the reply back.",
        check: (t) => {
          const g = byName(t, "PC2")?.gateway;
          if (!g) return no("PC2 has no default gateway yet.");
          return g === "192.168.2.1"
            ? ok()
            : no(`${g} isn't R1's address on PC2's subnet.`);
        },
      },
      {
        id: "ping",
        title: "Ping PC2 from PC1",
        detail:
          "Follow the echo request: which MAC does PC1 send it to, and what happens to the TTL at R1?",
        check: (t, h) =>
          pinged(t, h, "PC1", "PC2")
            ? ok()
            : no("No successful ping from PC1 to PC2 yet."),
      },
    ],
    questions: [
      {
        id: "dst-mac",
        prompt:
          "When PC1 sent the echo request to PC2, which destination MAC address was on the frame?",
        choices: [
          "PC2's MAC address",
          "R1's MAC on Gi0/0",
          "The broadcast address ff:ff:ff:ff:ff:ff",
          "SW1's MAC address",
        ],
      },
      {
        id: "ttl",
        prompt:
          "PC1 sent the echo request with TTL 64. What was the TTL when it reached PC2?",
        choices: ["64", "63", "62", "0"],
      },
      {
        id: "why-gw2",
        prompt:
          "PC1's gateway was right, but the ping still failed until PC2 had one too. Why?",
        choices: [
          "PC2 couldn't receive the echo request",
          "PC2's echo reply is going to another subnet, so PC2 needs a gateway to send it",
          "The router needs both gateways to build its routing table",
          "ARP only works when both PCs have gateways",
        ],
      },
    ],
  },

  {
    slug: "static-routes",
    title: "Route across three routers",
    summary: "Two networks, three routers in a line. Write the static routes that let PC1 reach PC2.",
    minutes: 20,
    lessons: ["routing-basics"],
    sources: [
      { label: "RFC 1812: Requirements for IP version 4 routers", url: "https://www.rfc-editor.org/rfc/rfc1812" },
      { label: "RFC 791: Internet Protocol", url: "https://www.rfc-editor.org/rfc/rfc791" },
    ],
    briefing: [
      "A router only knows the networks plugged straight into it. PC1's network, 10.1.0.0/24, hangs off R1; PC2's network, 10.3.0.0/24, hangs off R3; R2 sits in the middle on two small /30 links. Every address is already set.",
      "Your job is the routing tables. For each router, add a static route for every network it can't see directly: which network, and which neighbouring router to hand packets to (the next hop). Remember that the reply has to find its way back too.",
    ],
    palette: [],
    locked: ["PC1", "PC2"],
    lockedAddresses: ["R1", "R2", "R3"],
    start: chainStart,
    tasks: [
      {
        id: "r1",
        title: "Give R1 a route to PC2's network",
        detail: "Select R1 and add a route to 10.3.0.0/24. The next hop is R2's address on the link they share.",
        check: (t) => routeCheck(t, "R1", "10.3.0.10", "10.3.0.0/24", "10.0.12.2", "PC2"),
      },
      {
        id: "r2",
        title: "Give R2 routes to both LANs",
        detail: "R2 isn't connected to either PC's network, so it needs a route to each.",
        check: (t) => {
          const a = routeCheck(t, "R2", "10.3.0.10", "10.3.0.0/24", "10.0.23.2", "PC2");
          return a.ok ? routeCheck(t, "R2", "10.1.0.10", "10.1.0.0/24", "10.0.12.1", "PC1") : a;
        },
      },
      {
        id: "r3",
        title: "Give R3 a route back to PC1's network",
        detail: "Without it, PC2's replies stop at R3.",
        check: (t) => routeCheck(t, "R3", "10.1.0.10", "10.1.0.0/24", "10.0.23.1", "PC1"),
      },
      {
        id: "ping",
        title: "Ping PC2 from PC1",
        detail: "Watch the TTL drop by one at each router.",
        check: (t, h) => (pinged(t, h, "PC1", "PC2") ? ok() : no("No successful ping from PC1 to PC2 yet.")),
      },
    ],
    questions: [
      {
        id: "why-r2-back",
        prompt: "R2 never talks to PC1 directly. Why does it still need a route to 10.1.0.0/24?",
        choices: [
          "It doesn't; R1 handles everything for PC1",
          "PC2's reply to PC1 passes through R2 on its way back",
          "Routers must have a route to every network that exists",
          "ARP needs it to find PC1's MAC address",
        ],
      },
      {
        id: "ttl",
        prompt: "PC1 sends the echo request with TTL 64. What is the TTL when it reaches PC2?",
        choices: ["64", "63", "62", "61"],
      },
      {
        id: "longest",
        prompt: "A router has a default route (0.0.0.0/0) and a route to 10.3.0.0/24. Which does it use for a packet to 10.3.0.10?",
        choices: [
          "The default route, because it was added first",
          "The 10.3.0.0/24 route, because the longest matching prefix wins",
          "Both, sending a copy each way",
          "Neither; it asks its neighbours",
        ],
      },
    ],
  },
  {
    slug: "traceroute-loop",
    title: "Find a routing loop with traceroute",
    summary: "The ping from PC1 to PC2 dies. Use traceroute to see where the packets go, then fix the bad route.",
    minutes: 15,
    lessons: ["icmp-and-troubleshooting", "routing-basics"],
    sources: [
      { label: "RFC 792: ICMP (time exceeded)", url: "https://www.rfc-editor.org/rfc/rfc792" },
      { label: "RFC 1812: Requirements for IP version 4 routers", url: "https://www.rfc-editor.org/rfc/rfc1812" },
    ],
    briefing: [
      "Same network as the static routing lab, but someone has mistyped a route and now PC1 can't reach PC2.",
      "Traceroute sends probes with TTL 1, then 2, then 3. Each router that lowers a probe's TTL to 0 throws it away and sends back \"time exceeded\", which tells you who it is. Run a traceroute from PC1 to PC2, read the list of hops, find the router with the bad route, and fix it.",
    ],
    palette: [],
    locked: ["PC1", "PC2"],
    lockedAddresses: ["R1", "R2", "R3"],
    start: () => {
      const t = chainStart();
      const route = (name: string, routes: Device["routes"]) => (t.devices.find((d) => d.name === name)!.routes = routes);
      route("R1", [{ network: "10.3.0.0", prefix: 24, nextHop: "10.0.12.2" }]);
      route("R2", [
        { network: "10.1.0.0", prefix: 24, nextHop: "10.0.12.1" },
        { network: "10.3.0.0", prefix: 24, nextHop: "10.0.12.1" },
      ]);
      route("R3", [{ network: "10.1.0.0", prefix: 24, nextHop: "10.0.23.1" }]);
      return t;
    },
    tasks: [
      {
        id: "trace",
        title: "Run a traceroute from PC1 to PC2",
        detail: "Choose Traceroute, PC1 and PC2, then send. Read the hop list under the bench.",
        check: (t, h) => {
          const pc1 = byName(t, "PC1")?.id;
          return h.some((r) => r.from === pc1 && r.command === "traceroute" && r.to === "10.3.0.10")
            ? ok()
            : no("No traceroute from PC1 to PC2 yet.");
        },
      },
      {
        id: "fix",
        title: "Fix the router with the bad route",
        detail: "The router that keeps sending packets back where they came from has the wrong next hop.",
        check: (t) => routeCheck(t, "R2", "10.3.0.10", "10.3.0.0/24", "10.0.23.2", "PC2"),
      },
      {
        id: "trace-ok",
        title: "Trace all the way to PC2",
        detail: "Run the traceroute again. It should end at PC2.",
        check: (t, h) => (succeeded(t, h, "PC1", "PC2", { command: "traceroute" }) ? ok() : no("No traceroute has reached PC2 yet.")),
      },
    ],
    questions: [
      {
        id: "pattern",
        prompt: "The broken traceroute listed R1, R2, R1, R2 and so on. What does that pattern mean?",
        choices: [
          "PC2 is switched off",
          "R1 and R2 keep passing the packet to each other: a routing loop",
          "The cable between R2 and R3 is unplugged",
          "Traceroute always repeats each router twice",
        ],
      },
      {
        id: "how",
        prompt: "How does traceroute find out each router's address?",
        choices: [
          "It reads the routing tables of every router",
          "Each router adds its address to the packet",
          "It sends probes with TTL 1, 2, 3…, and each router where the TTL hits 0 replies \"time exceeded\"",
          "It asks the DNS server for the path",
        ],
      },
      {
        id: "forever",
        prompt: "Why didn't the looping ping circle between R1 and R2 forever?",
        choices: [
          "Each router lowers the TTL by one, and the packet is dropped when it reaches 0",
          "Switches detect the loop and block it",
          "PC1 cancels the ping after one second",
          "Routers remember packets they have already seen",
        ],
      },
    ],
  },
  {
    slug: "dns-lookup",
    title: "Reach servers by name with DNS",
    summary: "Point PC1 at a DNS server, ping a server by its name, then add a name of your own.",
    minutes: 15,
    lessons: ["tcp-and-udp"],
    sources: [
      { label: "RFC 1034: Domain names, concepts", url: "https://www.rfc-editor.org/rfc/rfc1034" },
      { label: "RFC 1035: Domain names, implementation", url: "https://www.rfc-editor.org/rfc/rfc1035" },
    ],
    briefing: [
      "People remember names; networks deliver to addresses. DNS turns one into the other. PC1 wants to reach the web server by the name web.lab, but it doesn't know who to ask yet.",
      "NS1 is the DNS server. It holds A records: a name and the IPv4 address it stands for. Set PC1's DNS server, ping web.lab by name, then give the file server a name too.",
    ],
    palette: [],
    locked: ["WEB", "FILES"],
    lockedAddresses: ["PC1", "NS1"],
    start: () => {
      const sw = newDevice("switch", 10, "SW1", 480, 260);
      const host = (kind: "pc" | "server", n: number, name: string, x: number, y: number, ip: string) => {
        const d = newDevice(kind, n, name, x, y);
        d.ifaces[0].ip = ip;
        d.ifaces[0].prefix = 24;
        return d;
      };
      const pc1 = host("pc", 1, "PC1", 160, 120, "10.0.0.10");
      const ns = host("server", 5, "NS1", 160, 400, "10.0.0.53");
      ns.records = [{ name: "web.lab", ip: "10.0.0.80" }];
      const web = host("server", 6, "WEB", 800, 120, "10.0.0.80");
      const files = host("server", 7, "FILES", 800, 400, "10.0.0.81");
      const hosts = [pc1, ns, web, files];
      return {
        devices: [...hosts, sw],
        links: hosts.map((d, i) => ({ id: `l-${i + 1}`, a: { device: d.id, iface: "eth0" }, b: { device: sw.id, iface: `port ${i + 1}` } })),
      };
    },
    tasks: [
      {
        id: "dns-server",
        title: "Set PC1's DNS server",
        detail: "Select PC1 and enter NS1's address as its DNS server.",
        check: (t) => {
          const v = byName(t, "PC1")?.dnsServer;
          if (!v) return no("PC1 has no DNS server yet.");
          return v === "10.0.0.53" ? ok() : no(`${v} isn't NS1. Select NS1 to see its address.`);
        },
      },
      {
        id: "ping-web",
        title: "Ping web.lab by name",
        detail: "Type web.lab as the target. Watch the DNS query and response before the ping.",
        check: (t, h) => (succeeded(t, h, "PC1", "WEB", { byName: "web.lab" }) ? ok() : no("No successful ping from PC1 to web.lab yet.")),
      },
      {
        id: "record",
        title: "Give FILES the name files.lab",
        detail: "Select NS1 and add an A record: files.lab for FILES's address.",
        check: (t) => {
          const r = (byName(t, "NS1")?.records ?? []).find((x) => normaliseName(x.name) === "files.lab");
          if (!r) return no("NS1 has no record for files.lab yet.");
          return r.ip === "10.0.0.81" ? ok() : no(`files.lab points to ${r.ip}, but FILES is at 10.0.0.81.`);
        },
      },
      {
        id: "ping-files",
        title: "Ping files.lab by name",
        detail: "Try it before you add the record too, to see what a failed lookup looks like.",
        check: (t, h) => (succeeded(t, h, "PC1", "FILES", { byName: "files.lab" }) ? ok() : no("No successful ping from PC1 to files.lab yet.")),
      },
    ],
    questions: [
      {
        id: "transport",
        prompt: "How did PC1's DNS query travel to NS1?",
        choices: ["TCP port 80", "UDP port 53", "ICMP, like a ping", "As an ARP request"],
      },
      {
        id: "nxdomain",
        prompt: "Before files.lab had a record, what did NS1 answer?",
        choices: [
          "Nothing at all",
          "\"No such name\" (NXDOMAIN)",
          "The address of the web server",
          "\"Port unreachable\"",
        ],
      },
      {
        id: "arp-first",
        prompt: "Before its first DNS query, PC1 sent an ARP request. Why?",
        choices: [
          "To find NS1's MAC address, so it could put the query in an Ethernet frame",
          "To ask which device is the DNS server",
          "ARP carries the DNS query",
          "To register its own name",
        ],
      },
    ],
  },
];

export const getLab = (slug: string) => LABS.find((l) => l.slug === slug);
export const LAB_SLUGS = LABS.map((l) => l.slug);

/**
 * Problems with a submitted network that the lab doesn't allow: devices added, removed or renamed,
 * or a locked device's settings changed. Cables and the learner's own settings are free to change.
 */
export function shapeProblem(lab: LabDef, t: Topology): string | null {
  const start = lab.start();
  const key = (d: Topology["devices"][number]) =>
    `${d.id}|${d.kind}|${d.name}|${d.ifaces.map((i) => `${i.name}=${i.mac}`).join(",")}`;
  if (lab.palette.length === 0) {
    const a = start.devices.map(key).sort().join(";");
    const b = t.devices.map(key).sort().join(";");
    if (a !== b)
      return "This lab's devices can't be added, removed or renamed.";
  }
  for (const name of lab.lockedAddresses ?? []) {
    const before = start.devices.find((d) => d.name === name);
    const after = t.devices.find((d) => d.name === name);
    const addresses = (d: typeof before) => JSON.stringify([d?.ifaces.map((i) => [i.ip, i.prefix]), d?.gateway]);
    if (before && addresses(before) !== addresses(after)) return `${name}'s addresses are fixed in this lab.`;
  }
  for (const name of lab.locked) {
    const before = start.devices.find((d) => d.name === name);
    const after = t.devices.find((d) => d.name === name);
    const config = (d: typeof before) =>
      JSON.stringify([
        d?.ifaces.map((i) => [i.ip, i.prefix]),
        d?.gateway,
        d?.routes,
        d?.dnsServer ?? null,
        d?.records ?? [],
      ]);
    if (before && config(before) !== config(after))
      return `${name}'s settings are fixed in this lab.`;
  }
  return null;
}

export function runChecks(
  lab: LabDef,
  t: Topology,
  history: Run[],
): Record<string, TaskResult> {
  return Object.fromEntries(
    lab.tasks.map((task) => [task.id, task.check(t, history)]),
  );
}
