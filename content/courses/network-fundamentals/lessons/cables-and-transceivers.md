# Cables, connectors and transceivers

```lesson
subtitle: Why copper stops at 100 metres, how light carries a link between buildings, and the two mistakes that keep a brand-new fibre uplink dark.
diagram: fibre-link
simulator: link-builder
simulator-label: Try the simulator
```

## Overview

Tuesday, 13:30. You spent the morning inside a switch's MAC table. Now Efua is carrying a cardboard
box across the quad.

"Change 0219," she says, handing you a printed sheet. "The library extension opens tomorrow. Its new
switch sits in the library closet, and it has to reach the core switch in the comms room, over there."
She points at a building on the far side of the grass. "The cabling firm pulled the cable yesterday.
All we have to do is plug it in and see the link come up. That's usually where the afternoon goes
wrong."

> **Change 0219, library uplink:** "New access switch, library closet, rack L1. Uplink to core switch,
> comms room, rack C3. Run length 238 m via the quad duct. Required speed: 10 Gb/s. Installer's test
> sheet attached."

Everything you've learnt so far assumed that bits simply arrive. This lesson is about how they
actually travel: as voltages on copper, or as pulses of light in glass. It's **layer 1**, the
physical layer, and it causes more real outages than any protocol you'll meet. By five o'clock the
library will be online, after one question and two mistakes.

> **In this lesson:**
>
> - What the physical layer does, and why each medium has a maximum length.
> - Twisted-pair copper: categories, the 100-metre rule, RJ45 wiring and shielding.
> - Fibre: multimode and single-mode, wavelengths, connectors and polarity.
> - Transceivers: SFP and QSFP, and how to read names like 10GBASE-LR.
> - Choosing the right medium for a run, and the connectors you'll meet everywhere else.

## What layer 1 actually does

The layers above hand the physical layer a frame: a string of ones and zeros. Layer 1 has to turn
those bits into something that can cross a cable, and turn it back into bits at the other end.

- On **copper**, bits become changing voltages on pairs of wires.
- On **fibre**, bits become pulses of light in a thin strand of glass.
- On **radio**, bits become changes in a radio wave. Wi-Fi gets its own course later.

Every medium has the same enemies. The signal gets weaker the further it goes (**attenuation**),
it picks up electrical noise from nearby cables and machines (**interference**), and its sharp edges
get smeared out over distance (**dispersion**). Past a certain length, the receiver can no longer
tell a one from a zero. That length is why every Ethernet standard comes with a maximum distance, and
it's the first thing Efua checks.

"Two hundred and thirty-eight metres," she reads. "So, could we have just used copper?"

## Twisted-pair copper

Almost every desk, printer, phone and access point you'll ever plug in uses **twisted pair**: four
pairs of thin copper wires in one jacket. Each pair is twisted together because a signal sent as
opposite voltages on two twisted wires cancels out most of the noise picked up along the way. Tighter
twists and better separation between pairs let a cable carry higher frequencies, and that's what the
**category** numbers mean.

| Category | Common Ethernet use | Maximum length |
| --- | --- | --- |
| Cat5e | 1000BASE-T (1 Gb/s), and 2.5 or 5 Gb/s | 100 m |
| Cat6 | 1 Gb/s; 10GBASE-T only on short runs | 100 m (10 Gb/s: about 55 m unshielded) |
| Cat6a | 10GBASE-T (10 Gb/s) | 100 m |
| Cat8 | 25GBASE-T and 40GBASE-T, between racks | 30 m |

### The 100-metre rule

Twisted-pair Ethernet is designed for a **channel** of at most 100 metres: up to 90 m of fixed cable
in the walls (the *permanent link*) plus up to 10 m of patch cords at the two ends. Go past it and the
signal is too weak and distorted. The link might not come up at all, or worse, it comes up and
quietly corrupts frames.

```figure
copper-channel
```

> **Predict, then check:** the library is 238 m from the comms room. Could a Cat6a cable, which
> handles 10 Gb/s, do the job if it's good quality?
>
> **Answer:** **no.** Cable quality doesn't change the rule: twisted pair is specified for 100 m. And
> there's a second reason Efua would never run copper between buildings: two buildings can sit at
> slightly different electrical ground levels, and lightning nearby can push huge voltages down a
> long copper run. Glass doesn't conduct electricity. Between buildings, the answer is almost always fibre.

### RJ45 and the two wiring patterns

Twisted pair ends in an **RJ45** plug (strictly, an 8P8C modular plug): eight pins for the eight
wires. The wires go in one of two colour orders defined by the TIA-568 standard:

