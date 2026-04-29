import { useEffect, useState } from "react";
import api, { fmtPrice, fmtPct } from "../lib/api";
import { Crown, MagnifyingGlass } from "@phosphor-icons/react";

const CATEGORIES = [
  { id: "all", label: "ALL" },
  { id: "forex", label: "FX" },
  { id: "commodity", label: "CMDTY" },
  { id: "crypto", label: "CRYPTO" },
  { id: "index", label: "IDX" },
  { id: "stock", label: "STOCKS" },
];

function Sparkline({ data, color }) {
  if (!data || data.length === 0) return null;
  const w = 56;
  const h = 16;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const pts = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * w;
      const y = h - ((v - min) / range) * h;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0">
      <polyline fill="none" stroke={color} strokeWidth="1" points={pts} />
    </svg>
  );
}

export default function Watchlist({ activeSymbol, onSelect }) {
  const [quotes, setQuotes] = useState([]);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [prevPrices, setPrevPrices] = useState({});
  const [flash, setFlash] = useState({});

  useEffect(() => {
    let cancelled = false;
    const fetchQuotes = async () => {
      try {
        const { data } = await api.get("/market/quotes");
        if (cancelled) return;
        setQuotes((cur) => {
          // compute flashes
          const newFlash = {};
          data.forEach((q) => {
            const prev = cur.find((x) => x.symbol === q.symbol);
            if (prev) {
              if (q.price > prev.price) newFlash[q.symbol] = "up";
              else if (q.price < prev.price) newFlash[q.symbol] = "down";
            }
          });
          if (Object.keys(newFlash).length) {
            setFlash(newFlash);
            setTimeout(() => setFlash({}), 700);
          }
          return data;
        });
      } catch (err) {
        console.error("watchlist quotes fetch failed:", err);
      }
    };
    fetchQuotes();
    const id = setInterval(fetchQuotes, 3000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const filtered = quotes.filter((q) => {
    if (filter !== "all" && q.category !== filter) return false;
    if (search && !q.symbol.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <aside
      data-testid="watchlist"
      className="w-[280px] shrink-0 h-full flex flex-col border-r border-nx-border bg-nx-panel"
    >
      <div className="px-3 pt-3 pb-2 border-b border-nx-border">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-display text-[11px] font-bold uppercase tracking-[0.18em] text-nx-text">
            Watchlist
          </h2>
          <span className="nx-mono text-[10px] text-nx-muted">{filtered.length} / {quotes.length}</span>
        </div>
        <div className="relative">
          <MagnifyingGlass size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-nx-muted" />
          <input
            data-testid="watchlist-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="SEARCH"
            className="w-full bg-nx-bg border border-nx-border h-7 pl-6 pr-2 nx-mono text-[11px] text-nx-text placeholder:text-nx-dim focus:outline-none focus:border-nx-focus"
          />
        </div>
        <div className="flex gap-0.5 mt-2 overflow-x-auto nx-scroll">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              data-testid={`filter-${c.id}`}
              onClick={() => setFilter(c.id)}
              className={`px-2 h-5 nx-mono text-[9px] tracking-wider border whitespace-nowrap transition-colors ${
                filter === c.id
                  ? "border-nx-gold/40 text-nx-gold bg-nx-gold/5"
                  : "border-nx-border text-nx-muted hover:text-nx-text"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto nx-scroll">
        {filtered.length === 0 && (
          <div className="px-3 py-6 nx-mono text-[11px] text-nx-muted text-center">
            <div className="animate-pulse">Loading market data...</div>
          </div>
        )}
        {filtered.map((q) => {
          const isActive = q.symbol === activeSymbol;
          const isUp = q.change_pct >= 0;
          const isPremium = q.symbol === "XAU/USD";
          const flashCls =
            flash[q.symbol] === "up"
              ? "animate-flash-up"
              : flash[q.symbol] === "down"
              ? "animate-flash-down"
              : "";
          return (
            <button
              key={q.symbol}
              data-testid={`watchlist-row-${q.symbol.replace("/", "-")}`}
              onClick={() => onSelect(q.symbol)}
              className={`w-full text-left px-3 py-2 border-b border-nx-border/50 flex items-center gap-2 transition-colors ${flashCls} ${
                isActive
                  ? "bg-nx-hover border-l-2 border-l-nx-gold"
                  : "hover:bg-nx-hover border-l-2 border-l-transparent"
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  {isPremium && <Crown size={10} weight="fill" className="text-nx-gold" />}
                  <span className="nx-mono text-[12px] font-semibold text-nx-text truncate">
                    {q.symbol}
                  </span>
                </div>
                <div className="nx-mono text-[10px] text-nx-muted truncate">{q.name}</div>
              </div>
              <Sparkline data={q.sparkline} color={isUp ? "#00C853" : "#FF1744"} />
              <div className="text-right shrink-0">
                <div className="nx-mono text-[12px] text-nx-text">{fmtPrice(q.price, q.digits)}</div>
                <div
                  className={`nx-mono text-[10px] ${
                    isUp ? "text-nx-up" : "text-nx-down"
                  }`}
                >
                  {fmtPct(q.change_pct)}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
