/**
 * Adventures get the whole width, like simulators: no sidebar ad, so the map
 * has as much screen as possible.
 */
export default function AdventuresLayout({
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