| Pin | T568B | T568A |
| --- | --- | --- |
| 1 | white-orange | white-green |
| 2 | orange | green |
| 3 | white-green | white-orange |
| 4 | blue | blue |
| 5 | white-blue | white-blue |
| 6 | green | orange |
| 7 | white-brown | white-brown |
| 8 | brown | brown |

Use the same pattern at both ends and you get a **straight-through** cable. Use A at one end and B at
the other and you get a **crossover**, which used to be needed to connect two devices of the same type,
like switch to switch. Today almost every port does **auto MDI-X**: it detects which pairs it should
transmit on and swaps them itself, so a straight-through cable works everywhere. What still matters is
that each end follows T568A or T568B *exactly*. A cable made with its own colour order, the same at
both ends, can split a pair across pins 3 and 4: every wire connects end to end, so it passes a simple
continuity test, but the twist no longer cancels noise and the link fails at speed.

### Shielding and jackets

- **UTP** (unshielded twisted pair) is the everyday cable. Shielded types are named *overall shield /
  pair shield*: **F/UTP** wraps one foil around all four pairs, **U/FTP** puts foil around each pair
  instead, and **S/FTP** has foil on each pair plus a braid around the lot. They're for electrically noisy places such as plant rooms and factory floors, and a shield
  only helps if it's grounded properly at the patch panel.
- The **jacket** matters for fire safety. **Plenum-rated** (CMP) cable gives off little smoke and is
  required in the air-handling spaces above ceilings and under raised floors. **Riser-rated** (CMR)
  cable is for vertical runs between floors. Your local building code decides which is required where.

## Fibre: light in glass

An optical fibre is a strand of glass about the width of a human hair. Light travels down its **core**
and stays there because the **cladding** around it bends any stray light back in. There are two
families, and the difference between them is the whole story of this afternoon.

| | Multimode | Single-mode |
| --- | --- | --- |
| Core width | 50 µm (OM2 to OM5) or 62.5 µm (OM1) | about 9 µm (OS1, OS2) |
| Light source | 850 nm, cheap VCSEL lasers | 1310 nm or 1550 nm lasers |
| Typical reach | hundreds of metres | kilometres to tens of kilometres |
| Jacket colour (TIA-598) | orange (OM1, OM2), aqua (OM3, OM4), lime green (OM5); some OM4 is violet | yellow |
| Typical use | inside a building, inside a data centre | between buildings, campuses, cities |

In **multimode** fibre, the core is wide enough for light to take many paths (*modes*), some bouncing
more than others. They arrive at slightly different times, which smears each pulse. That limits the
distance. **Single-mode** fibre's core is so narrow that light can only take one path, so pulses stay
sharp for kilometres.

```figure
fibre-cores
```

The cabling firm's test sheet says: *OS2, 12 cores, 238 m, loss 0.6 dB at 1310 nm.* Single-mode,
and plenty of spare strands. Efua puts her cardboard box on the bench: it's full of spare transceivers.

> **Watch out:** fibre transceivers use infrared lasers, and the light is invisible. Never look into
> the end of a fibre or an open transceiver port. Point it at a phone camera or use a proper fibre
> scope if you need to see whether it's lit.

### Fibre connectors and polarity

| Connector | What it looks like | Where you'll see it |
| --- | --- | --- |
| **LC** | small square latch, usually in a duplex pair | almost every SFP transceiver and modern patch panel |
| **SC** | larger square push-pull | older patch panels, fibre broadband in homes |
| **ST** | round bayonet, twist to lock | older multimode installations |
| **MPO/MTP** | flat ferrule with 12 or more fibres | 40 Gb/s and faster, and data centre trunk cables |

The end face of the glass is polished. **UPC** connectors are polished flat (blue for single-mode,
beige for multimode). **APC** connectors are polished at an 8-degree angle and are always green. Never
mate an APC with a UPC: the gap between the angled and flat faces damages both and loses most of the
light.

Most links use two fibres, one for each direction. That makes **polarity** matter: the transmitter at
one end has to be connected to the *receiver* at the other. If the polarity is **reversed** somewhere in the
patching, both transmitters face each other and neither end receives anything.

```figure
lc-polarity
```

## Transceivers: the part that makes the light

A switch's fibre port doesn't make light by itself. You plug in a small module called a
**transceiver** (transmitter plus receiver), and the module decides the speed, the wavelength and
which fibre it works with. The same idea also lets one switch port take copper, short-range or
long-range optics, depending on what you plug in.

| Form factor | Speed |
| --- | --- |
| SFP | 1 Gb/s |
| SFP+ | 10 Gb/s |
| SFP28 | 25 Gb/s |
| QSFP+ | 40 Gb/s (four lanes of 10) |
| QSFP28 | 100 Gb/s (four lanes of 25) |

The name printed on the label tells you what the module does. Read **10GBASE-LR** in three parts:

