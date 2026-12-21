# Ethernet, MAC addresses and switches

```lesson
subtitle: How devices on one network find each other with MAC addresses, how switches learn, and why one loop can stop a whole floor.
diagram: ethernet-frame
simulator: mac-decoder
simulator-label: Try the simulator
```

## Overview

Tuesday. Efua's badge opens the comms room on the third floor, and a wall of cold air and fan noise
hits you. Two racks, a tangle of blue and yellow patch leads, and a 48-port switch whose little green
lights flicker like it's thinking very hard.

"Yesterday was about layers," she says. "Today you live on layer 2. Inside one network, nobody cares
about IP addresses. Everything here is frames and MAC addresses, and this box," she taps the switch,
"decides where every single one goes."

Then she tells you about the worst afternoon of her year.

At 14:05 one Thursday, every phone and PC on this floor froze at once. The port lights on this switch
were flashing in perfect unison. The uplink was at 100%. Nobody could reach anything, not even the
switch's own management page. Ten minutes earlier, someone tidying cables had found a spare patch lead
and, trying to be helpful, plugged both ends into the same little desk switch.

"One cable," she says. "No virus, no hacker, no broken hardware. Just one cable." By the end of today
you'll understand exactly why that one cable stopped forty people working, and which switch feature
should have caught it.

## Frames and MAC addresses

When your laptop sends something to the printer down the corridor, it doesn't deliver it by IP
address. It wraps it in an Ethernet **frame** addressed to the printer's **MAC address**, and the
**switches** in between read that address and send the frame out of the right port. IP addresses get
packets *across* networks. MAC addresses get frames across *one* network. You'll hear "layer 2" for
everything in this lesson.

## MAC address structure

A MAC address is **48 bits**, written as six pairs of hexadecimal digits, like `00:00:5e:00:53:2a`.
(That one comes from a range set aside for examples in documentation, RFC 9542, so it'll never clash
with a real device.)

It looks like a random serial number, but the first byte hides two switches. Write that byte in binary
and look at the last two bits on the right:

```text
first byte, in binary:   x x x x x x U I
                                     | |
     U (universal/local) bit --------+ +-------- I (individual/group) bit
     0 = assigned by the manufacturer            0 = unicast, one interface
     1 = locally assigned (e.g. randomised)      1 = multicast or broadcast
```

When the U bit is 0, the first three bytes are the manufacturer's **OUI**, its organisationally unique
identifier, registered with the IEEE. Two special cases you'll meet constantly: `ff:ff:ff:ff:ff:ff` is
the **broadcast** address, accepted by every device on the network, and multicast frames start
`01:00:5e` for IPv4 (RFC 1112) or `33:33` for IPv6 (RFC 2464).

Efua pulls out her phone. "Mine says its Wi-Fi address is `5a:1c:7e:04:9b:e2`. Is that what the
factory burned into it?"

Don't answer yet. Try it here first: pick her phone, then try the other examples, then type in your
own MAC address if you know it.

```sim
mac-decoder
```

> **Predict, then check:** so, is Efua's phone address the factory one? And here's a shortcut worth
> keeping: which second hex digits always mean "locally assigned unicast"?
>
> **Answer:** no. `5a` is `0101 1010`. The U bit is **1**, so it's locally assigned, and the I bit is 0,
> so it's unicast. Phones and laptops make up a random MAC for each Wi-Fi network, for privacy. The
> shortcut: if the **second** hex digit is **2, 6, a or e**, it's locally assigned unicast.

That privacy feature has a side effect network teams feel every day: a MAC address is no longer a
reliable way to recognise a device over time. If your college Wi-Fi asks you to "register your
device", it's fighting exactly this.

## Frame structure

Every Ethernet frame on that switch is built the same way:

| Field | Size | What it's for |
| --- | --- | --- |
| Destination MAC | 6 bytes | Who it's for. It comes **first**, so a switch can start deciding before the rest arrives |
| Source MAC | 6 bytes | Who sent it. Switches learn from this, as you'll see in a minute |
| EtherType | 2 bytes | What's inside: `0x0800` IPv4, `0x0806` ARP, `0x86DD` IPv6, `0x8100` "a VLAN tag comes next" |
| Payload | 46 to 1,500 bytes | The packet. Anything shorter than 46 bytes is padded |
| Frame check sequence | 4 bytes | A CRC-32 checksum. A frame that fails it is silently thrown away |

So a normal frame is between 64 and 1,518 bytes, and the 1,500-byte payload limit is the **MTU** you
met yesterday.

Now look at what *isn't* in that table. There's no TTL. There's no hop count. Nothing in an Ethernet
frame ever counts down or expires. Hold on to that thought, because it's the whole reason Thursday
happened.

