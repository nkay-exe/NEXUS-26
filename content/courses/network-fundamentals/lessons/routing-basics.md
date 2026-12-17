# Routing basics

A router connects networks and forwards packets between them. Each router decides independently, one
hop at a time, using its **routing table**. This lesson explains how that decision is made.

## What a router does with a packet

When a packet arrives, a router:

1. Checks the IP header checksum and drops damaged packets.
2. Decreases the **TTL** (time to live) by one. If it reaches zero, the packet is dropped and an ICMP
   "time exceeded" message is sent back to the source. This stops packets looping forever.
3. Looks up the destination address in its routing table to choose an outgoing interface and next hop.
4. Uses ARP (or its cache) to find the next hop's MAC address, builds a new frame and sends it.

The source and destination IP addresses do not change along the way (unless NAT is involved). The MAC
addresses change at every hop.

## The routing table

Each route has a destination prefix, a next hop or outgoing interface, and a measure of preference.
A simplified table on a branch router:

| Destination | Next hop | Interface | Source |
| --- | --- | --- | --- |
| 10.1.1.0/24 | directly connected | Gi0/1 | connected |
| 10.1.2.0/24 | directly connected | Gi0/2 | connected |
| 10.20.0.0/16 | 10.1.2.254 | Gi0/2 | static |
| 10.20.5.0/24 | 10.1.1.254 | Gi0/1 | OSPF |
| 0.0.0.0/0 | 203.0.113.1 | Gi0/0 | static (default) |

## Longest prefix match

When several routes match a destination, the router uses the **most specific** one: the route with
the longest prefix. This rule is called **longest prefix match**.

Using the table above:

- `10.20.5.9` matches 10.20.0.0/16, 10.20.5.0/24 and 0.0.0.0/0. The /24 is longest, so the packet goes
  to 10.1.1.254.
- `10.20.9.9` matches 10.20.0.0/16 and the default route. It goes to 10.1.2.254.
- `8.8.8.8` only matches the default route. It goes to 203.0.113.1.

Longest prefix match is decided before anything else. A route's source or metric only matters when two
routes have **exactly the same prefix**.

## Where routes come from

- **Connected routes** appear automatically for each interface that has an address and is up.
- **Static routes** are typed in by an engineer. They are simple and predictable, but they do not
  react to failures unless combined with tracking.
- **Dynamic routes** are learned from routing protocols such as OSPF, IS-IS and BGP. Routers share
  what they know and recalculate when links fail.

When two sources offer the same prefix, the router prefers the more trusted source. Cisco calls this
**administrative distance**; other vendors call it route preference. Connected routes are trusted most.
Within one protocol, the route with the best **metric** (for example OSPF cost) wins.

## The default route

The route `0.0.0.0/0` matches every destination, because it has no network bits to compare. As the
least specific route possible, it is used only when nothing better matches. Hosts use the same idea:
their **default gateway** is simply a default route pointing at the local router.

## Return traffic

Routing is decided separately in each direction. A packet can reach a server while the reply has no
route back, which looks like "the request goes out but nothing comes back". When troubleshooting,
always check the route **back to the source** on every router in the path, not only the route forward.

## Key points

- Routers decrement TTL, look up the destination, and re-frame the packet for the next hop.
- Longest prefix match picks the most specific route; preference and metric only break ties for the
  same prefix.
- Routes are connected, static or dynamic; 0.0.0.0/0 is the default route.
- Check both directions: a missing return route is a classic fault.

## References

- RFC 1812, Requirements for IP Version 4 Routers. https://www.rfc-editor.org/rfc/rfc1812
- RFC 4632, Classless Inter-domain Routing (CIDR), section 5 (longest match). https://www.rfc-editor.org/rfc/rfc4632
- RFC 2328, OSPF Version 2. https://www.rfc-editor.org/rfc/rfc2328
