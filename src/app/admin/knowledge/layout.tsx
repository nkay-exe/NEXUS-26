import Link from "next/link";
import { requirePermission } from "@/modules/identity";

export default async function KnowledgeLayout({ children }: { children: React.ReactNode }) {
  const access = await requirePermission("knowledge.read_all", "/admin/knowledge");
  const links: [string, string, boolean][] = [
    ["/admin/knowledge", "Review queue", true],
    ["/admin/knowledge/sources", "Sources and licences", true],
    ["/admin/knowledge/upload", "Upload", access.can("knowledge.submit")],
    ["/admin/knowledge/search", "Search tester", true],
    ["/admin/knowledge/eval", "Evaluation", true],
  ];
  return (
    <div className="flex flex-col gap-2">
      <nav aria-label="Knowledge Core" className="flex flex-wrap gap-4 pt-2 text-sm text-muted">
        {links
          .filter(([, , show]) => show)
          .map(([href, label]) => (
            <Link key={href} href={href} className="hover:text-foreground hover:underline">
              {label}
            </Link>
          ))}
      </nav>
      {children}
    </div>
  );
}
