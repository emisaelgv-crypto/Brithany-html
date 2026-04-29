import { useEffect, useRef, useState, useCallback } from "react";
import { createChart, CandlestickSeries, LineSeries, HistogramSeries } from "lightweight-charts";
import api from "../lib/api";
import {
  Ruler,
  PencilSimple,
  Rectangle,
  TextT,
  TrashSimple,
  ArrowsCounterClockwise,
} from "@phosphor-icons/react";

const TIMEFRAMES = ["1m", "5m", "15m", "1h", "4h", "1D", "1W"];
const INDICATORS = [
  { id: "ema20", label: "EMA 20", color: "#FFD700" },
  { id: "ema50", label: "EMA 50", color: "#007AFF" },
  { id: "ema200", label: "EMA 200", color: "#8B949E" },
  { id: "vwap", label: "VWAP", color: "#FF1744" },
  { id: "bb", label: "BOLL", color: "#00C853" },
  { id: "rsi", label: "RSI", color: "#FFD700", panel: true },
  { id: "macd", label: "MACD", color: "#007AFF", panel: true },
];

// ---------- Indicator math ----------
function ema(values, period) {
  const k = 2 / (period + 1);
  const out = new Array(values.length).fill(NaN);
  let prev;
  values.forEach((v, i) => {
    if (i === 0) {
      prev = v;
      out[i] = v;
    } else {
      prev = v * k + prev * (1 - k);
      out[i] = prev;
    }
  });
  return out;
}

function vwapSeries(candles) {
  let num = 0;
  let den = 0;
  return candles.map((c) => {
    const tp = (c.high + c.low + c.close) / 3;
    num += tp * c.volume;
    den += c.volume;
    return den ? num / den : c.close;
  });
}

function bollinger(values, period = 20, mult = 2) {
  const upper = new Array(values.length).fill(NaN);
  const lower = new Array(values.length).fill(NaN);
  const middle = new Array(values.length).fill(NaN);
  for (let i = period - 1; i < values.length; i++) {
    const win = values.slice(i - period + 1, i + 1);
    const mean = win.reduce((a, b) => a + b, 0) / period;
    const variance = win.reduce((a, b) => a + (b - mean) ** 2, 0) / period;
    const sd = Math.sqrt(variance);
    middle[i] = mean;
    upper[i] = mean + mult * sd;
    lower[i] = mean - mult * sd;
  }
  return { upper, middle, lower };
}

function rsiSeries(closes, period = 14) {
  if (closes.length < period + 1) return closes.map(() => 50);
  const out = new Array(closes.length).fill(50);
  let avgG = 0;
  let avgL = 0;
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1];
    avgG += Math.max(d, 0);
    avgL += Math.max(-d, 0);
  }
  avgG /= period;
  avgL /= period;
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    avgG = (avgG * (period - 1) + Math.max(d, 0)) / period;
    avgL = (avgL * (period - 1) + Math.max(-d, 0)) / period;
    const rs = avgL ? avgG / avgL : 999;
    out[i] = 100 - 100 / (1 + rs);
  }
  return out;
}

function macdSeries(closes) {
  const fast = ema(closes, 12);
  const slow = ema(closes, 26);
  const macd = closes.map((_, i) => fast[i] - slow[i]);
  const signal = ema(macd, 9);
  const hist = macd.map((m, i) => m - signal[i]);
  return { macd, signal, hist };
}