```steps
10G | The speed: 10 gigabits per second.
BASE | Baseband: the link carries one signal, not many channels like cable TV.
LR | The reach and medium. S is short (850 nm, multimode), L is long (1310 nm, single-mode, about 10 km), and E is extended (1550 nm, single-mode, about 40 km). T means twisted-pair copper, as in 10GBASE-T.
```

So **10GBASE-SR** is 10 Gb/s over multimode at 850 nm: up to 300 m on OM3 and 400 m on OM4.
**10GBASE-LR** is 10 Gb/s over single-mode at 1310 nm: up to 10 km.

Two more you'll meet:

- **DAC** (direct attach copper) is a twinax cable with a transceiver moulded onto each end. It's the
  cheapest way to connect two switches in the same rack, a few metres apart.
- **BiDi** (bidirectional) optics use a single fibre strand, sending a different wavelength in each
  direction. They need to be bought as a matched pair.

Efua takes two modules from her box, plugs one into each end, and patches the fibre through.

The link stays dark.

> **Predict, then check:** the modules Efua picked are labelled `SFP-10G-SR`. The fibre is OS2. Why
> is the link dark?
>
> **Answer:** **wrong kind of fibre.** SR modules send 850 nm light and expect multimode fibre with a
> 50 µm core. Single-mode fibre's core is about 9 µm wide, so very little of that light gets in: the
> far end receives a faint glimmer, about -21.5 dBm, far below what its receiver needs. It doesn't matter that 238 m is within SR's reach on OM4:
> the fibre itself is the wrong kind.

She swaps both for `SFP-10G-LR` modules: 1310 nm, single-mode, 10 km reach. Still dark. Efua checks the
optical readout on the core switch, which shows the light each transceiver is receiving.

```text
Port Te1/0/48   10GBASE-LR
  Transmit power:  -2.1 dBm
  Receive power:  -40.0 dBm   (no light)
```

> **Field note: reading the light level.** Optical power is measured in **dBm**: decibels compared with
> one milliwatt. 0 dBm is 1 mW, and every 10 dB less is ten times weaker, so -10 dBm is 0.1 mW and
> -20 dBm is 0.01 mW. More negative means dimmer. An LR receiver needs at least about **-14 dBm** to
> read the signal (its *sensitivity*), and -40 dBm is the meter's way of saying "nothing at all". The
> installer's sheet lets you predict the healthy number: -2.1 dBm sent, minus 0.6 dB lost in the fibre,
> should arrive at about -2.7 dBm.

"It's transmitting fine," she says. "It just isn't hearing anything back. And the library end says
exactly the same." She thinks for a second. "Both ends talking, neither end listening. That's a
polarity problem." She unclips the LC duplex connector at the library end, swaps the two fibres over,
and clicks it back in.

The port LED goes green. `Te1/0/48 is up, line protocol is up, 10Gb/s, full duplex.` Receive power
reads `-2.8 dBm`, within a tenth of a decibel of the prediction. It's 15:10.

Now you try. The presets replay her afternoon: the copper question, the spare optics, the reversed polarity and
the fix. Then try anything you like. Watch the picture as well as the words: each kind of failure looks
different.

```sim
link-builder
```

> **Try it:** press each preset in order and read what goes wrong. Then find the longest run you can
> make work with 10GBASE-SR on OM3, and on OM4. Finally, set the cable to unshielded Cat6 with
> 10GBASE-T at both ends and move the length past 55 m. What happens, and why isn't it simply "down"?

> **Quick check:** a week later, a different fibre link is down. The far end's receive power reads
> `-3.1 dBm`, but this end's reads `-40.0 dBm`. Is it polarity?
>
> **Answer:** **probably not.** With reversed polarity, *both* ends read no light, as the library did.
> Here light is arriving in one direction only, so one strand isn't delivering: a dirty or broken
> connector on that strand, a damaged fibre, or a dead transmitter at the far end. Clean and inspect
> that strand's connectors first, then swap the far end's transceiver.

## Choosing a medium

Efua's rule of thumb, which you'll use for the rest of your career:

| The run | Use |
| --- | --- |
| Desk, printer, phone or access point to the closet, under 100 m | Cat6 or Cat6a twisted pair (Cat6a if you want 10 Gb/s or the newest Wi-Fi access points) |
| Switch to switch in the same rack | a DAC cable or short patch cord |
| Closet to closet in the same building, under about 300 m | multimode OM3 or OM4 with SR optics, or single-mode with LR |
| Between buildings, or any run you might want to upgrade later | single-mode OS2 with LR optics |
| Between cities | single-mode with ER optics (40 km) or longer-reach optics from your provider |

