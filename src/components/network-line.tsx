import { MarginNote } from "./margin-note";

/**
 * NEXUS 26's signature: the curriculum drawn as a metro-style network line. Each topic is a station,
 * and a packet travels the line. The Network Engineering line lists the published course's topics;
 * the Systems & Infrastructure line is drawn dashed because it is still being built.
 * The animation is decoration and stops under reduced motion; the stations are a real ordered list.
 */
const NETWORK_STOPS = ["Layers", "Ethernet", "IPv4", "Subnetting", "ARP", "Routing", "ICMP", "TCP and UDP"];

export function NetworkLine() {
  return (
    <div className="flex flex-col gap-14">
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h3 className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[-0.025em] [font-variation-settings:'opsz'_96]">Network Engineering</h3>
          <p className="text-sm text-muted">
            Network Fundamentals course, 8 lessons, with quizzes and the subnetting lab
          </p>
        </div>
        <div className="relative">
          {/* The line itself, horizontal from md up, vertical on phones. */}
          <div
            aria-hidden="true"
            className="absolute top-[11px] right-[6%] left-[6%] hidden h-[3px] rounded-full bg-gradient-to-r from-magenta via-accent to-blue md:block"
          />
          <div
            aria-hidden="true"
            className="absolute top-2 bottom-2 left-[11px] w-[3px] rounded-full bg-gradient-to-b from-magenta via-accent to-blue md:hidden"
          />
          {/* The travelling packet. */}
          <div aria-hidden="true" className="nx-packet absolute hidden md:block" />
          <ol className="relative grid gap-5 md:grid-cols-8 md:gap-0">
            {NETWORK_STOPS.map((stop, i) => (
              <li key={stop} className="flex items-center gap-4 md:flex-col md:gap-3">
                <span
                  className={`grid size-[25px] shrink-0 place-items-center rounded-full border-[3px] bg-background ${
                    i === 0 ? "border-magenta" : "border-accent-strong"
                  }`}
                >
                  <span className="size-2 rounded-full bg-foreground" />
                </span>
                <span className="text-sm font-medium md:text-center">{stop}</span>
              </li>
            ))}
          </ol>
          <MarginNote arrow="up" arrowFirst={false} className="mt-4 hidden md:flex md:pl-[2%]">
            start here
          </MarginNote>
        </div>
      </div>

      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h3 className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[-0.025em] [font-variation-settings:'opsz'_96] text-muted">
            Systems &amp; Infrastructure
          </h3>
          <p className="text-sm text-muted">In development: no courses yet</p>
        </div>
        <div className="relative">
          <div
            aria-hidden="true"
            className="absolute top-[11px] right-[6%] left-[6%] hidden border-t-[3px] border-dashed border-line-strong md:block"
          />
          <div className="relative flex items-center gap-4 md:justify-between md:px-[4%]">
            <span
              aria-hidden="true"
              className="hidden size-[25px] rounded-full border-[3px] border-dashed border-control bg-background md:block"
            />
            <MarginNote className="text-muted md:-mt-1">being surveyed and built</MarginNote>
            <span
              aria-hidden="true"
              className="hidden size-[25px] rounded-full border-[3px] border-dashed border-control bg-background md:block"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
