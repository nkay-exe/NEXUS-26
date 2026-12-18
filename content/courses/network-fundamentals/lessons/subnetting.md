# Subnetting

> **In this lesson**
>
> - Find the network, broadcast and host range of any address in your head in under 30 seconds,
>   using the block size method.
> - Choose the right prefix for a number of hosts, and count how many subnets fit in a block.
> - Design an addressing plan with VLSM that leaves room to grow.
> - Spot a wrong subnet mask from its symptoms.

> **Scenario:** an office has two VLANs: staff on `192.168.40.0/25` and a training room on
> `192.168.40.128/25`, joined by a router. A new printer, `192.168.40.20`, prints fine for staff, but
> every PC in the training room times out. The printer's cabling, switch port and VLAN are all correct.
> You will find the fault from one line of its configuration by the end of this lesson.

## The block size method

You can do almost every subnetting question with two ideas: the **interesting octet** (where the
prefix ends) and the **block size** (how far apart the subnets are in that octet).

1. Find the interesting octet. /26 fills three octets (24 bits) and ends 2 bits into the **fourth**.
2. Count the network bits in that octet: 26 − 24 = **2**.
3. Block size = 2^(8 − those bits) = 2^6 = **64**. (Or: 256 − the mask octet, 256 − 192 = 64.)
4. Subnets start at multiples of the block size: .0, .64, .128, .192.

**Example:** `192.168.10.77/26`. 77 is between 64 and 127, so the network is `192.168.10.64`, the
broadcast is `192.168.10.127`, and hosts run from `.65` to `.126`: **62 usable**.

It works the same in any octet. Step through a harder one:

```steps
The question | Which network is 10.20.37.5/20 in, and what is its broadcast address?
Interesting octet | /20 is 16 bits (two full octets) plus 4 more, so the prefix ends in the third octet. Network bits in that octet: 20 − 16 = 4.
Block size | 2^(8 − 4) = 16. The mask octet is 256 − 16 = 240, so the mask is 255.255.240.0.
Find the block | Subnets in the third octet start at 0, 16, 32, 48 … The address has 37 there, which is in the block starting at 32.
Network address | Copy the octets before the interesting one, put the block start in it, and zeros after it: 10.20.32.0/20.
Broadcast address | The next block starts at 48, so this one ends at 47. Every octet after it is all ones: 10.20.47.255.
```

> **Quick check:** what network and broadcast address does `172.16.45.200/21` belong to?
>
> **Answer:** /21 ends in the third octet with 5 network bits, so the block size is 2^3 = **8**
> (mask 255.255.248.0). Blocks start at 40 and 48; 45 is in the block from 40. Network
> **172.16.40.0/21**, broadcast **172.16.47.255**.

## Masks and block sizes

The mask octet is always 256 minus the block size:

| Network bits in the octet | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Mask octet | 128 | 192 | 224 | 240 | 248 | 252 | 254 | 255 |
| Block size | 128 | 64 | 32 | 16 | 8 | 4 | 2 | 1 |

So /27 is `255.255.255.224` (block size 32) and /21 is `255.255.248.0` (block size 8 in the third
octet). Learn this one row of numbers and you never need a calculator.

## How many hosts, how many subnets?

**Sizing for hosts.** To fit `h` hosts, find the smallest number of host bits `n` with 2^n − 2 ≥ h. The
prefix is 32 − n.

- 50 hosts: 2^6 − 2 = 62 is enough, so **/26**.
- 63 hosts: 62 is one short; 2^7 − 2 = 126, so **/25**.
- 500 hosts: 2^9 − 2 = 510, so **/23**.

Remember the router: the default gateway uses one of those addresses too.

**Counting subnets.** Splitting a block into longer prefixes gives 2^(new prefix − old prefix) subnets.
A /24 split into /26s gives 2^2 = 4. A /22 split into /27s gives 2^5 = 32.

> **Predict, then check:** a building needs **63** printers and IoT devices on one subnet, plus the
> gateway. Which prefix, and how many addresses are left spare on day one?
>
> **Answer:** 64 addresses are needed (63 devices + the gateway). A /26 has only 62 usable, so it must be
> a **/25** with 126 usable: 62 spare. Off-by-one errors like this are the most common subnetting
> mistake in real designs.

## Point-to-point links: /30, /31 and /32

