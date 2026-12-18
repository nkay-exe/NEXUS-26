# The layered model

```lesson
subtitle: How a message gets from your laptop to a server, one layer at a time, and how to use the layers to find faults fast.
diagram: layer-stack
simulator: encapsulation
simulator-label: Try the simulator
```

## Overview

It's your first Monday on the campus network team. You have a badge that doesn't open the server room
yet, a laptop still installing updates, and a mentor called Efua, who has run this network for nine
years and keeps a whiteboard marker behind her ear.

At 08:10 her phone buzzes. *"Staff portal down for the whole finance floor!!"* Two exclamation marks.

Within a minute, three people have an opinion. Kofi from the helpdesk wants to reboot the finance
switch. Someone in the group chat is sure it's the firewall again. A developer offers to restart the
portal server, "just in case".

Efua doesn't touch anything. She uncaps her marker and draws five stacked boxes on the whiteboard.

"Before anyone reboots anything," she says, "tell me which of these is broken."

That stack of boxes is what this lesson is about. By the end you'll know what each box does, you'll
have packed a real message through them with your own hands, and you'll solve the finance floor
ticket in four commands. You'll also see why all three of those quick fixes were doomed.

## Why layers

Think about posting a present to a cousin in another country. You wrap it and write the card. The
post office puts an address label on the box and works out which country it's heading for. Lorries,
planes and vans each carry it one stretch. Nobody does the whole trip, and nobody needs to: the van
driver never opens your card, and you never plan the flight.

