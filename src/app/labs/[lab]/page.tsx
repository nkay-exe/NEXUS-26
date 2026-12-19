import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Page } from "@/components/page";
import { requirePermission } from "@/modules/identity";
import { getSavedLab } from "@/modules/netsim/data";
import { getLab } from "@/modules/netsim/labs";
import { Workbench } from "./workbench";
import "./bench.css";

type Params = { params: Promise<{ lab: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const lab = getLab((await params).lab);
  return { title: lab ? lab.title : "Lab" };
}

export default async function LabPage({ params }: Params) {
  const { lab: slug } = await params;
  const lab = getLab(slug);
  if (!lab) notFound();
  await requirePermission("courses.learn", `/labs/${slug}`);
  const saved = await getSavedLab(slug);

  return (
    <Page width="wide" title={lab.title} intro={lab.summary}>
      <nav aria-label="Breadcrumb" className="-mt-2 text-sm text-muted">
        <Link href="/labs" className="link">
          Labs
        </Link>
        <span aria-hidden="true"> / </span>
        <span>{lab.title}</span>
      </nav>
      <details className="panel group p-5 sm:p-6" open={!saved}>
        <summary className="cursor-pointer font-semibold">
          Before you start
        </summary>
        <div className="mt-3 flex max-w-[70ch] flex-col gap-3 text-muted">
          {lab.briefing.map((p) => (
            <p key={p}>{p}</p>
          ))}
          <p className="text-sm">
            The simulator follows{" "}
            {lab.sources.map((s, i) => (
              <span key={s.url}>
                {i > 0 ? (i === lab.sources.length - 1 ? " and " : ", ") : null}
                <a
                  href={s.url}
                  className="link"
                  target="_blank"
                  rel="noreferrer"
                >
                  {s.label}
                </a>
              </span>
            ))}
            . It&apos;s a teaching model: it leaves out things like VLANs,
            spanning tree and ARP timeouts.
          </p>
        </div>
      </details>
      <Workbench
        slug={slug}
        saved={
          saved
            ? { topology: saved.work.topology, history: saved.work.history }
            : null
        }
        savedAnswers={saved?.work.answers ?? {}}
      />
    </Page>
  );
}
