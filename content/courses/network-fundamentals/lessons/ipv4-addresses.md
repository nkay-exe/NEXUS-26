# IPv4 addresses

> **In this lesson**
>
> - Convert between dotted decimal and binary quickly, without a calculator.
> - Use a mask (AND) to find the network an address belongs to, and work out its broadcast address.
> - Recognise private, loopback, link-local, carrier-grade NAT and documentation addresses on sight,
>   and know what each one tells you about a problem.
> - Read the important fields of the IPv4 header, and aggregate routes with CIDR.

> **Scenario:** a student messages the lab helpdesk: "My laptop says *connected, no internet*." You ask
> for `ipconfig`. Their address is `169.254.37.112`, mask `255.255.0.0`, with no default gateway. The
> student next to them has `10.20.0.45/24` and works fine. Before the end of this lesson you will know
> what that first address means, and you will be able to diagnose it in one glance.

## Thirty-two bits, four octets

An IPv4 address is a **32-bit number** (RFC 791). People write it in **dotted decimal**: four octets of
8 bits, each shown as a number from 0 to 255. Each bit in an octet has a place value:

```text
place value:  128   64   32   16    8    4    2    1
       200 =    1    1    0    0    1    0    0    0     (128 + 64 + 8)
        77 =    0    1    0    0    1    1    0    1     (64 + 8 + 4 + 1)
```

To convert decimal to binary, subtract the largest place value that fits, write a 1, and carry on with
the remainder. To go back, add up the place values of the 1 bits.

> **Quick check:** convert `172` and `10110100` without a calculator.
>
> **Answer:** 172 = 128 + 32 + 8 + 4 = `10101100`. And `10110100` = 128 + 32 + 16 + 4 = **180**.

Learn these eight numbers by heart and subnetting becomes arithmetic: 128, 192, 224, 240, 248, 252,
254, 255. They are what an octet looks like with 1 to 8 leading one-bits, and they are the only values
a mask octet can take.

## Network part, host part and the mask

Every address has a **network part**, shared by everyone on the same subnet, and a **host part**,
unique to each interface. A **prefix length** says where the split is: in `192.168.10.77/26` the first
26 bits are network. A **subnet mask** says the same thing as 32 bits: 26 ones, then 6 zeros, which is
`255.255.255.192`.

A device finds the network address by a bitwise **AND** of the address and the mask. Step through it:

```steps
Write both in binary | 192.168.10.77 is 11000000.10101000.00001010.01001101. The /26 mask is 11111111.11111111.11111111.11000000.
AND them, bit by bit | A result bit is 1 only where both bits are 1. The first three octets pass through unchanged. The last octet: 01001101 AND 11000000 = 01000000.
Read the network | 01000000 is 64, so the network address is 192.168.10.64. Every host bit is now 0.
Set the host bits to 1 | Keep the network bits and turn all 6 host bits on: 01111111 = 127. The broadcast address is 192.168.10.127.
Count the hosts | 6 host bits give 2^6 = 64 addresses. Take away the network and broadcast addresses: 62 usable hosts, 192.168.10.65 to .126.
```

| Prefix | Mask | Host bits | Addresses | Usable hosts |
| --- | --- | --- | --- | --- |
| /8 | 255.0.0.0 | 24 | 16,777,216 | 16,777,214 |
| /16 | 255.255.0.0 | 16 | 65,536 | 65,534 |
| /24 | 255.255.255.0 | 8 | 256 | 254 |
| /26 | 255.255.255.192 | 6 | 64 | 62 |
| /30 | 255.255.255.252 | 2 | 4 | 2 |

The rule: **2^n addresses, 2^n − 2 usable hosts** for `n` host bits, because the all-zeros host is the
network address and the all-ones host is the broadcast address. (Two exceptions, /31 and /32, come in
the subnetting lesson.)

> **Try it:** open the [subnetting lab](/labs/subnetting) and type `192.168.10.77/26` into the
> calculator. It shows the address as 32 bits, with the network bits and host bits in different
> colours. Then try `/25` and `/27` and watch the line between them move one bit at a time.

## Special addresses you must recognise

Some ranges tell you something the moment you see them (RFC 6890 keeps the registry):

| Range | What it is | What it tells you |
| --- | --- | --- |
| `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16` | Private (RFC 1918) | Internal network; reaches the Internet through NAT |
| `127.0.0.0/8` | Loopback | "This host". Never leaves the machine |
| `169.254.0.0/16` | Link-local (RFC 3927) | The host gave itself an address: **DHCP usually failed** |
| `100.64.0.0/10` | Shared space for carrier-grade NAT (RFC 6598) | Your ISP is NATing you too |
| `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24` | Documentation (RFC 5737) | Only for examples. Should never appear on a real network |
| `224.0.0.0/4` | Multicast (RFC 5771) | One sender, many receivers |
| `255.255.255.255` | Limited broadcast | Every host on this link, never routed |
| `0.0.0.0/0` | In a routing table: the **default route** | Matches every destination |

