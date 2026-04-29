import { useEffect, useState } from "react";
import api from "../lib/api";
import { Bell } from "@phosphor-icons/react";

const SYMBOLS_TO_WATCH = ["XAU/USD", "EUR/USD", "BTC/USD", "SPX", "NDX", "MSFT", "AAPL", "NVDA"];

export default function Alerts() {
  const [allSignals, setAllSignals] = useState([]);

  useEffect(() => {
    let alive = true;
    const fetchAll = async () => {
      const all = [];
      await Promise.all(
        SYMBOLS_TO_WATCH.map(async (sym) => {
          try {
            const { data } = await api.get("/signals/recent", { params: { symbol: sym, limit: 4 } });
            all.push(...data);
          } catch (err) {
            console.error(`alerts fetch failed for ${sym}:`, err);
          }
        })
      );
      if (alive) {
        all.sort((a, b) => new Date(b.ts || 0) - new Date(a.ts || 0));
        setAllSignals(all.slice(0, 60));
      }
    };
    fetchAll();
    const id = setInterval(fetchAll, 5000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  return (
    <div className="flex-1 overflow-y-auto nx-scroll bg-nx-bg">
      <div className="max-w-5xl mx-auto p-8">
        <div className="flex items-center gap-2 mb-2">
          <Bell size={18} className="text-nx-gold" />
          <span className="font-display text-[10px] uppercase tracking-[0.2em] text-nx-muted">
            Alerts Feed
          </span>
        </div>
        <h1 className="font-display font-black text-4xl text-nx-text tracking-tight">
          Real-time <span className="text-nx-gold">signals</span> across markets.
        </h1>

        <div className="border border-nx-border bg-nx-panel mt-8" data-testid="alerts-feed">
          <div className="grid grid-cols-[80px_120px_70px_1fr_80px_60px] px-3 py-2 nx-mono text-[9px] tracking-wider text-nx-muted border-b border-nx-border uppercase">
            <span>Symbol</span>
            <span>Type</span>
            <span>Dir</span>
            <span>Note</span>
            <span className="text-right">Price</span>
            <span className="text-right">When</span>
          </div>
          <div>
            {allSignals.map((s, i) => {
              const dirCls =
                s.direction === "BUY"
                  ? "text-nx-up"
                  : s.direction === "SELL"
                  ? "text-nx-down"
                  : s.direction === "ALERT"
                  ? "text-nx-gold"
                  : "text-nx-muted";
              return (
                <div
                  key={`${s.symbol}-${s.type}-${s.ts}-${i}`}
                  className="grid grid-cols-[80px_120px_70px_1fr_80px_60px] px-3 py-1.5 border-b border-nx-border/50 hover:bg-nx-hover"
                >
                  <span className="nx-mono text-[11px] text-nx-text">{s.symbol}</span>
                  <span className="nx-mono text-[10px] text-nx-text/80">{s.type}</span>
                  <span className={`nx-mono text-[10px] ${dirCls}`}>{s.direction}</span>
                  <span className="nx-mono text-[10px] text-nx-muted truncate">{s.note}</span>
                  <span className="nx-mono text-[10px] text-nx-text text-right">
                    {Number(s.price).toFixed(4)}
                  </span>
                  <span className="nx-mono text-[10px] text-nx-muted text-right">
                    {new Date(s.ts).toLocaleTimeString()}
                  </span>
                </div>
              );
            })}
            {allSignals.length === 0 && (
              <div className="px-3 py-12 text-center nx-mono text-[11px] text-nx-muted animate-pulse">
                Listening...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
