# TCP and UDP

```lesson
subtitle: How one server talks to hundreds of programs at once, how TCP gets every byte there in order, and why "connection refused" and "timed out" point at completely different culprits.
diagram: tcp-handshake
simulator: tcp-handshake
simulator-label: Try the simulator
```

## Overview

Wednesday, 09:10, your eighth day on the team and the last day of your training with Efua. On Monday the college launched a new room booking
app on `10.20.5.90`, and this morning everyone is trying to book a lab for exam revision. Three reports
arrive within ten minutes:

> **Ticket 4519, from the library desk:** "The booking page says *connection refused* the moment I
> click the shortcut. Every PC in here does it."

> **Ticket 4521, from Kofi in the science block:** "The booking page just spins. After about two
> minutes Chrome says the site *took too long to respond*."

And a message from the staff office: "Booking works for us, it's great."

"Same server, same morning, three different answers," Efua says, pulling up a chair. "That's a gift.
Each answer is a different protocol message, and each message tells us where to look. By ten o'clock
you'll have fixed two of these without touching the server."

So far this week you've moved packets between **hosts**: Ethernet across a link, IP across the
network. Today is about the last step, getting data between **programs** on those hosts. That's the job
of the **transport layer**, and its two big protocols, **TCP** and **UDP**, make very different promises.

> **In this lesson:**
>
> - Ports, sockets and the 5-tuple, and how to see them with `ss` and `netstat`.
> - UDP: what it does (very little) and why that's useful.
> - TCP: the handshake, sequence numbers, retransmission, flow control and congestion control.
> - Reading failures: "refused", "timed out" and "reset" each mean something different.
> - Choosing between TCP and UDP, and where QUIC fits.

## Ports: which program?

The booking server has one IP address, but it runs many programs: the booking app, a remote login
service, a time client, a database. When a packet arrives, the operating system needs to know which
program it's for. That's what a **port** is: a 16-bit number (0 to 65,535) in the transport header.
Every TCP segment and UDP datagram carries a **source port** and a **destination port**.

Think of the IP address as a block of flats and the port as the flat number. The postman (IP) gets the
letter to the building; the port gets it to the right door.

Servers wait on fixed, well-known ports so that clients know where to knock:

| Port | Transport | Service |
| --- | --- | --- |
| 22 | TCP | SSH, remote login |
| 25 | TCP | SMTP, mail between servers |
| 53 | UDP, and TCP | DNS |
| 67, 68 | UDP | DHCP (server, client) |
| 80 | TCP | HTTP |
| 123 | UDP | NTP, time |
| 161 | UDP | SNMP, device monitoring |
| 443 | TCP, and UDP for HTTP/3 | HTTPS |
| 3389 | TCP | Remote Desktop |

IANA splits the range into three parts (RFC 6335): **system ports** 0 to 1023, **user (registered)
ports** 1024 to 49151, and **dynamic ports** 49152 to 65535.

A client doesn't need a famous port. When the staff PC opens the booking page, its operating system
picks a temporary **ephemeral port** for its end, say `50322`. Windows picks from IANA's dynamic range,
49152 to 65535. Linux, by default, uses 32768 to 60999.

### Sockets and the 5-tuple

One end of a conversation, an address plus a port such as `10.20.5.90:443`, is called a **socket**. A
whole connection is identified by five values, the **5-tuple**:

```text
protocol   source address : port      destination address : port
TCP        10.1.20.15     : 50322  →  10.20.5.90          : 443
```

That's how one server on one port talks to hundreds of PCs at once without mixing them up: every
connection differs in at least one of the five values. Firewalls and NAT routers track connections by
the 5-tuple too, which is why you'll meet it again in every security course.

Efua logs in to the booking server and shows you what it's doing right now:

```text
booking:~$ ss -tan
State      Recv-Q  Send-Q   Local Address:Port    Peer Address:Port
LISTEN     0       511            0.0.0.0:443          0.0.0.0:*
LISTEN     0       128            0.0.0.0:22           0.0.0.0:*
ESTAB      0       0           10.20.5.90:443       10.1.20.15:50322
ESTAB      0       0           10.20.5.90:443       10.1.20.31:49871
TIME-WAIT  0       0           10.20.5.90:443       10.1.20.15:50318
```

`-t` means TCP, `-a` all sockets, `-n` numbers instead of names. `LISTEN` lines are programs waiting
for new connections; `ESTAB` lines are live conversations. On Windows, `netstat -an` shows the same.

"Look what's **not** there," Efua says. "Nothing is listening on 8443." She opens a library PC's
shortcut: `https://10.20.5.90:8443`. "That's the address of the test copy we used last month. It was
switched off on Friday."

> **Predict, then check:** the library PCs connect to a port where nothing is listening. Will the
> browser wait a long time, or fail straight away?
>
> **Answer:** **straight away.** The server's own TCP software answers a connection request for a closed
> port with a **reset** (RST) at once, and the browser shows "connection refused". You'll see the exact
> exchange in the handshake section below.

## UDP: just send it

UDP, the User Datagram Protocol (RFC 768), is the simplest possible transport. Its header is just
**8 bytes**:

| Field | Size | Purpose |
| --- | --- | --- |
| Source port | 16 bits | Where replies should go |
| Destination port | 16 bits | Which program should receive it |
| Length | 16 bits | Header plus data, in bytes |
| Checksum | 16 bits | Detects damaged data |

That's all. UDP has no connection set-up, no acknowledgements, no retransmission, no ordering and no
congestion control. Each datagram is on its own: it arrives once, or not at all, or (rarely) twice, and
not necessarily in order.

Why would anyone want that? Because sometimes "reliable" is the wrong promise:

- **DNS** asks one small question and gets one small answer. Setting up a connection first would
  double the time. If the answer is lost, the client simply asks again.
- **Voice and video calls**, such as the camera feeds you gave their own subnet on Thursday, care about
  *now*. A piece of audio that arrives half a second late is useless; it's better to skip it and keep
  going.
- **DHCP** has to work before the client even has an IP address, so it can't use a connection.
- **QUIC**, which carries HTTP/3, runs over UDP and builds its own reliability and encryption on top
  (RFC 9000). More on that at the end.

> **Field note:** UDP has no handshake, so there is no "connection refused" for it. If a UDP datagram
> reaches a port where nothing is listening, the host usually replies with the ICMP message you met
> yesterday: **destination unreachable, code 3, port unreachable**. If a firewall drops the datagram,
> or the program receives it and just doesn't answer, you get silence. That's why testing a UDP
> service is harder than testing a TCP one.

> **Try it:** open the [Reach servers by name with DNS](/labs/dns-lookup) lab. Point PC1 at a DNS
> server, ping a server by its name instead of its address, then add a name of your own.

## TCP: the reliable byte stream

TCP, the Transmission Control Protocol (RFC 9293), makes the big promise: every byte you send arrives,
**once**, **in order**, or you get told that the connection failed. IP underneath makes none of these
promises, so TCP has to build them itself. Its header is at least **20 bytes**, up to 60 with options:

