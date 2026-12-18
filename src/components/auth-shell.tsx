import { MarginNote } from "./margin-note";

const STOPS = ["Layers", "Ethernet", "IPv4", "Subnetting", "ARP", "Routing", "ICMP", "TCP and UDP"];

/**
 * The frame for sign-in, sign-up and account-recovery screens. The form is the only thing on a
 * phone. From lg up, the first course line runs down the left as a quiet reminder of where the
 * learner is headed; it is decoration (aria-hidden), not navigation.
 */
export function AuthShell({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main id="main" className="mx-auto grid w-full max-w-5xl items-start gap-16 px-5 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)]">
      <div aria-hidden="true" className="relative hidden pt-16 lg:block">
        <p className="mb-8 max-w-[18ch] font-[family-name:var(--font-display)] text-5xl leading-[1.02] font-semibold tracking-[-0.03em] [font-variation-settings:'opsz'_96]">
          The first line runs from layers to TCP.
        </p>
        <div className="relative pl-1">
          <div className="absolute top-3 bottom-3 left-[12px] w-[3px] rounded-full bg-gradient-to-b from-magenta via-accent to-blue opacity-80" />
          <ol className="relative flex flex-col gap-3.5">
            {STOPS.map((s, i) => (
              <li key={s} className="flex items-center gap-4">
                <span
                  className={`grid size-[22px] place-items-center rounded-full border-[3px] bg-background ${
                    i === 0 ? "border-magenta shadow-[0_0_0_5px_rgb(226_123_255/0.16)]" : "border-accent-strong/70"
                  }`}
                >
                  {i === 0 ? <span className="size-1.5 rounded-full bg-foreground" /> : null}
                </span>
                <span className={i === 0 ? "font-medium" : "text-muted"}>{s}</span>
              </li>
            ))}
          </ol>
          <MarginNote arrow="left" arrowFirst className="absolute top-0 left-36">
            you start here
          </MarginNote>
        </div>
      </div>

      <div className="flex w-full flex-col gap-6">
        <header className="flex flex-col gap-2">
          <h1 className="text-4xl leading-tight font-semibold">{title}</h1>
          {intro ? <div className="text-muted">{intro}</div> : null}
        </header>
        <div className="flex flex-col gap-5 rounded-2xl bg-surface p-6 shadow-[0_30px_80px_-40px_rgb(120_72_220/0.45)] sm:p-8">
          {children}
        </div>
      </div>
    </main>
  );
}
