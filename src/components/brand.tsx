/** The NEXUS 26 mark: three linked nodes, the smallest possible network. */
export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={className}>
      <defs>
        <linearGradient id="nx-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e27bff" />
          <stop offset="1" stopColor="#7f9bff" />
        </linearGradient>
      </defs>
      <path d="M5 17 12 5l7 12H5Z" fill="none" stroke="url(#nx-mark)" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="12" cy="5" r="2.7" fill="url(#nx-mark)" />
      <circle cx="5" cy="17" r="2.7" fill="#f4f1ff" />
      <circle cx="19" cy="17" r="2.7" fill="#f4f1ff" />
    </svg>
  );
}
