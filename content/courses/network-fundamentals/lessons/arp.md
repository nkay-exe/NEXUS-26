# ARP: from IP address to MAC address

> **In this lesson**
>
> - Decide, as a host does, whether a destination is local or remote, and which IP address to ARP for.
> - Read ARP requests and replies in a packet capture, field by field.
> - Explain gratuitous ARP, address conflict detection and gateway failover.
> - Recognise ARP spoofing from its symptoms, and name the defences.

> **Scenario:** in a computer lab, every machine's web browsing becomes slow and a few HTTPS sites show
> certificate warnings. The Internet link is fine. On one PC, `arp -a` shows the default gateway
> `10.8.0.1` at MAC `00:00:5e:00:53:66`, and the same MAC is listed against `10.8.0.77`, a student PC.
> By the end of this lesson you will know what that one line means and what should have prevented it.

## First, local or remote?

Ethernet delivers frames by MAC address, but applications only know IP addresses. Before ARP even
starts, the sender decides **who the next hop is** (RFC 1122, section 3.3.1):

1. Apply its own mask to its own address and to the destination.
2. If the networks match, the destination is **local**: the next hop is the destination itself.
3. If not, it is **remote**: the next hop is the **default gateway** (or a router from its routing table).

ARP then finds the MAC address of **that next hop**. A host never ARPs for a server on another network.

> **Predict, then check:** your laptop is `192.168.1.10/24` with gateway `192.168.1.1`. You run
> `ping 8.8.8.8` with an empty ARP cache. Which address does the ARP request ask about, and what is the
> destination MAC of the ping frame?
>
> **Answer:** the ARP request asks **"who has 192.168.1.1?"**, the gateway, because 8.8.8.8 is remote.
> The ping frame is addressed to the **gateway's MAC**, while its IP destination stays 8.8.8.8.

## How ARP works

ARP (RFC 826) has two messages, carried directly in Ethernet frames with EtherType `0x0806`. Step
through one exchange:

```steps
Cache miss | Host A, 192.168.1.10, needs the MAC address for 192.168.1.1 and has no entry in its ARP cache. It holds the IP packet while it asks.
ARP request, broadcast | A sends a frame to ff:ff:ff:ff:ff:ff: "Who has 192.168.1.1? Tell 192.168.1.10." The request already includes A's own MAC and IP address.
Everyone listens | Every host in the broadcast domain receives the request. All but the owner of 192.168.1.1 discard it. The owner also takes the chance to learn A's MAC from the request.
ARP reply, unicast | The owner answers A directly: "192.168.1.1 is at 00:00:5e:00:53:01."
Cache and send | A stores the answer in its ARP cache and sends the waiting packet. Later packets use the cache, until the entry expires, typically after somewhere between a minute and a few hours depending on the system.
```

In a capture (`tcpdump -n arp`) the same exchange looks like this:

```text
ARP, Request who-has 192.168.1.1 tell 192.168.1.10, length 28
ARP, Reply 192.168.1.1 is-at 00:00:5e:00:53:01, length 28
```

`length 28` is the ARP message itself:

| Field | Size | Value for IPv4 over Ethernet |
| --- | --- | --- |
| Hardware type | 2 bytes | 1 (Ethernet) |
| Protocol type | 2 bytes | 0x0800 (IPv4) |
| Hardware and protocol address lengths | 1 + 1 bytes | 6 and 4 |
| Operation | 2 bytes | 1 = request, 2 = reply |
| Sender MAC, sender IP | 6 + 4 bytes | Who is asking (or answering) |
| Target MAC, target IP | 6 + 4 bytes | Who is wanted. Target MAC is zeros in a request |

> **Quick check:** an ARP message is 28 bytes. How big is the Ethernet frame that carries it?
>
> **Answer:** 28 bytes is less than Ethernet's 46-byte minimum payload, so 18 bytes of padding are
> added: 14 + 46 + 4 = **64 bytes**, the minimum frame.

## Gratuitous ARP, conflicts and failover

A **gratuitous ARP** is an ARP message a host sends about **its own** address, without being asked.

- **Address conflict detection** (RFC 5227): before using an address, a host sends **ARP probes** asking
  for it, with its own sender IP set to 0.0.0.0 so it does not pollute anyone's cache. If anyone
  answers, the address is taken and the host reports a conflict.
