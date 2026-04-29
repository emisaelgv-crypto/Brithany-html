import { Link, useLocation, useNavigate } from "react-router-dom";
import { Bell, Gear, SignOut, UserCircle } from "@phosphor-icons/react";
import { useAuth } from "../contexts/AuthContext";

export default function TopBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const loc = useLocation();

  return (
    <header
      data-testid="top-bar"
      className="h-12 flex items-center justify-between px-4 border-b border-nx-border bg-nx-panel"
    >
      <Link to="/" className="flex items-center gap-2 group" data-testid="brand-link">
        <div className="w-7 h-7 flex items-center justify-center bg-nx-gold/10 border border-nx-gold/30">
          <span className="text-nx-gold font-display font-black text-sm">N</span>
        </div>
        <div className="leading-none">
          <div className="font-display font-black tracking-[0.18em] text-nx-text text-sm">
            NEXUS TRADE
          </div>
          <div className="nx-mono text-[10px] text-nx-muted tracking-wider">
            INSTITUTIONAL TERMINAL · v1.0
          </div>
        </div>
      </Link>

      <div className="hidden md:flex items-center gap-6 nx-mono text-[11px] text-nx-muted">
        <span className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-nx-up animate-live-dot" />
          LIVE FEED
        </span>
        <span className="hidden lg:inline">SESSION · {loc.pathname}</span>
      </div>

      <div className="flex items-center gap-3">
        <button
          data-testid="notifications-btn"
          className="text-nx-muted hover:text-nx-text transition-colors"
        >
          <Bell size={18} weight="regular" />
        </button>
        <button
          data-testid="settings-btn"
          className="text-nx-muted hover:text-nx-text transition-colors"
        >
          <Gear size={18} weight="regular" />
        </button>
        <div className="hidden sm:flex items-center gap-2 px-2 py-1 border border-nx-border">
          <UserCircle size={16} className="text-nx-muted" />
          <span className="nx-mono text-[11px] text-nx-text" data-testid="user-email">
            {user?.email || "guest"}
          </span>
        </div>
        <button
          data-testid="logout-btn"
          onClick={async () => {
            await logout();
            navigate("/login");
          }}
          className="text-nx-muted hover:text-nx-down transition-colors"
          title="Logout"
        >
          <SignOut size={18} />
        </button>
      </div>
    </header>
  );
}
