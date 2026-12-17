/**
 * IPv4 subnetting maths and the practice-problem generator for the subnetting lab.
 * Pure functions: they run in the browser and on the server, and need no network.
 */

const OCTET = /^(0|[1-9]\d{0,2})$/;

/** Parses a dotted-quad IPv4 address to an unsigned 32-bit number, or null. Leading zeros are rejected. */
export function parseIPv4(text: string): number | null {
  const parts = text.trim().split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!OCTET.test(part)) return null;
    const n = Number(part);
    if (n > 255) return null;
    value = value * 256 + n;
  }
  return value;
}

export function toIPv4(value: number): string {
  const v = value >>> 0;
  return [v >>> 24, (v >>> 16) & 255, (v >>> 8) & 255, v & 255].join(".");
}

export function parseCidr(text: string): { address: number; prefix: number } | null {
  const parts = text.trim().split("/");
  if (parts.length !== 2 || !/^\d{1,2}$/.test(parts[1])) return null;
  const address = parseIPv4(parts[0]);
  const prefix = Number(parts[1]);
  if (address === null || prefix > 32) return null;
  return { address, prefix };
}

export function maskFor(prefix: number): number {
  return prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
}

const PRIVATE_RANGES: [number, number][] = [
  [0x0a000000, 8], // 10.0.0.0/8
  [0xac100000, 12], // 172.16.0.0/12
  [0xc0a80000, 16], // 192.168.0.0/16
];

export type SubnetInfo = {
  network: string;
  broadcast: string;
  firstHost: string;
  lastHost: string;
  mask: string;
  wildcard: string;
  prefix: number;
  totalAddresses: number;
  usableHosts: number;
  isPrivate: boolean;
};

export function subnetInfo(cidr: string): SubnetInfo | null {
  const parsed = parseCidr(cidr);
  if (!parsed) return null;
  const { address, prefix } = parsed;
  const mask = maskFor(prefix);
  const network = (address & mask) >>> 0;
  const total = 2 ** (32 - prefix);
  const broadcast = network + total - 1;
  // RFC 3021: a /31 has two usable addresses; a /32 is one host.
  const pointToPoint = prefix >= 31;
  const firstHost = pointToPoint ? network : network + 1;
  const lastHost = pointToPoint ? broadcast : broadcast - 1;
  return {
    network: toIPv4(network),
    broadcast: toIPv4(broadcast),
    firstHost: toIPv4(firstHost),
    lastHost: toIPv4(lastHost),
    mask: toIPv4(mask),
    wildcard: toIPv4(~mask >>> 0),
    prefix,
    totalAddresses: total,
    usableHosts: pointToPoint ? total : total - 2,
    isPrivate: PRIVATE_RANGES.some(([base, p]) => ((address & maskFor(p)) >>> 0) === base),
  };
}

/** Smallest subnet (largest prefix) that fits `hosts` usable addresses, using the classic "minus two" rule. */
export function prefixForHosts(hosts: number): number | null {
  if (!Number.isInteger(hosts) || hosts < 1 || hosts > 2 ** 32 - 2) return null;
  if (hosts === 1) return 32;
  for (let prefix = 30; prefix >= 0; prefix--) {
    if (2 ** (32 - prefix) - 2 >= hosts) return prefix;
  }
  return null;
}

export type ProblemKind = "network" | "broadcast" | "usable_hosts" | "mask" | "prefix_for_hosts" | "same_subnet";

export type Problem = {
  seed: number;
  kind: ProblemKind;
  question: string;
  answer: string;
  /** How to type the answer, shown under the input. */
  format: string;
  explanation: string;
};

const KINDS: ProblemKind[] = ["network", "broadcast", "usable_hosts", "mask", "prefix_for_hosts", "same_subnet"];

/** Small seeded generator (mulberry32) so a problem can be rebuilt from its seed. */
function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomPrivateAddress(next: () => number): number {
  const int = (n: number) => Math.floor(next() * n);
  const pick = int(3);
  if (pick === 0) return (0x0a000000 + int(2 ** 24)) >>> 0;
  if (pick === 1) return (0xac100000 + int(2 ** 20)) >>> 0;
  return (0xc0a80000 + int(2 ** 16)) >>> 0;
}

function blockExplanation(prefix: number): string {
  const octetIndex = Math.min(3, Math.floor(prefix / 8));
  const bitsInOctet = prefix - octetIndex * 8;
  const block = 2 ** (8 - bitsInOctet);
  const names = ["first", "second", "third", "fourth"];
  return `A /${prefix} mask is ${toIPv4(maskFor(prefix))}. The interesting octet is the ${names[octetIndex]}, where subnets go up in blocks of ${block}.`;
}