## How switches learn

A switch keeps a **MAC address table** (engineers often call it the CAM table) that says which MAC
address lives behind which port. It starts every day empty, and nobody types the entries in. It
learns them by reading the **source** address of every frame that arrives.

Efua grabs a sticky note and draws a tiny switch with three hosts: A on port 1, B on port 2, C on
port 3. Step through what happens:

```steps
Table empty | The switch has just booted. It knows nothing about who is where.
A sends to B | The frame arrives on port 1 with source A, so the switch writes down "A is on port 1". It has no idea where B is, so it floods the frame out of ports 2 and 3. C receives it, sees it isn't addressed to C, and drops it.
B replies to A | The reply arrives on port 2: "B is on port 2". The switch already knows A is on port 1, so it forwards the reply out of port 1 only. C never sees it.
A sends to B again | Both are known now. The frame goes from port 1 to port 2 and nowhere else. This is what a healthy switch does all day.
C sends a broadcast | The switch learns "C is on port 3". Broadcasts are always flooded, so the frame goes out of ports 1 and 2.
Five quiet minutes | Entries that aren't refreshed by new traffic age out, after 300 seconds by default on most switches (the default suggested in IEEE 802.1Q). If someone moves their laptop to another desk, the table follows them the moment they send a frame.
```

> **Quick check:** which address does a switch **learn** from, and which does it **forward** by?
>
> **Answer:** it learns from the **source** MAC (together with the port the frame came in on), and it
> forwards by looking up the **destination** MAC.

> **Field note:** Efua's favourite mystery: one server's traffic showing up on every port of a capture.
> The usual cause is a router that keeps ARP entries for hours while the switch forgets MAC entries
> after minutes. If that server only ever *receives* traffic and never speaks, the switch forgets
> where it is and floods every frame for it to the whole VLAN. When you see that, compare the router's
> ARP timeout with the switch's MAC aging time.

> **Try it:** open the [Watch a switch learn](/labs/mac-learning) lab. Ping between the PCs and watch
> the switch's MAC table fill in, one source address at a time, and notice which frames are still
> flooded out of every port.

## Loops and spanning tree

Now you have everything you need to solve Thursday. Plug both ends of one cable into the same switch
and you've built a **loop**. Follow a single broadcast, say a laptop asking "who has 10.3.0.1?":

```steps
One broadcast | A laptop sends one broadcast frame. The desk switch floods it out of every other port, including both ends of the looped cable.
It comes back twice | Each copy runs round the cable and arrives back on the other end. The switch has no way to know it's seen these before, so it treats them as brand-new broadcasts and floods both again, back into the loop as well.
It never dies | Remember: no TTL. Nothing ever counts the copies down or throws them away. Every new broadcast on the floor adds more frames that go round forever.
The storm | Within seconds, the links are full of copies. The MAC table goes haywire too, because the laptop's address keeps arriving on different ports. Real traffic can't get through, and that's your frozen floor.
```

Real switches stop this with the **Spanning Tree Protocol**. Most networks today run its faster
version, Rapid Spanning Tree, first written in IEEE 802.1D and 802.1w and now part of IEEE 802.1Q.
Switches swap small messages called **BPDUs**, spot every redundant path, and put just enough ports into
a **blocking** state to leave a loop-free tree. If a working link fails, a blocked port wakes up and
takes over. On ports where only a PC should ever be, many switches also run **BPDU guard**, which shuts
the port the instant a BPDU arrives on it, because that means a switch is plugged in where a PC should be.

> **Predict, then check:** the switch on that desk was a cheap unmanaged one, with no spanning tree.
> Would turning on spanning tree on the comms-room switch alone have saved the floor?
>
> **Answer:** partly. The loop lived inside the desk switch, so the storm started there and its users
> were stuck either way. But the comms-room switch, running spanning tree or BPDU guard on the port
> facing that desk, would have blocked or shut that one port, so the storm couldn't escape to the
> other forty people. Loop protection has to sit where loops can happen, which is why Efua's team now
> bans unmanaged switches under desks.

## Broadcast domains

Two terms you'll hear in every interview. Each switch port is its own **collision domain**, and on
full-duplex links collisions can't happen at all, so you'll rarely see them on modern networks. All
the ports in one VLAN form one **broadcast domain**: a broadcast reaches every device in it. Routers
don't forward broadcasts, so each router interface is the edge of a broadcast domain.

That's why big flat networks are a bad idea. A larger broadcast domain wastes capacity on chatter and
lets a storm like Thursday's spread further. It's one of the main reasons networks get split into
VLANs.

