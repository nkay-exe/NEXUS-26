# ICMP, ping and traceroute

```lesson
subtitle: How ping and traceroute really work, what a line of stars does and doesn't mean, and how blocking "harmless" ICMP can make uploads hang while everything else looks fine.
diagram: trace-path
simulator: traceroute
simulator-label: Try the simulator
```

## Overview

Tuesday, 14:20. The ticket queue has three new tickets from the student hostel, all saying the same
odd thing:

> **Tickets 4502 to 4504, from the hostel:** "The college portal loads fine. I can read everything. But
> when I upload my assignment, the progress bar sits at 0% forever. It works if I go to the library and
> upload from there."

"I love this kind," Efua says. "Something works and something doesn't, from the same laptop, to the
same server. That's never 'the Internet is down'. It's a clue." She opens a remote session to a
volunteer's laptop in the hostel. "Today you learn the protocol that tells you where packets die. Then
we find out who's been stopping it from talking."

That protocol is **ICMP**, the Internet Control Message Protocol (RFC 792). It's how routers report
problems, and it's what `ping` and `traceroute` are built on. By the end of the afternoon you'll have
found a fault that no amount of rebooting would ever fix.

## What ICMP is for

ICMP messages travel inside IP packets, with IP protocol number 1 (you met the protocol field on
Wednesday). Routers and hosts send them to report problems with packets they couldn't deliver, and to
answer diagnostic questions. Each message starts with a **type**, a **code** that gives more detail,
and a checksum. These are the ones you'll see every week:

| Type | Name | What it means |
| --- | --- | --- |
| 8 | Echo request | "Are you there?" Sent by `ping` |
| 0 | Echo reply | "Yes, I'm here." |
| 3 | Destination unreachable | The packet couldn't be delivered. The code says why: 0 network, 1 host, 3 port, 4 **fragmentation needed**, 13 administratively prohibited (a filter said no) |
| 11 | Time exceeded | The TTL reached zero on the way. Code 0 means "in transit" |

One safety rule: a device never sends an ICMP error about another ICMP error. Otherwise one broken
link could start an endless storm of errors about errors.

## Ping

`ping` sends echo requests and times how long each echo reply takes to come back, the **round-trip
time**. Efua runs it from the hostel laptop:

```text
C:\> ping 10.20.5.80

Pinging 10.20.5.80 with 32 bytes of data:
Reply from 10.20.5.80: bytes=32 time=13ms TTL=59
Reply from 10.20.5.80: bytes=32 time=14ms TTL=59
Reply from 10.20.5.80: bytes=32 time=13ms TTL=59
Reply from 10.20.5.80: bytes=32 time=13ms TTL=59
```

Ping tells you three things: the destination is reachable at layer 3, how long the round trip takes and
how much that varies, and whether any packets are lost. Look at `TTL=59` too. You learnt last week that
Linux servers usually start at 64, so this reply crossed about five routers on its way back.

"So the server's up and the path works," Efua says. "For small packets."

> **Watch out:** a failed ping does **not** prove a host is down. Many firewalls and cloud networks
> block echo requests. Always back ping up with a test of the real service, such as connecting to its
> port.

## Traceroute

Ping says "the path works". **Traceroute** says which routers the path goes through. It's a clever
trick built entirely on TTL and the "time exceeded" message:

```steps
TTL 1 | The tool sends a probe with TTL 1. The first router lowers it to 0, drops the probe, and sends back ICMP "time exceeded". Now you know hop 1's address, and how long it took.
TTL 2 | The next probe has TTL 2. It gets one router further before it dies, and the second router gives itself away.
And so on | Each probe gets one hop further. Every router on the path reveals itself, one at a time.
The end | When a probe reaches the destination, the destination answers instead: an echo reply for ICMP probes, or "port unreachable" for UDP probes. The trace is complete.
```

Windows `tracert` sends ICMP echo requests as its probes. Traditional Unix `traceroute` sends UDP
packets to high port numbers, unless you add `-I` for ICMP. That difference matters when a firewall lets
one kind through but not the other.

