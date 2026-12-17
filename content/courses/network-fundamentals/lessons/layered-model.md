# The layered model

Every network conversation, from loading a web page to a phone checking for messages, is split into
layers. Each layer solves one problem and relies on the layer below it. Engineers use the layers to
reason about where a fault is, and which device or protocol is responsible for what.

## Why layers exist

Sending data between two computers involves very different problems:

- turning bits into electrical, light or radio signals,
- getting a frame to the next device on the same link,
- finding a path across many networks to a distant host,
- making sure data arrives complete and in order,
- and finally, the application's own conversation (HTTP, DNS, SSH).

If one program had to solve all of these at once, changing the cable type would mean rewriting the web
browser. Layering lets each part change independently. Ethernet can be replaced by Wi-Fi without
touching TCP, and a new application can run over TCP without knowing anything about cables.

## The TCP/IP model

The Internet is built on the TCP/IP model, described in RFC 1122 (Requirements for Internet Hosts).
It has four layers:

| Layer | Job | Examples |
| --- | --- | --- |
| Application | The program's own protocol | HTTP, DNS, SSH, SMTP |
| Transport | End-to-end delivery between programs, using ports | TCP, UDP |
| Internet | Addressing and routing between networks | IPv4, IPv6, ICMP |
| Link | Delivery to the next device on the same network | Ethernet, Wi-Fi, ARP |

## The OSI model

The OSI model has seven layers. It is older as a teaching model and is still the vocabulary most
engineers use ("that's a layer 2 problem"):

| OSI layer | Name | Roughly maps to TCP/IP |
| --- | --- | --- |
| 7 | Application | Application |
| 6 | Presentation | Application |
| 5 | Session | Application |
| 4 | Transport | Transport |
| 3 | Network | Internet |
| 2 | Data link | Link |
| 1 | Physical | Link (the signal itself) |

When someone says **layer 2** they mean switching and MAC addresses. **Layer 3** means IP addresses
and routers. **Layer 4** means TCP and UDP ports. **Layer 7** means the application, for example a
load balancer that reads HTTP headers.

## Encapsulation

As data goes down the layers on the sender, each layer wraps the data from the layer above with its
own header. This is called encapsulation:

1. The application produces data, for example an HTTP request.
2. TCP adds a header with source and destination ports. The result is a **segment**.
3. IP adds a header with source and destination IP addresses. The result is a **packet**.
4. Ethernet adds a header with source and destination MAC addresses, and a trailer with a checksum.
   The result is a **frame**.
5. The physical layer sends the frame as **bits**.

The receiver does the reverse (decapsulation). Each layer reads and removes its own header, then hands
the rest up.

A useful consequence: a switch only needs to read the Ethernet header, a router reads up to the IP
header, and a firewall that filters by port reads the TCP or UDP header too.

## Layers and troubleshooting

Working through the layers from the bottom is a reliable way to find faults:

1. **Physical**: is the link light on? Is the cable or Wi-Fi signal good?
2. **Link**: does the device have a MAC address entry on the switch? Is it in the right VLAN?
3. **Internet**: does it have the right IP address, mask and default gateway? Can it ping the gateway?
4. **Transport**: is the service listening on the expected port? Is a firewall blocking the port?
5. **Application**: does the application itself return an error?

If a host can ping its default gateway by IP address but cannot open a website by name, layers 1 to 3
work locally and the problem is more likely DNS, routing beyond the gateway, or the application.

## Key points

- The Internet uses the four-layer TCP/IP model; engineers still talk in OSI layer numbers.
- Each layer adds a header on the way down and removes it on the way up.
- Segment (layer 4), packet (layer 3), frame (layer 2), bits (layer 1).
- Troubleshoot from the bottom layer up.

## References

- RFC 1122, Requirements for Internet Hosts: Communication Layers. https://www.rfc-editor.org/rfc/rfc1122
- RFC 1180, A TCP/IP Tutorial. https://www.rfc-editor.org/rfc/rfc1180
