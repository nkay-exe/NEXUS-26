# IPv4 addresses

```lesson
subtitle: Read an IPv4 address the way a router does, find the network it belongs to, and know at a glance when an address is telling you something has gone wrong.
diagram: ipv4-address
simulator: mask-and
simulator-label: Try the simulator
```

## Overview

Wednesday, 09:20. You've barely put your bag down when Efua slides a printed helpdesk ticket across
the desk, along with a pen.

> "My laptop says *connected, no internet*. Everyone else in the lab is fine. Please help, my
> assignment is due at twelve."

Underneath, the student has pasted what `ipconfig` showed them:

```text
IPv4 Address. . . . . . . . . . . : 169.254.37.112
Subnet Mask . . . . . . . . . . . : 255.255.0.0
Default Gateway . . . . . . . . . :
```

The student at the next desk, whose laptop works, has `10.20.0.45` with mask `255.255.255.0` and a
gateway of `10.20.0.1`.

"Most people would start rebooting things," Efua says. "You won't need to. That first address is
practically a signed confession. By lunchtime you'll be able to read it in one glance, and you'll
know which three things to check before you even stand up."

She taps the pen on the sheet. "But first you have to see an address the way a router does. Not as
four numbers with dots. As thirty-two bits."

## Thirty-two bits

An IPv4 address is a **32-bit number** (RFC 791). Nobody wants to read
`11000000101010000000101001001101`, so we write it in **dotted decimal**: four **octets** of 8 bits,
each shown as a number from 0 to 255. That string of bits is `192.168.10.77`.

Every bit in an octet has a place value, doubling from right to left:

```text
place value:  128   64   32   16    8    4    2    1
       200 =    1    1    0    0    1    0    0    0     (128 + 64 + 8)
        77 =    0    1    0    0    1    1    0    1     (64 + 8 + 4 + 1)
```

To turn a decimal number into binary, take the largest place value that fits, write a 1, subtract it,
and carry on with what's left. Going back is easier: add up the place values that have a 1.

> **Quick check:** convert `172` to binary and `10110100` to decimal, with just a pen.
>
> **Answer:** 172 = 128 + 32 + 8 + 4, so it's `10101100`. And `10110100` = 128 + 32 + 16 + 4 = **180**.

Efua writes eight numbers along the top of the sheet and underlines them twice: **128, 192, 224, 240,
248, 252, 254, 255**. "Learn these and subnetting stops being scary." They're what an octet looks
like with one, two, three and up to eight 1-bits starting from the left, and they are the only values
an octet of a subnet mask can ever have.

## Network part and host part

Every address has two halves. The **network part** is shared by every device on the same subnet,
like a street name. The **host part** is different for each device, like a house number.

The **prefix length** says where the split falls. In `192.168.10.77/26`, the first 26 bits are the
network and the last 6 are the host. A **subnet mask** says exactly the same thing as 32 bits: 26
ones then 6 zeros, which is `255.255.255.192`. Look at the drawing beside this lesson: the mask lies
underneath, and only the host bits float free, because those are the ones that change from device to
device.

So how does a laptop work out which network it's on? It does a bitwise **AND** of its address and its
mask. A result bit is 1 only where both bits are 1, so the mask lets the network bits through and
wipes the host bits to zero. Step through it:

```steps
Write both in binary | 192.168.10.77 is 11000000.10101000.00001010.01001101. The /26 mask is 11111111.11111111.11111111.11000000.
AND them, bit by bit | Where the mask is 1, the address bit passes straight through. So the first three octets come out unchanged. In the last octet, 01001101 AND 11000000 = 01000000.
Read the network | 01000000 is 64, so the network address is 192.168.10.64. Every host bit is now 0, and that is what makes it the network address.
Set the host bits to 1 | Keep the network bits and turn all 6 host bits on: 01111111 = 127. The broadcast address, which reaches every device on this subnet, is 192.168.10.127.
Count the hosts | 6 host bits give 2^6 = 64 addresses. Take away the network address and the broadcast address and you have 62 usable hosts, 192.168.10.65 to .126.
```

Now do it yourself. Change the address, drag the prefix length one bit at a time, and watch the line
between network and host move. Then press the example buttons, starting with the helpdesk laptop.

```sim
mask-and
```

> **Predict, then check:** in the simulator, the worked example is `/26`. Before you touch the slider,
> predict the network address and the number of usable hosts at `/27`. Then check.
>
> **Answer:** at `/27` there are 5 host bits. `77` is `01001101`, and keeping the first 3 bits of that
> octet gives `01000000`, still **192.168.10.64**. But the subnet is half the size: 2^5 = 32 addresses,
> **30 usable hosts**, and the broadcast address becomes 192.168.10.95.

The pattern you just saw works for every prefix:

| Prefix | Mask | Host bits | Addresses | Usable hosts |
| --- | --- | --- | --- | --- |
| /8 | 255.0.0.0 | 24 | 16,777,216 | 16,777,214 |
| /16 | 255.255.0.0 | 16 | 65,536 | 65,534 |
| /24 | 255.255.255.0 | 8 | 256 | 254 |
| /26 | 255.255.255.192 | 6 | 64 | 62 |
| /30 | 255.255.255.252 | 2 | 4 | 2 |

With `n` host bits you get **2^n addresses** and **2^n − 2 usable hosts**, because the all-zeros host
is the network address and the all-ones host is the broadcast address. There are two exceptions, /31
and /32, and you'll meet them in the subnetting lesson.

> **Watch out:** two devices can only talk directly if they agree on the network. Give one laptop
> `192.168.10.77/26` and another `192.168.10.140/26`, plug them into the same switch, and they still
> can't reach each other without a router: `.140` is in `192.168.10.128/26`, a different subnet. A
> mask typed wrong on one device causes exactly this kind of "half the room works" fault.

> **Try it:** open the [Build your first network](/labs/first-network) lab. Cable two PCs to a switch,
> give them addresses on the same subnet, and ping. Then put one PC on a different subnet and predict
> what happens before you ping again.

## Special addresses

Back to the ticket. Some address ranges tell you something the instant you see them. The full list is
kept in the IANA special-purpose registry described in RFC 6890. These are the ones you'll meet at work:

| Range | What it is | What it tells you |
| --- | --- | --- |
| `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16` | Private (RFC 1918) | An internal network that reaches the Internet through NAT |
| `127.0.0.0/8` | Loopback | "This machine". Traffic never leaves the host |
| `169.254.0.0/16` | Link-local (RFC 3927) | The host gave itself an address. **DHCP usually failed** |
| `100.64.0.0/10` | Shared address space (RFC 6598) | Your Internet provider is using carrier-grade NAT |
| `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24` | Documentation (RFC 5737) | For examples only. Should never appear on a real network |
| `224.0.0.0/4` | Multicast (RFC 5771) | One sender, a group of receivers |
| `255.255.255.255` | Limited broadcast | Every host on this link. Routers never forward it |
| `0.0.0.0/0` | In a routing table, the **default route** | Matches every destination |

Now read the ticket again. `169.254.37.112` is a **link-local** address. When the laptop joined the
network, it asked for an address with DHCP and nobody answered. So it picked one for itself from
`169.254.0.0/16`, checked nobody else was using it, and carried on. It has no default gateway, so it
can only talk to devices on its own link. That's why Windows says *connected, no internet*.

The fault is somewhere between that laptop and the DHCP server. Efua's three checks, in order:

```steps
Is it really on the network? | Check the Wi-Fi is joined to the right network name, or that the cable's link light is on. A laptop on the guest network or a dead port gets no DHCP reply either.
Is the port in the right VLAN? | If the switch port or Wi-Fi network is in a VLAN with no DHCP service, the request goes nowhere. Compare with the working laptop next to it.
Is the DHCP server answering? | If several people have 169.254 addresses at once, the server or the relay on the router is the problem, or its pool of addresses has run out.
```

Here, the student had joined the open `Lab-Setup` network that the technicians use for imaging new
machines, where there's no DHCP. Reconnecting to the lab Wi-Fi fixed it in thirty seconds, well before
twelve.

> **Predict, then check:** which of these are private (RFC 1918)? `172.15.4.1`, `172.20.9.9`,
> `172.32.0.1`, `192.169.1.1`. Decide first, then type each one into the simulator.
>
> **Answer:** only **`172.20.9.9`**. `172.16.0.0/12` runs from 172.16.0.0 to 172.31.255.255, so
> 172.15 and 172.32 are outside it, and `192.169.1.1` is outside 192.168.0.0/16. This trap catches
> people in exams, and it catches real firewall rules too.

## Classes and CIDR

You'll still hear people say "a class C" when they mean a /24. Early IPv4 had fixed **classes**: A
(/8), B (/16) and C (/24), chosen by the first few bits of the address. It wasted addresses badly. An
organisation that needed 300 addresses was too big for a class C, so it got a class B of 65,536, and
the address space started running out.

**CIDR**, Classless Inter-Domain Routing (RFC 4632, first published in 1993), threw the classes away.
Any prefix length is allowed, and routes can be **aggregated**: blocks that sit side by side and line
up on a boundary can be advertised as one shorter prefix.

Efua's example: `10.4.0.0/24`, `10.4.1.0/24`, `10.4.2.0/24` and `10.4.3.0/24`. In binary, the third
octets 0 to 3 are `00000000` to `00000011`. The first 22 bits are the same in all four, and only the
last two bits of the third octet change. So together they are exactly `10.4.0.0/22`, and a router on
the other side of the country needs one route instead of four.

