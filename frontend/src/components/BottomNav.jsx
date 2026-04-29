import { Link, useLocation } from "react-router-dom";
import {
  ChartLineUp,
  Bell,
  ListBullets,
  Notebook,
  GraduationCap,
  ShieldCheck,
} from "@phosphor-icons/react";

const ITEMS = [
  { to: "/", label: "DASHBOARD", icon: ChartLineUp },
  { to: "/alerts", label: "ALERTS", icon: Bell },
  { to: "/backtesting", label: "BACKTESTING", icon: ListBullets },
  { to: "/diario", label: "DIARIO", icon: Notebook },
  { to: "/educacion", label: "EDUCACIÓN", icon: GraduationCap },
  { to: "/admin", label: "ADMIN", icon: ShieldCheck },
];

export default function BottomNav() {
  const { pathname } = useLocation();
  return (
    <nav
      data-testid="bottom-nav"
      className="h-10 border-t border-nx-border bg-nx-panel flex items-center justify-center gap-1 px-2"
    >
      {ITEMS.map((it) => {
        const active =
          it.to === "/"
            ? pathname === "/"
            : pathname === it.to || pathname.startsWith(it.to + "/");
        const Icon = it.icon;
        return (
          <Link
            key={it.to}
            to={it.to}
            data-testid={`nav-${it.label.toLowerCase()}`}
            className={`group flex items-center gap-1.5 px-3 h-7 nx-mono text-[10px] tracking-[0.18em] uppercase border transition-colors ${
              active
                ? "border-nx-gold/40 text-nx-gold bg-nx-gold/5"
                : "border-transparent text-nx-muted hover:text-nx-text hover:bg-nx-hover"
            }`}
          >
            <Icon size={13} weight={active ? "bold" : "regular"} />
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}
