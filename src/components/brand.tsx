/** The NEXUS 26 mark: three linked nodes, the smallest possible network. */
export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={className}>
      <path d="M5 17 12 5l7 12H5Z" fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.5" />
      <circle cx="12" cy="5" r="2.6" fill="var(--accent)" />
      <circle cx="5" cy="17" r="2.6" fill="currentColor" />
      <circle cx="19" cy="17" r="2.6" fill="currentColor" />
    </svg>
  );
}
