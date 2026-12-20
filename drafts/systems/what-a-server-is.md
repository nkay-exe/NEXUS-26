# What a server is: CPU, RAM, storage and the OS

```lesson
subtitle: Open a server's case without touching a screwdriver: what each component does, how the operating system ties them together, and how to tell which one is holding a slow service back.
diagram: server-anatomy
```

## Overview

Wednesday, 09:20. The student records system has been slow since Monday, and the timetable team has
started timing how long a single page takes. Efua pulls the rack server's status page up on her
laptop. The CPU graph is mostly idle. The disk light, though, is solid green, not flickering.

"Everyone wants a faster processor," she says. "Before we spend anything, tell me what this machine
actually is." She draws four boxes on the whiteboard: **CPU**, **RAM**, **storage**, **operating
system**. "A server is just a computer with a job. If you can say what each of these four does, you
can read that graph instead of guessing."

By the end of this lesson you'll be able to name the parts of a server, explain what happens from
power-on to a running service, and spot whether a workload is limited by processing, memory,
storage or the operating system itself.

## Servers and desktops

A **server** is a computer that provides a service to other computers — clients — over a network. A
web server sends pages, a database server answers queries, a file server stores shared documents,
and a DNS server turns names into addresses. The word describes the role, not a special kind of
silicon: a laptop can be a server, and a rack-mounted server can sit idle as someone's desktop.

Server hardware is still tuned for that role:

- **Reliability.** Servers often run for months or years without a reboot, so they use error-correcting
  memory where supported, redundant power supplies, redundant fans and hot-swappable drives.
- **Remote management.** A server may have no keyboard or screen. A baseboard management
  controller (BMC) such as IPMI or a vendor equivalent can power-cycle it, read sensors and open a
  remote console even when the operating system is not running.
- **Scale and I/O.** Server CPUs tend to have many cores and many memory channels, and servers have
  room for many drives, network ports and expansion cards. That matters more than the highest
  single-core clock speed for workloads that serve many clients at once.

Underneath, the same four building blocks do the work.

## What is inside a server

The drawing above shows the parts inside a typical server. In text, it looks like this:

```text
                      +-----------------------------------+
                      |         Operating system          |
                      |  kernel + services (web, database)|
                      +-----------------------------------+
                                      |
          +---------------------------+---------------------------+
          |                           |                           |
          v                           v                           v
   +-------------+             +-------------+             +-------------+
   |     CPU     |<-- fast --> |     RAM     |<-- pages -->|   Storage   |
   | cores,      |   internal  | DRAM,       |   on disk   | SSD / HDD,  |
   | caches,     |   bus       | volatile    |             | persistent  |
   | scheduler   |             |             |             | filesystems |
   +-------------+             +-------------+             +-------------+
          ^                           ^                           ^
          |                           |                           |
   +-------------+             +-------------+             +-------------+
   |  Firmware   |             |   Network   |             |  Power and  |
   |  (UEFI)     |             |   adapter   |             |  cooling    |
   +-------------+             +-------------+             +-------------+
```

Read it from the top: the operating system turns hardware into services. The CPU does the thinking,
RAM holds what is in use right now, and storage keeps data when power is off. Firmware starts the
machine and the network adapter connects it to everyone else.

## CPU: the worker

The **central processing unit** (CPU) executes instructions. It fetches an instruction, decodes it,
works out any operands and executes it, reading and writing memory as it goes. A modern CPU does
this across several **cores**, each of which can run its own stream of instructions, and often
several threads per core. The clock speed (in gigahertz) says how many cycles per second a core gets,
but it is only one factor: instructions per cycle, cache size and memory speed all matter.

Inside and around the CPU is a small hierarchy of fast memory:

- **Registers** hold the handful of values the current instruction is using.
- **L1, L2 and L3 caches** sit on or near the cores and keep recently or repeatedly used data close
  by, because main memory is far slower than the CPU.
