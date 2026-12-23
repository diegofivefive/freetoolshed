/** The shed: a walnut gable with brass doors. Same drawing as app/icon.svg. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path d="M16 2 30 12v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V12z" fill="#5f301f" />
      <path d="M10 30V18a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v12z" fill="#cfa551" />
      <path d="M16 17v13" stroke="#5f301f" strokeWidth="1" />
      <circle cx="14.2" cy="24" r=".9" fill="#2b150c" />
      <circle cx="17.8" cy="24" r=".9" fill="#2b150c" />
      <path d="M12.5 12.5h7" stroke="#cfa551" strokeWidth="1.6" />
    </svg>
  );
}
