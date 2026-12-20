# Routing basics

```lesson
subtitle: How a router chooses where every packet goes next, why the most specific route always wins, and why "the request gets there but nothing comes back" is so often a missing route home.
diagram: routing-hops
simulator: route-lookup
simulator-label: Try the simulator
```

## Overview

Monday, 07:55. The science block opened this morning, using the plan you drew on Thursday. By 08:10
there's a ticket:

> **Ticket 4471, 08:10, from Kofi (science block technician):** "Nothing works in the science labs. No
> websites, no portal, no printing to the main building. The router is fine, I can ping the core from
> it."

Efua reads it twice, then grins. "Kofi's right, and that's the clue. The science router *can* reach the
core. But its students can't reach anything. So something is different about the students'
addresses." She grabs her laptop. "Come on. Today you meet the core router."

The main comms room is the biggest one on campus: three racks, and in the middle one, the router that
every building hangs off. Look at the drawing beside this lesson. The science block, the old annex, the
finance servers and the Internet provider all connect to it. Every packet that leaves a building passes
through this box, and for each one it makes a decision. That decision is what this lesson is about.

## What a router does

A router connects networks and forwards packets between them. Each router decides on its own, one hop
at a time, using its **routing table**. Nobody plans the whole path in advance. When a packet arrives,
a router (RFC 1812):

1. Checks the IP header checksum and drops damaged packets.
2. Lowers the **TTL** by one. If it reaches zero, the router drops the packet and sends an ICMP "time
   exceeded" message back to the source. You met TTL on Wednesday: it's what stops packets looping
   forever.
3. Looks up the destination address in its routing table to choose an outgoing interface and a next
   hop.
4. Uses ARP (or its ARP cache) to find the next hop's MAC address, builds a brand-new frame and sends
   it.

The source and destination IP addresses don't change along the way (unless NAT is involved). The MAC
addresses change at every hop, exactly as you predicted on Friday.

## Reading a routing table

Efua logs in to the core router and types `show ip route`. Here's what it shows (trimmed a little, as
engineers usually do in tickets):

```text
core# show ip route
Codes: C - connected, S - static, * - candidate default
Gateway of last resort is 203.0.113.1 to network 0.0.0.0

S*    0.0.0.0/0 [1/0] via 203.0.113.1
C     10.1.1.0/24 is directly connected, GigabitEthernet0/1
C     10.20.5.0/24 is directly connected, GigabitEthernet0/3
S     10.30.0.0/16 [1/0] via 10.1.1.254
C     10.30.10.192/31 is directly connected, GigabitEthernet0/2
C     203.0.113.0/30 is directly connected, GigabitEthernet0/0
```

Every line is one route: a destination prefix, and how to get there. Here's how to read them:

| Part | Example | Meaning |
| --- | --- | --- |
| Code | `C`, `S` | Where the route came from: connected, static (typed in), or a protocol such as `O` for OSPF |
| Prefix | `10.30.0.0/16` | Which destinations this route covers |
| `[1/0]` | administrative distance / metric | How much the router trusts the source, and how far it is. More on these below |
| `via` | `via 10.1.1.254` | The next hop: the router to hand the packet to |
| Interface | `GigabitEthernet0/1` | Which port it leaves from |

Your own computer has a routing table too, just a short one. On Linux, `ip route` shows something like
this:

```text
$ ip route
default via 192.168.1.1 dev wlan0 proto dhcp metric 600
192.168.1.0/24 dev wlan0 proto kernel scope link src 192.168.1.10
```

That's the whole of a typical laptop's knowledge: "my own subnet is right here, and everything else goes
to 192.168.1.1". On Windows, `route print` shows the same thing as a longer table.

## Longest prefix match

Now look at the core router's table again with a student's address in mind, say `10.30.8.50`. Which
routes contain it? Two of them: `10.30.0.0/16` and `0.0.0.0/0`. So which one does the router use?

