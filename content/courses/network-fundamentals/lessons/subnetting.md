# Subnetting

```lesson
subtitle: Work out any subnet in your head with the block size method, carve one address block into a real plan, and catch the wrong mask that makes a printer work for some people and not others.
diagram: subnet-plan
simulator: block-size
simulator-label: Try the simulator
```

## Overview

Thursday, 08:45. Efua's coffee is still too hot to drink when she unrolls a floor plan across the
desk. It's the new science block, opening next term.

"Facilities want to know what the network looks like by Friday," she says. "Here's what we've got."
She writes one line in the corner of the plan: `10.30.8.0/22`.

Then she lists what has to fit inside it:

- 300 student devices, in the labs and the library
- 100 staff laptops and phones
- 50 security cameras
- two links to the routers in the main building

"One block. Four jobs. No overlaps, and room to grow." She pushes the pen across to you. "Before
lunch, please. And without the calculator."

As if that weren't enough, a second ticket arrives while you're reading: the new printer in the staff
room prints fine for staff, but every PC in the training room next door times out. The cable is fine.
The switch port is fine. The VLAN is right. You'll fix that one too, from a single line of its
configuration.

Yesterday you learnt to find a network by writing out 32 bits and ANDing them. That always works, but
it's slow. Today you learn the shortcut network engineers actually use.

## The block size method

Almost every subnetting question comes down to two ideas: the **interesting octet**, which is the
octet where the prefix ends, and the **block size**, which is how far apart the subnets are in that
octet.

1. Find the interesting octet. /26 fills three octets (24 bits) and ends 2 bits into the **fourth**.
2. Count the network bits in that octet: 26 − 24 = **2**.
3. Block size = 2^(8 − those bits) = 2^6 = **64**. Or, quicker: 256 − the mask octet, 256 − 192 = 64.
4. Subnets start at multiples of the block size: .0, .64, .128, .192.

Try it on yesterday's address, `192.168.10.77/26`. 77 is between 64 and 127, so the network is
`192.168.10.64`, the broadcast is `192.168.10.127`, and the hosts run from `.65` to `.126`: **62
usable**. Same answer as the 32-bit AND, in a fraction of the time.

It works the same in any octet. Efua writes a harder one on the plan and steps you through it:

```steps
The question | Which network is 10.20.37.5/20 in, and what is its broadcast address?
Interesting octet | /20 is 16 bits (two full octets) plus 4 more, so the prefix ends in the third octet. That octet has 20 − 16 = 4 network bits.
Block size | 2^(8 − 4) = 16. The mask octet is 256 − 16 = 240, so the mask is 255.255.240.0.
Find the block | Subnets in the third octet start at 0, 16, 32, 48 and so on. The address has 37 there, which is in the block starting at 32.
Network address | Copy the octets before the interesting one, put the block start in it, and zeros after it: 10.20.32.0/20.
Broadcast address | The next block starts at 48, so this one ends at 47. Every octet after it is all ones: 10.20.47.255.
```

Now let the simulator draw it. It shows the interesting octet as a line from 0 to 255, cut into blocks,
and marks where the address lands. Drag the prefix one bit at a time and watch the blocks halve or
double.

```sim
block-size
```

> **Quick check:** what network and broadcast address does `172.16.45.200/21` belong to? Work it out
> first, then press **Quick check** in the simulator.
>
> **Answer:** /21 ends in the third octet with 5 network bits, so the block size is 2^3 = **8**
> (mask 255.255.248.0). Blocks start at 40 and 48, and 45 is in the block from 40. Network
> **172.16.40.0/21**, broadcast **172.16.47.255**.

## Masks and block sizes

Here's the one row of numbers Efua wants you to know cold. The mask octet is always 256 minus the
block size:

| Network bits in the octet | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Mask octet | 128 | 192 | 224 | 240 | 248 | 252 | 254 | 255 |
| Block size | 128 | 64 | 32 | 16 | 8 | 4 | 2 | 1 |

So /27 is `255.255.255.224` (block size 32 in the fourth octet), and /21 is `255.255.248.0` (block
size 8 in the third). Those are the same eight mask values you underlined yesterday.

