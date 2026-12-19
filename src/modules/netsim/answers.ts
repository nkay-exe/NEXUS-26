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
};