| Field | What it's for |
| --- | --- |
| Source port, destination port | Which programs, as with UDP |
| Sequence number | The number of the first data byte in this segment |
| Acknowledgement number | The next byte the sender of this segment expects to receive |
| Data offset | Header length, because options can make it longer |
| Flags | Control bits: **SYN**, **ACK**, **FIN**, **RST**, PSH, URG, ECE, CWR |
| Window | How many more bytes the receiver can accept right now |
| Checksum | Detects damaged segments |
| Options | Extras such as MSS (yesterday's maximum segment size), window scale and SACK |

The four flags you'll read every day: **SYN** starts a connection, **ACK** says the acknowledgement
number is valid, **FIN** says "I've finished sending", and **RST** says "abort, this connection doesn't
exist or is broken".

### The three-way handshake

Before any data flows, the two ends agree to talk and agree on their starting sequence numbers. Here
it is between the staff PC and the booking server, the conversation that worked this morning:

```steps
SYN | The PC sends a segment with the SYN flag set and its starting sequence number, say seq=1000. Its state is now SYN-SENT.
SYN-ACK | The server is listening on port 443, so it agrees. It sends SYN and ACK together: its own starting number, seq=5000, and ack=1001, meaning "I got your SYN; the next byte I expect from you is 1001". A SYN uses up one sequence number.
ACK | The PC replies ack=5001. Both sides are now ESTABLISHED, and data can flow both ways.
```

The numbers 1000 and 5000 are made up to keep the arithmetic easy. Real operating systems choose
random-looking starting numbers, because predictable ones let attackers inject fake segments into
other people's connections. Tools like Wireshark show "relative" sequence numbers starting from 0 to
make captures easier to read.

The library and the science block didn't get this far. Here's what their first segments ran into:

| What the client sees | What happened on the wire | What it usually means |
| --- | --- | --- |
| **Connection refused**, instantly | SYN answered by **RST** | The host is up, but nothing listens on that port: wrong port, or the program isn't running |
| **Timed out**, after a long wait | SYN sent, sent again, never answered | A firewall silently drops it, there's no route, or the host is down |
| **Connection reset**, in the middle | An RST arrives during the conversation | A program crashed or closed abruptly, or a firewall or load balancer killed the connection |
| Connects, then the page fails | Handshake fine, error later | The network works; look at TLS, the application or DNS |

Kofi's PCs in the science block, which run Ubuntu Linux, send their SYN, nothing comes back, and they
try again after 1 second, then 2 more, then 4, doubling each time (RFC 6298 sets the starting timeout to
1 second). Linux gives up after six retries, a little over two minutes in total. That matches Kofi's
"about two minutes" exactly. Windows gives up much sooner, after about 21 seconds, so the same fault
looks quicker on a Windows laptop, but it's still a timeout, not a refusal.

> **Predict, then check:** the science block's PCs moved into `10.30.8.0/22` last week. The booking app
> launched on Monday. What do you suspect, and where would you look?
>
> **Answer:** a **firewall rule**. A timeout with no reply at all means something is silently dropping
> the SYN. The booking server sits behind the datacentre firewall, and its rules were written before
> the launch. Efua finds rules allowing the staff and library subnets to `10.20.5.90` port 443, and
> nothing for `10.30.8.0/22`.

Now watch all three conversations happen, one segment at a time.

```sim
tcp-handshake
```

> **Try it:** pick **Library** and step through it: one SYN, one RST, done. Then pick **Science block**
> and press **Show the whole conversation**. Count the SYNs, and look at the time column. Finally, go
> back to **Staff office**, switch on **Lose upload part 2**, and watch how the server tells the PC
> exactly which byte it's missing. When you've read the next paragraph, go back to the library and the
> science block, apply **Efua's fix**, and run them again.

At 09:52 Efua adds the missing firewall rule, allowing `10.30.8.0/22` to `10.20.5.90` on TCP port 443,
and Kofi confirms the page loads. The library desk gets a new shortcut, `https://10.20.5.90`, pushed to
every PC. Tickets 4519 and 4521 are closed by 10:05. "Two fixes," Efua says, "and neither of them
touched the server. The error message told us which side of the firewall to look on."

## Sequence numbers and retransmission

Once the connection is up, TCP numbers **every byte**, not every segment. When the staff PC uploads a
5,000-byte booking form in 1,000-byte segments, they carry seq=1001, 2001, 3001, 4001 and 5001. (A real
Ethernet MSS is usually 1,460 bytes; 1,000 keeps the sums simple.)

The receiver answers with **cumulative acknowledgements**. `ack=3001` means "I have every byte up to
3000; send 3001 next." Receivers usually acknowledge every second full segment rather than every one,
to save traffic.

What happens when a segment is lost? There are two ways TCP notices:

```steps
Duplicate ACKs | Part 2 (seq=2001) is lost, but parts 3, 4 and 5 arrive. The server keeps them, but it can't acknowledge past the gap, so each time it answers ack=2001 again. These repeats are duplicate ACKs.
Fast retransmit | After three duplicate ACKs the PC concludes part 2 is lost and resends it straight away, without waiting for a timer (RFC 5681).
The gap is filled | The server now has everything, including the parts it was holding, so it jumps straight to ack=6001. Only one segment was sent twice.
Timeout | If there's nothing after the loss to trigger duplicate ACKs, the retransmission timer (RTO) eventually fires and the PC resends. The timer is based on measured round-trip times and doubles after each failure (RFC 6298).
```

Modern TCP also uses **selective acknowledgement** (SACK), a header option that lets the receiver say
exactly which blocks arrived after a gap, so the sender resends only what's really missing.

> **Quick check:** a server has received bytes 1 to 4000 and 6001 to 9000 from a client. What
> acknowledgement number does it send?
>
> **Answer:** **ack=4001**. Acknowledgements are cumulative: the server can only acknowledge up to the
> first gap. Bytes 6001 to 9000 are kept, but they can't be acknowledged until 4001 to 6000 arrive (SACK
> can report them separately).

