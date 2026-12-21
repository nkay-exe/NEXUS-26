# Power over Ethernet and cable faults

```lesson
subtitle: How one cable carries data and power, how to read a port's error counters, and three faults every network engineer meets early on.
diagram: poe-closet
simulator: port-counters
simulator-label: Try the simulator
```

## Overview

Tuesday, 15:25. The library uplink has been up for a quarter of an hour, and its port light hasn't
flickered once. Efua opens the second box. Inside: eight Wi-Fi access points, six desk phones and one
camera for the library entrance, still in its foam.

"None of these has a power socket," you say, turning an access point over.

"They don't need one. The switch powers them through the network cable." She starts handing you
patch cords. "Plug them in, and then we watch the counters. A new floor always has at least one bad
cable, and you can find it from the comms room without lifting a ceiling tile, if you know where to
look."

By five o'clock you'll have fixed three things: a camera that only half wakes up, an access point that
keeps dropping its users, and a receipt printer that takes four minutes to print a list of overdue
books.

> **In this lesson:**
>
> - Power over Ethernet: how a switch decides whether to power a device, and how much, within its budget.
> - What a switch port's error counters mean: CRC errors, runts and collisions.
> - Auto-negotiation, and how setting one end by hand causes a duplex mismatch.
> - Finding a bad cable with a cable test, without leaving the comms room.

## Power over Ethernet

**Power over Ethernet** (PoE) sends DC power down the same twisted pairs that carry data. The device
giving power is the **PSE** (power sourcing equipment), usually the switch itself, or a **midspan
injector** sitting between an ordinary switch and the device. The device taking power is the **PD**
(powered device): an access point, a phone, a camera, a door controller, even a small lighting panel.

A PSE never just pushes 50 volts down a cable. If it did, it could damage a laptop's network port. It
goes through three steps first:

```steps
Detect | The switch puts a small, safe voltage on the pairs and measures the resistance. A PoE device shows a signature of about 25 kilohms. A laptop or a printer doesn't, so it gets data but no power.
Classify | The switch asks how much power the device needs. The device answers with its class, a number from 0 to 8.
Power up | The switch checks it has enough power left in its budget, then switches on the full voltage: 44 to 57 volts DC for the original PoE, 50 to 57 for the newer types. If the budget is short, it refuses and logs why.
```

If the device is unplugged, the current stops and the switch turns the power off within a fraction
of a second. That's why you can plug a standard PoE port into anything without fear.

> **Watch out:** that promise only holds for IEEE 802.3 PoE. Cheap **passive** injectors, sold with some
> outdoor radios and cameras, skip detection and push voltage down the cable all the time. Plug a laptop
> into one and you can damage its port. Label them clearly, and never use one on a shared patch panel.

### Types and classes

IEEE 802.3 has added more power three times. Each step is called a **type**, and each device declares
a **class** inside its type.

| Standard | Type | At the port | At the device | Pairs | Classes |
| --- | --- | --- | --- | --- | --- |
| 802.3af (2003) | Type 1, "PoE" | 15.4 W | 12.95 W | 2 | 0 to 3 |
| 802.3at (2009) | Type 2, "PoE+" | 30 W | 25.5 W | 2 | 0 to 4 |
| 802.3bt (2018) | Type 3 | 60 W | 51 W | 2 or 4 | 0 to 6 |
| 802.3bt (2018) | Type 4 | 90 W | 71.3 W | 4 | 0 to 8 |

Each type also powers the classes below it. Class 0 means "no detail given", so the switch treats it
as the full 15.4 W. A Type 3 switch can power classes 1 to 4 over two pairs or four, but classes 5 and
above always use all four.

Why does the device get less than the switch sends? Some power is lost as heat in up to 100 m of thin
copper. The standard assumes the worst cable at the full length, so a device on a short run gets the
same budget as one at the far end.

A few common classes:

| Class | The switch sets aside | Typical device |
| --- | --- | --- |
| 2 | 7 W | a desk phone (6.49 W at the device) |
| 3 | 15.4 W | a basic camera or older access point |
| 4 | 30 W | a Wi-Fi 6 access point (25.5 W) |
| 6 | 60 W | a camera with a heater and motor (51 W) |
| 8 | 90 W | a large display or a lighting panel (71.3 W) |