## Sizing subnets

**How many hosts?** To fit `h` hosts, find the smallest number of host bits `n` where 2^n − 2 ≥ h. The
prefix is 32 − n. And always count the router: the default gateway needs an address too.

- 50 hosts: 2^6 − 2 = 62 is enough, so **/26**.
- 63 hosts: 62 is one short, so 2^7 − 2 = 126, which is **/25**.
- 500 hosts: 2^9 − 2 = 510, so **/23**.

**How many subnets?** Splitting a block into longer prefixes gives 2^(new prefix − old prefix)
subnets. A /24 split into /26s gives 2^2 = 4. A /22 split into /27s gives 2^5 = 32.

> **Predict, then check:** a building needs **63** printers and sensors on one subnet, plus the
> gateway. Which prefix do you pick, and how many addresses are spare on day one?
>
> **Answer:** you need 64 addresses (63 devices and the gateway). A /26 has only 62 usable, so it has
> to be a **/25**, with 126 usable and 62 spare. Being off by one like this is the most common
> subnetting mistake in real designs.

## Point-to-point links

A link between two routers only ever has two ends. A /30 gives it four addresses: network, two hosts,
broadcast. Half of that is wasted, so RFC 3021 allows a **/31** on point-to-point links, where both
addresses are usable. A link with exactly two ends needs no network or broadcast address. That halves
the space your links use.

A **/32** is a single address. You'll see it on a router's loopback interface, which is an address that
stays up as long as the router does, and in host routes that point at one exact machine.

## Planning with VLSM

Back to the floor plan. **Variable-length subnet masking** (VLSM) just means using different prefix
lengths inside one block. There's one rule that keeps it tidy: **allocate the largest subnets first**,
so every subnet starts on a boundary that fits its size.

`10.30.8.0/22` runs from 10.30.8.0 to 10.30.11.255: 1,024 addresses, or four /24s side by side. Look at
the drawing beside this lesson while you follow along.

```steps
Students first | 300 devices and a gateway need 2^9 − 2 = 510, so a /23. It takes the first half of the block: 10.30.8.0/23, from 10.30.8.0 to 10.30.9.255.
Staff next | 100 and a gateway need a /25 (126). The next free address is 10.30.10.0, which is a multiple of 128, so it fits: 10.30.10.0/25, up to 10.30.10.127.
Then cameras | 50 and a gateway need a /26 (62). Next free is 10.30.10.128, a multiple of 64: 10.30.10.128/26, up to 10.30.10.191.
Router links last | Two /31s: 10.30.10.192/31 and 10.30.10.194/31. Four addresses in total.
Room to grow | Everything from 10.30.10.196 to 10.30.11.255 is still free: a whole /24 and 60 more addresses. That's the part facilities will thank you for in three years.
```

| Need | Hosts needed | Prefix | Subnet | Range |
| --- | --- | --- | --- | --- |
| Students | 300 + gateway | /23 (510) | 10.30.8.0/23 | 10.30.8.0 to 10.30.9.255 |
| Staff | 100 + gateway | /25 (126) | 10.30.10.0/25 | 10.30.10.0 to 10.30.10.127 |
| Cameras | 50 + gateway | /26 (62) | 10.30.10.128/26 | 10.30.10.128 to 10.30.10.191 |
| Link 1 | 2 | /31 | 10.30.10.192/31 | 10.30.10.192 and .193 |
| Link 2 | 2 | /31 | 10.30.10.194/31 | 10.30.10.194 and .195 |

> **Predict, then check:** a colleague suggests putting the students at `10.30.9.0/23` instead, "to
> keep 10.30.8.x free for servers". Why will the router refuse it?
>
> **Answer:** a /23 has a block size of **2 in the third octet**, so /23 networks only start on even
> numbers: 8, 10, 12 and so on. `10.30.9.0` isn't a valid network address for a /23. Mask it and you
> get 10.30.8.0/23, which is exactly where the servers were going to go. Pick an aligned block instead.

> **Watch out:** if you allocate the small subnets first, the big one often won't fit anywhere. Put the
> cameras at 10.30.8.0/26 and the students can no longer have 10.30.8.0/23, because it would overlap.
> Largest first, every time.

