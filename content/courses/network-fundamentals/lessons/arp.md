# ARP: from IP address to MAC address

```lesson
subtitle: How a computer finds the MAC address behind an IP address, why it never asks about servers on other networks, and how one lying PC can quietly sit in the middle of everyone's traffic.
diagram: arp-exchange
simulator: arp-lab
simulator-label: Try the simulator
```

## Overview

Friday, 10:05. Efua's phone buzzes twice in a row. Computer Lab 2 again.

"Everything's slow," the lab assistant says when you get there. "And some students are getting
security warnings on websites. Banking, the college portal, that kind of thing."

The Internet link is fine: the other labs are flying. Efua sits down at the nearest PC, opens a command
prompt, and types one short command:

```text
C:\> arp -a

Interface: 10.8.0.31 --- 0x7
  Internet Address      Physical Address      Type
  10.8.0.1              00-00-5e-00-53-66     dynamic
  10.8.0.20             00-00-5e-00-53-14     dynamic
  10.8.0.77             00-00-5e-00-53-66     dynamic
```

She leans back and points at the screen. "Look at the gateway, `10.8.0.1`. Now look at `10.8.0.77`."
They have the same MAC address. "One of those is lying. By the end of the morning you'll know which,
how it's doing it, and which switch setting would have stopped it."

All week you've been told that switches deliver frames by MAC address, but applications only know IP
addresses. Something has to join the two up. That something is **ARP**, the Address Resolution
Protocol, and it's so simple that it trusts anyone who talks to it.

## Local or remote

Before ARP even starts, the sender decides **who the next hop is** (RFC 1122, section 3.3.1). You did
this yourself yesterday with the printer:

1. It applies its own mask to its own address and to the destination.
2. If the networks match, the destination is **local**, and the next hop is the destination itself.
3. If not, it's **remote**, and the next hop is the **default gateway** (or another router from its
   routing table).

ARP then finds the MAC address of **that next hop**. A host never ARPs for a server on another network:
the server's MAC address is no use to it, because the frame only has to reach the first router.

> **Predict, then check:** your laptop is `192.168.1.10/24` with gateway `192.168.1.1`. Its ARP cache is
> empty, and you run `ping 8.8.8.8`. Which address does the ARP request ask about, and what is the
> destination MAC of the ping frame?
>
> **Answer:** the ARP request asks **"who has 192.168.1.1?"**, the gateway, because 8.8.8.8 is remote.
> The ping frame is addressed to the **gateway's MAC**, while its IP destination stays 8.8.8.8. This is
> the "what changes at each hop" idea from Monday: MAC addresses change at every router, IP addresses
> don't.

## How ARP works

ARP (RFC 826) has just two messages, a request and a reply, carried straight inside Ethernet frames
with EtherType `0x0806`. The drawing beside this lesson shows one exchange on Lab 2's network. Step
through it:

```steps
Cache miss | Your PC, 10.8.0.10, needs the MAC address of its gateway, 10.8.0.1, and has nothing in its ARP cache. It holds on to the IP packet while it asks.
Request, broadcast | It sends a frame to ff:ff:ff:ff:ff:ff: "Who has 10.8.0.1? Tell 10.8.0.10." The request already includes its own MAC and IP address.
Everyone hears it | The switch floods the broadcast to every port in the VLAN. Every device reads it, and every device except the owner of 10.8.0.1 throws it away. The owner also notes your PC's MAC from the request, because it's about to need it.
Reply, unicast | The gateway answers your PC directly: "10.8.0.1 is at 00:00:5e:00:53:01."
Cache and send | Your PC stores the answer in its ARP cache and sends the waiting packet. Later packets use the cache, until the entry expires. That's typically somewhere between a minute and a few hours, depending on the operating system.
```

Now drive it yourself. Send a print job and open a website, and watch which address gets asked about
each time. Press each button twice and see what the cache saves you.

```sim
arp-lab
```