Back to the helpdesk. `169.254.37.112` is a link-local address. The laptop asked for an address by DHCP,
heard no answer, and picked one for itself. It has no gateway, so it can only talk to its own link. The
fault is between the laptop and the DHCP server: the Wi-Fi association, the switch port or VLAN, or the
DHCP server itself. It is not "the Internet".

> **Predict, then check:** which of these are private (RFC 1918)? `172.15.4.1`, `172.20.9.9`,
> `172.32.0.1`, `192.169.1.1`.
>
> **Answer:** only **`172.20.9.9`**. 172.16.0.0/12 covers 172.16.0.0 to 172.31.255.255, so 172.15 and
> 172.32 are outside it. `192.169.1.1` is outside 192.168.0.0/16. This is a common exam trap and a real
> source of misconfigured firewalls.

## Classful addressing, and why CIDR replaced it

Early IPv4 had fixed **classes**: A (/8), B (/16) and C (/24), chosen by the first bits of the address.
An organisation needing 300 addresses got a whole class B of 65,536, and the address space ran down
fast. **CIDR** (RFC 4632, 1993) allows any prefix length, and lets routes be **aggregated**: blocks that
sit next to each other and line up on a boundary can be advertised as one shorter prefix.

Worked example: `10.4.0.0/24`, `10.4.1.0/24`, `10.4.2.0/24` and `10.4.3.0/24`. In the third octet, 0 to
3 is `000000xx`: the first 22 bits are identical and only the last two of the third octet vary. So all
four are exactly `10.4.0.0/22`. A router elsewhere needs one route instead of four.

> **Predict, then check:** can `10.4.1.0/24` to `10.4.4.0/24` (four networks) be summarised as one /22?
>
> **Answer:** **no**. A /22 must start on a multiple of 4 in the third octet. 1 to 3 fall in
> `10.4.0.0/22`, but 4 falls in `10.4.4.0/22`. The smallest single summary covering all four is
> `10.4.0.0/21`, which also claims 10.4.0.0/24 and 10.4.5.0 to 10.4.7.255, networks you may not own.

You will still hear "a class C" used loosely to mean a /24.

## The IPv4 header in brief

Every IPv4 packet starts with a header of at least 20 bytes (RFC 791). The fields engineers use most:

| Field | Why you care |
| --- | --- |
| Version | 4 for IPv4 |
| Header length | Usually 20 bytes; more only if IP options are present |
| Total length | Header plus data, up to 65,535 bytes |
| Identification, flags, fragment offset | Fragmentation. The **DF** (don't fragment) flag is what `ping -f` sets |
| TTL | Lowered by one at each router; the packet is dropped at 0. Stops loops |
| Protocol | What is inside: 1 ICMP, 6 TCP, 17 UDP |
| Header checksum | Covers the header only; recomputed by every router because TTL changes |
| Source and destination address | Normally unchanged from end to end (NAT is the exception) |

> **Try it:** run `ipconfig` (Windows), `ip -4 addr` (Linux) or `ifconfig` (macOS). Write your address
> and mask in binary, AND them by hand, and check your network address. Is your address private? Then
> search the web for "what is my IP" and compare. The difference is NAT at work, and if the public
> address starts with `100.64` to `100.127`, your provider is using carrier-grade NAT.

## Recap

- IPv4 addresses are 32 bits in four octets. Know the place values and the eight mask values by heart.
- Network address = address AND mask. Broadcast = network bits kept, host bits all 1. Usable hosts =
  2^n − 2.
- `169.254.x.x` means DHCP failed. RFC 1918 private space is 10/8, 172.16/12 and 192.168/16, and
  nothing else.
- CIDR replaced classes and allows aggregation, but only of blocks that line up on the boundary.
- TTL prevents loops, the protocol field says what is inside, and the header checksum changes at every
  hop.

**Next:** subnetting at speed, so you can do all of this in your head in a few seconds.

## References

- RFC 791, Internet Protocol. https://www.rfc-editor.org/rfc/rfc791
- RFC 4632, Classless Inter-domain Routing (CIDR). https://www.rfc-editor.org/rfc/rfc4632
- RFC 1918, Address Allocation for Private Internets. https://www.rfc-editor.org/rfc/rfc1918
- RFC 6890, Special-Purpose IP Address Registries. https://www.rfc-editor.org/rfc/rfc6890
- RFC 3927, Dynamic Configuration of IPv4 Link-Local Addresses. https://www.rfc-editor.org/rfc/rfc3927
- RFC 6598, IANA-Reserved IPv4 Prefix for Shared Address Space. https://www.rfc-editor.org/rfc/rfc6598
- RFC 5737, IPv4 Address Blocks Reserved for Documentation. https://www.rfc-editor.org/rfc/rfc5737
- RFC 5771, IANA Guidelines for IPv4 Multicast Address Assignments. https://www.rfc-editor.org/rfc/rfc5771
