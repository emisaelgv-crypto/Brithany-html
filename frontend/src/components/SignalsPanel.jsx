import { useEffect, useState } from "react";
import api from "../lib/api";
import { Lightning, ArrowUp, ArrowDown, Warning, Minus } from "@phosphor-icons/react";

const ICONS = {
  BUY: { Icon: ArrowUp, color: "text-nx-up", bg: "bg-nx-up/10", border: "border-nx-up/30" },
  SELL: { Icon: ArrowDown, color: "text-nx-down", bg: "bg-nx-down/10", border: "border-nx-down/30" },
  ALERT: { Icon: Warning, color: "text-nx-gold", bg: "bg-nx-gold/10", border: "border-nx-gold/30" },
  NEUTRAL: { Icon: Minus, color: "text-nx-muted", bg: "bg-nx-hover", border: "border-nx-border" },
};

function timeAgo(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  const s = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

export default function SignalsPanel({ symbol }) {
  const [signals, setSignals] = useState([]);

  useEffect(() => {
    let alive = true;
    const fetchData = async () => {
      try {
        const { data } = await api.get("/signals/recent", { params: { symbol, limit: 12 } });
        if (alive) setSignals(data);
      } catch (err) {
        console.error("signals fetch failed:", err);
      }
    };
    fetchData();
    const id = setInterval(fetchData, 4000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [symbol]);

  return (
    <div data-testid="signals-panel" className="border-b border-nx-border bg-nx-panel">
      <div className="px-3 py-2 border-b border-nx-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Lightning size={14} weight="fill" className="text-nx-gold" />
          <h3 className="font-display text-[11px] font-bold uppercase tracking-[0.18em] text-nx-text">
            Active Signals
          </h3>
        </div>
        <span className="nx-mono text-[10px] text-nx-muted">{symbol}</span>
      </div>
      <div className="max-h-[280px] overflow-y-auto nx-scroll">
        {signals.length === 0 && (
          <div className="px-3 py-6 nx-mono text-[10px] text-nx-muted text-center animate-pulse">
            Listening...
          </div>
        )}
        {signals.map((s, idx) => {
          const cfg = ICONS[s.direction] || ICONS.NEUTRAL;
          const Icon = cfg.Icon;
          return (
            <div
              key={`${s.type}-${idx}`}
              data-testid={`signal-row-${s.type}`}
              className={`px-3 py-2 border-b border-nx-border/50 flex items-start gap-2 ${cfg.bg}`}
            >
              <div className={`mt-0.5 w-5 h-5 flex items-center justify-center border ${cfg.border}`}>
                <Icon size={12} className={cfg.color} weight="bold" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className={`nx-mono text-[11px] font-semibold ${cfg.color}`}>
                    {s.type}
                  </span>
                  <span className={`nx-mono text-[9px] tracking-wider ${cfg.color}`}>
                    {s.direction}
                  </span>
                </div>
                <div className="nx-mono text-[10px] text-nx-text/80 truncate">{s.note}</div>
                <div className="flex items-center justify-between mt-0.5">
                  <span className="nx-mono text-[9px] text-nx-muted">@ {Number(s.price).toFixed(4)}</span>
                  <span className="nx-mono text-[9px] text-nx-muted">{timeAgo(s.ts)} ago</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
