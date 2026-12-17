import Link from "next/link";
import { Topology } from "@/components/topology";

const TRACKS: { name: string; status: "live" | "building"; text: string }[] = [
  {
    name: "Network Fundamentals course",
    status: "live",
    text: "Reviewed lessons from the layered model through Ethernet, ARP, IPv4, subnetting, routing, TCP and UDP, with quizzes.",
  },
  {
    name: "Subnetting lab",
    status: "live",
    text: "Endless generated questions with worked answers, plus a calculator that shows the network and host bits.",
  },
  {
    name: "ORION tutor",
    status: "building",
    text: "An engineering tutor that answers only from the reviewed Knowledge Core and cites its sources. Not available yet.",
  },
];

export default function Home() {
  return (
    <main id="main" className="mx-auto flex w-full max-w-6xl flex-col gap-16 px-4 py-12 sm:py-20">
      <section className="grid items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="flex flex-col gap-6 lg:pt-20">
          <h1 className="text-4xl leading-[1.05] font-semibold tracking-tight sm:text-5xl lg:text-[3.5rem]">
            Learn networks by working on them.
          </h1>
          <p className="max-w-[46ch] text-lg text-muted">
            NEXUS 26 teaches Network Engineering and Systems &amp; Infrastructure Engineering through reviewed lessons,
            quizzes and hands-on labs.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/signup" className="btn btn-primary">
              Create an account
            </Link>
            <Link href="/login" className="btn btn-ghost">
              Sign in
            </Link>
          </div>
        </div>
        <Topology />
      </section>

      <section aria-labelledby="today" className="flex flex-col gap-5">
        <h2 id="today" className="text-xl font-semibold">
          What you can use today
        </h2>
        <ul className="grid gap-px overflow-hidden rounded-[0.875rem] border border-line bg-line md:grid-cols-3">
          {TRACKS.map((t) => (
            <li key={t.name} className="flex flex-col gap-2 bg-surface p-5">
              <p className="flex items-center justify-between gap-3">
                <span className="font-medium">{t.name}</span>
                <span className={`chip ${t.status === "live" ? "text-ok" : "text-signal"}`}>
                  <span className="led" aria-hidden="true" />
                  {t.status === "live" ? "Available" : "In development"}
                </span>
              </p>
              <p className="text-sm text-muted">{t.text}</p>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
