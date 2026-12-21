# The wiring closet

```lesson
subtitle: Where every cable in a building ends up, and how racks, power and airflow keep the network running when the lights go out.
diagram: wiring-closet
simulator: closet
simulator-label: Try the simulator
```

## Overview

Tuesday, 16:40. Every device in the library now has power and a clean link. Efua picks up her torch.
"One more stop before we go home. Everything you plugged in today ends somewhere. Let's go and look
at where."

The library's wiring closet is in the basement, behind a door marked *Comms L-B1*. The handle is warm.
Inside, a single open rack roars like a hairdryer, and a small screen on the box at the bottom of the
rack reads:

```text
UPS  ON MAINS   Load 80%   Runtime 4 min
```

"Two problems before I've even switched the light on," Efua says. "This room is too hot, and if the
power goes, the library's network has four minutes to live. The library opens to the public tomorrow.
Let's fix it."

> **In this lesson:**
>
> - How a building's cabling is organised: MDF, IDFs, backbone and horizontal cabling.
> - Patch panels, punch-downs, fibre panels and labels.
> - Racks: rack units, cabinet types and what goes where.
> - Power: UPS types, VA and watts, runtime, PDUs and grounding.
> - Cooling: airflow, hot and cold aisles, blanking panels, and how hot is too hot.
> - Keeping a closet safe, locked and documented.

## How a building's cabling is organised

Remember the 100-metre rule from the first lesson of this module: 90 m of cable in the wall, plus up to
10 m of patch cords at the two ends. It decides the shape of every building's network. A desk can't be
more than about 90 m of cable from a switch, so a big building
needs switches spread out, each in its own small room. The ANSI/TIA-568 standards call this
**structured cabling**, and it's a star of stars:

```steps
Entrance facility | Where the outside world comes in: the provider's fibre, and on a campus, the fibre from other buildings.
MDF | The main distribution frame: the central comms room where the core switches, routers and firewall live. On this campus it's the comms room across the quad.
Backbone cabling | Cable that links the MDF to each smaller closet, and closets to each other: usually fibre, often run vertically between floors.
IDF | An intermediate distribution frame: a smaller closet on each floor or wing, with the access switches. The library's basement closet is an IDF.
Horizontal cabling | Twisted pair from an IDF's patch panel to each wall outlet, up to 90 m, laid in ceilings, floors and walls.
Work area | The last 5 to 10 m: the patch cord from the wall outlet to the desk, the phone or the access point.
```

```figure
structured-cabling
```

The library uplink you lit up this afternoon is backbone cabling: fibre from the library's IDF back to
the campus MDF. The cable to the reading-room access point is horizontal cabling.

> **Quick check:** a new four-storey building has desks up to 70 m from the riser at the centre of each
> floor. Where would you put the closets?
>
> **Answer:** **one IDF per floor**, stacked above each other at the riser, joined by a fibre backbone
> to the MDF. Every desk is within 90 m of its floor's IDF, and the vertical fibre doesn't care about
> the 100-metre rule.

## Patch panels and punch-downs

The horizontal cables in the walls are **solid-core** copper: stiff, cheap and good over distance, but
it cracks if you bend it again and again. So it never plugs straight into a switch. Each cable ends on
the back of a **patch panel**, pushed into a metal slot with a **punch-down tool** that cuts through the
insulation as it presses the wire in. The front of the panel has a row of RJ45 sockets.

From there, short **stranded** patch cords, which bend happily, go from the panel's front to the
switch. When a desk moves, you move a patch cord. Nobody touches the cable in the wall.

Fibre gets the same treatment. The backbone fibre ends in a **fibre distribution panel**: a drawer of
LC or SC couplers, with the delicate cable spliced onto short pigtails inside. You patch from the
panel's front to the switch's transceiver.

> **Watch out:** a punch-down done badly is one of the commonest sources of the CRC errors you met in
> the last lesson. Untwist each pair no more than about 13 mm (half an inch) at the termination, and
> follow the T568A or T568B colour labels printed on the panel, the same at both ends.

### Labels, or it didn't happen

Efua shines her torch along the rack. Forty patch cords, all blue, none labelled.