## Same subnet or not

When a device sends a packet, it masks the destination with **its own mask**. If the result matches
its own network, it delivers directly, using ARP to find the MAC address. If not, it sends the packet to
its default gateway. (RFC 1122 describes this choice.) With /26, `192.168.10.70` (network .64) and
`192.168.10.130` (network .128) are on **different** subnets, even though they look close.

Now the printer. Staff are on `192.168.40.0/25` and the training room is on `192.168.40.128/25`, with a
router between them. The printer is `192.168.40.20`. You open its settings and there it is: subnet mask
**`255.255.255.0`**. A /24, on a /25 network. Press **Printer, as set** and then **Printer, fixed** in
the simulator. Both fill in a training-room PC, `192.168.40.150`, as the second address, so you can see
the printer's two different answers to "is this PC local?".

```steps
A training PC prints | 192.168.40.150 is in .128/25. Its own /25 mask says the printer is on another subnet, so it correctly sends the print job via the router. The job arrives.
The printer replies | The printer masks 192.168.40.150 with its wrong /24 mask and gets 192.168.40.0, which it thinks is its own network. So it decides the PC is local.
It asks instead of routing | The printer broadcasts "who has 192.168.40.150?" on the staff VLAN. That PC is on the other VLAN and never hears it. The router doesn't answer on its behalf, because proxy ARP is turned off, which is a common hardening setting. (More on proxy ARP in the next lesson.)
Timeout | No answer, so the printer never sends its reply. Staff PCs (.0/25) work because they really are local. The fix: set the printer's mask to 255.255.255.128.
```

> **Field note:** Efua's rule: when something works in one direction, or for some people and not
> others, check the masks before you check anything else. A wrong mask is one character in a settings
> page, and it produces some of the strangest-looking faults in networking.

## Mini project

> **Mini project:** plan your own school's network. Efua's other building needs a plan too, and this
> time it's yours. You're given `172.20.64.0/21`.
>
> 1. Fit these in, largest first: 900 student devices, 200 staff devices, 120 phones (voice), 60
>    cameras, 20 printers, and four router links.
> 2. For each one, write the hosts needed (with the gateway), the prefix, the subnet, and the first and
>    last usable address.
> 3. Check every row with the simulator above or the calculator in the
>    [subnetting lab](/labs/subnetting). Fix anything that doesn't start on its own block boundary.
> 4. Write down how much space is left free, as a list of prefixes.
> 5. One sentence: if the students grow to 1,100 devices next year, can your plan cope without
>    renumbering anyone else?

> **Try it:** open the [subnetting lab](/labs/subnetting) and do ten practice questions. Aim for under
> 30 seconds each with the block size method, and read the explanation after each one, even the ones
> you get right.

## Recap

Block size = 2^(8 − the network bits in the interesting octet), which is also 256 − the mask octet.
Subnets start at its multiples. To size a subnet, find the smallest `n` where 2^n − 2 covers your
hosts, counting the gateway, and the prefix is 32 − n. Splitting a block gives 2^(difference in prefix
length) subnets.

A /31 is valid on point-to-point links (RFC 3021) and a /32 is one address. With VLSM, allocate the
largest subnets first, each on its own boundary. A wrong mask on one device makes it ARP for hosts it
should route to, or route to hosts it should reach directly. The symptoms are one-directional and
confusing, so check masks early.

Tomorrow: Efua shows you the protocol that turns "send it to 192.168.40.1" into a real MAC address, and
the trick an attacker can play with it.

## References

- RFC 950, Internet Standard Subnetting Procedure. https://www.rfc-editor.org/rfc/rfc950
- RFC 4632, Classless Inter-domain Routing (CIDR). https://www.rfc-editor.org/rfc/rfc4632
- RFC 3021, Using 31-Bit Prefixes on IPv4 Point-to-Point Links. https://www.rfc-editor.org/rfc/rfc3021
- RFC 1122, Requirements for Internet Hosts (section 3.3.1, local or remote delivery). https://www.rfc-editor.org/rfc/rfc1122