export function generateProblem(seed: number): Problem {
  const next = random(seed);
  const kind = KINDS[Math.floor(next() * KINDS.length)];
  const prefix = 8 + Math.floor(next() * 23); // /8 to /30
  const address = randomPrivateAddress(next);
  const cidr = `${toIPv4(address)}/${prefix}`;
  const info = subnetInfo(cidr)!;
  const base = { seed, kind };

  switch (kind) {
    case "network":
      return {
        ...base,
        question: `What is the network address of ${cidr}?`,
        answer: info.network,
        format: "An IPv4 address, for example 10.0.0.0",
        explanation: `${blockExplanation(prefix)} Keep the network bits and set every host bit to 0: ${info.network}.`,
      };
    case "broadcast":
      return {
        ...base,
        question: `What is the broadcast address of ${cidr}?`,
        answer: info.broadcast,
        format: "An IPv4 address, for example 10.0.0.255",
        explanation: `${blockExplanation(prefix)} The subnet starts at ${info.network}; set every host bit to 1 to get ${info.broadcast}.`,
      };
    case "usable_hosts":
      return {
        ...base,
        question: `How many usable host addresses does a /${prefix} subnet have?`,
        answer: String(info.usableHosts),
        format: "A whole number",
        explanation: `A /${prefix} leaves ${32 - prefix} host bits: 2^${32 - prefix} = ${info.totalAddresses} addresses, minus the network and broadcast addresses = ${info.usableHosts}.`,
      };
    case "mask":
      return {
        ...base,
        question: `Write the /${prefix} prefix as a dotted-decimal subnet mask.`,
        answer: info.mask,
        format: "A mask, for example 255.255.255.0",
        explanation: `/${prefix} means ${prefix} ones followed by ${32 - prefix} zeros. Grouped into octets that is ${info.mask}.`,
      };
    case "prefix_for_hosts": {
      const hosts = 2 + Math.floor(next() * 2000);
      const needed = prefixForHosts(hosts)!;
      return {
        ...base,
        question: `A LAN needs ${hosts} usable host addresses. What is the longest prefix (smallest subnet) that fits?`,
        answer: `/${needed}`,
        format: "A prefix, for example /24",
        explanation: `Find the smallest power of two that is at least ${hosts} + 2 (network and broadcast): 2^${32 - needed} = ${2 ** (32 - needed)}. That needs ${32 - needed} host bits, so the prefix is /${needed}.`,
      };
    }
    case "same_subnet": {
      const same = next() < 0.5;
      const size = info.totalAddresses;
      const networkNum = parseIPv4(info.network)!;
      const offset = Math.floor(next() * size);
      const neighbour = (networkNum + size + offset) >>> 0;
      const other = same ? (networkNum + offset) >>> 0 : neighbour;
      const isSame = ((other & maskFor(prefix)) >>> 0) === networkNum;
      return {
        ...base,
        question: `With a /${prefix} mask, are ${toIPv4(address)} and ${toIPv4(other)} in the same subnet?`,
        answer: isSame ? "yes" : "no",
        format: "yes or no",
        explanation: `${blockExplanation(prefix)} ${toIPv4(address)} is in ${info.network}/${prefix} and ${toIPv4(other)} is in ${toIPv4((other & maskFor(prefix)) >>> 0)}/${prefix}, so the answer is ${isSame ? "yes" : "no"}.`,
      };
    }
  }
}

function normalise(kind: ProblemKind, text: string): string | null {
  const t = text.trim().toLowerCase();
  switch (kind) {
    case "network":
    case "broadcast":
    case "mask": {
      const n = parseIPv4(t);
      return n === null ? null : String(n);
    }
    case "usable_hosts":
      return /^\d+$/.test(t.replace(/,/g, "")) ? String(Number(t.replace(/,/g, ""))) : null;
    case "prefix_for_hosts":
      return /^\/?\d{1,2}$/.test(t) ? String(Number(t.replace("/", ""))) : null;
    case "same_subnet":
      return t === "yes" || t === "y" ? "yes" : t === "no" || t === "n" ? "no" : null;
  }
}

export function checkAnswer(problem: Problem, given: string): { correct: boolean; answer: string; explanation: string } {
  const expected = normalise(problem.kind, problem.answer);
  const actual = normalise(problem.kind, given);
  return { correct: actual !== null && actual === expected, answer: problem.answer, explanation: problem.explanation };
}