"Which one goes to the reading room?" she asks. You have no idea. Neither does she. That's the point.

ANSI/TIA-606 sets out how to label cabling, and every team adapts it. A common scheme gives every wall
outlet and its patch panel port the same name:

| Label | Means |
| --- | --- |
| `L-B1` | The closet: library, basement, closet 1 |
| `L-B1-A` | Patch panel A in that closet |
| `L-B1-A-17` | Port 17 on panel A, and the outlet in the wall with the same label |

On the switch, the matching port gets a description, so the next engineer sees it in every command:

```text
Switch(config)# interface gi1/0/9
Switch(config-if)# description AP reading room, outlet L-B1-A-17
Switch(config-if)# end
Switch# show interfaces description
Interface  Status  Protocol  Description
Gi1/0/9    up      up        AP reading room, outlet L-B1-A-17
```

The description is also what monitoring tools read over SNMP (it's the `ifAlias` from RFC 2863), so
an alert at 3 a.m. says "AP reading room" instead of "port 9".

## Racks

Network equipment is built to fit a **19-inch rack**: each device's front panel, with its mounting ears,
is 19 inches (482.6 mm) wide, and the ears bolt onto two vertical rails with holes in a repeating
pattern. The opening between the rails is about 17.75 inches (450 mm). Height is measured in **rack units**: **1U** is 1.75 inches (44.45 mm). An access
switch is usually 1U, a patch panel 1U or 2U, a UPS 2U to 4U. A full-height cabinet is usually 42U.

| Type | What it is | Good for |
| --- | --- | --- |
| **2-post open frame** | two upright rails, no sides | patch panels and light switches in a locked room |
| **4-post open rack** | four rails, so deep equipment is supported at the back | servers and heavy switches in a locked room |
| **Enclosed cabinet** | a 4-post rack with doors, sides and a lock | anywhere other people can reach, like a shared office or corridor |
| **Wall-mount cabinet** | a small cabinet on a hinged bracket | a few switches in a small office |

A tidy rack follows a few rules. Heavy things go at the bottom, so the cabinet can't tip: the UPS
always lives at the base. Patch panels sit next to the switches they feed, with a horizontal **cable
manager** between them, so every patch cord is only as long as it needs to be. Power cables run down
one side and data cables down the other.

## Power

### The UPS

A **UPS** (uninterruptible power supply) is a battery that sits between the wall and the equipment.
When the mains fails, the UPS carries on without a blink. There are three designs:

| Type | How it works | Used for |
| --- | --- | --- |
| **Standby** (offline) | Passes mains straight through and switches to battery when it fails, in a few milliseconds | a single PC at a desk |
| **Line-interactive** | Like standby, but also smooths out high and low voltage without using the battery | most network closets |
| **Online** (double conversion) | Always turns the mains into DC and back into clean AC through its inverter, with the battery waiting in between, so there's no switch-over at all | data centres and critical rooms |

A UPS is rated in two numbers. **VA** (volt-amperes) is what its electronics can carry; **watts** is
the real power it can deliver. They differ by the **power factor**: a "1500 VA / 1000 W" UPS has a
power factor of about 0.67, and it's the **watts** that you must not exceed.

**Runtime** is how long the battery lasts, and it isn't simple arithmetic. Double the load and the
runtime falls by more than half, because batteries deliver less of their energy when they're drained
fast. Every UPS data sheet has a runtime chart. Read it at your real load.

> **Predict, then check:** the library switch uses about 90 W for itself, and today it started handing
> out 312 W of PoE to the access points, phones and camera. The closet's UPS is a 750 VA / 500 W model,
> and before today it showed 18% load. What load does it show now?
>
> **Answer:** **80%.** The switch now draws 90 + 312 = 402 W from the UPS, because every watt it sends
> down a cable to an access point comes from its own power supply first. 402 ÷ 500 is about 80%. Adding
> PoE devices doesn't just use the switch's PoE budget; it lands on the UPS too, and the runtime
> collapsed from nearly half an hour to four minutes.

Efua writes on her pad: *L-B1 UPS: replace 750 VA with 1500 VA / 1000 W. At 402 W, that's 40% load and
about 15 minutes.* "Fifteen minutes rides through the short cuts we get in storms," she says, "and
the UPS can email us long before the battery runs out."

```figure
ups-runtime
```

That last part is the UPS's network card. It reports its state over SNMP, using the UPS MIB defined in
RFC 1628: input voltage, load, battery charge and the estimated minutes remaining. When the mains
fails, the monitoring system knows within seconds.

### PDUs, feeds and grounding

- A **PDU** (power distribution unit) is the power strip of the rack, mounted vertically at the back.
  A *basic* PDU just distributes power, a *metered* PDU shows the total current, and a *switched* PDU
  lets you turn single outlets off and on remotely, which is how you power-cycle a frozen device from
  home.
- Bigger switches have **two power supplies**. Connect them to two different PDUs on two different
  circuits (an **A feed** and a **B feed**), so one failed breaker doesn't take the switch down.
- A building **generator** takes over in a long cut, but needs 10 to 30 seconds to start. The UPS
  covers that gap.
- Every rack and its equipment is **bonded** to the building's telecommunications ground
  (ANSI/TIA-607). It protects people from faults, and it gives shielded cables and surge protection
  somewhere to send unwanted current.

## Cooling

Every watt a device uses ends up as heat. Network equipment is designed to breathe in one way:
**cool air in at the front, hot air out at the back**. Line a room's racks up the same way round and
you get a **cold aisle**, where every rack breathes in, and a **hot aisle**, where they all breathe out.
Never mix them, or one rack's exhaust becomes the next rack's intake.

How hot is too hot? ASHRAE, the engineers who write the guidelines for data rooms, recommend air
entering the equipment between **18 and 27 °C**. Most network equipment will survive up to 40 °C or
so, but its fans scream, its parts age faster, and above its limit it shuts itself down to survive.

Efua checks the switch:

```text
Switch# show environment temperature
Sensor    State     Reading   Yellow   Red
Inlet     Warning   36 C      35 C     46 C
Outlet    Normal    44 C      55 C     65 C
```

Every model lays this table out a little differently, but they all have an inlet sensor, and it's the
one that matters. Thirty-six degrees at the **inlet**, while the air in front of the rack is 22 °C. Efua puts her hand
behind the rack, then in front of the switch. "It's breathing from the wrong side."

She's right. Switches like this one can be ordered with their fans blowing either way. Engineers call
it **port-side intake** (air enters where the ports are) or **port-side exhaust** (air leaves there).
This switch is mounted with its ports at the front, so it needs port-side intake. The installer fitted
port-side exhaust fans and power supplies, so the switch pulls air from the hot back of the rack
and blows it out of the front.

```figure
fan-direction
```

The second problem is the hole in the middle of the rack. Where the old switch used to be, a gap of empty
rack units is open, and hot air from the back is curling round through the gap to the front. The fix
costs almost nothing: a **blanking panel**, a plain metal plate that closes the gap.

On this model the fan trays and power supplies slide out from the back, so Efua swaps in port-side
intake ones from the store room, fits a blanking panel over the gap, and ten minutes later the inlet reads 22 °C.

> **Quick check:** the closet's equipment turns 160 W into heat. The air-conditioning engineer asks how
> many BTU per hour to remove. What do you tell them?
>
> **Answer:** about **546 BTU/h**. One watt is 3.412 BTU/h, and 160 × 3.412 is 545.9. The heat is far
> less than the 402 W the UPS supplies, because most of the PoE power is turned into heat out at the
> access points and phones, not in the closet.

Now take the closet apart and put it back together yourself.

```sim
closet
```

> **Try it:** press the presets in order. Then, with everything fixed, drag the PoE power down to 0 W
> and up to 370 W. What happens to the UPS runtime, and why does the closet's heat barely change? Find
> the most PoE power the 1500 VA UPS can carry with at least 10 minutes of runtime.

## A closet you can trust

The rest of Efua's checklist doesn't need a simulator:

- **Locked.** A locked room, and an enclosed, locked cabinet if anyone else uses that room. Anyone who
  can reach a switch port can plug into the network, and anyone who can reach the power can turn it
  off. The caretakers' key opens L-B1 too, so Efua adds an enclosed cabinet to the change list. Keep a
  log of who has keys.
- **Not a store room.** No boxes, chairs or mops. They block airflow, they burn, and they're the reason
  cleaners need a key.
- **Watched.** A small **environmental sensor** reports temperature, humidity and water on the floor
  over the network. Humidity matters at both ends: too dry and static builds up, too damp and water
  condenses inside equipment.
- **Fire.** Small closets usually have sprinklers. Larger equipment rooms often use a **clean agent**
  gas that puts out a fire without water damaging the equipment.
- **Documented.** A rack elevation (a drawing of what's in each U), a port map from patch panel to
  switch port, and the labels to match. Efua photographs the rack before she leaves and files it with
  change 0219.

It's 17:35. The UPS screen now reads `Load 40%   Runtime 15 min`, the switch's fans are quiet, and
every patch cord in the rack has a label.

## Mini project

> **Mini project:** survey a closet.
>
> 1. Find the network cabinet in your school, office or block of flats (ask first). Count its rack
>    units. Which way does the air flow? Are there gaps without blanking panels?
> 2. Find a UPS label (yours, or one at work). Write down its VA and watts ratings and work out the power
>    factor.
> 3. Plan a new IDF for a 48-desk floor: one 48-port PoE+ switch (90 W of its own, with 24 access points
>    and phones at about 15 W each), two 24-port patch panels, a fibre panel and a UPS. Draw the rack
>    from the bottom up, work out the UPS load in watts, choose a UPS that keeps the load at 60% or less,
>    and give the heat to remove in BTU/h.
> 4. Write the label for the 31st outlet on the second patch panel of your closet, using Efua's scheme.

## Recap

Structured cabling is a star of stars: the **MDF** holds the core, **backbone** cabling (usually fibre)
runs to an **IDF** on each floor or wing, and **horizontal** cabling (up to 90 m of twisted pair) runs
from the IDF's patch panels to wall outlets. Solid-core cable is punched down on the back of a **patch
panel**; stranded patch cords connect the panel to the switch; fibre ends in a **fibre distribution
panel**. Label every outlet, panel port and switch port the same way, and put it in the port's
description.

Equipment fits **19-inch racks**, measured in **rack units** of 1.75 inches. A **UPS** keeps the closet
running through power cuts: size it in **watts**, not VA, remember that every watt of PoE a switch hands
out is load on the UPS, and read runtime from the data sheet's chart. Use **PDUs**, A and B feeds, and
bond the rack to ground. Equipment breathes in at the front and out at the back: keep **cold and hot
aisles**, match the switch's fans to the way it's mounted (port-side intake or exhaust), fit **blanking
panels**, and keep the inlet air between **18 and 27 °C**. Lock it, keep it empty, monitor it and
document it.

Tomorrow: Efua hands you a sheet of IP addresses and a pen, and you find out why a laptop showing
`169.254.something` is telling you exactly what's wrong.

## References

- RFC 1628, UPS Management Information Base (load, battery and estimated runtime over SNMP).
  https://www.rfc-editor.org/rfc/rfc1628
- RFC 2863, The Interfaces Group MIB (`ifAlias`, the port description monitoring tools display).
  https://www.rfc-editor.org/rfc/rfc2863
- RFC 3433, Entity Sensor Management Information Base (temperature and other sensors in equipment).
  https://www.rfc-editor.org/rfc/rfc3433
- ANSI/TIA-568 series, Commercial Building Telecommunications Cabling (structured cabling topology,
  90 m horizontal cabling). https://www.tiaonline.org/
- ANSI/TIA-569, Telecommunications Pathways and Spaces; ANSI/TIA-606, Administration (labelling);
  ANSI/TIA-607, Bonding and Grounding. https://www.tiaonline.org/
- ASHRAE TC 9.9, Thermal Guidelines for Data Processing Environments (recommended inlet temperature
  18 to 27 °C). https://www.ashrae.org/
- EIA-310, Cabinets, Racks, Panels and Associated Equipment (19-inch racks and the 1.75-inch rack unit).