> **Watch out:** names like "PoE+" and "PoE++" are marketing, and some vendors (Cisco's UPOE, for
> example) had high-power PoE before 802.3bt existed. When you buy a switch or a device, check the IEEE
> type and class on the data sheet, not the sticker.

### The power budget

A switch has one power supply, and it can't give every port 90 W at once. Its **PoE budget** is the
total it can hand out. The library switch is a 24-port 802.3at switch: up to 30 W per port and 370 W
in total.

## Fault 1: the camera that won't fully wake

The access points start up first. Then the phones. Then Efua plugs in the entrance camera. Its light
comes on, so it has power, but a minute later its web page shows a warning:

```text
Power: PoE Class 4 (30 W) detected. Class 6 required.
Heater and pan-tilt motor disabled.
```

She runs `show power inline` on the switch:

```text
Module   Available     Used     Remaining
          (Watts)     (Watts)    (Watts)
------   ---------   --------   ---------
1           370.0      312.0        58.0

Interface Admin  Oper       Power   Device              Class  Max
                            (Watts)
--------- ------ ---------- ------- ------------------- -----  ----
Gi1/0/1   auto   on         30.0    access point        4      30.0
Gi1/0/9   auto   on         30.0    access point        4      30.0
Gi1/0/12  auto   on         7.0     desk phone          2      30.0
Gi1/0/17  auto   on         30.0    camera              4      30.0
```

(Trimmed to four ports. Eight access points, six phones and the camera are plugged in.)

The camera's data sheet says class 6, but the switch shows class 4. That's on purpose: an 802.3bt
device plugged into an older switch can only be offered what that switch can give, so it shows up as
class 4, takes 30 W, and runs in a reduced mode. A camera without its heater fogs up on the first cold
morning, and one without its motor can't turn to watch the door.

```figure
poe-handshake
```

> **Predict, then check:** the switch has 58 W left, and the camera wants 51 W. Why can't it have it?
>
> **Answer:** look at the **Max** column. This is an 802.3at switch, so no single port can give more
> than **30 W**, however much budget is left. A class 6 camera needs a 60 W, Type 3 port. The budget
> isn't the problem; the port is.

Efua fetches an 802.3bt **midspan injector** from the store room. First she turns PoE off on port 17,
so the switch and the injector can never both try to power the same cable:

```text
Switch(config)# interface gi1/0/17
Switch(config-if)# power inline never
```

Then she patches port 17 into the injector's *data in* socket, and the injector's *data and power*
socket into the camera's cable. The warning disappears, and the camera swings round to face the door. "Next year this switch gets replaced with a bt one," she
says, writing it on the change sheet. "Until then, the injector."

What happens when the **budget** really does run out? The switch refuses the next device outright, and
logs something like this:

```text
%ILPOWER-5-ILPOWER_POWER_DENY: Interface Gi1/0/18:
    inline power denied. Reason: insufficient power
```

(One log line, wrapped here to fit.)

> **Quick check:** with all eight access points (class 4) and all six phones (class 2) plugged in, how
> much of the 370 W budget does the switch set aside?
>
> **Answer:** **282 W.** Eight access points at 30 W is 240 W, and six phones at 7 W is 42 W. A switch
> usually reserves the class's full power at the port, not what the device draws at the moment.

> **Field note:** high-power PoE warms the cable, and a cable inside a tight bundle of a hundred others
> can't cool down. Warm copper has more resistance, so it loses more signal. That's one more reason
> new buildings use Cat6a, whose thicker conductors run cooler, for access points and cameras.

## Reading a port's counters

Every switch port counts what goes wrong. On a Cisco-style switch, `show interfaces` shows the
counters since they were last cleared. These are the ones that point at layer 1:

| Counter | What it means | Usual cause |
| --- | --- | --- |
| **CRC** | Frames whose check value didn't match: some bits changed on the way | a damaged or badly terminated cable, interference, a duplex mismatch |
| **input errors** | The total of all receive errors, CRC included | look at which counter underneath is rising |
| **runts** | Frames shorter than Ethernet's 64-byte minimum | collisions cutting frames short, usually a duplex mismatch |
| **giants** | Frames longer than the maximum | a jumbo-frame setting on one side only |
| **collisions** | Two ends talking at once | normal only on a half-duplex link |
| **late collision** | A collision after the first 64 bytes of a frame | a duplex mismatch, or a cable far too long |