// ---------- Component ----------
export default function TradingChart({ symbol, digits = 2 }) {
  const containerRef = useRef(null);
  const rsiRef = useRef(null);
  const macdRef = useRef(null);
  const chartRef = useRef(null);
  const candleSeriesRef = useRef(null);
  const indicatorSeriesRef = useRef({});
  const rsiChartRef = useRef(null);
  const macdChartRef = useRef(null);
  const overlayRef = useRef(null);

  const [timeframe, setTimeframe] = useState("1h");
  const [activeIndicators, setActiveIndicators] = useState({
    ema20: true,
    ema50: true,
    ema200: false,
    vwap: true,
    bb: false,
    rsi: true,
    macd: false,
  });
  const [drawTool, setDrawTool] = useState(null); // null | 'hline' | 'rect'
  const [shapes, setShapes] = useState([]); // {id, type, time1, price1, time2, price2, label}
  const [draftRect, setDraftRect] = useState(null);
  const [candles, setCandles] = useState([]);
  const [hover, setHover] = useState(null);

  // Init chart
  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      autoSize: true,
      localization: { locale: "en-US" },
      layout: {
        background: { color: "#161B22" },
        textColor: "#8B949E",
        fontFamily: "JetBrains Mono, monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: "#21262D" },
        horzLines: { color: "#21262D" },
      },
      rightPriceScale: { borderColor: "#30363D" },
      timeScale: { borderColor: "#30363D", timeVisible: true, secondsVisible: false },
      crosshair: { mode: 1 },
    });
    chartRef.current = chart;
    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#00C853",
      downColor: "#FF1744",
      borderUpColor: "#00C853",
      borderDownColor: "#FF1744",
      wickUpColor: "#00C853",
      wickDownColor: "#FF1744",
      priceFormat: { type: "price", precision: digits, minMove: Math.pow(10, -digits) },
    });
    candleSeriesRef.current = candleSeries;

    chart.subscribeCrosshairMove((param) => {
      if (!param || !param.time || !param.point) {
        setHover(null);
        return;
      }
      const p = param.seriesData.get(candleSeries);
      if (p) {
        setHover({ time: param.time, ...p });
      }
    });

    const ro = new ResizeObserver(() => chart.timeScale().fitContent());
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      try { chart.remove(); } catch (err) { console.warn("chart.remove failed:", err); }
      chartRef.current = null;
      candleSeriesRef.current = null;
      indicatorSeriesRef.current = {};
    };
    // Chart is created once per (symbol via parent key). Digits applied at mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Init RSI chart — only when toggled ON, so the DOM ref must exist.
  // We always mount the rsiRef div (just collapsed) so this effect can run safely.
  useEffect(() => {
    if (!activeIndicators.rsi) {
      // Tear down if exists
      if (rsiChartRef.current) {
        try { rsiChartRef.current.remove(); } catch (err) { console.warn("rsi remove:", err); }
        rsiChartRef.current = null;
        delete indicatorSeriesRef.current.rsi;
      }
      return;
    }
    if (rsiChartRef.current || !rsiRef.current) return;
    const c = createChart(rsiRef.current, {
      autoSize: true,
      localization: { locale: "en-US" },
      layout: {
        background: { color: "#161B22" },
        textColor: "#8B949E",
        fontFamily: "JetBrains Mono, monospace",
        fontSize: 10,
      },
      grid: { vertLines: { color: "#21262D" }, horzLines: { color: "#21262D" } },
      rightPriceScale: { borderColor: "#30363D" },
      timeScale: { borderColor: "#30363D", visible: false },
    });
    rsiChartRef.current = c;
    return () => {
      if (rsiChartRef.current === c) {
        try { c.remove(); } catch (err) { console.warn("rsi cleanup:", err); }
        rsiChartRef.current = null;
        delete indicatorSeriesRef.current.rsi;
      }
    };
  }, [activeIndicators.rsi]);

  useEffect(() => {
    if (!activeIndicators.macd) {
      if (macdChartRef.current) {
        try { macdChartRef.current.remove(); } catch (err) { console.warn("macd remove:", err); }
        macdChartRef.current = null;
        delete indicatorSeriesRef.current.macd_line;
        delete indicatorSeriesRef.current.macd_sig;
        delete indicatorSeriesRef.current.macd_hist;
      }
      return;
    }
    if (macdChartRef.current || !macdRef.current) return;
    const c = createChart(macdRef.current, {
      autoSize: true,
      localization: { locale: "en-US" },
      layout: {
        background: { color: "#161B22" },
        textColor: "#8B949E",
        fontFamily: "JetBrains Mono, monospace",
        fontSize: 10,
      },
      grid: { vertLines: { color: "#21262D" }, horzLines: { color: "#21262D" } },
      rightPriceScale: { borderColor: "#30363D" },
      timeScale: { borderColor: "#30363D", visible: false },
    });
    macdChartRef.current = c;
    return () => {
      if (macdChartRef.current === c) {
        try { c.remove(); } catch (err) { console.warn("macd cleanup:", err); }
        macdChartRef.current = null;
        delete indicatorSeriesRef.current.macd_line;
        delete indicatorSeriesRef.current.macd_sig;
        delete indicatorSeriesRef.current.macd_hist;
      }
    };
  }, [activeIndicators.macd]);

  // Sync time scales
  useEffect(() => {
    if (!chartRef.current) return;
    const main = chartRef.current.timeScale();
    const sync = (other) => {
      if (!other) return;
      const range = main.getVisibleLogicalRange();
      if (range) other.timeScale().setVisibleLogicalRange(range);
    };
    const sub = main.subscribeVisibleLogicalRangeChange(() => {
      sync(rsiChartRef.current);
      sync(macdChartRef.current);
    });
    return () => {
      // lightweight-charts cleanup
      try { main.unsubscribeVisibleLogicalRangeChange?.(sub); } catch (err) { console.warn("unsubscribe failed:", err); }
    };
  }, [activeIndicators.rsi, activeIndicators.macd]);

  // Fetch candles when symbol/timeframe change. Use mounted ref to avoid
  // setState after unmount (which is what triggered the lightweight-charts
  // insertBefore DOM error when the user clicked rapidly between symbols).
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const loadCandles = useCallback(async () => {
    if (!symbol) return;
    try {
      const { data } = await api.get(`/market/candles/${encodeURIComponent(symbol)}`, {
        params: { timeframe, limit: 300 },
      });
      if (mountedRef.current) setCandles(data.candles);
    } catch (err) {
      console.error(`candles fetch failed (${symbol} ${timeframe}):`, err);
    }
  }, [symbol, timeframe]);

  useEffect(() => {
    loadCandles();
    const id = setInterval(loadCandles, 3000);
    return () => clearInterval(id);
  }, [loadCandles]);

  // Push candles to series + recompute indicators
  useEffect(() => {
    if (!candleSeriesRef.current || candles.length === 0) return;
    candleSeriesRef.current.setData(candles);
    const closes = candles.map((c) => c.close);

    // EMA series
    const ensureLine = (key, color, lineWidth = 1) => {
      if (!chartRef.current) return null;
      if (!indicatorSeriesRef.current[key]) {
        indicatorSeriesRef.current[key] = chartRef.current.addSeries(LineSeries, {
          color,
          lineWidth,
          priceLineVisible: false,
          lastValueVisible: false,
        });
      }
      return indicatorSeriesRef.current[key];
    };
    const removeLine = (key) => {
      if (indicatorSeriesRef.current[key] && chartRef.current) {
        try { chartRef.current.removeSeries(indicatorSeriesRef.current[key]); } catch (err) { console.warn("removeSeries failed:", err); }
        delete indicatorSeriesRef.current[key];
      }
    };

    [
      { id: "ema20", period: 20, color: "#FFD700" },
      { id: "ema50", period: 50, color: "#007AFF" },
      { id: "ema200", period: 200, color: "#8B949E" },
    ].forEach(({ id, period, color }) => {
      if (activeIndicators[id]) {
        const series = ensureLine(id, color);
        const e = ema(closes, period);
        const data = candles.map((c, i) => ({ time: c.time, value: e[i] })).filter((d) => !isNaN(d.value));
        series?.setData(data);
      } else removeLine(id);
    });

    if (activeIndicators.vwap) {
      const series = ensureLine("vwap", "#FF1744");
      const v = vwapSeries(candles);
      series?.setData(candles.map((c, i) => ({ time: c.time, value: v[i] })));
    } else removeLine("vwap");

    if (activeIndicators.bb) {
      const { upper, middle, lower } = bollinger(closes, 20, 2);
      const u = ensureLine("bb_u", "#00C853");
      const m = ensureLine("bb_m", "#8B949E");
      const l = ensureLine("bb_l", "#00C853");
      u?.setData(candles.map((c, i) => ({ time: c.time, value: upper[i] })).filter((d) => !isNaN(d.value)));
      m?.setData(candles.map((c, i) => ({ time: c.time, value: middle[i] })).filter((d) => !isNaN(d.value)));
      l?.setData(candles.map((c, i) => ({ time: c.time, value: lower[i] })).filter((d) => !isNaN(d.value)));
    } else {
      removeLine("bb_u");
      removeLine("bb_m");
      removeLine("bb_l");
    }

    // RSI sub-chart
    if (activeIndicators.rsi && rsiChartRef.current) {
      if (!indicatorSeriesRef.current.rsi) {
        indicatorSeriesRef.current.rsi = rsiChartRef.current.addSeries(LineSeries, {
          color: "#FFD700",
          lineWidth: 1,
          priceLineVisible: false,
        });
      }
      const r = rsiSeries(closes, 14);
      indicatorSeriesRef.current.rsi.setData(
        candles.map((c, i) => ({ time: c.time, value: r[i] }))
      );
    }

    // MACD sub-chart
    if (activeIndicators.macd && macdChartRef.current) {
      const { macd, signal, hist } = macdSeries(closes);
      if (!indicatorSeriesRef.current.macd_line) {
        indicatorSeriesRef.current.macd_line = macdChartRef.current.addSeries(LineSeries, {
          color: "#FFD700",
          lineWidth: 1,
          priceLineVisible: false,
        });
      }
      if (!indicatorSeriesRef.current.macd_sig) {
        indicatorSeriesRef.current.macd_sig = macdChartRef.current.addSeries(LineSeries, {
          color: "#FF1744",
          lineWidth: 1,
          priceLineVisible: false,
        });
      }
      if (!indicatorSeriesRef.current.macd_hist) {
        indicatorSeriesRef.current.macd_hist = macdChartRef.current.addSeries(HistogramSeries, {
          priceFormat: { type: "volume" },
        });
      }
      indicatorSeriesRef.current.macd_line.setData(
        candles.map((c, i) => ({ time: c.time, value: macd[i] })).filter((d) => !isNaN(d.value))
      );
      indicatorSeriesRef.current.macd_sig.setData(
        candles.map((c, i) => ({ time: c.time, value: signal[i] })).filter((d) => !isNaN(d.value))
      );
      indicatorSeriesRef.current.macd_hist.setData(
        candles
          .map((c, i) => ({
            time: c.time,
            value: hist[i],
            color: hist[i] >= 0 ? "rgba(0,200,83,0.6)" : "rgba(255,23,68,0.6)",
          }))
          .filter((d) => !isNaN(d.value))
      );
    }
  }, [candles, activeIndicators]);

  // Drawing overlay logic
  const handleOverlayClick = (e) => {
    if (!drawTool || !chartRef.current || !candleSeriesRef.current) return;
    const rect = overlayRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const time = chartRef.current.timeScale().coordinateToTime(x);
    const price = candleSeriesRef.current.coordinateToPrice(y);
    if (!time || price == null) return;

    if (drawTool === "hline") {
      const id = `s_${Date.now()}`;
      setShapes((s) => [...s, { id, type: "hline", price1: price, label: "Level" }]);
      setDrawTool(null);
    } else if (drawTool === "rect") {
      if (!draftRect) {
        setDraftRect({ time1: time, price1: price });
      } else {
        const id = `s_${Date.now()}`;
        const isBuy = price > draftRect.price1;
        setShapes((s) => [
          ...s,
          {
            id,
            type: "rect",
            time1: draftRect.time1,
            time2: time,
            price1: draftRect.price1,
            price2: price,
            label: isBuy ? "TP / Buy Limit" : "Stop Loss",
          },
        ]);
        setDraftRect(null);
        setDrawTool(null);
      }
    }
  };

  // Render shapes via priceLines
  useEffect(() => {
    if (!candleSeriesRef.current) return;
    const series = candleSeriesRef.current;
    // clear existing - track per shape
    const created = {};
    shapes.forEach((sh) => {
      if (sh.type === "hline") {
        const pl = series.createPriceLine({
          price: sh.price1,
          color: "#FFD700",
          lineWidth: 1,
          lineStyle: 2,
          axisLabelVisible: true,
          title: sh.label,
        });
        created[sh.id] = [pl];
      } else if (sh.type === "rect") {
        const top = Math.max(sh.price1, sh.price2);
        const bot = Math.min(sh.price1, sh.price2);
        const isBuy = sh.label.includes("TP") || sh.label.includes("Buy");
        const color = isBuy ? "#00C853" : "#FF1744";
        const pl1 = series.createPriceLine({
          price: top,
          color,
          lineWidth: 1,
          lineStyle: 0,
          axisLabelVisible: true,
          title: `${sh.label} ▲ ${top.toFixed(digits)}`,
        });
        const pl2 = series.createPriceLine({
          price: bot,
          color,
          lineWidth: 1,
          lineStyle: 0,
          axisLabelVisible: true,
          title: `${sh.label} ▼ ${bot.toFixed(digits)}`,
        });
        created[sh.id] = [pl1, pl2];
      }
    });
    return () => {
      Object.values(created).forEach((arr) =>
        arr.forEach((pl) => {
          try { series.removePriceLine(pl); } catch (err) { console.warn("removePriceLine failed:", err); }
        })
      );
    };
  }, [shapes, digits]);

  const toggleIndicator = (id) =>
    setActiveIndicators((cur) => ({ ...cur, [id]: !cur[id] }));

  return (
    <div className="flex-1 min-w-0 h-full flex flex-col bg-nx-panel">
      {/* Toolbar */}
      <div className="h-10 px-3 border-b border-nx-border flex items-center gap-3">
        <div className="flex items-center gap-1.5">
          <span className="nx-mono text-[10px] text-nx-muted tracking-wider">DRAW</span>
          {[
            { id: "hline", icon: Ruler, title: "Horizontal line" },
            { id: "rect", icon: Rectangle, title: "Rectangle (SL/TP/Buy Limit)" },
          ].map(({ id, icon: Icon, title }) => (
            <button
              key={id}
              data-testid={`tool-${id}`}
              onClick={() => setDrawTool((d) => (d === id ? null : id))}
              title={title}
              className={`w-7 h-7 flex items-center justify-center border transition-colors ${
                drawTool === id
                  ? "border-nx-gold text-nx-gold bg-nx-gold/10"
                  : "border-nx-border text-nx-muted hover:text-nx-text"
              }`}
            >
              <Icon size={14} />
            </button>
          ))}
          <button
            data-testid="tool-clear"
            onClick={() => setShapes([])}
            title="Clear drawings"
            className="w-7 h-7 flex items-center justify-center border border-nx-border text-nx-muted hover:text-nx-down transition-colors"
          >
            <TrashSimple size={14} />
          </button>
        </div>

        <div className="h-5 w-px bg-nx-border" />

        <div className="flex items-center gap-0.5">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf}
              data-testid={`tf-${tf}`}
              onClick={() => setTimeframe(tf)}
              className={`px-2 h-7 nx-mono text-[10px] tracking-wider border transition-colors ${
                timeframe === tf
                  ? "border-nx-gold/50 text-nx-gold bg-nx-gold/5"
                  : "border-transparent text-nx-muted hover:text-nx-text"
              }`}
            >
              {tf}
            </button>
          ))}
        </div>

        <div className="h-5 w-px bg-nx-border" />

        <div className="flex items-center gap-1 overflow-x-auto nx-scroll">
          {INDICATORS.map((ind) => (
            <button
              key={ind.id}
              data-testid={`ind-${ind.id}`}
              onClick={() => toggleIndicator(ind.id)}
              className={`px-2 h-6 nx-mono text-[10px] border transition-colors whitespace-nowrap ${
                activeIndicators[ind.id]
                  ? "border-nx-gold/40 text-nx-gold bg-nx-gold/5"
                  : "border-nx-border text-nx-muted hover:text-nx-text"
              }`}
            >
              {ind.label}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-3">
          {hover && (
            <div className="hidden md:flex gap-3 nx-mono text-[10px] text-nx-muted">
              <span>O <span className="text-nx-text">{Number(hover.open).toFixed(digits)}</span></span>
              <span>H <span className="text-nx-up">{Number(hover.high).toFixed(digits)}</span></span>
              <span>L <span className="text-nx-down">{Number(hover.low).toFixed(digits)}</span></span>
              <span>C <span className="text-nx-text">{Number(hover.close).toFixed(digits)}</span></span>
            </div>
          )}
          <button
            data-testid="reload-chart"
            onClick={loadCandles}
            className="text-nx-muted hover:text-nx-text"
            title="Reload"
          >
            <ArrowsCounterClockwise size={14} />
          </button>
        </div>
      </div>

      {/* Chart container */}
      <div className="flex-1 relative">
        <div ref={containerRef} data-testid="main-chart" className="absolute inset-0" />
        <div
          ref={overlayRef}
          onClick={handleOverlayClick}
          className={`absolute inset-0 ${drawTool ? "cursor-crosshair" : "pointer-events-none"}`}
          style={{ zIndex: 5 }}
        />
        {drawTool && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 nx-mono text-[10px] text-nx-gold bg-nx-bg/90 border border-nx-gold/40 px-2 py-1 z-10">
            {drawTool === "hline"
              ? "CLICK CHART TO PLACE LEVEL"
              : draftRect
              ? "CLICK SECOND CORNER TO COMPLETE RECTANGLE"
              : "CLICK FIRST CORNER OF RECTANGLE"}
          </div>
        )}
        {!candles.length && (
          <div className="absolute inset-0 flex items-center justify-center text-nx-muted nx-mono text-xs animate-pulse">
            Loading {symbol}...
          </div>
        )}
      </div>

      {/* RSI/MACD sub-charts: always mounted in DOM to keep refs valid.
          Visibility toggled via height/opacity, so lightweight-charts never
          tries to manipulate a node React has already unmounted. */}
      <div
        className={`border-t border-nx-border relative overflow-hidden transition-[height] duration-200 ${
          activeIndicators.rsi ? "h-[120px]" : "h-0 border-t-0"
        }`}
      >
        <div className="absolute top-1 left-2 nx-mono text-[10px] text-nx-muted z-10 pointer-events-none">
          RSI 14
        </div>
        <div ref={rsiRef} className="w-full h-full" />
      </div>
      <div
        className={`border-t border-nx-border relative overflow-hidden transition-[height] duration-200 ${
          activeIndicators.macd ? "h-[120px]" : "h-0 border-t-0"
        }`}
      >
        <div className="absolute top-1 left-2 nx-mono text-[10px] text-nx-muted z-10 pointer-events-none">
          MACD 12/26/9
        </div>
        <div ref={macdRef} className="w-full h-full" />
      </div>
    </div>
  );
}
