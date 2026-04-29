import { useEffect, useState } from "react";
import api, { fmtPrice, fmtPct } from "../lib/api";
import Watchlist from "../components/Watchlist";
import TradingChart from "../components/TradingChart";
import SignalsPanel from "../components/SignalsPanel";
import GEXPanel from "../components/GEXPanel";
import OrderBookPanel from "../components/OrderBookPanel";
import { Crown } from "@phosphor-icons/react";

export default function Dashboard() {
  const [activeSymbol, setActiveSymbol] = useState("XAU/USD");
  const [quote, setQuote] = useState(null);

  useEffect(() => {
    let alive = true;
    const fetchQuote = async () => {
      try {
        const { data } = await api.get(`/market/quote/${encodeURIComponent(activeSymbol)}`);
        if (alive) setQuote(data);
      } catch (err) {
        console.error("dashboard quote fetch failed:", err);
      }
    };
    fetchQuote();
    const id = setInterval(fetchQuote, 2000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [activeSymbol]);

  const isPremium = activeSymbol === "XAU/USD";
  const isUp = (quote?.change_pct || 0) >= 0;
  const digits = quote?.digits || 2;

  return (
    <div className="flex-1 min-h-0 flex">
      <Watchlist activeSymbol={activeSymbol} onSelect={setActiveSymbol} />

      <main className="flex-1 min-w-0 flex flex-col">
        {/* Symbol header */}
        <div className="h-12 border-b border-nx-border bg-nx-panel px-4 flex items-center gap-4" data-testid="symbol-header">
          <div className="flex items-center gap-2">
            {isPremium && <Crown size={14} weight="fill" className="text-nx-gold" />}
            <span className="font-display font-bold text-base text-nx-text tracking-tight">
              {activeSymbol}
            </span>
            <span className="nx-mono text-[10px] text-nx-muted hidden md:inline">
              {quote?.name}
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="nx-mono text-lg font-semibold text-nx-text tabular-nums" data-testid="active-price">
              {fmtPrice(quote?.price, digits)}
            </span>
            <span
              className={`nx-mono text-xs ${isUp ? "text-nx-up" : "text-nx-down"}`}
              data-testid="active-change"
            >
              {fmtPct(quote?.change_pct)}
            </span>
          </div>
          <div className="hidden lg:flex gap-4 nx-mono text-[10px] text-nx-muted">
            <span>BID <span className="text-nx-up">{fmtPrice(quote?.bid, digits)}</span></span>
            <span>ASK <span className="text-nx-down">{fmtPrice(quote?.ask, digits)}</span></span>
            <span>HIGH <span className="text-nx-text">{fmtPrice(quote?.high_24h, digits)}</span></span>
            <span>LOW <span className="text-nx-text">{fmtPrice(quote?.low_24h, digits)}</span></span>
            <span>VOL <span className="text-nx-text">{(quote?.volume_24h || 0).toLocaleString()}</span></span>
          </div>
        </div>

        {/* key={activeSymbol} forces a clean unmount/remount on symbol change,
            preventing lightweight-charts DOM contamination across symbols. */}
        <TradingChart key={activeSymbol} symbol={activeSymbol} digits={digits} />
      </main>

      <aside
        data-testid="right-panel"
        className="w-[320px] shrink-0 border-l border-nx-border bg-nx-panel flex flex-col"
      >
        <SignalsPanel symbol={activeSymbol} />
        <GEXPanel symbol={activeSymbol} />
        <OrderBookPanel symbol={activeSymbol} />
      </aside>
    </div>
  );
}