## Flow control and congestion control

TCP has two speed limits, and people often mix them up.

**Flow control protects the receiver.** Every segment carries a **window**: how many more bytes the
receiver has room for. If a slow phone is downloading from a fast server, the phone's window shrinks
and the server must wait. The window field is 16 bits, so on its own it allows 65,535 bytes; the
**window scale** option (RFC 7323) multiplies it, so fast links can keep megabytes in flight.

**Congestion control protects the network.** The sender keeps its own private limit, the congestion
window, and doesn't put more than that on the wire. It starts small and grows quickly (slow start),
then grows gently. When it sees loss, which usually means a queue somewhere overflowed, it cuts its
rate, often by half (RFC 5681). That's why one big download doesn't flatten the whole campus: every TCP
sender backs off when the network gets busy.

The amount actually in flight is the smaller of the two windows.

> **Watch out:** because TCP slows down after loss, a link that drops just 1% of packets can make
> downloads painfully slow while ping looks almost fine. If users say "it's slow" rather than "it's
> broken", check for packet loss, not just reachability.

## Closing a connection

A TCP connection carries two separate byte streams, one each way, and each side closes its own:

```steps
FIN | The side that has finished sends FIN. Like SYN, a FIN uses up one sequence number.
ACK and FIN | The other side acknowledges it. When it has finished too, it sends its own FIN, often in the same segment.
Last ACK | The first side acknowledges that FIN, and the connection is gone from the server.
TIME-WAIT | The side that closed first waits a while (60 seconds on Linux) in TIME-WAIT, in case its last ACK was lost and the FIN comes again. That's the TIME-WAIT line in Efua's `ss` output.
```

An **RST** is different: it ends the connection immediately, with no goodbye, and any data still in
flight is thrown away. Seeing RSTs mid-conversation usually means something crashed, or a firewall
decided the connection had been idle too long.

## Choosing TCP or UDP

| What the application needs | Usually | Example |
| --- | --- | --- |
| Every byte, in order (pages, files, logins) | TCP | HTTPS, SSH, mail, file uploads |
| Low delay beats completeness | UDP | Voice and video calls, online games, camera streams |
| One small question and answer | UDP | DNS lookups, NTP |
| Works before the host has an address | UDP | DHCP |
| Reliable, but faster to start and better on lossy mobile links | QUIC over UDP | HTTP/3 |

DNS is the interesting one: it uses UDP for normal lookups, but switches to **TCP port 53** when an
answer is too big or for zone transfers between servers, and every DNS server must support both
(RFC 7766). So a firewall that allows only UDP 53 will cause strange, intermittent DNS failures.

