# ICMP, ping and traceroute

The **Internet Control Message Protocol** (ICMP, RFC 792) carries error reports and diagnostic
messages for IP. It is what makes `ping` and `traceroute` work, and reading its messages is one of the
quickest ways to locate a network fault.

## What ICMP is for

ICMP messages travel inside IP packets (IP protocol number 1). Routers and hosts send them to report
problems with packets they could not deliver. Common message types:

| Type | Name | Meaning |
| --- | --- | --- |
| 8 | Echo request | "Are you there?" (sent by ping) |
| 0 | Echo reply | "Yes." |
| 3 | Destination unreachable | The packet could not be delivered. The code says why: network, host, port or protocol unreachable, or fragmentation needed |
| 11 | Time exceeded | The TTL reached zero in transit |

ICMP errors are never sent about other ICMP error messages, which prevents storms of errors about
errors.

## Ping

`ping` sends echo requests and measures the time until each echo reply arrives (the round-trip time).
It tells you:

- whether the destination is reachable at layer 3,
- the round-trip latency and how much it varies,
- whether packets are being lost.

A failed ping does **not** prove a host is down. Many firewalls and cloud networks block ICMP echo.
Always combine ping with other tests, such as connecting to the actual service port.

## Traceroute

`traceroute` (Linux, macOS) and `tracert` (Windows) show the routers along the path:

1. The tool sends a probe with TTL 1. The first router decrements it to 0, drops it and returns
   **time exceeded**. That reveals the first hop.
2. It then sends a probe with TTL 2, which reveals the second hop, and so on.
3. It stops when the destination answers (echo reply, or port unreachable for UDP probes).

Windows `tracert` sends ICMP echo requests; traditional Unix `traceroute` sends UDP probes to high
ports by default. That difference matters when a firewall allows one kind but not the other.

A line of `* * *` means no reply arrived for that hop. That often just means the router does not send
time-exceeded messages, while later hops still answer. Only when every later hop is silent does it
suggest the path is broken there.

## Path MTU discovery

If a packet is too large for a link and has the **don't fragment** bit set, the router drops it and
returns destination unreachable, code 4 (**fragmentation needed**), including the link's MTU. The
sender then uses smaller packets. This is path MTU discovery (RFC 1191). If a firewall blocks these
ICMP messages, large transfers can hang while small requests work, a fault known as a **PMTUD black
hole**. This is a strong reason not to block all ICMP.

## A troubleshooting routine

When a host cannot reach a service:

1. Check the host's own address, mask and gateway (`ip addr`, `ip route`, or `ipconfig`).
2. Ping the default gateway. Failure points to the local link, VLAN or addressing.
3. Ping a known address beyond the gateway, for example another site's router.
4. Traceroute to the destination to see where the path stops.
5. Test the service port directly, for example `nc -vz host 443` or `Test-NetConnection host -Port 443`.
6. Test name resolution separately (`nslookup` or `dig`), because "the network is down" is often DNS.

## Key points

- ICMP reports delivery problems and powers ping and traceroute.
- Ping proves reachability and measures latency, but a blocked ping proves nothing.
- Traceroute uses increasing TTLs and time-exceeded replies to reveal each hop.
- Blocking all ICMP breaks path MTU discovery.

## References

- RFC 792, Internet Control Message Protocol. https://www.rfc-editor.org/rfc/rfc792
- RFC 1191, Path MTU Discovery. https://www.rfc-editor.org/rfc/rfc1191
- RFC 1812, section 4.3 (ICMP requirements for routers). https://www.rfc-editor.org/rfc/rfc1812