> **Predict, then check:** can `10.4.1.0/24` to `10.4.4.0/24` (four networks again) be summarised
> as one /22?
>
> **Answer:** **no**. A /22 has to start on a multiple of 4 in the third octet. 1, 2 and 3 fall in
> `10.4.0.0/22`, but 4 falls in `10.4.4.0/22`. The smallest single summary that covers all four is
> `10.4.0.0/21`, and that also claims 10.4.0.0/24 and 10.4.5.0 to 10.4.7.255, networks you may not own.

## The IPv4 header

Every IPv4 packet starts with a header of at least 20 bytes (RFC 791). You met it as "IP, 20 bytes" in
the layers lesson. These are the fields engineers actually look at:

| Field | Why you care |
| --- | --- |
| Version | 4 for IPv4 |
| Header length | Usually 20 bytes. More only if IP options are present |
| Total length | Header plus data, up to 65,535 bytes |
| Identification, flags, fragment offset | Fragmentation. The **DF** (don't fragment) flag is what your MTU ping set on Monday |
| TTL | Every router lowers it by one and drops the packet at 0. This is the loop protection Ethernet doesn't have |
| Protocol | What's inside: 1 ICMP, 6 TCP, 17 UDP |
| Header checksum | Covers the header only. Every router recomputes it, because the TTL changed |
| Source and destination address | Normally unchanged from end to end. NAT is the exception |

> **Field note:** Efua's rule of thumb for a capture: if the TTL on packets from a server arrives as
> 64, 128 or 255, the server is on your own subnet. If it arrives as 57 or 121, count back to the
> nearest of those and you know roughly how many routers are in between. Common starting values are
> 64 (Linux, macOS), 128 (Windows) and 255 (many network devices), but they're defaults, not rules.

## Mini project

> **Mini project:** map your own address, then find out where NAT is hiding.
>
> 1. Run `ipconfig` (Windows), `ip -4 addr` (Linux) or `ifconfig` (macOS). Write down your address,
>    mask and default gateway.
> 2. With a pen, write your address and mask in binary and AND them. Write down your network address,
>    broadcast address and the range of usable hosts. Check your answer in the simulator above.
> 3. Is your gateway inside that range? It must be, or your machine couldn't reach it.
> 4. Look up "what is my IP" in a browser and compare it with the address from step 1. If they differ,
>    a router is doing NAT for you. Run the public address through the simulator too. If it starts with
>    anything from `100.64` to `100.127`, your Internet provider is doing carrier-grade NAT as well.
> 5. Write three sentences for Efua: your subnet, how many devices it could hold, and how many layers
>    of NAT sit between you and the Internet.

> **Try it:** open the [subnetting lab](/labs/subnetting) and type `192.168.10.77/26` into the
> calculator. Then try the same address with `/25`, `/27` and `/28`, and write down how the network
> address, broadcast address and host count change each time. You'll need this speed tomorrow.

## Recap

An IPv4 address is 32 bits, written as four octets. Know the place values and the eight mask values
(128, 192, 224, 240, 248, 252, 254, 255) by heart. The prefix length or mask splits an address into a
network part and a host part. **Network address = address AND mask**, the broadcast address keeps the
network bits and sets every host bit to 1, and `n` host bits give 2^n − 2 usable hosts.

`169.254.x.x` means the host gave itself an address because DHCP didn't answer. Private space is
10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16, and nothing else. CIDR replaced the old classes and lets
routes be aggregated, but only when the blocks line up on the boundary. In the header, TTL stops loops,
the protocol field says what's inside, and the checksum is recomputed at every hop.

Tomorrow: Efua hands you a floor plan with four departments and one /22, and you carve it up in your
head before your coffee goes cold.

## References

- RFC 791, Internet Protocol. https://www.rfc-editor.org/rfc/rfc791
- RFC 4632, Classless Inter-domain Routing (CIDR). https://www.rfc-editor.org/rfc/rfc4632
- RFC 1918, Address Allocation for Private Internets. https://www.rfc-editor.org/rfc/rfc1918
- RFC 6890, Special-Purpose IP Address Registries. https://www.rfc-editor.org/rfc/rfc6890
- RFC 3927, Dynamic Configuration of IPv4 Link-Local Addresses. https://www.rfc-editor.org/rfc/rfc3927
- RFC 6598, IANA-Reserved IPv4 Prefix for Shared Address Space. https://www.rfc-editor.org/rfc/rfc6598
- RFC 5737, IPv4 Address Blocks Reserved for Documentation. https://www.rfc-editor.org/rfc/rfc5737
- RFC 5771, IANA Guidelines for IPv4 Multicast Address Assignments. https://www.rfc-editor.org/rfc/rfc5771
- RFC 3021, Using 31-Bit Prefixes on IPv4 Point-to-Point Links. https://www.rfc-editor.org/rfc/rfc3021