- The CPU also contains the logic that talks to RAM and to PCI Express devices, including NVMe
  storage and network cards in many modern systems.

For a server, the operating system's scheduler decides which runnable thread gets a core next. More
cores help when many clients or background tasks are active at once; a faster single core helps
when one task has to finish quickly. If the CPU is continuously busy at 100%, processes wait in a
run queue and the service feels sluggish — a **CPU-bound** workload.

## RAM: the desk

**Random-access memory** (RAM) is the fast, temporary workspace. It holds the running kernel, the
operating system's caches, each process's code and data, and data being moved to or from devices.
Unlike storage, RAM is **volatile**: when power is removed, its contents are lost. That is why the
system cannot simply keep your files "in memory" and call it saved.

Main memory is built from DRAM chips on modules such as DIMMs. Each cell stores a bit as a small
charge and must be refreshed continuously. DRAM is much faster than flash or disk but much slower
than CPU caches, so the hardware and operating system constantly copy hot data between them.

Server memory often supports **ECC** (error-correcting code). ECC adds extra bits so the memory
controller can correct single-bit errors and detect many double-bit errors, which reduces the
chance that a transient fault corrupts data or crashes a service. Not every server is configured
with ECC, but it is a common server feature.

If a server runs out of free RAM, the operating system uses part of the storage as **swap** (or a
page file). Storage is orders of magnitude slower than RAM, so heavy swapping makes everything feel
stuck even when the CPU is not busy. A workload limited by the amount of RAM or memory bandwidth is
**memory-bound**; adding RAM or reducing the working set is the fix, not a faster CPU.

> **Quick check:** your laptop is copying a 4 GB file from a USB drive. The copy is slow, and Task
> Manager shows RAM is nearly full. What might the operating system be doing, and why is it slow?
>
> **Answer:** it may be **paging**: moving inactive memory pages out to storage (swap or page file)
> to make room for the file copy's buffers. Storage is far slower than RAM, so the machine spends its
> time waiting on disk reads and writes.

## Storage: the filing cabinet

**Storage** keeps data persistently — files, databases and the operating system itself — when the
power is off. A server usually has several drives arranged for speed, capacity and redundancy.

The two main drive families are:

- **Hard disk drives (HDDs)** store data on rotating magnetic platters. They are cheap per terabyte
  and good for large, sequential archives, but moving the read/write head and waiting for the right
  sector to spin under it makes random access slow. Latency is measured in milliseconds.
- **Solid-state drives (SSDs)** store data in NAND flash with no moving parts. They have much lower
  latency (often microseconds to tens of microseconds) and support many random reads per second,
  measured in **IOPS** (input/output operations per second). NVMe SSDs attach over PCI Express and
  can be faster still than SATA or SAS SSDs.

The operating system organises raw drives with a **file system** such as ext4, XFS, NTFS or ZFS.
The file system tracks directories, file names, permissions, free space and where each file's blocks
live, and it presents that structure to programs as a tree of files.

Drives are often combined with **RAID** (redundant array of independent disks) to survive a failed
disk or to spread reads and writes across several drives. RAID improves availability and sometimes
performance, but it is **not a backup**: a deletion, ransomware or a controller fault can still
destroy the array. Backups are separate copies, ideally stored somewhere else.

A storage-heavy workload — a database doing many small random reads, for example — is **I/O-bound**
when the drives are saturated. That is exactly what Efua suspects on the student records server:
the solid disk light says the drives are busy, while the idle CPU says the problem is not
processing capacity.

## The operating system: the manager

The hardware is useless until something coordinates it. The **operating system** (OS) does that. It
has two main layers:

- The **kernel** runs with full privilege on the hardware. It schedules CPU time among processes,
  manages virtual memory and paging, provides file systems and storage access, runs device drivers,
  handles network traffic and enforces isolation between processes and users.
