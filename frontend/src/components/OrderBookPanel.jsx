import { useEffect, useState } from "react";
import api from "../lib/api";
import { Books } from "@phosphor-icons/react";

export default function OrderBookPanel({ symbol }) {
  const [book, setBook] = useState(null);

  useEffect(() => {
    let alive = true;
    const fetchData = async () => {
      try {
        const { data } = await api.get(`/market/orderbook/${encodeURIComponent(symbol)}`);
        if (alive) setBook(data);
      } catch (err) {
        console.error("orderbook fetch failed:", err);
      }
    };
    fetchData();
    const id = setInterval(fetchData, 1500);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [symbol]);

  if (!book) {
    return (
      <div data-testid="order-book-panel" className="bg-nx-panel flex-1 min-h-0 flex flex-col">
        <div className="px-3 py-2 border-b border-nx-border flex items-center gap-2">
          <Books size={14} className="text-nx-gold" />
          <h3 className="font-display text-[11px] font-bold uppercase tracking-[0.18em] text-nx-text">
            Order Book
          </h3>
        </div>
        <div className="flex-1 flex items-center justify-center nx-mono text-[10px] text-nx-muted animate-pulse">
          ...
        </div>
      </div>
    );
  }

  const maxBid = Math.max(...book.bids.map((b) => b.size));
  const maxAsk = Math.max(...book.asks.map((a) => a.size));
  const maxAny = Math.max(maxBid, maxAsk, 1);

  return (
    <div data-testid="order-book-panel" className="bg-nx-panel flex-1 min-h-0 flex flex-col">
      <div className="px-3 py-2 border-b border-nx-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Books size={14} className="text-nx-gold" />
          <h3 className="font-display text-[11px] font-bold uppercase tracking-[0.18em] text-nx-text">
            Order Book
          </h3>
        </div>
        <span
          className={`nx-mono text-[10px] ${
            book.imbalance > 0 ? "text-nx-up" : book.imbalance < 0 ? "text-nx-down" : "text-nx-muted"
          }`}
        >
          IMB {book.imbalance > 0 ? "+" : ""}
          {book.imbalance}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-px bg-nx-border flex-1 min-h-0 overflow-hidden">
        <div className="bg-nx-panel overflow-y-auto nx-scroll">
          <div className="grid grid-cols-2 px-2 py-1 nx-mono text-[9px] text-nx-muted tracking-wider sticky top-0 bg-nx-panel border-b border-nx-border">
            <span>BID</span>
            <span className="text-right">SIZE</span>
          </div>
          {book.bids.map((b, i) => (
            <div
              key={`bid-${b.price}-${i}`}
              className="relative grid grid-cols-2 px-2 py-0.5 hover:bg-nx-hover"
            >
              <div
                className="absolute right-0 top-0 bottom-0 bg-nx-up/15"
                style={{ width: `${(b.size / maxAny) * 100}%` }}
              />
              <span className="nx-mono text-[10px] text-nx-up relative">
                {Number(b.price).toFixed(4)}
              </span>
              <span className="nx-mono text-[10px] text-nx-text text-right relative">
                {b.size.toFixed(1)}
              </span>
            </div>
          ))}
        </div>
        <div className="bg-nx-panel overflow-y-auto nx-scroll">
          <div className="grid grid-cols-2 px-2 py-1 nx-mono text-[9px] text-nx-muted tracking-wider sticky top-0 bg-nx-panel border-b border-nx-border">
            <span>ASK</span>
            <span className="text-right">SIZE</span>
          </div>
          {book.asks.map((a, i) => (
            <div
              key={`ask-${a.price}-${i}`}
              className="relative grid grid-cols-2 px-2 py-0.5 hover:bg-nx-hover"
            >
              <div
                className="absolute left-0 top-0 bottom-0 bg-nx-down/15"
                style={{ width: `${(a.size / maxAny) * 100}%` }}
              />
              <span className="nx-mono text-[10px] text-nx-down relative">
                {Number(a.price).toFixed(4)}
              </span>
              <span className="nx-mono text-[10px] text-nx-text text-right relative">
                {a.size.toFixed(1)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
