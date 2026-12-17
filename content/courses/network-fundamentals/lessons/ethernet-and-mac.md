# Ethernet, MAC addresses and switches

Inside a single local network, devices do not deliver data by IP address. They deliver frames by
**MAC address**, and **switches** decide which port each frame goes out of. This lesson covers that
layer 2 world.

## MAC addresses

A MAC (media access control) address identifies a network interface on a local link. It is 48 bits
long and usually written as six pairs of hexadecimal digits, for example `3c:22:fb:9a:10:4e`.

- The first three bytes are normally an **OUI** (organisationally unique identifier) assigned to the
  manufacturer.
- The address `ff:ff:ff:ff:ff:ff` is the **broadcast** address: every device on the local network
  accepts a frame sent to it.
- MAC addresses only matter on the local link. When a packet crosses a router, the router builds a new
  frame with new MAC addresses, while the IP addresses stay the same.

Many phones and laptops now use randomised MAC addresses on Wi-Fi for privacy, so a MAC address is not
a reliable long-term identifier for a device.

## The Ethernet frame

An Ethernet frame carries:

| Field | Size | Purpose |
| --- | --- | --- |
| Destination MAC | 6 bytes | Who the frame is for |
| Source MAC | 6 bytes | Who sent it |
| EtherType | 2 bytes | What is inside, for example `0x0800` for IPv4, `0x0806` for ARP, `0x86DD` for IPv6 |
| Payload | 46 to 1500 bytes (standard) | The packet |
| Frame check sequence | 4 bytes | A checksum; frames that fail it are dropped |

The usual maximum payload is 1500 bytes. That number is the **MTU** (maximum transmission unit) that
IP sees on a standard Ethernet link.

## How a switch learns

A switch keeps a **MAC address table** (also called a CAM table) that maps MAC addresses to ports. It
fills this table by watching traffic:

1. A frame arrives on port 3 with source MAC `A`. The switch records "A is on port 3".
2. The frame's destination is MAC `B`. If the table has an entry for `B`, the switch forwards the
   frame out of that one port only.
3. If there is no entry for `B`, the switch **floods** the frame out of every port in the same VLAN
   except the one it came in on.
4. Broadcast frames are always flooded within the VLAN.

Entries age out after a period of silence (often five minutes), so the table follows devices that move.

## Collision domains and broadcast domains

- Every switch port is its own **collision domain**. With full-duplex links, collisions do not happen
  at all on modern switched Ethernet.
- All ports in the same VLAN form one **broadcast domain**. A broadcast reaches every device in it.
- **Routers do not forward broadcasts.** Each router interface is the edge of a broadcast domain.

Large broadcast domains waste bandwidth and make faults spread further, which is one reason networks
are split into VLANs and IP subnets.

## VLANs in one paragraph

A **VLAN** (virtual LAN) splits one physical switch into several separate layer 2 networks. Ports in
VLAN 10 cannot reach ports in VLAN 20 at layer 2; traffic between them must go through a router or a
layer 3 switch. Links that carry several VLANs between switches are called **trunks**, and frames on
them carry an 802.1Q tag with the VLAN number. Each VLAN normally has its own IP subnet.

## Key points

- Frames are delivered on the local link by MAC address; IP addresses get them across networks.
- Switches learn source MACs, forward known destinations to one port, and flood unknown ones.
- A VLAN is a broadcast domain; routers separate broadcast domains.
- Standard Ethernet MTU is 1500 bytes.

## References

- RFC 1122, section 2 (link layer requirements). https://www.rfc-editor.org/rfc/rfc1122
- RFC 894, A Standard for the Transmission of IP Datagrams over Ethernet Networks. https://www.rfc-editor.org/rfc/rfc894
- IANA EtherType registry. https://www.iana.org/assignments/ieee-802-numbers/