**QUIC** (RFC 9000) is the modern twist. It runs over UDP port 443 but provides its own reliable,
encrypted streams, combining the transport and TLS handshakes so a connection starts in fewer round
trips. Because it runs over UDP, a lost packet holds up only the one stream it belongs to, not all of
them. HTTP/3 runs over QUIC, and most big websites already use it. If a firewall blocks UDP 443,
browsers quietly fall back to HTTPS over TCP.

## Mini project

> **Mini project:** catch your own handshakes and read them.
>
> 1. Open a terminal and list your live TCP connections: `netstat -an` (Windows), `ss -tan` (Linux)
>    or `netstat -an -p tcp` (macOS). Find one `LISTEN` line and three `ESTABLISHED` ones.
>    For each, write the 5-tuple.
> 2. Test one open and one closed port: `Test-NetConnection example.com -Port 443` and `-Port 81`
>    (Windows), or `nc -vz example.com 443` and `nc -vz -w 5 example.com 81` (Linux, macOS). Time each
>    one. Is the closed port refused quickly, or does it time out? What does that tell you about the
>    path?
> 3. If you can install Wireshark, capture while you open a website, then filter with
>    `tcp.flags.syn == 1`. Find one complete three-way handshake and check that each ack is the other
>    side's seq plus one.
> 4. Filter with `udp.port == 53` and find one DNS question and its answer. How many packets did the
>    whole lookup take?
> 5. Write three sentences for Efua: which of your connections used TCP and which used UDP, what your
>    closed-port test showed, and one thing the handshake proved.

## Recap

Ports let many programs share one address. Servers listen on well-known ports; clients use temporary
ephemeral ports, and every connection is identified by its 5-tuple. `ss -tan` and `netstat -an` show
what's listening and what's connected.

UDP adds just ports, a length and a checksum to IP: fast and simple, ideal for DNS, live media and
DHCP, and the base for QUIC. TCP gives a reliable, ordered byte stream: a three-way handshake (SYN,
SYN-ACK, ACK), sequence numbers for every byte, cumulative ACKs, retransmission after duplicate ACKs or
a timeout, flow control to protect the receiver, and congestion control to protect the network.

The handshake makes failures easy to read. **Refused** (an RST) means the host is up but nothing
listens on that port. **Timed out** (no reply to repeated SYNs) means something is silently dropping
traffic. That's how you fixed the library and the science block this morning without touching the
server.

That's the end of your training with Efua, and the end of Network Fundamentals. You can now follow a single
click from a cable, through Ethernet, IP, subnets, ARP, routers and ICMP, all the way to the program
that answers it.

## References

- RFC 768, User Datagram Protocol. https://www.rfc-editor.org/rfc/rfc768
- RFC 9293, Transmission Control Protocol (TCP). https://www.rfc-editor.org/rfc/rfc9293
- RFC 6335, IANA procedures for port numbers. https://www.rfc-editor.org/rfc/rfc6335
- IANA Service Name and Transport Protocol Port Number Registry. https://www.iana.org/assignments/service-names-port-numbers/
- RFC 6298, Computing TCP's Retransmission Timer. https://www.rfc-editor.org/rfc/rfc6298
- RFC 5681, TCP Congestion Control. https://www.rfc-editor.org/rfc/rfc5681
- RFC 2018, TCP Selective Acknowledgment Options. https://www.rfc-editor.org/rfc/rfc2018
- RFC 7323, TCP Extensions for High Performance (window scale). https://www.rfc-editor.org/rfc/rfc7323
- RFC 7766, DNS Transport over TCP. https://www.rfc-editor.org/rfc/rfc7766
- RFC 9000, QUIC: A UDP-Based Multiplexed and Secure Transport. https://www.rfc-editor.org/rfc/rfc9000
- RFC 9114, HTTP/3. https://www.rfc-editor.org/rfc/rfc9114
