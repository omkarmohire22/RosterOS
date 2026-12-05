import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Roster Management System",
  description: "Scheduling engine with coverage validation and conflict explainability",
};

const links = [
  { href: "/", label: "Dashboard" },
  { href: "/data", label: "Data" },
  { href: "/roster", label: "Roster" },
  { href: "/changes", label: "Change Simulator" },
];

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-neutral-50 text-neutral-900">
        <header className="border-b bg-white sticky top-0 z-10">
          <div className="mx-auto max-w-[1400px] px-4 py-3 flex items-center gap-6">
            <Link href="/" className="font-bold text-lg tracking-tight">
              Roster<span className="text-blue-600">OS</span>
            </Link>
            <nav className="flex gap-1 text-sm">
              {links.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className="px-3 py-1.5 rounded-md hover:bg-neutral-100 text-neutral-700"
                >
                  {l.label}
                </Link>
              ))}
            </nav>
            <div className="ml-auto text-xs text-neutral-400 hidden sm:block">
              deterministic engine · independent validator
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1400px] w-full px-4 py-6 flex-1">{children}</main>
      </body>
    </html>
  );
}
