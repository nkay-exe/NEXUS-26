# Subnetting

Subnetting means splitting one address block into smaller networks. Engineers do it to match networks
to sites, VLANs and point-to-point links, and to keep broadcast domains small. This lesson teaches a
fast method you can do in your head, then the subnetting lab gives you unlimited practice.

## The block size method

Most subnetting questions can be answered by finding the **interesting octet** and the **block size**.

1. Find the octet where the prefix ends. For /26, the first 24 bits fill three octets, so the
   interesting octet is the fourth.
2. Count the network bits that fall inside that octet. For /26 that is 26 − 24 = 2 bits.
3. The block size is 2^(8 − those bits). For /26: 2^(8 − 2) = 64.
4. Subnets in that octet start at multiples of the block size: 0, 64, 128, 192.

Example: what network is `192.168.10.77/26` in?

- Block size 64, so subnets start at .0, .64, .128, .192.
- 77 falls between 64 and 127.
- Network address `192.168.10.64`, broadcast `192.168.10.127`.
- Usable hosts `192.168.10.65` to `192.168.10.126` (62 hosts).

The same method works in other octets. For `10.20.37.5/20`, the interesting octet is the third
(20 − 16 = 4 bits), block size 2^4 = 16, subnets at 0, 16, 32, 48. 37 is in the block starting at 32,
so the network is `10.20.32.0/20` and the broadcast is `10.20.47.255`.

## Masks from prefixes

The mask value in the interesting octet is 256 minus the block size:

| Network bits in the octet | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Mask octet | 128 | 192 | 224 | 240 | 248 | 252 | 254 | 255 |
| Block size | 128 | 64 | 32 | 16 | 8 | 4 | 2 | 1 |

So /27 is `255.255.255.224` (block size 32) and /21 is `255.255.248.0` (block size 8 in the third octet).

## Sizing a subnet for a number of hosts

To fit `h` hosts, find the smallest number of host bits `n` where 2^n − 2 ≥ h. The prefix is 32 − n.

- 50 hosts: 2^6 − 2 = 62 is enough, so 6 host bits, prefix /26.
- 63 hosts: 62 is not enough; 2^7 − 2 = 126, so /25.
- 500 hosts: 2^9 − 2 = 510, so /23.

Leave room for growth in real designs. A subnet that is exactly full on day one will be a problem.

## Point-to-point links: /30 and /31

A link between two routers needs only two addresses. A /30 gives four addresses: network, two hosts,
broadcast. RFC 3021 allows **/31** on point-to-point links: both addresses are usable, because a link
with only two ends has no need for network and broadcast addresses. Most modern router platforms
support /31, which halves the address space used by links. A **/32** names a single host, for example
a router's loopback address.

## VLSM

**Variable-length subnet masking** means using different prefix lengths inside one block. Allocate
the largest subnets first so blocks stay aligned. For example, splitting `192.168.50.0/24` for a
120-host LAN, a 50-host LAN and two router links:

| Need | Prefix | Subnet |
| --- | --- | --- |
| 120 hosts | /25 | 192.168.50.0/25 |
| 50 hosts | /26 | 192.168.50.128/26 |
| Link 1 | /30 | 192.168.50.192/30 |
| Link 2 | /30 | 192.168.50.196/30 |

Addresses 192.168.50.200 to .255 remain free for later.

## Are two addresses in the same subnet?

Apply the mask to both. If the network addresses match, they are on the same subnet and can talk
directly at layer 2; otherwise traffic must go through a router. With /26, `192.168.10.70` (network
.64) and `192.168.10.130` (network .128) are on different subnets, even though they look close.

## Key points

- Block size = 2^(8 − network bits in the interesting octet); subnets start at its multiples.
- Mask octet = 256 − block size.
- Hosts: smallest n with 2^n − 2 ≥ h; prefix = 32 − n.
- /31 is valid on point-to-point links (RFC 3021); /32 is a single host.
- In VLSM, allocate the biggest subnets first.

## References

- RFC 950, Internet Standard Subnetting Procedure. https://www.rfc-editor.org/rfc/rfc950
- RFC 4632, Classless Inter-domain Routing (CIDR). https://www.rfc-editor.org/rfc/rfc4632
- RFC 3021, Using 31-Bit Prefixes on IPv4 Point-to-Point Links. https://www.rfc-editor.org/rfc/rfc3021
