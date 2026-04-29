import { useAuth } from "../contexts/AuthContext";
import { ShieldCheck } from "@phosphor-icons/react";

export default function Admin() {
  const { user } = useAuth();
  return (
    <div className="flex-1 overflow-y-auto nx-scroll bg-nx-bg">
      <div className="max-w-4xl mx-auto p-8">
        <div className="flex items-center gap-2 mb-2">
          <ShieldCheck size={18} className="text-nx-gold" />
          <span className="font-display text-[10px] uppercase tracking-[0.2em] text-nx-muted">
            Admin Area
          </span>
        </div>
        <h1 className="font-display font-black text-4xl text-nx-text tracking-tight">
          Account & Profile.
        </h1>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-8">
          <Info label="Email" value={user?.email} />
          <Info label="Name" value={user?.name || "—"} />
          <Info label="Role" value={user?.role || "user"} />
          <Info label="Member since" value={user?.created_at ? new Date(user.created_at).toLocaleDateString() : "—"} />
        </div>

        <div className="border border-nx-border bg-nx-panel mt-6 p-5">
          <h3 className="font-display text-[10px] uppercase tracking-[0.2em] text-nx-muted mb-3">
            About this build
          </h3>
          <p className="nx-mono text-xs text-nx-text leading-relaxed">
            Esta es una build MVP de <span className="text-nx-gold">Nexus Trade</span>. Los datos
            de mercado están simulados con un random walk realista por activo. Las señales se
            calculan en tiempo real a partir de las velas del backend (VWAP+Spike, Order Book
            Imbalance, GEX, Z-Score). El módulo de backtesting ejecuta estrategias VWAP, RSI y
            Z-Score sobre los datos generados.
          </p>
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div className="border border-nx-border bg-nx-panel p-4">
      <div className="nx-mono text-[10px] uppercase tracking-wider text-nx-muted">{label}</div>
      <div className="nx-mono text-sm text-nx-text mt-1">{value || "—"}</div>
    </div>
  );
}