- **User-space programs** run with limited privilege. On a server these include the services that
  do the actual job — a web server, database engine, DNS resolver or container runtime — plus
  management tools and the login system.

Common server operating systems include Linux distributions and Windows Server. Their internals
differ, but the job is the same: turn the CPU, memory, storage and network into safe, manageable
resources that applications can use.

A server can also run a **hypervisor**, which lets several virtual machines share one physical
machine, each with its own virtual CPU, memory, disks and OS. Containers go a step further and share
the host OS kernel while keeping each application's files and processes isolated. Virtualisation is
a big reason servers expose so many cores and so much RAM: those resources are divided among
guests.

At power-on, **firmware** (UEFI, or legacy BIOS) initialises the hardware and runs self-tests, then
finds and hands control to a **bootloader**. The bootloader loads the operating system kernel; the
kernel mounts the root file system and starts the first process, which starts system services. A
simplified Linux sequence looks like this:

```steps
Firmware | UEFI initialises the CPU, memory and devices, runs power-on self-tests, and reads the boot order from non-volatile settings.
Bootloader | GRUB, systemd-boot or Windows Boot Manager loads the kernel and initial boot files from the boot partition.
Kernel | The OS kernel takes over, sets up memory management, drivers and scheduling, mounts the root file system, and starts the first user-space process (PID 1 on Linux, such as systemd).
Services | The init system starts daemons and services — networking, SSH, web server, database — according to its configuration. Logs record what succeeded and what failed.
```

> **Predict, then check:** a database server has plenty of free RAM, its CPU is around 20% busy, and
> its latency spikes whenever many queries run. `iostat` or Windows Performance Monitor shows the
> storage queue is long and drive utilisation is near 100%. Which of the four components is the
> bottleneck, and what are two sensible next steps?
>
> **Answer:** **storage**. The CPU and RAM are not saturated, but the drives cannot keep up with the
> query I/O. Sensible steps include moving hot data or indexes to faster SSD/NVMe storage, adding
> RAM so more of the database's working set is cached, or tuning queries and indexes to do fewer
> random reads. Buying a faster CPU would not fix it.

> **Watch out:** do not use the four boxes as a rigid checklist. Real bottlenecks move: adding RAM
> can shift pressure back to the CPU, and a faster CPU can expose a storage limit. Measure the whole
> system before and after every change.

## Quiz

Answer these five questions before checking the answers.

**1. Which component normally loses its contents when the server is powered off?**

A. SSD  
B. RAM  
C. Hard disk drive  
D. RAID controller

**Answer:** B. RAM is volatile working memory; DRAM cells need power and refresh to hold data.
SSDs, hard disk drives and RAID controllers keep stored data without power.

**2. What is the main advantage of ECC memory in a server?**

A. It increases disk capacity  
B. It makes the CPU clock faster  
C. It can detect and correct certain memory errors  
D. It encrypts data at rest

**Answer:** C. ECC adds redundancy bits so the memory controller can correct single-bit errors and
detect many double-bit errors, improving reliability. It does not speed up the clock, add storage
capacity or encrypt data.

**3. Which statement best describes the difference between RAM and storage?**

A. RAM is persistent and storage is volatile  
B. RAM is faster and volatile; storage is slower and persistent  
C. RAM stores files; storage holds running processes  
D. Storage is directly connected to CPU caches; RAM is not

**Answer:** B. RAM holds data currently in use and is much faster, but it loses its contents without
power. Storage keeps files and databases persistently and is slower to access.

**4. Which of these is a job of the operating system kernel?**

A. Writing HTML pages for a website  
B. Scheduling processes and managing memory and device drivers  
C. Replacing a failed hard drive in a RAID array  
D. Assigning a public domain name to a server

**Answer:** B. The kernel schedules CPU time, manages virtual memory and paging, provides file
systems and device drivers, handles networking and enforces isolation. Web pages are produced by
user-space applications; disk replacement is hardware maintenance; domain names are handled by DNS
and registrars, not the kernel.

