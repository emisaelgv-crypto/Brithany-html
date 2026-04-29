import { useEffect, useState } from "react";
import api from "../lib/api";
import { Target } from "@phosphor-icons/react";

export default function GEXPanel({ symbol }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    let alive = true;
    const fetchData = async () => {
      try {
        const { data: d } = await api.get(`/signals/gex/${encodeURIComponent(symbol)}`);
        if (alive) setData(d);
      } catch (err) {
        console.error("GEX fetch failed:", err);
      }
    };
    fetchData();
    const id = setInterval(fetchData, 5000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [symbol]);

  const max = data ? Math.max(...data.strikes.map((s) => Math.abs(s.gex)), 1) : 1;

  return (
    <div data-testid="gex-panel" className="border-b border-nx-border bg-nx-panel">
      <div className="px-3 py-2 border-b border-nx-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Target size={14} className="text-nx-gold" />
          <h3 className="font-display text-[11px] font-bold uppercase tracking-[0.18em] text-nx-text">
            GEX Strikes
          </h3>
        </div>
        {data && (
          <span className="nx-mono text-[10px] text-nx-muted">
            spot {Number(data.spot).toFixed(2)}
          </span>
        )}
      </div>
      <div className="px-2 py-1">
        {!data && <div className="px-2 py-3 nx-mono text-[10px] text-nx-muted animate-pulse">...</div>}
        {data?.strikes.map((s, i) => {
          const width = (Math.abs(s.gex) / max) * 100;
          const isPos = s.gex >= 0;
          return (
            <div
              key={i}
              data-testid={`gex-strike-${s.strike}`}
              className="relative px-2 py-1 flex items-center justify-between hover:bg-nx-hover"
            >
              <div
                className={`absolute inset-y-0 ${isPos ? "left-1/2" : "right-1/2"} ${
                  isPos ? "bg-nx-up/15" : "bg-nx-down/15"
                }`}
                style={{ width: `${width / 2}%` }}
              />
              <span className="nx-mono text-[11px] text-nx-text relative">
                {Number(s.strike).toFixed(2)}
              </span>
              <span
                className={`nx-mono text-[11px] relative ${
                  isPos ? "text-nx-up" : "text-nx-down"
                }`}
              >
                {isPos ? "+" : ""}
                {Number(s.gex).toFixed(2)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