A link between two routers needs only two addresses. A /30 gives four: network, two hosts, broadcast.
RFC 3021 allows a **/31** on point-to-point links, where both addresses are usable, because a link with
exactly two ends needs no network or broadcast address. That halves the space links use. A **/32** is
a single address, used for a router's loopback interface or a host route.

## VLSM: designing a real plan

**Variable-length subnet masking** means using different prefix lengths in one block. The rule: allocate
the **largest subnets first**, so every block starts on a boundary that fits it.

You are given `10.30.8.0/22` (10.30.8.0 to 10.30.11.255) for a new building: 300 student devices, 100
staff devices, 50 cameras and two router links.

| Need | Hosts needed | Prefix | Subnet | Range |
| --- | --- | --- | --- | --- |
| Students | 300 + gateway | /23 (510) | 10.30.8.0/23 | 10.30.8.0 – 10.30.9.255 |
| Staff | 100 + gateway | /25 (126) | 10.30.10.0/25 | 10.30.10.0 – 10.30.10.127 |
| Cameras | 50 + gateway | /26 (62) | 10.30.10.128/26 | 10.30.10.128 – 10.30.10.191 |
| Link 1 | 2 | /31 | 10.30.10.192/31 | 10.30.10.192 – .193 |
| Link 2 | 2 | /31 | 10.30.10.194/31 | 10.30.10.194 – .195 |

`10.30.10.196` to `10.30.11.255` stay free for growth: a whole spare /24 minus a few addresses.

> **Predict, then check:** someone suggests putting the student subnet at `10.30.9.0/23` instead, "to
> keep 10.30.8.x for servers". Why will the router reject it?
>
> **Answer:** a /23 has a block size of **2 in the third octet**, so /23 networks start only at even
> numbers: 8, 10, 12 … `10.30.9.0` is not a valid network address for a /23. Mask it and you get
> 10.30.8.0/23, which would overlap the servers. Pick an aligned block instead.

## Are two addresses in the same subnet?

Mask both with **the sender's own mask**. If the networks match, the sender delivers directly (ARP for
the destination); if not, it sends to its gateway. With /26, `192.168.10.70` (network .64) and
`192.168.10.130` (network .128) are on **different** subnets even though they look close.

Now back to the printer. Its configuration says `192.168.40.20` with mask **`255.255.255.0`**, a /24,
when the staff VLAN is a /25.

```steps
A training PC prints | 192.168.40.150 (in .128/25) sends a print job. Its own /25 mask says the printer is on another subnet, so it correctly sends it via the router. The job arrives.
The printer replies | The printer masks 192.168.40.150 with its wrong /24 mask and gets 192.168.40.0, its own network. It decides the PC is local.
It ARPs instead of routing | The printer broadcasts "who has 192.168.40.150?" on the staff VLAN. That PC is on the other VLAN and never hears it, and the router does not answer on its behalf because proxy ARP is turned off, a common hardening setting (more on proxy ARP in the next lesson).
Timeout | No ARP reply, so the printer never sends its reply. Staff PCs (.0/25) work because they really are local. Fix: set the printer's mask to 255.255.255.128.
```

> **Try it:** open the [subnetting lab](/labs/subnetting). Do ten practice questions and aim for under
> 30 seconds each with the block size method, checking your working against the explanation after
> each one. Then use the calculator to check the VLSM table above.

## Recap

- Block size = 2^(8 − network bits in the interesting octet) = 256 − the mask octet. Subnets start at
  its multiples.
- Hosts: the smallest n with 2^n − 2 ≥ hosts (count the gateway). Prefix = 32 − n.
- Subnets: 2^(difference in prefix length).
- /31 is valid on point-to-point links (RFC 3021); /32 is one address.
- VLSM: largest first, every block on its own boundary.
- A wrong mask on one device makes it ARP for hosts it should route to, or route to hosts it should
  reach directly. Symptoms are one-directional and confusing, so check masks early.

**Next:** ARP, the protocol that turns "send to 192.168.40.1" into a real MAC address.

## References

- RFC 950, Internet Standard Subnetting Procedure. https://www.rfc-editor.org/rfc/rfc950
- RFC 4632, Classless Inter-domain Routing (CIDR). https://www.rfc-editor.org/rfc/rfc4632
- RFC 3021, Using 31-Bit Prefixes on IPv4 Point-to-Point Links. https://www.rfc-editor.org/rfc/rfc3021
- RFC 1122, Requirements for Internet Hosts (section 3.3.1, local or remote delivery). https://www.rfc-editor.org/rfc/rfc1122