Remember the **frame check sequence** from the Ethernet lesson: the last four bytes of every frame,
a CRC worked out over the rest. The receiver works it out again. If the two don't match, a bit changed
somewhere on the wire, and the frame is thrown away. Ethernet doesn't resend it. TCP does, later, which
is why a bad cable shows up as "slow" rather than "broken".

> **Watch out:** counters are totals since the last clear, or since the switch started months ago. A
> big number means nothing on its own. Run `clear counters gi1/0/9`, wait a minute, and look again. A
> counter that's **still rising** is the problem.

## Fault 2: the access point that keeps dropping

At 15:50 the library's assistant comes down from the reading room. "The Wi-Fi up there keeps cutting
out. Everyone else seems fine. It's worst when the caretakers are moving the shelves about, which
makes no sense at all."

Efua finds the reading room's access point on Gi1/0/9 and looks at the port:

```text
GigabitEthernet1/0/9 is up, line protocol is up (connected)
  Full-duplex, 1000Mb/s, media type is 10/100/1000BaseTX
     0 runts, 0 giants, 0 throttles
     4127 input errors, 4127 CRC, 0 frame, 0 overrun, 0 ignored
     0 output errors, 0 collisions, 0 interface resets
     0 babbles, 0 late collision, 0 deferred
```

She clears the counters. A minute later there are 380 more CRC errors. "Full duplex, a gigabit, no
collisions, and CRC errors climbing," she says. "Speed and duplex are fine. Something is damaging
bits in the cable." She runs the switch's built-in cable test, which sends a pulse down each pair and
times the echo, the way sonar does. Engineers call it **TDR** (time-domain reflectometry).

```text
Switch# test cable-diagnostics tdr interface gi1/0/9
Switch# show cable-diagnostics tdr interface gi1/0/9
Interface  Pair  Cable length  Distance to fault  Pair status
---------  ----  ------------  -----------------  -------------
Gi1/0/9    A     44 +/- 2 m    N/A                Normal
           B     44 +/- 2 m    41 +/- 2 m         Impedance Mis
           C     44 +/- 2 m    41 +/- 2 m         Impedance Mis
           D     44 +/- 2 m    N/A                Normal
```

The layout varies by switch model; this one abbreviates *impedance mismatch*. A pulse came back early
on two pairs, about 41 m out: the cable is squashed there.

```figure
tdr-echo
```

On the floor plan, 41 m from the closet is a floor box in the reading room, and over the floor box, the
caretakers have just moved a heavy returns shelf. One of its feet is standing on the cable. Every time
someone leans on the shelf, the pinch tightens, and the reading room drops off the Wi-Fi.

They move the shelf, replace the damaged patch lead, clear the counters, and watch. Zero.

> **Field note:** a damaged cable rarely kills a link outright. It lets most frames through and
> corrupts a few, and the users experience it as "the Wi-Fi keeps dropping" or "it's slow sometimes".
> CRC errors with **no collisions** almost always mean the physical path: the cable, a connector, a
> patch panel punch-down, or a dying port.

## Auto-negotiation and the duplex mismatch

"Speed and duplex were fine on that one," Efua says. "The next fault is the opposite: a perfect cable
and two ends that disagree about the rules." Before you meet it, you need two ideas.

**Duplex** is about taking turns. **Full duplex** means both ends send at the same time, on separate
pairs. **Half duplex** is the old way, from the days of hubs and shared cable: only one end may send
at a time, and if both do, that's a **collision**, and both stop, wait a random time and try again.
Every modern switch port runs full duplex.

**Auto-negotiation** is how two ends agree. When a cable is plugged in, each end sends short pulses
listing everything it can do (1000 full, 100 full, 100 half, 10 half and so on), and both pick the
best mode they share. It's part of IEEE 802.3, and it's on by default everywhere. The rules for the
awkward case matter:

```steps
Both on auto | Both ends advertise their abilities and choose the best common one, usually 1000 Mb/s, full duplex.
One end fixed | An end that's been set by hand to a fixed speed and duplex stops sending its list. The auto end hears no list.
Parallel detection | The auto end can still tell the other end's speed from the shape of its signal, for 10 and 100 Mb/s. So the speed matches. (Gigabit over copper can't work without negotiation at all, so a port forced to 1000 usually still negotiates.)
Duplex: assume half | But duplex can't be detected that way, so the standard tells the auto end to assume half duplex. The fixed end is still on full.
```