Many campuses now lay single-mode fibre everywhere, even inside buildings. LR optics cost a little more
than SR, but single-mode fibre carries every future speed over far longer distances.

> **Quick check:** a new floor's closet is 70 m of cable from the access points it serves, and the
> access points need 10 Gb/s. What cable do you pull?
>
> **Answer:** **Cat6a.** It carries 10GBASE-T for the full 100 m. Unshielded Cat6 is only specified
> for 10 Gb/s up to about 55 m, and 70 m is too far.

### Connectors you'll meet everywhere else

- **RJ11** is the narrower 6-position plug on phone lines and DSL modems. It looks like RJ45 and
  can even click into an RJ45 socket, but it only touches the middle pins and can bend the outer ones.
  Never force one into an Ethernet port.
- **F-type** screws onto **coaxial** cable (usually RG-6), which carries cable TV and cable broadband.
- **BNC** is a bayonet coax connector, found on older Ethernet, CCTV and test equipment.

> **Field note:** the port type names travel further than the label. When a monitoring system asks a
> switch over SNMP what's in a port, the switch answers with the same IEEE names, as a type such as
> `dot3MauType10GigBaseLR` (RFC 4836 defines how it reports them). Compare that with your cabling
> records and you can spot an SR module on a single-mode run without walking to the closet.

## Mini project

> **Mini project:** be the installer for a small office.
>
> 1. Find the network port on your computer, your router and any switch at home or school. Is it
>    RJ45? Read the text printed on a patch cable's jacket: what category is it, and is it plenum or
>    riser rated?
> 2. On Windows, run `Get-NetAdapter | Format-Table Name, LinkSpeed`. On Linux, run
>    `ethtool eth0` (your interface name may differ). What speed did your link negotiate?
> 3. Design the cabling for this office: 12 desks within 60 m of the closet, two access points 85 m
>    away that need 5 Gb/s, and a second closet in a building 400 m across a car park. For each run,
>    name the cable, the connector and (where needed) the transceiver, and give a one-line reason.
> 4. Write two sentences for Efua: what you'd check first if the 400 m link stayed dark, and why.

## Recap

The physical layer turns bits into voltages, light or radio, and every medium loses signal with
distance, which is why each standard has a maximum reach. Copper is for runs inside a building, and
fibre is for everything longer or between buildings.

The numbers to keep:

| Topic | Remember |
| --- | --- |
| Twisted pair | 100 m channel (90 m in the wall, 10 m of cords): never between buildings |
| 10 Gb/s on copper | Cat6a for the full 100 m; unshielded Cat6 gives up at about 55 m |
| 10GBASE-SR | multimode at 850 nm: 300 m on OM3, 400 m on OM4, so it stays inside a building |
| 10GBASE-LR | single-mode (OS2) at 1310 nm: 10 km, so it crosses a campus easily |
| Cores | multimode 50 µm, single-mode about 9 µm: the core decides the reach |

**Efua's dark-link checklist**, in the order she worked through it this afternoon:

1. Is it the right medium for the run? Copper stops at 100 m; between buildings, use fibre.
2. Do the optics match the fibre? SR for multimode, LR for single-mode.
3. Are both ends the same type? An SR at one end and an LR at the other never link.
4. Is the polarity right? If both ends transmit but neither receives (-40 dBm at both), swap the two
   fibres at one end.

Next: the library switch also has to power the new access points and phones through the same cables,
and one of them keeps dropping its link. Efua shows you Power over Ethernet and how to read a port's
error counters.

## References

- IEEE 802.3-2022, IEEE Standard for Ethernet (1000BASE-T, 10GBASE-T, 10GBASE-SR, 10GBASE-LR,
  2.5GBASE-T and 5GBASE-T, 25GBASE-T and 40GBASE-T). https://standards.ieee.org/ieee/802.3/10422/
- ANSI/TIA-568.2-D, Balanced Twisted-Pair Telecommunications Cabling and Components Standard (100 m
  channel, T568A and T568B). https://www.tiaonline.org/
- ANSI/TIA-568.3-D, Optical Fiber Cabling and Components Standard. https://www.tiaonline.org/
- ANSI/TIA-598-D, Optical Fiber Cable Color Coding. https://www.tiaonline.org/
- Cisco 10GBASE SFP+ Modules data sheet (SR and LR reach by fibre type).
  https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/data_sheet_c78-455693.html
- RFC 4836, Definitions of Managed Objects for IEEE 802.3 Medium Attachment Units (MAUs) (how a switch
  reports its port types; the type names themselves now live in IANA's MAU MIB).
  https://www.rfc-editor.org/rfc/rfc4836
- University of Wisconsin KnowledgeBase, Ethernet media standards and distances. https://kb.wisc.edu/7829