Now drive it yourself. Send probes one at a time and watch each router answer. Leave the settings as
they are for now.

```sim
traceroute
```

> **Predict, then check:** hop 2 shows `* * *`, but hops 3 to 6 answer. Is the path broken at hop
> 2?
>
> **Answer:** **no**. Stars only mean that no answer came back for that hop. Here the provider's router
> drops the probe as it should but is configured not to send "time exceeded" (or limits how many it
> sends). The later hops answering proves packets are getting through it. Stars mean trouble only when
> **every** hop after them is silent too.

> **Try it:** open the [Find a routing loop with traceroute](/labs/traceroute-loop) lab. The ping from
> PC1 to PC2 dies. Run traceroute, watch the same routers repeat until the TTL runs out, then fix the bad
> route.

## Path MTU discovery

Back to the hostel. Small packets work, so Efua tries big ones, the way you did on Monday with the
don't-fragment ping:

```text
C:\> ping -f -l 1472 10.20.5.80
Request timed out.
Request timed out.

C:\> ping -f -l 1372 10.20.5.80
Reply from 10.20.5.80: bytes=1372 time=14ms TTL=59
```

1,472 bytes of data plus 28 bytes of headers is a full 1,500-byte packet, and it vanishes. 1,372 bytes,
a 1,400-byte packet, gets through. So somewhere on the path there's a link that can only carry 1,400
bytes. "That's the encrypted tunnel from the core router to the datacentre," Efua says. In the drawing
beside this lesson, it's the line between the core router and the datacentre router.

A link with a smaller MTU is normal, and IP has a way to cope with it. When a router gets a packet that's
too big for the next link and has **don't fragment** set, it drops it and sends back **destination
unreachable, code 4, "fragmentation needed"**, including the MTU it can handle. The sender then sends
smaller packets. That's **path MTU discovery** (RFC 1191), and it happens all the time without anyone
noticing.

But look at what Windows printed: "Request timed out", not "Packet needs to be fragmented but DF set",
which is what it says when that ICMP message arrives. The message never arrived.

Efua checks the campus firewall's change log. Four weeks ago, a new rule: **drop all ICMP unreachable
messages leaving campus**, "to hide our network from scanners". She sighs. "There it is."

```steps
The upload starts | The laptop sends full-size 1,500-byte TCP segments with don't-fragment set, which is what every modern operating system does.
Too big for the tunnel | The core router can't fit them into the 1,400-byte tunnel, and isn't allowed to fragment them. It drops them and sends "fragmentation needed, MTU 1,400" back to the laptop.
Dropped at the firewall | That ICMP message is exactly what the new firewall rule throws away. The laptop never hears about the problem.
Stuck forever | So the laptop keeps resending the same 1,500-byte segments, and they keep vanishing. The upload sits at 0%. This is called a PMTUD black hole.
Why reading works | Pages are small requests out and big downloads in. Big packets heading to the hostel hit the tunnel at the datacentre router, and its "fragmentation needed" goes to the portal server without ever crossing the campus firewall. Students in the library are inside the firewall, so their ICMP messages get through too.
```

Go back to the simulator. Set the probe size to **1,500 bytes, don't fragment** and run the trace with
the firewall rule on, then off. That's the whole ticket in two clicks.

Efua makes two changes. First, she edits the firewall rule so ICMP type 3 (and type 11) can leave
campus again. Second, she makes the core router **clamp the TCP MSS** on the tunnel to 1,360 bytes, so
TCP connections never try to send packets bigger than the tunnel can carry. You met MSS on Monday:
1,400 − 20 (IP) − 20 (TCP) = 1,360. "Belt and braces," she says. "The MSS clamp fixes TCP even if
someone breaks the firewall again. Fixing the firewall fixes everything else."

At 15:05 the volunteer in the hostel tries again. The progress bar fills in four seconds. Efua closes
all three tickets with the same note: *ICMP fragmentation-needed blocked at campus firewall since change
1187; rule corrected, MSS clamped on datacentre tunnel.* Then she adds a line to the team's checklist for
every future firewall change: "Does this block ICMP? Which types, and why?"