The result is a **duplex mismatch**: one end full, one end half, and the link light is green.

- The **full-duplex** end sends whenever it likes.
- The **half-duplex** end sees the other end talking while it's sending, calls it a collision, and
  backs off. Often the collision comes after the first 64 bytes, so the counter is **late
  collision**.
- The full-duplex end receives frames that were abandoned halfway, so its **CRC** and **runt**
  counters climb.

```figure
duplex-mismatch
```

The worst part: pings work perfectly. A ping is tiny and only goes one way at a time. Only a large
transfer, where data flows one way and acknowledgements flow back at the same moment, collides
constantly and slows to a crawl.

## Fault 3: the slowest printer in the building

At 16:15 the issue desk calls. Their receipt printer, which prints lists of overdue books, takes four
minutes to print one page. Its test page, printed from its own buttons, comes out instantly.

Efua looks at the printer's port:

```text
GigabitEthernet1/0/20 is up, line protocol is up (connected)
  Half-duplex, 100Mb/s, media type is 10/100/1000BaseTX
     0 runts, 0 giants, 0 throttles
     3 input errors, 3 CRC, 0 frame, 0 overrun, 0 ignored
     0 output errors, 1872 collisions, 0 interface resets
     0 babbles, 641 late collision, 0 deferred
```

> **Predict, then check:** the switch port is on auto. What has someone done to the printer, years
> ago?
>
> **Answer:** set it by hand to **100 Mb/s, full duplex**. The switch, on auto, heard no negotiation,
> detected 100 Mb/s, and fell back to **half** duplex, as the standard says it must. The switch shows
> the half-duplex symptoms (collisions and late collisions). If you could see the printer's counters,
> they'd show CRC errors and runts.

Efua prints the printer's settings page. Its network settings say *Speed/duplex: 100 Full (manual)*.
She sets it to auto from the printer's web page. The port comes back as `a-full a-100` (auto, full,
100 Mb/s; the printer's network card can't go faster), and the overdue list prints in two seconds.

> **Watch out:** the rule for duplex is simple: **auto at both ends, or the same fixed setting at both
> ends, never a mix.** If a device really can't negotiate, set the switch port to exactly the same
> speed and duplex, and write it down, because the next person to "fix" one end creates a mismatch.

On a Cisco-style switch, returning a port to auto looks like this:

```text
Switch# configure terminal
Switch(config)# interface gi1/0/20
Switch(config-if)# speed auto
Switch(config-if)# duplex auto
Switch(config-if)# end
Switch# show interfaces gi1/0/20 status
Port      Name               Status       Vlan  Duplex  Speed
Gi1/0/20  Issue desk printer connected    20    a-full  a-100
```

(The Type column is trimmed off the right.)

The `a-` means the value was **auto-negotiated**. Without the `a-`, someone set it by hand.

## Speed mismatch and the four pairs

Two last cable facts, both of which show up as speed, not errors:

- **Speed mismatch.** If both ends are fixed, and set to different speeds, the link simply never comes
  up. The port shows `notconnect`. Unlike a duplex mismatch, it's at least obvious.
- **Gigabit needs all four pairs.** 10BASE-T and 100BASE-TX use only two pairs (orange and green, pins
  1, 2, 3 and 6). 1000BASE-T uses all four. If the blue or brown pair is broken, many switches
  quietly settle at 100 Mb/s (some vendors call it a **downshift**). Nothing logs an error. The only
  clue is `a-100` on a port that should say `a-1000`.

Now try it yourself. Set each end, choose the cable, and read the switch's counters the way Efua did.

```sim
port-counters
```

> **Try it:** press each preset and match the counters to the cause. On each one, press **Clear
> counters, wait a minute** and see which counters keep rising. Then choose the access point, set both
> ends to auto and the cable to "Brown pair broken". What speed do you get, and which counter warns
> you? (None of them.) Finally, set the switch to auto and the printer to fixed 10 Mb/s **half** duplex.
> Why does this one work, slowly, without a mismatch?

