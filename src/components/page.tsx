const WIDTHS = {
  narrow: "max-w-md",
  default: "max-w-3xl",
  wide: "max-w-6xl",
} as const;

export function Page({
  title,
  intro,
  children,
  width = "default",
}: {
  title: string;
  intro?: React.ReactNode;
  children?: React.ReactNode;
  width?: keyof typeof WIDTHS;
}) {
  return (
    <main id="main" className={`mx-auto flex w-full ${WIDTHS[width]} flex-col gap-6 px-4 py-10 sm:py-14`}>
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
        {intro ? <div className="max-w-[65ch] text-muted">{intro}</div> : null}
      </header>
      {children}
    </main>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`panel flex flex-col gap-4 p-5 sm:p-6 ${className}`}>{children}</section>;
}
