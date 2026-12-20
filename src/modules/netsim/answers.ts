import "server-only";

/**
 * Answer keys for the lab questions. Kept on the server so the browser never receives them;
 * the explanation is shown after the learner answers.
 */
export const ANSWERS: Record<
  string,
  Record<string, { correct: number; explanation: string }>
> = {
  "first-network": {
    "why-no-router": {
      correct: 1,
      explanation:
        "PC1 compares PC2's address with its own subnet. They match, so it delivers directly on the local network. A router is only needed to reach other subnets (RFC 1122, section 3.3.1).",
    },
    "first-frame": {
      correct: 1,
      explanation:
        "To put the ping in an Ethernet frame, PC1 needs PC2's MAC address. Its ARP cache was empty, so it broadcast an ARP request first (RFC 826).",
    },
  },
  "mac-learning": {
    flood: {
      correct: 1,
      explanation:
        "Broadcasts go to everyone on the LAN, so the switch floods them out of every port except the one the frame came in on. Sending it back would only duplicate it.",
    },
    "after-first": {
      correct: 2,
      explanation:
        "PC1 sent the ARP request and PC2 sent the reply, so SW1 learned both. PC3 and PC4 stayed silent, so SW1 still doesn't know their ports.",
    },
    "learn-from": {
      correct: 1,
      explanation:
        "A transparent bridge learns from the source address of each frame and the port it arrived on (IEEE 802.1D). Destination addresses tell it nothing about where a device is.",
    },
  },
  "default-gateway": {
    "dst-mac": {
      correct: 1,
      explanation:
        "PC2 is on another subnet, so PC1 hands the packet to its gateway. The IP destination stays PC2, but the frame goes to R1's MAC on Gi0/0, which PC1 found with ARP.",
    },
    ttl: {
      correct: 1,
      explanation:
        "Every router that forwards a packet lowers its TTL by one (RFC 791, RFC 1812). One router means 64 becomes 63.",
    },
    "why-gw2": {
      correct: 1,
      explanation:
        "The echo request arrives fine, but the reply is addressed to PC1 on 192.168.1.0/24. That isn't PC2's subnet, so PC2 needs a default gateway to send it.",
    },
  },
  "static-routes": {
    "why-r2-back": {
      correct: 1,
      explanation:
        "Routing is one-way at a time. PC2's echo reply is a new packet to 10.1.0.10, and R3 hands it to R2. R2 needs its own route to 10.1.0.0/24 to pass it on to R1.",
    },
    ttl: {
      correct: 3,
      explanation: "Each of the three routers lowers the TTL by one before forwarding (RFC 1812, section 5.3.1): 64, 63, 62, then 61 at PC2.",
    },
    longest: {
      correct: 1,
      explanation:
        "Routers choose the most specific match: the route with the longest prefix that contains the destination (RFC 1812, section 5.2.4.3). /24 beats /0.",
    },
  },
  "traceroute-loop": {
    pattern: {
      correct: 1,
      explanation:
        "R2's route to 10.3.0.0/24 pointed back at R1, and R1's points at R2. Each probe bounces between them, so the same two routers keep answering.",
    },
    how: {
      correct: 2,
      explanation:
        "A router that lowers a packet's TTL to 0 discards it and sends ICMP \"time exceeded\" to the sender (RFC 792, RFC 1812). Probes with TTL 1, 2, 3… expire one router further each time.",
    },
    forever: {
      correct: 0,
      explanation: "The TTL exists for exactly this: every router lowers it by one, and a packet whose TTL reaches 0 is dropped (RFC 791).",
    },
  },
  "dns-lookup": {
    transport: {
      correct: 1,
      explanation: "Ordinary DNS queries use UDP, and DNS servers listen on port 53 (RFC 1035, section 4.2).",
    },
    nxdomain: {
      correct: 1,
      explanation:
        "When a server is in charge of a name that doesn't exist, it answers with response code 3, \"name error\", usually called NXDOMAIN (RFC 1035, section 4.1.1).",
    },
    "arp-first": {
      correct: 0,
      explanation:
        "The DNS query is an IP packet inside an Ethernet frame, and the frame needs NS1's MAC address. NS1 is on the same subnet, so PC1 asked for it with ARP.",
    },
  },
};