## A troubleshooting order for a slow or flaky port

Efua's checklist, in order, because each step is quicker than the next:

```steps
Status | `show interfaces status`. Is it connected? Is the speed what you expect (`a-1000`, not `a-100`)? Is the duplex `a-full`?
Counters | `clear counters`, wait a minute, `show interfaces`. Which counter is still rising?
Read the pattern | CRC with no collisions: the cable or a connector. Late collisions on this end, or CRC and runts with the other end fixed: duplex mismatch. Speed lower than expected: a broken pair or an old device.
Test the cable | Run the switch's TDR test. A fault at a distance tells you where to walk to.
Swap and retest | Try a known-good patch lead, then another port. If the problem moves with the device, it's the device.
```

## Mini project

> **Mini project:** be the network's doctor.
>
> 1. Find your computer's link speed and duplex. On Windows: `Get-NetAdapter | Format-Table Name,
>    LinkSpeed, FullDuplex`. On Linux: `ethtool eth0` and look for *Speed*, *Duplex* and
>    *Auto-negotiation*. On a Mac: System Settings, Network, your wired connection, Details, Hardware.
> 2. Look at your error counters. On Linux: `ip -s link show eth0` (look for *errors*) or
>    `ethtool -S eth0`. On Windows: `Get-NetAdapterStatistics`. Are any errors there?
> 3. If you have a PoE device at home or school (a camera, an access point, a VoIP phone), find its
>    class on the label or data sheet. How many of them could a switch with a 120 W budget power?
> 4. Write Efua a three-line ticket note for the printer: what you saw, what caused it, what you changed.

## Recap

**Power over Ethernet** lets a switch (the PSE) power devices (PDs) through the data cable. The switch
first **detects** a 25 kΩ signature, then **classifies** the device, then checks its **power budget**
before switching on about 50 V. 802.3af gives 15.4 W at the port, 802.3at gives 30 W, and 802.3bt
gives 60 W (Type 3) or 90 W (Type 4) over all four pairs. A device can be refused because the switch's
budget is used up, and a newer device on an older port gets only what that port can give, and may run
in a reduced mode.

A port's counters tell you what layer 1 is doing. Clear them, wait, and see what rises. **CRC errors
with no collisions** point at the cable or a connector, and a **TDR** test tells you how far away the
fault is. **Late collisions** on one end, with CRC errors and runts on the other, mean a **duplex
mismatch**, almost always caused by fixing one end and leaving the other on auto, which then assumes
half duplex. Fixed speeds that differ give no link at all. A link that comes up at 100 Mb/s instead of
1000 often has a broken pair, because gigabit needs all four.

Next: everything you've plugged in today ends up in a cupboard in the library basement. Before you go
home, Efua shows you what makes a good wiring closet: the racks, the patch panels, the power that keeps
running when the building's doesn't, and why the room is so warm.

## References

- IEEE 802.3-2022, IEEE Standard for Ethernet: clause 28 (auto-negotiation and parallel detection),
  clause 33 (Power over Ethernet, Types 1 and 2) and clause 145 (Power over Ethernet over four pairs,
  Types 3 and 4). https://standards.ieee.org/ieee/802.3/10422/
- RFC 3621, Power Ethernet MIB (the PSE and PD power, class and status a switch reports).
  https://www.rfc-editor.org/rfc/rfc3621
- RFC 3635, Definitions of Managed Objects for the Ethernet-like Interface Types (FCS errors, late
  collisions and the other Ethernet error counters). https://www.rfc-editor.org/rfc/rfc3635
- RFC 4836, Definitions of Managed Objects for IEEE 802.3 Medium Attachment Units (auto-negotiation
  state and port types). https://www.rfc-editor.org/rfc/rfc4836
- Ethernet Alliance, Overview of 802.3bt Power over Ethernet standard (types, classes, and why a class 5
  or higher device looks like class 4 to an 802.3at switch).
  https://ethernetalliance.org/wp-content/uploads/2019/12/WP_EA_Overview8023bt_V2p1_FINAL.pdf
- Cisco, Troubleshooting Ethernet Collisions (what a late collision is, and why collision detection is
  off on full-duplex links).
  https://www.cisco.com/c/en/us/support/docs/interfaces-modules/port-adapters/12768-eth-collisions.html