**5. A file server is slow. CPU usage is low, free RAM is low and the system is swapping heavily.
Which component should you investigate first?**

A. The CPU cooler  
B. The amount of RAM and the memory-hungry processes  
C. The network cable only  
D. The monitor resolution

**Answer:** B. Heavy swapping means the OS is moving memory pages to slower storage because RAM is
short. Adding RAM or reducing the working set addresses that bottleneck; the low CPU usage and the
swap activity point away from the processor.

## Mini project

> **Mini project:** inspect the machine you are using right now and fill in a four-row table. Do
> not change any settings; just observe.
>
> | Component | What to record | Windows | Linux | macOS |
> | --- | --- | --- | --- | --- |
> | CPU | Model, physical cores, logical processors | `Get-CimInstance Win32_Processor \| Select Name,NumberOfCores,NumberOfLogicalProcessors` or Task Manager | `lscpu` | `system_profiler SPHardwareDataType` |
> | RAM | Total capacity and current free/available memory | `systeminfo` or Task Manager → Performance | `free -h` | `system_profiler SPHardwareDataType`, Activity Monitor |
> | Storage | Drive model, type (SSD/HDD), capacity | `Get-PhysicalDisk \| Select FriendlyName,MediaType,Size` or Task Manager → Performance | `lsblk -o NAME,SIZE,TYPE,ROTA,MODEL` | `system_profiler SPStorageDataType` |
> | OS | Name, version and kernel build | `systeminfo` | `uname -r` and `/etc/os-release` | `sw_vers` and `uname -r` |
>
> Then open Task Manager, Activity Monitor or `top`/`htop` while opening a few applications and
> downloading a file. Write two sentences: which component was busiest, and which of CPU, RAM or
> storage seems to be limiting your machine during that task?

> **Try it:** next time a website or file copy feels slow, open your system monitor and check which
> resource is busy before assuming it is the CPU. Over time you will start recognising CPU-bound,
> memory-bound and I/O-bound behaviour by sight.

## Recap

A server is a computer that provides a network service, built from the same core parts as a desktop
but often with reliability and remote-management features. The **CPU** executes instructions using
cores and caches; **RAM** is fast, volatile working memory, often with ECC in servers; **storage**
keeps data persistently on HDDs or SSDs and is managed through file systems and sometimes RAID; and
the **operating system** kernel schedules processes, manages memory, drives devices and enforces
isolation, while user-space services do the application's job. Firmware and a bootloader start the
machine, and a hypervisor can divide it into virtual machines. When performance drops, measure
first: the bottleneck may be CPU, memory, storage, the network or the software's own behaviour.

Next time: Efua opens the student records server's slow-query log and shows how a database, memory
and storage work together inside one running service.

## References

- Microsoft Learn, Windows Server documentation (operating system roles, services and management). https://learn.microsoft.com/en-us/windows-server/
- Microsoft Learn, `systeminfo` command reference. https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/systeminfo
- Microsoft Learn, `Get-PhysicalDisk` PowerShell reference (storage media types and properties). https://learn.microsoft.com/en-us/powershell/module/storage/get-physicaldisk
- Linux kernel documentation, CPU Scheduler. https://docs.kernel.org/scheduler/index.html
- Linux kernel documentation, Memory Management. https://docs.kernel.org/mm/index.html
- Linux kernel documentation, Block Layer. https://docs.kernel.org/block/index.html
- UEFI Forum, UEFI Specifications (firmware boot environment). https://uefi.org/specifications
- NVM Express, Specifications (NVMe over PCI Express). https://nvmexpress.org/specifications/
- JEDEC, JESD79-5 DDR5 SDRAM Standard (DRAM and ECC-related memory standards, cited by name).
- SNIA, Storage Networking Industry Association Dictionary (storage terms such as IOPS, RAID and SSD, cited by name).
