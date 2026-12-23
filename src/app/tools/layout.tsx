/** Tools get the full width; <ToolPage> lays out everything else. */
export default function ToolsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="mx-auto w-full max-w-[108rem] flex-1 px-4 py-6 sm:px-6 lg:px-8">
      <main className="min-w-0">{children}</main>
    </div>
  );
}