> **Field note:** "Block all ICMP" is one of the most common security mistakes in networking. Blocking
> echo requests from the Internet is a reasonable choice. Blocking "fragmentation needed" breaks path
> MTU discovery, and blocking "time exceeded" breaks traceroute for your own engineers. For IPv6 it's
> even more serious, because routers never fragment IPv6 packets at all. RFC 4890 lists which ICMPv6
> messages must never be filtered.

> **Quick check:** a VPN tunnel has an MTU of 1,420 bytes. What MSS should the router clamp TCP to, for
> IPv4 with no options?
>
> **Answer:** 1,420 − 20 (IPv4 header) − 20 (TCP header) = **1,380 bytes**.

## A troubleshooting routine

Before you leave, Efua pins a card above your desk. "Today took us forty-five minutes because we
followed this. Without it, people spend a day rebooting things." It's her routine for "I can't reach
something". It works from the bottom of the layers up, which is how
you learnt them:

1. **Check yourself.** Your own address, mask and gateway: `ipconfig` (Windows), or `ip addr` and
   `ip route` (Linux). A `169.254` address stops you right here.
2. **Ping your default gateway.** If that fails, the problem is on your own link: cable, Wi-Fi, VLAN or
   addressing.
3. **Ping something beyond the gateway**, such as another site's router, to prove routing works.
4. **Traceroute to the destination** to see where the path stops answering.
5. **Test the real service**, not just ping: `Test-NetConnection portal -Port 443` (Windows) or
   `nc -vz portal 443` (Linux, macOS).
6. **Test big packets** with a don't-fragment ping when small things work and big things don't.
7. **Test name resolution separately** with `nslookup` or `dig`, because "the network is down" is very
   often DNS.

## Mini project

> **Mini project:** map the path from your own computer to a big website, and find your path MTU.
>
> 1. Run `tracert 1.1.1.1` (Windows) or `traceroute -I 1.1.1.1` (Linux, macOS). Copy the output.
> 2. For each hop, write down whether its address is private, carrier-grade NAT (`100.64` to `100.127`)
>    or public, and where you think your Internet provider's network starts.
> 3. Mark any `* * *` lines, and say whether they mean a real problem (are later hops answering?).
> 4. Find your path MTU to `1.1.1.1` with don't-fragment pings: start at 1,472 bytes of data and go
>    down until it works. Add 28 to get the packet size.
> 5. Write three sentences for Efua: how many hops, your path MTU, and one thing on the path you'd check
>    first if uploads started to hang.

## Recap

ICMP (IP protocol 1) reports delivery problems and answers diagnostic questions. Ping uses echo request
(type 8) and echo reply (type 0). It proves reachability and measures round-trip time, but a blocked
ping proves nothing. Traceroute sends probes with TTL 1, 2, 3 and so on, and each router gives itself
away with "time exceeded" (type 11). Stars only matter if every later hop is silent too.

Path MTU discovery depends on "fragmentation needed" (type 3, code 4) reaching the sender. Block it and
you get a black hole, where small things work and big transfers hang. MSS clamping and sensible ICMP
filtering are the fixes.

Tomorrow, the last lesson of the course: Efua opens up TCP and UDP, and you find out how the portal
upload actually gets every byte there in the right order.

## References

- RFC 792, Internet Control Message Protocol. https://www.rfc-editor.org/rfc/rfc792
- RFC 1191, Path MTU Discovery. https://www.rfc-editor.org/rfc/rfc1191
- RFC 1812, section 4.3 (ICMP requirements for routers). https://www.rfc-editor.org/rfc/rfc1812
- RFC 4890, Recommendations for Filtering ICMPv6 Messages in Firewalls. https://www.rfc-editor.org/rfc/rfc4890
- RFC 6691, TCP Options and Maximum Segment Size (MSS). https://www.rfc-editor.org/rfc/rfc6691
