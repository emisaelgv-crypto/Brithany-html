import { useEffect, useState } from "react";
import api from "../lib/api";
import { Plus, TrashSimple, Notebook } from "@phosphor-icons/react";

const initialForm = {
  symbol: "XAU/USD",
  direction: "BUY",
  entry: "",
  exit: "",
  size: 1,
  stop_loss: "",
  take_profit: "",
  notes: "",
};

export default function Journal() {
  const [entries, setEntries] = useState([]);
  const [stats, setStats] = useState(null);
  const [symbols, setSymbols] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const [a, b] = await Promise.all([api.get("/journal"), api.get("/journal/stats")]);
      setEntries(a.data);
      setStats(b.data);
    } catch (err) {
      console.error("journal load failed:", err);
    }
  };

  useEffect(() => {
    api.get("/market/symbols").then((r) => setSymbols(r.data));
    load();
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const payload = {
      ...form,
      entry: Number(form.entry),
      exit: form.exit === "" ? null : Number(form.exit),
      size: Number(form.size),
      stop_loss: form.stop_loss === "" ? null : Number(form.stop_loss),
      take_profit: form.take_profit === "" ? null : Number(form.take_profit),
    };
    try {
      await api.post("/journal", payload);
      setForm(initialForm);
      load();
    } catch (e) {
      setError(e.response?.data?.detail || "Error");
    }
  };

  const remove = async (id) => {
    await api.delete(`/journal/${id}`);
    load();
  };

  return (
    <div className="flex-1 overflow-y-auto nx-scroll bg-nx-bg">
      <div className="max-w-6xl mx-auto p-8">
        <div className="flex items-center gap-2 mb-2">
          <Notebook size={18} className="text-nx-gold" />
          <span className="font-display text-[10px] uppercase tracking-[0.2em] text-nx-muted">
            Trading Journal
          </span>
        </div>
        <h1 className="font-display font-black text-4xl text-nx-text tracking-tight">
          Tu <span className="text-nx-gold">diario</span> de operaciones.
        </h1>

        {stats && (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-2 mt-6">
            <Stat label="Total Trades" value={stats.total_trades} />
            <Stat label="Wins" value={stats.wins} positive />
            <Stat label="Losses" value={stats.losses} negative />
            <Stat label="Win Rate" value={`${stats.win_rate}%`} />
            <Stat label="Total P&L" value={stats.total_pnl} positive={stats.total_pnl >= 0} negative={stats.total_pnl < 0} />
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4 mt-8">
          <form
            onSubmit={submit}
            data-testid="journal-form"
            className="border border-nx-border bg-nx-panel p-4 space-y-3 h-fit"
          >
            <h3 className="font-display text-[10px] uppercase tracking-[0.2em] text-nx-muted">
              New entry
            </h3>
            <Field label="Symbol">
              <select
                data-testid="j-symbol"
                value={form.symbol}
                onChange={(e) => setForm({ ...form, symbol: e.target.value })}
                className="w-full bg-nx-bg border border-nx-border h-8 px-2 nx-mono text-xs text-nx-text"
              >
                {symbols.map((s) => (
                  <option key={s.symbol}>{s.symbol}</option>
                ))}
              </select>
            </Field>
            <Field label="Direction">
              <div className="grid grid-cols-2 gap-1">
                {["BUY", "SELL"].map((d) => (
                  <button
                    type="button"
                    key={d}
                    data-testid={`j-dir-${d}`}
                    onClick={() => setForm({ ...form, direction: d })}
                    className={`h-8 nx-mono text-[11px] border transition-colors ${
                      form.direction === d
                        ? d === "BUY"
                          ? "border-nx-up/40 text-nx-up bg-nx-up/10"
                          : "border-nx-down/40 text-nx-down bg-nx-down/10"
                        : "border-nx-border text-nx-muted"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Entry">
                <NumInput value={form.entry} onChange={(v) => setForm({ ...form, entry: v })} testid="j-entry" />
              </Field>
              <Field label="Exit">
                <NumInput value={form.exit} onChange={(v) => setForm({ ...form, exit: v })} testid="j-exit" />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Stop Loss">
                <NumInput value={form.stop_loss} onChange={(v) => setForm({ ...form, stop_loss: v })} testid="j-sl" />
              </Field>
              <Field label="Take Profit">
                <NumInput value={form.take_profit} onChange={(v) => setForm({ ...form, take_profit: v })} testid="j-tp" />
              </Field>
            </div>
            <Field label="Size">
              <NumInput value={form.size} onChange={(v) => setForm({ ...form, size: v })} testid="j-size" />
            </Field>
            <Field label="Notes">
              <textarea
                data-testid="j-notes"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                rows={3}
                className="w-full bg-nx-bg border border-nx-border px-2 py-1 nx-mono text-xs text-nx-text focus:outline-none focus:border-nx-focus"
              />
            </Field>
            {error && <div className="nx-mono text-[10px] text-nx-down">{String(error)}</div>}
            <button
              data-testid="j-submit"
              type="submit"
              className="w-full h-9 bg-nx-gold/10 hover:bg-nx-gold/20 border border-nx-gold/40 text-nx-gold font-display font-bold text-xs tracking-[0.15em] uppercase flex items-center justify-center gap-2"
            >
              <Plus size={13} /> ADD ENTRY
            </button>
          </form>

          <div className="border border-nx-border bg-nx-panel">
            <div className="grid grid-cols-[1fr_60px_70px_70px_70px_70px_30px] px-3 py-2 nx-mono text-[9px] tracking-wider text-nx-muted border-b border-nx-border uppercase">
              <span>Symbol / Notes</span>
              <span>Side</span>
              <span className="text-right">Entry</span>
              <span className="text-right">Exit</span>
              <span className="text-right">SL/TP</span>
              <span className="text-right">P&L</span>
              <span />
            </div>
            <div className="max-h-[600px] overflow-y-auto nx-scroll">
              {entries.length === 0 && (
                <div className="px-3 py-10 text-center nx-mono text-[11px] text-nx-muted">
                  No entries yet — log your first trade.
                </div>
              )}
              {entries.map((e) => {
                const pnlPos = (e.pnl || 0) >= 0;
                return (
                  <div
                    key={e.id}
                    data-testid={`j-row-${e.id}`}
                    className="grid grid-cols-[1fr_60px_70px_70px_70px_70px_30px] px-3 py-2 border-b border-nx-border/50 items-center hover:bg-nx-hover"
                  >
                    <div className="min-w-0">
                      <div className="nx-mono text-[12px] text-nx-text">{e.symbol}</div>
                      <div className="nx-mono text-[10px] text-nx-muted truncate">{e.notes || "—"}</div>
                    </div>
                    <div
                      className={`nx-mono text-[10px] ${
                        e.direction === "BUY" ? "text-nx-up" : "text-nx-down"
                      }`}
                    >
                      {e.direction}
                    </div>
                    <div className="nx-mono text-[10px] text-nx-text text-right">{e.entry}</div>
                    <div className="nx-mono text-[10px] text-nx-text text-right">{e.exit ?? "—"}</div>
                    <div className="nx-mono text-[10px] text-nx-muted text-right">
                      {e.stop_loss ?? "—"}/{e.take_profit ?? "—"}
                    </div>
                    <div
                      className={`nx-mono text-[10px] text-right ${
                        e.pnl == null ? "text-nx-muted" : pnlPos ? "text-nx-up" : "text-nx-down"
                      }`}
                    >
                      {e.pnl == null ? "—" : e.pnl}
                    </div>
                    <button
                      onClick={() => remove(e.id)}
                      className="text-nx-muted hover:text-nx-down"
                      data-testid={`j-del-${e.id}`}
                    >
                      <TrashSimple size={12} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <div className="nx-mono text-[10px] uppercase tracking-wider text-nx-muted mb-1">{label}</div>
      {children}
    </div>
  );
}

function NumInput({ value, onChange, testid }) {
  return (
    <input
      data-testid={testid}
      type="number"
      step="any"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full bg-nx-bg border border-nx-border h-8 px-2 nx-mono text-xs text-nx-text focus:outline-none focus:border-nx-focus"
    />
  );
}

function Stat({ label, value, positive, negative }) {
  return (
    <div className="border border-nx-border bg-nx-panel p-3">
      <div className="nx-mono text-[10px] uppercase tracking-wider text-nx-muted">{label}</div>
      <div
        className={`font-display text-xl font-bold ${
          positive ? "text-nx-up" : negative ? "text-nx-down" : "text-nx-text"
        }`}
      >
        {value}
      </div>
    </div>
  );
}
