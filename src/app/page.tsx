import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Carousel, CarouselItem } from "@/components/carousel";
import { LessonCard } from "@/components/lesson-card";
import { MarginNote } from "@/components/margin-note";
import { NetworkLine } from "@/components/network-line";
import { Sculpture } from "@/components/sculpture";
import { Topology } from "@/components/topology";
import { continueCards, lessonCards } from "@/lib/learning/cards";
import { getAccess } from "@/modules/identity";
import { getCourse, listCourses } from "@/modules/learning";

// The learning loop, in the order a learner meets it. ORION is not built yet and says so.
const STEPS = [
  {
    title: "Read a reviewed lesson",
    text: "Original lessons, checked against the standards they cite and approved by a person before you see them.",
    soon: false,
  },
  {
    title: "Check your understanding",
    text: "A short quiz after each lesson. Score 80% to complete it, with an explanation for every answer.",
    soon: false,
  },
  {
    title: "Practise in a lab",
    text: "Labs generate fresh problems, check your answers on the server and show the working.",
    soon: false,
  },
  {
    title: "Ask ORION",
    text: "An engineering tutor that will answer only from the reviewed Knowledge Core.",
    soon: true,
  },
];

/** The signed-in learner's next lessons, from the database. Empty for visitors. */
async function nextLessons() {
  const access = await getAccess();
  if (!access?.can("courses.learn")) return { signedIn: !!access, cards: [] };
  const courses = (await listCourses()).filter((c) => c.lessons > 0);
  const outlines = await Promise.all(courses.map((c) => getCourse(c.slug)));
  const cards = outlines.flatMap((o) => (o ? continueCards(lessonCards(o)) : []));
  return { signedIn: true, cards };
}

export default async function Home() {
  const { signedIn, cards } = await nextLessons();
  return (
    <main id="main" className="flex flex-col">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-4 px-5 pt-12 pb-8 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:pt-16 lg:pb-20">
          <div className="relative z-10 flex flex-col items-start gap-6">
            <h1 className="text-[3.1rem] leading-[0.95] font-bold tracking-[-0.022em] [font-variation-settings:'opsz'_96,'wdth'_88] sm:text-7xl lg:text-[5.4rem]">
              Learn networks by working on them.
            </h1>
            <p className="max-w-[44ch] text-lg leading-relaxed text-muted">
              NEXUS 26 is an engineering learning platform. Reviewed lessons, quizzes that explain themselves and
              hands-on labs take you from how a packet moves to how a network is built.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link href={signedIn ? "/courses" : "/signup"} className="btn btn-primary btn-lg">
                Explore learning
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link href="#pathways" className="btn btn-ghost btn-lg">
                Discover more
              </Link>
            </div>
          </div>

          <div className="relative -mx-5 sm:mx-0">
            <Sculpture />
            {/* Two facts from the lessons, floating in front of the sculpture. */}
            <div className="glass absolute top-[12%] left-[0%] hidden rounded-2xl px-4 py-3 text-sm shadow-2xl shadow-black/40 sm:block">
              <p className="text-xs text-muted">Subnetting</p>
              <p className="font-mono">
                192.168.10.77/26 <span className="text-muted">→</span> .64
              </p>
            </div>
            <div className="glass absolute right-[2%] bottom-[14%] hidden rounded-2xl px-4 py-3 text-sm shadow-2xl shadow-black/40 sm:block">
              <p className="text-xs text-muted">At every router hop</p>
              <p className="font-mono">
                TTL 64 <span className="text-muted">→</span> 63
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-24 px-5">
        {cards.length > 0 ? (
          <Carousel
            title="Continue learning"
            action={
              <Link href="/dashboard" className="text-sm text-muted hover:text-foreground">
                Your dashboard
              </Link>
            }
          >
            {cards.map((c) => (
              <CarouselItem key={c.href}>
                <LessonCard lesson={c} />
              </CarouselItem>
            ))}
          </Carousel>
        ) : null}

        {/* The course map */}
        <section id="pathways" aria-labelledby="pathways-title" className="flex flex-col gap-10">
          <div className="flex max-w-2xl flex-col gap-3">
            <h2 id="pathways-title" className="text-4xl font-bold sm:text-5xl">
              The map
            </h2>
            <p className="text-lg text-muted">
              Two pathways. The first line is open: eight stops from how layers work to how TCP keeps a conversation in
              order.
            </p>
          </div>
          <NetworkLine />
          <div>
            <Link href={signedIn ? "/courses" : "/signup"} className="btn btn-ghost">
              {signedIn ? "Open the course" : "Create an account to start"}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </section>

        {/* How it works: four hops on a cable */}
        <section id="how" aria-labelledby="how-title" className="flex flex-col gap-10">
          <div className="flex max-w-2xl flex-col gap-3">
            <h2 id="how-title" className="text-4xl font-bold sm:text-5xl">
              Every lesson is a round trip
            </h2>
            <p className="text-lg text-muted">
              Read, check, practise. The same loop each time, so you always know your next hop.
            </p>
          </div>
          <div className="relative">
            <div
              aria-hidden="true"
              className="absolute top-[22px] right-0 left-0 hidden h-px bg-line-strong md:block"
            />
            <ol className="relative grid gap-8 md:grid-cols-4 md:gap-6">
              {STEPS.map((step, i) => (
                <li key={step.title} className="flex gap-4 md:flex-col">
                  <span
                    className={`relative grid h-11 w-14 shrink-0 place-items-center rounded-lg border-2 bg-background font-[family-name:var(--font-display)] text-lg font-bold ${
                      step.soon ? "border-dashed border-control text-muted" : "border-accent-strong text-foreground"
                    }`}
                  >
                    {i + 1}
                    {/* the latch of a network port */}
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-[2px] h-1.5 w-5 rounded-t-sm bg-current opacity-60"
                    />
                  </span>
                  <div className="flex flex-col gap-1.5">
                    <h3 className={`font-semibold ${step.soon ? "text-muted" : ""}`}>{step.title}</h3>
                    <p className="text-sm leading-relaxed text-muted">{step.text}</p>
                    {step.soon ? <MarginNote className="mt-1 text-xl text-signal">coming later</MarginNote> : null}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Labs */}
        <section
          id="labs"
          aria-labelledby="labs-title"
          className="grid items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
        >
          <div className="flex flex-col gap-4 lg:sticky lg:top-28">
            <h2 id="labs-title" className="text-4xl font-bold sm:text-5xl">
              Send a packet
            </h2>
            <p className="text-lg text-muted">
              This diagram is live. Select a device to see what it does, or trace a packet across the network and read
              what happens at every hop.
            </p>
            <p className="text-muted">
              Inside, the subnetting lab gives you unlimited generated questions with worked answers, and a calculator
              that shows every bit.
            </p>
            <MarginNote arrow="right" className="hidden self-end lg:flex">
              go on, press Trace
            </MarginNote>
          </div>
          <Topology />
        </section>

        {/* Closing call to action */}
        {signedIn ? null : (
          <section className="flex flex-col items-start gap-6 border-t border-line pt-16">
            <h2 className="max-w-[16ch] text-5xl leading-[0.95] font-bold tracking-[-0.022em] [font-variation-settings:'opsz'_96,'wdth'_88] sm:text-6xl">
              Start with how a packet finds its way.
            </h2>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/signup" className="btn btn-primary btn-lg">
                Create an account
              </Link>
              <MarginNote arrow="left" arrowFirst>
                takes a minute
              </MarginNote>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
