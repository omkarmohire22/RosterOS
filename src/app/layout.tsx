import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RosterOS · Intelligent Scheduling",
  description: "Deterministic roster engine with live validation and conflict resolution",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-screen bg-slate-50 text-slate-900">
        <div className="flex h-full">
          {/* Sidebar will be added in page-level layouts when needed */}
          <div className="flex-1 flex flex-col">
            {/* Navbar will be added in page-level layouts */}
            <main className="flex-1 overflow-auto">{children}</main>
          </div>
        </div>
      </body>
    </html>
  );
}