In a capture (`tcpdump -n arp`) the same exchange looks like this:

```text
ARP, Request who-has 10.8.0.1 tell 10.8.0.10, length 28
ARP, Reply 10.8.0.1 is-at 00:00:5e:00:53:01, length 28
```

`length 28` is the size of the ARP message itself. Here's what's inside it:

| Field | Size | Value for IPv4 over Ethernet |
| --- | --- | --- |
| Hardware type | 2 bytes | 1 (Ethernet) |
| Protocol type | 2 bytes | 0x0800 (IPv4) |
| Hardware and protocol address lengths | 1 + 1 bytes | 6 and 4 |
| Operation | 2 bytes | 1 = request, 2 = reply |
| Sender MAC, sender IP | 6 + 4 bytes | Who is asking (or answering) |
| Target MAC, target IP | 6 + 4 bytes | Who is wanted. The target MAC is all zeros in a request |

> **Quick check:** an ARP message is 28 bytes. How big is the Ethernet frame that carries it?
>
> **Answer:** 28 bytes is less than Ethernet's 46-byte minimum payload, so 18 bytes of padding are added:
> 14 + 46 + 4 = **64 bytes**, the smallest frame Ethernet allows.

## Gratuitous ARP

A **gratuitous ARP** is an ARP message a host sends about **its own** address, without anyone asking.
It sounds pointless, but it does three useful jobs:

- **Address conflict detection** (RFC 5227). Before using an address, a host sends **ARP probes** asking
  for it, with its own sender IP set to 0.0.0.0 so it doesn't pollute anyone's cache. If anyone
  answers, the address is already taken and the host reports a conflict. That's where Windows' "another
  device is using this IP address" message comes from.
- **Announcements.** Once it has its address, the host announces it, so neighbours with an old entry
  update their caches.
- **Gateway failover.** With a redundancy protocol such as VRRP (RFC 9568), two routers share one
  virtual gateway address and a virtual MAC (`00:00:5e:00:01:` followed by the group number). When the
  backup router takes over, it sends gratuitous ARPs so the switches and hosts learn the new path at
  once, and nobody has to wait for a cache to expire.

> **Field note:** you met **proxy ARP** (RFC 1027) yesterday. It's a router answering ARP requests for
> addresses that really live on another network. It can make a host with a wrong subnet mask look like
> it works, which hides the real fault until the day the router is replaced or hardened. Efua's team
> turns it off everywhere and fixes the masks instead.

## ARP spoofing

Here's the problem with a protocol that simple: ARP has **no authentication** at all. Any host can send
a reply, or a gratuitous ARP, claiming to own any address, and most hosts believe it and overwrite
their cache.

Back in Lab 2, Efua walks along the benches until she finds the PC with the sticker "10.8.0.77". A
student has been running a "network tool" downloaded from a forum. Here's what it was doing:

```steps
The lie | The PC at 10.8.0.77 keeps sending ARP replies to every PC in the lab saying "10.8.0.1 is at 00:00:5e:00:53:66". That's its own MAC address, not the gateway's.
Caches poisoned | The other PCs overwrite their entry for the gateway. From now on, every frame they mean for the gateway goes to 10.8.0.77 instead.
Man in the middle | 10.8.0.77 passes the traffic on to the real gateway, so the web still works, just slowly, because every packet now takes a detour. Meanwhile it can read any unencrypted traffic and try to change it.
Why the warnings | When it tries to intercept HTTPS, it can't show a valid certificate for the real website, so browsers warn the user. Encryption turned an invisible attack into a visible one.
```

Try it in the simulator: open a website, press **Student PC sends a fake reply**, then open the website
again and watch where the frame goes. Then turn on **Dynamic ARP inspection** and try the attack again.

That `arp -a` output is the signature: **one MAC address against two IP addresses, and one of them is
the gateway**. The defences:

- **Dynamic ARP inspection** on managed switches checks every ARP message against the **DHCP snooping**
  table, the switch's record of which MAC address was given which IP address, and drops the lies.
