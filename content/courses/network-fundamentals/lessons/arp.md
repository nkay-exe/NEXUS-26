# ARP: from IP address to MAC address

A host that wants to send an IP packet on its local network must put it inside a frame addressed to a
MAC address. The **Address Resolution Protocol** (ARP, RFC 826) finds the MAC address that belongs to
an IPv4 address on the same link.

## Deciding where to send a packet

Before ARP, the sender decides who the next hop is:

1. It applies its own subnet mask to its own address and to the destination address.
2. If both give the same network address, the destination is **on the local subnet**. The next hop is
   the destination itself.
3. If not, the destination is **remote**. The next hop is the **default gateway** (or another router
   from the routing table).

ARP is then used to find the MAC address of that next hop. A host never ARPs for a remote destination
such as a web server on another continent; it ARPs for its gateway.

## How ARP works

1. Host A (`192.168.1.10`) needs the MAC address for `192.168.1.1`.
2. It sends an **ARP request** as a broadcast frame (`ff:ff:ff:ff:ff:ff`): "Who has 192.168.1.1? Tell
   192.168.1.10."
3. Every host on the broadcast domain receives it. Only the owner of `192.168.1.1` answers.
4. The owner sends an **ARP reply** directly (unicast) to A: "192.168.1.1 is at 00:1a:2b:3c:4d:5e."
5. A stores the answer in its **ARP cache** and sends the packet.

Entries in the ARP cache expire after a while (often between a minute and a few hours, depending on
the operating system), so that changes are picked up. You can see the cache with `arp -a` on Windows
and macOS, or `ip neigh` on Linux.

## Gratuitous ARP

A **gratuitous ARP** is an ARP message a host sends about its own address without being asked. It is
used to:

- detect a duplicate address when an interface comes up (if someone answers, the address is taken),
- tell neighbours to update their caches after a failover, for example when a backup router takes
  over a virtual gateway address.

## Security: ARP spoofing

ARP has no authentication. Any host can send a reply claiming to own an address, and most hosts will
accept it. An attacker on the same network can claim to be the default gateway and receive other
hosts' traffic (a man-in-the-middle attack). Defences include **dynamic ARP inspection** on managed
switches, which checks ARP messages against DHCP records, and encrypting traffic end to end (TLS),
so intercepted traffic is not readable.

## IPv6 does not use ARP

IPv6 uses **Neighbor Discovery** (RFC 4861) with ICMPv6 messages instead of ARP. It uses multicast
rather than broadcast, so it disturbs fewer hosts.

## Troubleshooting with ARP

- If a host cannot reach its gateway, check its ARP cache. An **incomplete** entry for the gateway
  means requests got no reply: a layer 1 or 2 problem, a wrong VLAN, or a wrong gateway address.
- Two different MAC addresses appearing for the same IP address over time suggest a duplicate address
  or ARP spoofing.

## Key points

- Hosts decide local vs remote with their mask; remote traffic goes to the gateway's MAC address.
- ARP request = broadcast; ARP reply = unicast; answers are cached.
- Gratuitous ARP detects duplicates and announces failovers.
- ARP is unauthenticated, which makes spoofing possible.
- IPv6 replaces ARP with Neighbor Discovery.

## References

- RFC 826, An Ethernet Address Resolution Protocol. https://www.rfc-editor.org/rfc/rfc826
- RFC 5227, IPv4 Address Conflict Detection. https://www.rfc-editor.org/rfc/rfc5227
- RFC 4861, Neighbor Discovery for IP version 6. https://www.rfc-editor.org/rfc/rfc4861
