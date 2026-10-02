import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

const TABS = [
  { to: "/", label: "Ana Sayfa" },
  { to: "/ekimlerim", label: "Ekimlerim" },
  { to: "/tohumlar", label: "Tohumlar" },
  { to: "/akis", label: "Akış" },
  { to: "/profil", label: "Profil" },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-paper">
      <div className="mx-auto min-h-screen w-full max-w-[440px] pb-24 text-soil">{children}</div>
      <nav className="glass fixed bottom-0 left-1/2 z-30 w-full max-w-[440px] -translate-x-1/2 border-t border-line/70">
        <div className="grid grid-cols-5 py-2">
          {TABS.map((t) => (
            <Link
              key={t.to}
              to={t.to}
              activeOptions={{ exact: t.to === "/" }}
              className="group flex flex-col items-center gap-1 py-1 text-soil-soft data-[status=active]:text-accent"
            >
              <span className="h-1.5 w-6 rounded-full bg-line group-data-[status=active]:bg-accent" />
              <span className="font-display text-[10px] font-semibold">{t.label}</span>
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}

export function PageHeader({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <header className="glass sticky top-0 z-20 border-b border-line/70 px-4 pb-3 pt-4">
      <div className="flex items-baseline justify-between">
        <h1 className="text-[22px] font-extrabold leading-none tracking-tight">{title}</h1>
        {right}
      </div>
    </header>
  );
}

export function SectionTitle({ title, meta }: { title: string; meta?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between">
      <h2 className="text-base font-bold tracking-tight">{title}</h2>
      {meta && <span className="font-mono text-[11px] text-soil-soft">{meta}</span>}
    </div>
  );
}
