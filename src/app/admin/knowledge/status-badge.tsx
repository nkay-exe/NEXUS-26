import { STATUS_LABELS, type VersionStatus } from "@/modules/knowledge/schemas";

const TONE: Record<VersionStatus, string> = {
  submitted: "border-line text-muted",
  processed: "border-accent/50 text-accent",
  reviewed: "border-accent text-accent",
  approved: "border-ok text-ok",
  retired: "border-line text-muted line-through",
};

export function StatusBadge({ status }: { status: VersionStatus }) {
  return (
    <span className={`inline-block rounded-full border px-2 py-0.5 text-xs whitespace-nowrap ${TONE[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}
