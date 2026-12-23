/** The shed: a pegboard-blue gable with a marigold door. Same drawing as app/icon.svg. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path d="M16 2 30 12v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V12z" fill="#3355ea" />
      <path d="M10 30V18a1.5 1.5 0 0 1 1.5-1.5h9A1.5 1.5 0 0 1 22 18v12z" fill="#f9b233" />
      <circle cx="16" cy="10.5" r="2" fill="#fff" />
      <circle cx="19" cy="23.5" r="1.2" fill="#3a2a10" />
    </svg>
  );
}