The rule is simple and it's always the same: when several routes match, the router uses the **most
specific** one, the route with the **longest prefix**. It's called **longest prefix match** (RFC 4632,
section 5), and every IP router in the world follows it.

```steps
A packet arrives | The core router gets a packet for 10.30.8.50. It's a reply from the finance server to a student in the science block.
Find every match | It checks each route: does 10.30.8.50 fall inside this prefix? 10.30.0.0/16 matches. 0.0.0.0/0 matches, because it matches everything. Nothing else does.
Longest wins | /16 is longer than /0, so 10.30.0.0/16 wins. Its next hop is 10.1.1.254.
Off it goes, the wrong way | 10.1.1.254 is the old annex router. Years ago someone gave the annex a static route for the whole of 10.30.0.0/16, even though it only ever used a small part of it. The reply goes to the annex, which has no idea where 10.30.8.50 is, and it's gone.
Why the technician was fooled | His ping came from the science router's own address, 10.30.10.193. That matches 10.30.10.192/31, a connected route and the longest match of all, so his replies came straight back. Only the students' addresses fell into the old /16.
```

Try it yourself. Press each preset and see which routes match and which one wins. Then switch on the
missing route and press **Student laptop** again.

```sim
route-lookup
```

> **Predict, then check:** Efua adds `S 10.30.8.0/22 via 10.30.10.193`. The old `10.30.0.0/16` route is
> still there. Where does a packet for `10.30.8.50` go now, and where does one for `10.30.1.20` (a
> printer in the annex) go?
>
> **Answer:** `10.30.8.50` matches the /16, the new /22 and the default route. The **/22** is longest,
> so it goes to the science block. `10.30.1.20` isn't inside 10.30.8.0/22, so it still matches only
> the /16 and the default, and goes to the **annex**, exactly as it should. One more specific route
> fixed the science block without breaking the annex.

> **Watch out:** longest prefix match is decided **before anything else**. A route's source, its
> administrative distance and its metric only matter when two routes have **exactly the same prefix**.
> A /24 learned from the least trusted protocol in the building still beats a /16 that someone typed in
> by hand.

## Where routes come from

"So who put that /16 there?" you ask. Efua scrolls back through the change log. "Somebody, about six
years ago, by hand. That's the thing about routes: they come from three places, and only one of them
cleans up after itself."

- **Connected routes** appear by themselves for every interface that has an address and is up.
- **Static routes** are typed in by an engineer. They're simple and predictable, but they never notice
  when a link fails, unless they're combined with tracking. And as today shows, they're easy to forget
  about.
- **Dynamic routes** are learned from routing protocols such as OSPF (RFC 2328), IS-IS and BGP. Routers
  tell each other what they can reach, and recalculate when a link goes down.

On a Cisco router, this is how Efua adds the fix. On Linux the same route looks like the second line:

```text
ip route 10.30.8.0 255.255.252.0 10.30.10.193
sudo ip route add 10.30.8.0/22 via 10.30.10.193
```

> **Try it:** open the [Route across three routers](/labs/static-routes) lab. Two networks sit at the
> ends of a line of three routers. Write the static routes that let PC1 reach PC2, and remember that
> the replies need a route back too.

## Preference and metric

Before she types the fix, Efua checks one more thing. "If OSPF were already telling this router about
10.30.8.0/22, my static route would be a second opinion about the same prefix. Which one would win?"
That question has a precise answer.

When two sources offer **exactly the same prefix**, the router prefers the source it trusts more. Cisco
calls this **administrative distance** (lower is better). Other vendors call it route preference, with
their own numbers. Cisco's defaults:

| Source | Administrative distance |
| --- | --- |
| Connected | 0 |
| Static | 1 |
| External BGP | 20 |
| OSPF | 110 |
| IS-IS | 115 |
| RIP | 120 |
| Internal BGP | 200 |

Within one protocol, the route with the best **metric** wins: for OSPF that's the lowest total cost.
If two routes tie on everything, many routers use both and share the traffic between them, which is
called equal-cost multipath (ECMP).

