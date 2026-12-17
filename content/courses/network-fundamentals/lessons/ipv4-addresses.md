# IPv4 addresses

An IPv4 address identifies an interface on an IP network. Routers use it to move packets between
networks, so understanding its structure is the foundation for subnetting and routing.

## Thirty-two bits

An IPv4 address is a 32-bit number. People write it in **dotted decimal**: four octets (8 bits each),
each written as a number from 0 to 255.

```
192.168.10.77
11000000.10101000.00001010.01001101
```

Each octet's bits have the values 128, 64, 32, 16, 8, 4, 2, 1. For example 77 = 64 + 8 + 4 + 1, which
is `01001101`. Being fast at converting between decimal and binary octets makes subnetting much easier.

## Network part and host part

Every address is split into two parts:

- the **network** part, shared by every interface on the same subnet,
- the **host** part, unique to each interface on that subnet.

The split is given by a **prefix length** written after a slash, for example `192.168.10.77/24`. The
first 24 bits are the network part; the remaining 8 bits are the host part. The same split can be
written as a **subnet mask**: 24 one-bits followed by 8 zero-bits, which is `255.255.255.0`.

| Prefix | Mask | Host bits | Addresses |
| --- | --- | --- | --- |
| /8 | 255.0.0.0 | 24 | 16,777,216 |
| /16 | 255.255.0.0 | 16 | 65,536 |
| /24 | 255.255.255.0 | 8 | 256 |
| /26 | 255.255.255.192 | 6 | 64 |
| /30 | 255.255.255.252 | 2 | 4 |

## Network and broadcast addresses

In each subnet, two addresses are special:

- The **network address** has all host bits set to 0. It names the subnet itself, for example
  `192.168.10.0/24`.
- The **broadcast address** has all host bits set to 1, for example `192.168.10.255`. A packet sent
  to it reaches every host on the subnet.

So a subnet with `n` host bits has 2^n addresses and 2^n − 2 usable host addresses. A /24 has 254
usable hosts. The exception is /31, covered in the subnetting lesson.

## Classful addressing, and why it ended

Early IPv4 divided addresses into fixed classes: class A (/8), class B (/16) and class C (/24), chosen
by the first bits of the address. This wasted enormous numbers of addresses, because an organisation
needing 300 addresses got a whole class B with 65,536.

**CIDR** (classless inter-domain routing, RFC 4632) replaced classes in 1993. Any prefix length can be
used, and routes can be **aggregated**: four /24 networks that sit next to each other can be advertised
as one /22. You will still hear "class C" used loosely to mean a /24.

## Private and special addresses

RFC 1918 reserves three ranges for private networks. They are not routed on the public Internet, and
networks reach the Internet from them through NAT:

| Range | Prefix |
| --- | --- |
| 10.0.0.0 – 10.255.255.255 | 10.0.0.0/8 |
| 172.16.0.0 – 172.31.255.255 | 172.16.0.0/12 |
| 192.168.0.0 – 192.168.255.255 | 192.168.0.0/16 |

Other special ranges (listed in the IANA special-purpose address registry, RFC 6890) that you will meet:

- `127.0.0.0/8`: loopback. `127.0.0.1` always means "this host".
- `169.254.0.0/16`: link-local. A host that asked for an address by DHCP and got no answer often gives
  itself one of these. Seeing one usually means DHCP failed.
- `100.64.0.0/10`: shared address space for carrier-grade NAT (RFC 6598).
- `0.0.0.0/0`: in a routing table, the **default route**, matching every destination.

## Key points

- IPv4 addresses are 32 bits, written as four decimal octets.
- The prefix length (or mask) splits network bits from host bits.
- Network address = host bits all 0; broadcast = host bits all 1; usable hosts = 2^n − 2.
- CIDR replaced address classes; RFC 1918 defines the private ranges.
- A 169.254.x.x address usually means DHCP failed.

## References

- RFC 791, Internet Protocol. https://www.rfc-editor.org/rfc/rfc791
- RFC 4632, Classless Inter-domain Routing (CIDR). https://www.rfc-editor.org/rfc/rfc4632
- RFC 1918, Address Allocation for Private Internets. https://www.rfc-editor.org/rfc/rfc1918
- RFC 6890, Special-Purpose IP Address Registries. https://www.rfc-editor.org/rfc/rfc6890
- RFC 3927, Dynamic Configuration of IPv4 Link-Local Addresses. https://www.rfc-editor.org/rfc/rfc3927