A network splits its work up in exactly the same way, because the jobs really have nothing in
common. One job is turning bits into light, voltage or radio. Another is getting data to the next box
along the cable. Another is finding a route across thousands of networks run by strangers. Another is
noticing when something got lost and sending it again. Each of these lives in its own **layer**, and
every layer keeps three promises: it offers a service to the layer above ("hand me bytes and I'll get
them there"), it uses the layer below without caring how that layer works, and it talks to **its twin
on the other computer** by sticking a label on the data. That label is called a **header**.

The third promise is the one people miss. The TCP header your laptop writes is read by TCP on the
server, and by nobody in between. Routers carry it for hundreds of kilometres without looking at it.
Every header is a note passed from one layer to its twin.

The payoff is that each layer can change without breaking the others. You can swap a cable for
Wi-Fi and your browser never notices. And when something breaks, the layers tell you where to start
looking, which is exactly why Efua drew them before touching anything.

## TCP/IP and OSI

You'll meet two versions of the stack, and you need both.

The Internet is built on the **TCP/IP model**, written down in RFC 1122. (RFCs are the Internet's
official rulebooks; every lesson on NEXUS 26 tells you which ones its facts come from.) It has four
layers. The older **OSI model** (ISO/IEC 7498-1) has seven, and although nobody builds networks from it
any more, everybody still *talks* in its numbers. When Efua says "it's layer 2", she means switches and
MAC addresses. Layer 3 is IP addresses and routers. Layer 4 is TCP and UDP port numbers. Layer 7 is the
application itself.

| OSI number | OSI name | TCP/IP layer | The data is called | You'll meet |
| --- | --- | --- | --- | --- |
| 7 | Application | Application | data, message | HTTP, DNS, SSH, SMTP |
| 6 | Presentation | Application | | TLS, character encoding |
| 5 | Session | Application | | sessions inside the app |
| 4 | Transport | Transport | **segment** (TCP), **datagram** (UDP) | TCP, UDP |
| 3 | Network | Internet | **packet** | IPv4, IPv6, ICMP |
| 2 | Data link | Link | **frame** | Ethernet, Wi-Fi, ARP |
| 1 | Physical | Link (the signal itself) | **bits** | copper, fibre, radio |

Don't treat the table as gospel. TLS gets called "layer 6", but it actually runs on top of TCP, inside
the application. ARP is filed under layer 2, yet the whole point of it is IP addresses. Real protocols
spill over the lines. The model is a way of thinking, not a law of physics.

> **Quick check:** Kofi says, "Sounds like a layer 3 problem." Which is he blaming: a cable, an IP
> address, or the portal's error page?
>
> **Answer:** an **IP address** (or the routing that uses it). A cable is layer 1, and an error page
> comes from the application at layer 7.

## Encapsulation

Here's what actually happens when your browser sends something. The data goes **down** the stack,
and each layer wraps it in its own header, box inside box. Engineers call this **encapsulation**.

Don't read about it yet. Do it. Your browser has 1,000 bytes of web request ready to go. Wrap it in the
right order, then send it and watch the server unpack it:

```sim
encapsulation
```

If you got a hint on your first try, good. Most people reach for Ethernet first, because it's the
outside of the frame. But it goes on **last**, precisely *because* it's the outside. Here is the same
journey, slowed down:

```steps
Application | Your browser produces 1,000 bytes of HTTP request. To every layer below, this is a sealed parcel. None of them will ever read it.
Transport (TCP) | TCP adds at least 20 bytes: source and destination port numbers, sequence numbers so the far end can spot gaps, and a checksum. 1,020 bytes. This is a segment.
Internet (IPv4) | IP adds at least 20 bytes: the source and destination IP addresses, a TTL counter, the number 6 meaning "TCP inside", and a checksum of its own header. 1,040 bytes. This is a packet.
Link (Ethernet) | Ethernet puts 14 bytes in front (destination MAC, source MAC, and 0x0800 meaning "IPv4 inside") and a 4-byte check value, the FCS, at the back. 1,058 bytes. This is a frame.
Physical | The network card turns it into a signal, sending an 8-byte "wake up" pattern first and leaving a 12-byte gap afterwards. Your 1,000 bytes cost 1,078 byte-times of cable.
```

On paper, the finished frame looks like this:

```text
|<- 14 ->|<--- 20 --->|<--- 20 --->|<------- 1,000 ------->|<- 4 ->|
+--------+------------+------------+-----------------------+-------+
|Ethernet|    IPv4    |    TCP     |  HTTP request (data)  |  FCS  |
| header |   header   |   header   |                       |       |
+--------+------------+------------+-----------------------+-------+
          \___________ IP packet: 1,040 bytes ____________/
                       \_______ TCP segment: 1,020 _______/
```

The server runs the film backwards, and that's **decapsulation**. Each layer checks its header, strips
it, and reads exactly one field to decide who gets what's left: the EtherType says "IPv4", the IP
protocol number says "TCP", the port number says "the web server on 443".

## MTU and MSS

Open any packet capture of a download and the number 1,460 keeps turning up. Efua says it's the first
thing she asks interns to explain, and now you can.

A standard Ethernet frame carries at most **1,500 bytes** of payload (RFC 894). That ceiling is the
link's **MTU**, the maximum transmission unit: the biggest parcel the van will take. The IPv4 header
eats 20 of those bytes and the TCP header another 20, which leaves 1,500 − 20 − 20 = **1,460** bytes of
your actual data per segment. TCP calls this the **maximum segment size**, or MSS, and each side
announces it at the start of a connection (RFC 9293, RFC 6691).

> **Predict, then check:** most operating systems also stamp every TCP segment with a timestamp option,
> which takes 12 bytes once it's padded (RFC 7323). Before you peek: how much data fits in a full frame
> now?
>
> **Answer:** 1,500 − 20 − 32 = **1,448 bytes**. If you ever capture a big download from a Linux server,
> look at the segment sizes. You'll see 1,448 over and over, and you'll know exactly why.

> **Quick check:** a bare TCP acknowledgement carries no data at all. How big is the frame?
>
> **Answer:** 20 + 20 = 40 bytes of IP packet. Ethernet insists on at least 46 bytes of payload, so it
> pads 6 bytes of nothing: 14 + 46 + 4 = **64 bytes**, the smallest legal Ethernet frame.

## What changes at each hop

Here's the part even working engineers get muddled about. The wrapping doesn't happen once. Every
router along the way unwraps the frame down to the IP packet, makes a decision, and wraps it in a
**brand-new** frame. Follow one packet from a laptop to a server on another network:

```steps
Laptop 10.0.1.23 | The server, 172.16.40.10, isn't on the laptop's own network, so the laptop addresses the frame to its default gateway's MAC address. The IP destination is still the server.
Switch | Reads the Ethernet header and nothing else. Looks up the destination MAC, sends the frame out of one port. Changes nothing.
Router | Checks the frame, throws away the Ethernet header, reads the IP header. Finds a route to 172.16.40.0/24, drops the TTL from 64 to 63, and recalculates the IP header checksum because the TTL changed.
Router, far side | Writes a completely new Ethernet header. The source MAC is now the router's own interface; the destination MAC is the next device. Both IP addresses are untouched.
Server 172.16.40.10 | Sees its own MAC, accepts the frame, then peels IP, then TCP port 443, and the web server finally gets its 1,000 bytes.
```

> **Predict, then check:** now make it three routers instead of one. When the frame finally lands at the
> server, whose **source MAC** is on it? Whose **source IP**?
>
> **Answer:** the source MAC is the **last router's**, because every router writes a fresh Ethernet
> header. The source IP is still **your laptop's**, because routers don't rewrite IP addresses. (NAT is
> the exception, and it does it on purpose. You'll meet it later.)

Efua's version, which she makes every intern say out loud: *MACs change at every hop. IPs travel the
whole way.*

How deep each device reads depends on its job. A switch stops at layer 2 and decides by destination
MAC and VLAN. A router reads to layer 3 and decides by destination IP and its routing table. A firewall
with port rules reads to layer 4, IPs, protocol, ports and connection state. A load balancer reads to
layer 4, or all the way to layer 7 if it routes by web address.

> **Try it:** on the NEXUS 26 [home page](/), press **Trace a packet** and watch the dot hop from the
> laptop to the lab server. At each device, pause and say which header it's reading. It's a silly
> exercise until the day it saves you an hour.

## Reading a real packet

Efua turns her laptop round. On the screen is a single line from `tcpdump`, the very first packet of
someone opening a secure website:

```text
aa:bb:cc:00:01:23 > 00:00:5e:00:01:01, ethertype IPv4 (0x0800), length 74:
  10.0.1.23.51514 > 172.16.40.10.443: Flags [S], seq 1043201, win 64240,
  options [mss 1460,sackOK,TS val 1 ecr 0,nop,wscale 7], length 0
```

It looks like noise. Read it from the outside in and it isn't. The two MAC addresses and EtherType
0x0800 are layer 2: "IPv4 inside". Then layer 3, from 10.0.1.23 to 172.16.40.10. Then layer 4: from port
51514, a throwaway port the laptop picked, to 443, HTTPS. `[S]` is the SYN flag, "can we talk?", and
there in the options is `mss 1460`, the number you just derived. Layer 7 is empty: `length 0`. This is
the knock on the door, not the conversation.

> **Quick check:** the frame is 74 bytes (tcpdump doesn't count the 4-byte FCS). Basic IP and TCP
> headers are 20 bytes each. How many bytes of TCP options are riding along?
>
> **Answer:** 74 − 14 − 20 − 20 = **20 bytes**: MSS (4), SACK permitted (2), timestamps (10), one no-op
> filler (1) and window scale (3).

> **Try it:** measure your own network's MTU with nothing but `ping`. Send 1,472 bytes with "don't
> fragment" switched on: 1,472 of data, plus 8 for ping's ICMP header, plus 20 for IP, is exactly 1,500.
>
> - Windows: `ping -f -l 1472 8.8.8.8`
> - Linux: `ping -M do -s 1472 8.8.8.8`
> - macOS: `ping -D -s 1472 8.8.8.8`
>
> Then try 1,473. If 1,472 gets replies and 1,473 complains that the packet "needs to be fragmented" or
> the "message is too long", your path MTU is exactly 1,500. On a VPN, or some home broadband, it'll be
> lower. Keep shrinking the number until it works and you've measured something most users never know.

## Troubleshooting by layer

Layers turn guessing into a plan, and there are three ways to run it. **Bottom up**: cable, switch, IP,
ports, application. Thorough and slow, and the right call when nothing works at all. **Top down**:
start at the application's error and work down, best when one app is broken and everything else is
fine. Or **divide and conquer**: start in the middle with a `ping` to an IP address. If it works,
layers 1 to 3 are fine along that path, so look up. If it fails, look down. That's what Efua reaches
for first, and it's what she does now, sitting at a finance PC:

1. `ping 10.20.0.1`, the default gateway. Replies. The local network works up to layer 3.
2. `ping 10.50.0.80`, the portal's IP address. Replies. Routing works; the firewall lets it through.
3. `nslookup portal.corp.example`. *Request timed out.*
4. `ipconfig /all`. The DNS server is set to 10.20.0.53. There is no DNS server at 10.20.0.53.

> **Predict, then check:** which layer is broken? And which of the morning's three fixes (reboot the
> switch, blame the firewall, restart the portal) would have worked?
>
> **Answer:** it's the **application layer**: name lookup, DNS, is pointed at a server that doesn't
> exist, almost certainly from a bad DHCP setting pushed to that floor. And **none** of the three fixes
> would have helped. Command 2 had already proved the switch and firewall were fine, and the portal was
> working for every other floor. Four commands, two minutes, no reboots.

Kofi fixes the DHCP option. Efua caps her marker.

## Mini project

> **Mini project:** do Efua's whiteboard for your own computer. Open a terminal (Command Prompt on
> Windows), run each command, and write what you find in a notebook or a text file:
>
> | Layer | Command | Write down |
> | --- | --- | --- |
> | 1 and 2 | `ipconfig /all` (Windows) or `ip link` (Linux) | Your MAC address, and whether you're on Wi-Fi or a cable |
> | 3 | `ipconfig` or `ip addr`, then `ping` your gateway | Your IP address, your gateway, and how many milliseconds it takes to answer |
> | 3, further out | `tracert 8.8.8.8` (Windows) or `traceroute 8.8.8.8` | How many routers sit between you and Google's DNS server |
> | 4 | `netstat -an` (look for ESTABLISHED) | One connection your computer has open right now, with both port numbers |
> | 7 | `nslookup example.com` | The IP address the name becomes, and which DNS server told you |
>
> If you want more: install **Wireshark** (it's free), start a capture, open any website, and click one
> packet. Expand Ethernet, then IP, then TCP, and find every field from this lesson.

## Recap

The Internet runs on four layers (RFC 1122), and engineers still name them with OSI's numbers 1 to 7.
Each layer writes a header for its twin on the far side, and on the way up each layer reads one field
to know who gets the rest. The data is a **segment** at layer 4, a **packet** at layer 3, a **frame**
at layer 2, and **bits** on the wire. A 1,500-byte MTU, minus 20 for IP and 20 for TCP, leaves the
1,460-byte MSS, and options shrink it further. Routers build a fresh frame at every hop, so MACs change
and IPs don't, unless NAT steps in. And when something breaks, a ping to an IP address cuts the
problem in half before anyone reaches for a power button.

Next time: Efua takes you into the comms room, and you find out how a switch learns where every device
is, and how one spare cable plugged in the wrong way took down a whole floor.

## References

- RFC 1122, Requirements for Internet Hosts: Communication Layers. https://www.rfc-editor.org/rfc/rfc1122
- RFC 1180, A TCP/IP Tutorial. https://www.rfc-editor.org/rfc/rfc1180
- RFC 791, Internet Protocol (IPv4 header, TTL, header checksum). https://www.rfc-editor.org/rfc/rfc791
- RFC 894, A Standard for the Transmission of IP Datagrams over Ethernet Networks (1,500-byte maximum). https://www.rfc-editor.org/rfc/rfc894
- RFC 9293, Transmission Control Protocol (TCP header and MSS option). https://www.rfc-editor.org/rfc/rfc9293
- RFC 6691, TCP Options and Maximum Segment Size. https://www.rfc-editor.org/rfc/rfc6691
- RFC 7323, TCP Extensions for High Performance (timestamps and window scale options). https://www.rfc-editor.org/rfc/rfc7323
- IEEE 802.3, Ethernet (frame format, 64-byte minimum frame, preamble and inter-frame gap); ISO/IEC 7498-1, the OSI reference model. These are not RFCs and are cited by name.