> **Field note:** Efua's favourite trick is the **floating static route**: a backup static route given
> a deliberately worse administrative distance, say 250. While OSPF (110) is working, the static route
> stays hidden. The moment OSPF loses the route, the static one "floats" into the table and takes over.

> **Quick check:** a router has `10.5.0.0/16` from OSPF and `10.5.0.0/16` as a static route. Both are
> up. Which one is used, and what would change if the OSPF route were `10.5.0.0/24` instead?
>
> **Answer:** same prefix, so administrative distance decides: **static (1) beats OSPF (110)**. If the
> OSPF route were a /24, it would be a different, longer prefix, so for addresses inside 10.5.0.0/24 the
> **OSPF /24 wins** on longest prefix match, and the static /16 is used only for the rest.

## The default route

The route `0.0.0.0/0` matches every destination, because it has no network bits to compare at all. As
the least specific route possible, it's used only when nothing better matches. On the core router it
points at the Internet provider. That's why it's also called the **gateway of last resort**.

Hosts use exactly the same idea. Your laptop's **default gateway** is simply a default route pointing at
the local router, which is that `default via 192.168.1.1` line from earlier.

> **Try it:** open the [Cross a router with a default gateway](/labs/default-gateway) lab. Ping across
> the router before the PCs have a gateway and watch it fail, then set the gateway and follow the packet
> as the router forwards it.

## Check both directions

Efua types the fix at 08:41. By 08:42 Kofi's phone is buzzing with "it works" messages from the labs.
"Remember why it took us half an hour," she says, "and next time it'll take you five minutes."

Routing is decided separately in each direction, by each router, for each packet. A request can reach
a server perfectly while the reply has no route back. From the user's side, that looks like "the
request goes out but nothing comes back", which is exactly this morning's ticket.

So when you troubleshoot, always check the route **back to the source** on every router in the path,
not only the route forward. Efua's habit: for every hop, ask "does this router know how to get *there*,
and does it know how to get *home*?"

## Mini project

> **Mini project:** read your own routing table, then follow a packet out into the world.
>
> 1. Show your routing table: `ip route` (Linux), `netstat -rn` (macOS) or `route print -4` (Windows).
>    Find your default route and the route for your own subnet.
> 2. For each of these destinations, say which of your routes it matches and which one wins:
>    your gateway's address, another device on your subnet, and `198.51.100.7`.
> 3. Run `tracert 1.1.1.1` (Windows) or `traceroute 1.1.1.1` (Linux, macOS). Each line is one router
>    on the way. Count the hops, and note which ones have private addresses.
> 4. Write three sentences: which hop is your own router, roughly where your Internet provider starts,
>    and why each router only needed to know the **next** hop, not the whole path.

## Recap

A router lowers the TTL, looks up the destination, and re-frames the packet for the next hop; the IP
addresses stay the same and the MAC addresses change. **Longest prefix match** picks the most specific
route, every time. Administrative distance and metric only break ties between routes for exactly the
same prefix. Routes are connected, static or dynamic, and `0.0.0.0/0` is the default route, the
gateway of last resort. Always check both directions: a missing or wrong return route is one of the
most common faults in networking.

Tomorrow: the tool that traceroute is built on. Efua shows you ICMP, and how to find exactly where a
packet dies.

## References

- RFC 1812, Requirements for IP Version 4 Routers. https://www.rfc-editor.org/rfc/rfc1812
- RFC 4632, Classless Inter-domain Routing (CIDR), section 5 (longest match). https://www.rfc-editor.org/rfc/rfc4632
- RFC 2328, OSPF Version 2. https://www.rfc-editor.org/rfc/rfc2328
- RFC 792, Internet Control Message Protocol (time exceeded). https://www.rfc-editor.org/rfc/rfc792
- Cisco administrative distance defaults are vendor documentation, not an RFC; other vendors use their own route preference values.