- **Announcements**: once it has the address, the host announces it so neighbours update their caches.
- **Failover**: with a gateway redundancy protocol such as VRRP (RFC 9568), two routers share one
  virtual gateway address and a virtual MAC (`00:00:5e:00:01:` plus the group number). When the backup
  takes over, it sends gratuitous ARPs so switches and hosts learn the new path at once.

> **Field note:** **proxy ARP** (RFC 1027) is a router answering ARP requests for addresses that are
> really on another network. It can make a host with a wrong subnet mask appear to work, which hides
> the real fault until the router is replaced or hardened. Many security baselines turn it off.

## ARP spoofing: back to the lab

ARP has **no authentication**. Any host can send a reply, or a gratuitous ARP, claiming any address,
and most hosts accept it and overwrite their cache.

```steps
The lie | The PC at 10.8.0.77 repeatedly sends ARP replies saying "10.8.0.1 is at 00:00:5e:00:53:66", which is its own MAC.
Caches poisoned | Other lab PCs update their caches. Their traffic for the gateway now goes to 10.8.0.77 instead.
Man in the middle | 10.8.0.77 forwards the traffic on to the real gateway, so things still work, slowly. It can read any unencrypted traffic and try to tamper with it.
Why TLS warned | When it tries to intercept HTTPS, it cannot present a valid certificate for the real site, so browsers show certificate warnings. Encryption turned an invisible attack into a visible one.
```

That `arp -a` line, one MAC for two IP addresses, one of them the gateway, is the signature. The
defences:

- **Dynamic ARP inspection** on managed switches checks ARP messages against the **DHCP snooping** table
  of which MAC was given which IP, and drops lies.
- **Encrypt everything** (TLS, SSH, VPNs), so intercepted traffic is unreadable and tampering is detected.
- Static ARP entries for critical gateways where the scale makes it practical.

## IPv6 does not use ARP

IPv6 replaces ARP with **Neighbor Discovery** (RFC 4861), using ICMPv6 Neighbor Solicitation and
Neighbor Advertisement messages. Solicitations go to a **solicited-node multicast** address derived
from the target's address, so instead of disturbing every host, only the few hosts whose addresses end
in the same 24 bits listen.

> **Try it:** see ARP happen on your own machine.
>
> 1. Show your cache: `arp -a` (Windows, macOS) or `ip neigh` (Linux). Find your gateway.
> 2. Delete the gateway entry (needs admin rights): `arp -d <gateway-ip>` or `sudo ip neigh flush all`.
> 3. Start Wireshark with the display filter `arp`, then `ping` your gateway once.
> 4. Find the request (broadcast destination) and the reply (unicast). Check the operation codes and the
>    sender and target fields against the table above.

## Recap

- Hosts decide local or remote with **their own** mask. Remote traffic is framed to the **gateway's** MAC.
- ARP request = broadcast, ARP reply = unicast, EtherType 0x0806, 28-byte message, cached answers.
- Gratuitous ARP is used for conflict detection (RFC 5227) and failover announcements (VRRP).
- ARP is unauthenticated. One MAC claiming the gateway's IP is the signature of spoofing; dynamic
  ARP inspection and encryption are the defences.
- IPv6 uses Neighbor Discovery with multicast instead of ARP.

**Next:** routing, how routers choose where each packet goes once it leaves your network.

## References

- RFC 826, An Ethernet Address Resolution Protocol. https://www.rfc-editor.org/rfc/rfc826
- RFC 1122, Requirements for Internet Hosts (section 3.3.1, routing outbound datagrams). https://www.rfc-editor.org/rfc/rfc1122
- RFC 5227, IPv4 Address Conflict Detection. https://www.rfc-editor.org/rfc/rfc5227
- RFC 1027, Using ARP to Implement Transparent Subnet Gateways (proxy ARP). https://www.rfc-editor.org/rfc/rfc1027
- RFC 9568, Virtual Router Redundancy Protocol (VRRP) Version 3 for IPv4 and IPv6. https://www.rfc-editor.org/rfc/rfc9568
- RFC 4861, Neighbor Discovery for IP version 6. https://www.rfc-editor.org/rfc/rfc4861
