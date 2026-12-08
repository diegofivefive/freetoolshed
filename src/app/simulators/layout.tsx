/**
 * Simulators get the whole width: no ad slots or sidebar, so the simulator
 * has as much screen as possible. Each page shows its guide below the
 * simulator (ToolGuide with `inline`).
 */
export default function SimulatorsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
      <main className="min-w-0">{children}</main>
    </div>
  );
}