- **Encrypt everything** (TLS, SSH, VPNs), so intercepted traffic can't be read and tampering is
  detected.
- **Static ARP entries** for the gateway on critical machines, where the network is small enough to
  manage them by hand.

> **Predict, then check:** Lab 2's switch already runs DHCP snooping. A technician gives one lab PC a
> static IP address by hand, and from that moment the PC can't reach anything. Dynamic ARP inspection
> is on. Why?
>
> **Answer:** that PC never got its address from DHCP, so there's **no DHCP snooping entry** for its MAC
> and IP. Dynamic ARP inspection can't check its ARP messages against anything, so it drops them, and
> without ARP the PC can't find its gateway. The fix is to add a static binding on the switch for that
> PC (or use DHCP).

> **Watch out:** only run ARP spoofing tools on a lab network you own or have written permission to
> test. On someone else's network it's an attack, and in most countries it's a crime.

## IPv6 and Neighbor Discovery

IPv6 doesn't use ARP. It uses **Neighbor Discovery** (RFC 4861), with ICMPv6 Neighbor Solicitation and
Neighbor Advertisement messages doing the same jobs as the ARP request and reply. One clever change:
instead of broadcasting, a solicitation goes to a **solicited-node multicast** address made from the
last 24 bits of the address being looked up. So instead of disturbing every device on the network,
only the few whose addresses end in the same 24 bits are listening.

## Mini project

> **Mini project:** catch ARP in the act on your own network, and read every field.
>
> 1. Show your ARP cache: `arp -a` (Windows, macOS) or `ip neigh` (Linux). Find your gateway's entry and
>    write down its MAC address.
> 2. Delete that entry (you'll need admin rights): `arp -d <gateway-ip>` on Windows or macOS, or
>    `sudo ip neigh flush all` on Linux.
> 3. Start Wireshark with the display filter `arp`, then `ping` your gateway once.
> 4. Find the request (broadcast destination) and the reply (unicast). For each one, write down the
>    operation code and the sender and target MAC and IP, and check them against the table above.
> 5. Look at your cache again. Is there anything in it that shares a MAC address with your gateway? Write
>    two sentences on what you'd do if there were.

## Recap

A host decides local or remote with **its own** mask, and remote traffic is framed to the **gateway's**
MAC. An ARP request is a broadcast and the reply is a unicast, both with EtherType 0x0806 and a 28-byte
message, and the answers are cached. Gratuitous ARP is used for conflict detection (RFC 5227),
announcements and failover (VRRP).

ARP has no authentication. One MAC claiming the gateway's IP address is the signature of spoofing, and
dynamic ARP inspection and encryption are the defences. IPv6 uses Neighbor Discovery with multicast
instead of ARP.

Monday: Efua takes you into the main comms room, opens a router's routing table, and shows you how a
packet finds its way across a whole campus, one hop at a time.

## References

- RFC 826, An Ethernet Address Resolution Protocol. https://www.rfc-editor.org/rfc/rfc826
- RFC 1122, Requirements for Internet Hosts (section 3.3.1, routing outbound datagrams). https://www.rfc-editor.org/rfc/rfc1122
- RFC 5227, IPv4 Address Conflict Detection. https://www.rfc-editor.org/rfc/rfc5227
- RFC 1027, Using ARP to Implement Transparent Subnet Gateways (proxy ARP). https://www.rfc-editor.org/rfc/rfc1027
- RFC 9568, Virtual Router Redundancy Protocol (VRRP) Version 3 for IPv4 and IPv6. https://www.rfc-editor.org/rfc/rfc9568
- RFC 4861, Neighbor Discovery for IP version 6. https://www.rfc-editor.org/rfc/rfc4861
- RFC 9542, IANA Considerations and IETF Protocol and Documentation Usage for IEEE 802 Parameters (documentation MAC addresses used here). https://www.rfc-editor.org/rfc/rfc9542
