# TCP and UDP

IP moves packets between hosts. The transport layer moves data between **programs** on those hosts.
The two main transport protocols, TCP and UDP, make different trade-offs, and knowing which one an
application uses explains a lot about how it behaves and fails.

## Ports

A host runs many programs at once, so transport headers carry a **source port** and a **destination
port** (16 bits each, 0 to 65535). Servers listen on well-known ports; clients usually pick a
temporary (ephemeral) source port.

| Port | Protocol | Service |
| --- | --- | --- |
| 22 | TCP | SSH |
| 53 | UDP and TCP | DNS |
| 67, 68 | UDP | DHCP (server, client) |
| 80 | TCP | HTTP |
| 123 | UDP | NTP |
| 443 | TCP (and UDP for HTTP/3) | HTTPS |

A connection is identified by five values: protocol, source address, source port, destination address
and destination port. Firewalls and NAT devices track connections by this **5-tuple**.

## UDP

UDP (RFC 768) adds almost nothing to IP: ports, a length and a checksum. It has:

- no connection set-up,
- no acknowledgements or retransmission,
- no ordering,
- no congestion control.

That makes it fast and simple. It suits short request and reply exchanges (DNS), live media and games
where late data is useless, and protocols that build their own reliability on top, such as QUIC, which
carries HTTP/3.

## TCP

TCP (RFC 9293) gives applications a reliable, ordered byte stream:

- **Sequence numbers** number every byte, so the receiver can reorder data and detect gaps.
- **Acknowledgements** tell the sender what arrived; missing data is retransmitted.
- **Flow control** (the receive window) stops a fast sender overwhelming a slow receiver.
- **Congestion control** slows the sender when the network drops packets.

### The three-way handshake

Before data flows, TCP sets up a connection:

1. The client sends **SYN** with its initial sequence number.
2. The server replies **SYN-ACK**: its own initial sequence number, plus an acknowledgement of the
   client's.
3. The client sends **ACK**. The connection is established.

Connections are closed with **FIN** segments from each side, or aborted with **RST**.

### Reading failures

The handshake makes TCP faults easy to classify:

- **SYN sent, no reply at all**: a firewall is silently dropping the traffic, or there is no route.
  The client shows a timeout.
- **SYN answered with RST**: the host is reachable but nothing is listening on that port. The client
  shows "connection refused".
- **Handshake succeeds, then the application fails**: the network path works; look at the application
  or TLS.

## Choosing between them

| Need | Usually |
| --- | --- |
| Every byte must arrive, in order (web pages, file transfer, SSH) | TCP |
| Low delay matters more than completeness (voice, video calls, games) | UDP |
| Tiny request and reply (DNS lookups, NTP) | UDP |

## Key points

- Ports let many programs share one address; connections are tracked by the 5-tuple.
- UDP is connectionless and unreliable but light; TCP is reliable, ordered and congestion-aware.
- Handshake: SYN, SYN-ACK, ACK.
- Timeout suggests filtering; "connection refused" (RST) means nothing is listening.

## References

- RFC 768, User Datagram Protocol. https://www.rfc-editor.org/rfc/rfc768
- RFC 9293, Transmission Control Protocol (TCP). https://www.rfc-editor.org/rfc/rfc9293
- RFC 6335, Service Name and Transport Protocol Port Number Registry procedures. https://www.rfc-editor.org/rfc/rfc6335
- IANA port number registry. https://www.iana.org/assignments/service-names-port-numbers/