## VLANs and trunks

A **VLAN** turns one physical switch into several separate layer 2 networks. A port in VLAN 10 can't
reach a port in VLAN 20 at layer 2 at all. Traffic between them has to go through a router or a layer
3 switch, and each VLAN normally gets its own IP subnet. On this floor, Efua has staff on VLAN 10,
printers on VLAN 20 and the training room on VLAN 30, all on the same 48-port box.

A cable that carries several VLANs between switches is a **trunk**. Each frame on a trunk carries a
4-byte **802.1Q tag**, slotted in right after the source MAC, saying which VLAN it belongs to:

```text
| Dest MAC | Src MAC | 0x8100 | PCP DEI VLAN-ID | EtherType | Payload ...  | FCS |
     6         6         2      3b  1b    12b          2                      4
                       |<---- 802.1Q tag, 4 bytes ---->|
```

> **Quick check:** the VLAN ID is 12 bits. How many VLANs can you actually use, and how big can a
> tagged frame get?
>
> **Answer:** 2^12 = 4,096 values, but 0 and 4095 are reserved, so **1 to 4094**. The tag adds 4 bytes,
> so the biggest standard tagged frame is 1,518 + 4 = **1,522 bytes**. The 1,500-byte payload limit
> doesn't change.

> **Try it:** see real MAC addresses on your own machine. On Windows, `getmac /v` lists your network
> cards and `arp -a` shows the MAC addresses your computer has learnt for its neighbours. On Linux, use
> `ip link` and `ip neigh`; on macOS, `ifconfig` and `arp -a`. Find your router's entry, run its first
> byte through the decoder above, and look up its first three bytes in the IEEE's public OUI listing to
> see who made it. Then check your own Wi-Fi address. Is it randomised?

On the NEXUS 26 [home page](/), select the **Access switch** in the diagram and trace a packet. Notice
that it forwards the frame by MAC address and never reads the IP header at all.

## Mini project

> **Mini project:** watch a real network's layer 2 traffic. You need two devices on the same network
> (your laptop and phone on home Wi-Fi is fine) and Wireshark on the laptop.
>
> 1. Run `arp -a` and write down every IP and MAC pair you see. Run each MAC through the decoder above
>    and note which ones are randomised.
> 2. Start a Wireshark capture with the display filter `eth.dst == ff:ff:ff:ff:ff:ff` and leave it for
>    two minutes. Count the broadcasts and note which protocols sent them (you'll probably see ARP, and
>    maybe DHCP or others).
> 3. Clear the filter, pick any frame your laptop sent to a website, and write down its destination
>    MAC, source MAC and EtherType. Is the destination MAC the website's, or your router's? Why?
> 4. Write two sentences: how many broadcasts per minute your network makes, and what would happen to
>    that number if someone plugged in a loop like Thursday's.

## Recap

MAC addresses are 48 bits. In the first byte, the I bit marks multicast and broadcast, and the U bit
marks locally assigned addresses, including randomised ones. A switch **learns** from source MACs,
**forwards** by destination MAC, and **floods** unknown unicast and broadcast frames within the VLAN,
forgetting idle entries after about 300 seconds. Ethernet has no TTL, so a loop turns one broadcast
into a storm, and spanning tree exists to block redundant paths before that happens. A VLAN is a
broadcast domain, routers sit between broadcast domains, and 802.1Q tags (4 bytes, VLANs 1 to 4094)
let one trunk carry many VLANs.

This afternoon: Efua takes you down a layer, to the cables, light and power that every frame rides on,
starting with a brand-new fibre link to the library that refuses to come up.

## References

- RFC 1122, section 2 (link layer requirements). https://www.rfc-editor.org/rfc/rfc1122
- RFC 894, A Standard for the Transmission of IP Datagrams over Ethernet Networks. https://www.rfc-editor.org/rfc/rfc894
- RFC 9542, IANA Considerations and IETF Protocol and Documentation Usage for IEEE 802 Parameters (MAC address bits, documentation addresses). https://www.rfc-editor.org/rfc/rfc9542
- RFC 1112, Host Extensions for IP Multicasting (01:00:5e multicast MACs). https://www.rfc-editor.org/rfc/rfc1112
- RFC 2464, Transmission of IPv6 Packets over Ethernet Networks (33:33 multicast MACs). https://www.rfc-editor.org/rfc/rfc2464
- IANA IEEE 802 numbers registry (EtherTypes). https://www.iana.org/assignments/ieee-802-numbers/
- IEEE 802.3 (Ethernet) and IEEE 802.1Q (bridges, VLAN tagging, spanning tree, MAC address aging). These are not RFCs and are cited by name.
