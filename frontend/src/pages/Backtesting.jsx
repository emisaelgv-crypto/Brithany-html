import { useEffect, useMemo, useState } from "react";
import api from "../lib/api";
import { Play, ChartLineUp } from "@phosphor-icons/react";
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts";

const STRATEGIES = [
  { id: "vwap", label: "VWAP Cross" },
  { id: "rsi", label: "RSI 30/70" },
  { id: "zscore", label: "Z-Score Mean Reversion" },
];
const TIMEFRAMES = ["15m", "1h", "4h", "1D"];

export default function Backtesting() {
  const [symbols, setSymbols] = useState([]);
  const [symbol, setSymbol] = useState("XAU/USD");
  const [timeframe, setTimeframe] = useState("1h");
  const [strategy, setStrategy] = useState("vwap");
  const [capital, setCapital] = useState(10000);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get("/market/symbols").then((r) => setSymbols(r.data));
  }, []);

  const run = async () => {
    setLoading(true);
    try {
      const { data } = await api.post("/backtest", {
        symbol,
        timeframe,
        strategy,
        initial_capital: Number(capital),
      });
      setResult(data);
    } finally {
      setLoading(false);
    }
  };

  const equityData = useMemo(
    () =>
      result?.equity_curve?.map((p) => ({
        t: new Date(p.time * 1000).toLocaleDateString(),
        equity: Math.round(p.equity * 100) / 100,
      })) || [],
    [result]
  );

  return (
    <div className="flex-1 overflow-y-auto nx-scroll bg-nx-bg">
      <div className="max-w-6xl mx-auto p-8">
        <div className="flex items-center gap-2 mb-2">
          <ChartLineUp size={18} className="text-nx-gold" />
          <span className="font-display text-[10px] uppercase tracking-[0.2em] text-nx-muted">
            Backtesting Lab
          </span>
        </div>
        <h1 className="font-display font-black text-4xl text-nx-text tracking-tight">
          Test your <span className="text-nx-gold">edge</span>.
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-4 mt-8">
          <div className="border border-nx-border bg-nx-panel p-4 space-y-4 h-fit">
            <div>
              <label className="nx-mono text-[10px] uppercase tracking-wider text-nx-muted">
                Symbol
              </label>
              <select
                data-testid="bt-symbol"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                className="w-full mt-1 bg-nx-bg border border-nx-border h-9 px-2 nx-mono text-xs text-nx-text focus:outline-none focus:border-nx-focus"
              >
                {symbols.map((s) => (
                  <option key={s.symbol} value={s.symbol}>
                    {s.symbol} — {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="nx-mono text-[10px] uppercase tracking-wider text-nx-muted">
                Timeframe
              </label>
              <div className="flex gap-1 mt-1">
                {TIMEFRAMES.map((tf) => (
                  <button
                    key={tf}
                    data-testid={`bt-tf-${tf}`}
                    onClick={() => setTimeframe(tf)}
                    className={`flex-1 h-8 nx-mono text-[10px] border transition-colors ${
                      timeframe === tf
                        ? "border-nx-gold/50 text-nx-gold bg-nx-gold/5"
                        : "border-nx-border text-nx-muted hover:text-nx-text"
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="nx-mono text-[10px] uppercase tracking-wider text-nx-muted">
                Strategy
              </label>
              <div className="space-y-1 mt-1">
                {STRATEGIES.map((s) => (
                  <button
                    key={s.id}
                    data-testid={`bt-strat-${s.id}`}
                    onClick={() => setStrategy(s.id)}
                    className={`w-full h-8 nx-mono text-[10px] uppercase tracking-wider border transition-colors text-left px-2 ${
                      strategy === s.id
                        ? "border-nx-gold/50 text-nx-gold bg-nx-gold/5"
                        : "border-nx-border text-nx-muted hover:text-nx-text"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="nx-mono text-[10px] uppercase tracking-wider text-nx-muted">
                Initial Capital
              </label>
              <input
                data-testid="bt-capital"
                type="number"
                value={capital}
                onChange={(e) => setCapital(e.target.value)}
                className="w-full mt-1 bg-nx-bg border border-nx-border h-9 px-2 nx-mono text-xs text-nx-text focus:outline-none focus:border-nx-focus"
              />
            </div>

            <button
              data-testid="bt-run"
              disabled={loading}
              onClick={run}
              className="w-full h-10 bg-nx-gold/10 hover:bg-nx-gold/20 border border-nx-gold/40 text-nx-gold font-display font-bold text-sm tracking-[0.15em] uppercase flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Play size={14} weight="fill" />
              {loading ? "RUNNING..." : "RUN BACKTEST"}
            </button>
          </div>

          <div className="space-y-4">
            {!result && (
              <div className="border border-nx-border bg-nx-panel p-12 text-center">
                <div className="font-display text-lg text-nx-muted mb-2">No simulation yet</div>
                <p className="nx-mono text-[11px] text-nx-muted">
                  Configure your strategy on the left and click RUN BACKTEST to see results.
                </p>
              </div>
            )}
            {result && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
                  <Stat label="P&L" value={`$${result.pnl.toFixed(2)}`} positive={result.pnl >= 0} />
                  <Stat label="Return" value={`${result.return_pct.toFixed(2)}%`} positive={result.return_pct >= 0} />
                  <Stat label="Sharpe" value={result.sharpe.toFixed(2)} positive={result.sharpe >= 0} />
                  <Stat label="Max DD" value={`${result.max_drawdown_pct.toFixed(2)}%`} positive={false} />
                  <Stat label="Trades" value={result.num_trades} positive={true} />
                </div>
                <div className="border border-nx-border bg-nx-panel p-4">
                  <h3 className="font-display text-[10px] uppercase tracking-[0.2em] text-nx-muted mb-3">
                    Equity curve
                  </h3>
                  <div className="h-[300px]" data-testid="bt-chart">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={equityData}>
                        <XAxis dataKey="t" tick={{ fill: "#8B949E", fontSize: 10 }} />
                        <YAxis tick={{ fill: "#8B949E", fontSize: 10 }} domain={["auto", "auto"]} />
                        <Tooltip
                          contentStyle={{ background: "#161B22", border: "1px solid #30363D", fontSize: 11 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="equity"
                          stroke="#FFD700"
                          strokeWidth={1.5}
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, positive }) {
  return (
    <div className="border border-nx-border bg-nx-panel p-3">
      <div className="nx-mono text-[10px] uppercase tracking-wider text-nx-muted">{label}</div>
      <div
        className={`font-display text-xl font-bold ${
          positive ? "text-nx-up" : "text-nx-down"
        }`}
      >
        {value}
      </div>
    </div>
  );
}
