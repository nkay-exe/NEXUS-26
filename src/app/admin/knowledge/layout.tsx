import { NavLink } from "@/components/nav-link";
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
    <div className="flex flex-col">
      <nav aria-label="Knowledge Core" className="mx-4 flex gap-1 overflow-x-auto pt-3 text-sm">
        {links
          .filter(([, , show]) => show)
          .map(([href, label]) => (
            <NavLink key={href} href={href} exact variant="sub">
              {label}
            </NavLink>
          ))}
      </nav>
      {children}
    </div>
  );
}
