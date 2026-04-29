/**
 * TradingChart — Orchestrator: toolbar (timeframes, indicators, drawing tools,
 * hover info) + three strictly isolated chart canvases.
 *
 * IMPORTANT: This component itself does NOT touch lightweight-charts. All
 * lightweight-charts work happens inside <ChartCanvas /> and
 * <IndicatorPaneCanvas /> which manage their own DOM in isolation from React.
 *
 * The chart canvases receive an `isolatedKey` prop (`${symbol}|${timeframe}`).
 * Whenever it changes, each canvas tears down and recreates its chart via the
 * pattern recommended for embedding 3rd-party DOM-owning libraries in React.
 * On top of that, this component is itself rendered with `key={activeSymbol}`
 * by Dashboard, so it remounts entirely on symbol change as a second safety
 * net.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowsCounterClockwise,
  PencilSimple,
  Rectangle,
  Ruler,
  TextT,
  TrashSimple,
} from "@phosphor-icons/react";
import api from "../lib/api";
import ChartCanvas from "./ChartCanvas";
import IndicatorPaneCanvas from "./IndicatorPaneCanvas";

const TIMEFRAMES = ["1m", "5m", "15m", "1h", "4h", "1D", "1W"];
const INDICATORS = [
  { id: "ema20", label: "EMA 20" },
  { id: "ema50", label: "EMA 50" },
  { id: "ema200", label: "EMA 200" },
  { id: "vwap", label: "VWAP" },
  { id: "bb", label: "BOLL" },
  { id: "rsi", label: "RSI", panel: true },
  { id: "macd", label: "MACD", panel: true },
];

export default function TradingChart({ symbol, digits = 2 }) {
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
  const [drawTool, setDrawTool] = useState(null);
  const [shapes, setShapes] = useState([]);
  const [draftRect, setDraftRect] = useState(null);
  const [candles, setCandles] = useState([]);
  const [hover, setHover] = useState(null);
  const [chartApi, setChartApi] = useState(null);

  const overlayRef = useRef(null);
  const mountedRef = useRef(true);

  // Fetch candles whenever symbol or timeframe change. Reset shapes when
  // symbol changes so drawings don't carry over between assets.
  const isolatedKey = `${symbol}|${timeframe}`;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setShapes([]);
    setDraftRect(null);
    setDrawTool(null);
  }, [symbol]);

  const loadCandles = useCallback(async () => {
    if (!symbol) return;
    try {
      const { data } = await api.get(
        `/market/candles/${encodeURIComponent(symbol)}`,
        { params: { timeframe, limit: 300 } }
      );
      if (mountedRef.current) setCandles(data.candles);
    } catch (err) {
      console.error(`candles fetch failed (${symbol} ${timeframe}):`, err);
    }
  }, [symbol, timeframe]);

  useEffect(() => {
    setCandles([]); // clear stale data when key changes (visible loader)
    loadCandles();
    const id = setInterval(loadCandles, 3000);
    return () => clearInterval(id);
  }, [loadCandles]);

  const handleChartReady = useCallback(({ chart, candleSeries }) => {
    setChartApi({ chart, candleSeries });
  }, []);

  const handleCrosshair = useCallback((p) => setHover(p), []);

  // Drawing overlay click handler — uses the chart + candle series exposed by
  // ChartCanvas via onChartReady.
  const handleOverlayClick = (e) => {
    if (!drawTool || !chartApi || !overlayRef.current) return;
    const { chart, candleSeries } = chartApi;
    const rect = overlayRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    let time = null;
    let price = null;
    try {
      time = chart.timeScale().coordinateToTime(x);
      price = candleSeries.coordinateToPrice(y);
    } catch (err) {
      console.warn("coordinate conversion failed:", err);
      return;
    }
    if (time == null || price == null) return;

    if (drawTool === "hline") {
      setShapes((s) => [
        ...s,
        { id: `s_${Date.now()}`, type: "hline", price1: price, label: "Level" },
      ]);
      setDrawTool(null);
    } else if (drawTool === "rect") {
      if (!draftRect) {
        setDraftRect({ time1: time, price1: price });
      } else {
        const isBuy = price > draftRect.price1;
        setShapes((s) => [
          ...s,
          {
            id: `s_${Date.now()}`,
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
              <span>
                O <span className="text-nx-text">{Number(hover.open).toFixed(digits)}</span>
              </span>
              <span>
                H <span className="text-nx-up">{Number(hover.high).toFixed(digits)}</span>
              </span>
              <span>
                L <span className="text-nx-down">{Number(hover.low).toFixed(digits)}</span>
              </span>
              <span>
                C <span className="text-nx-text">{Number(hover.close).toFixed(digits)}</span>
              </span>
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

      {/* Main chart pane: ChartCanvas owns its container — overlay sits ON TOP */}
      <div className="flex-1 relative">
        <ChartCanvas
          isolatedKey={isolatedKey}
          candles={candles}
          indicators={activeIndicators}
          shapes={shapes}
          digits={digits}
          onCrosshair={handleCrosshair}
          onChartReady={handleChartReady}
        />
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
          <div className="absolute inset-0 flex items-center justify-center text-nx-muted nx-mono text-xs animate-pulse pointer-events-none">
            Loading {symbol}...
          </div>
        )}
      </div>

      {/* RSI / MACD sub-charts: ALWAYS mounted in the React tree, but only
          render an internal IndicatorPaneCanvas when active. Container heights
          collapse to 0 when inactive — React simply hides them, the canvas
          inside takes care of full chart lifecycle. */}
      <div
        className={`border-t border-nx-border relative overflow-hidden transition-[height] duration-200 ${
          activeIndicators.rsi ? "h-[120px]" : "h-0 border-t-0"
        }`}
      >
        <div className="absolute top-1 left-2 nx-mono text-[10px] text-nx-muted z-10 pointer-events-none">
          RSI 14
        </div>
        {activeIndicators.rsi && (
          <IndicatorPaneCanvas
            kind="rsi"
            isolatedKey={isolatedKey}
            candles={candles}
          />
        )}
      </div>
      <div
        className={`border-t border-nx-border relative overflow-hidden transition-[height] duration-200 ${
          activeIndicators.macd ? "h-[120px]" : "h-0 border-t-0"
        }`}
      >
        <div className="absolute top-1 left-2 nx-mono text-[10px] text-nx-muted z-10 pointer-events-none">
          MACD 12/26/9
        </div>
        {activeIndicators.macd && (
          <IndicatorPaneCanvas
            kind="macd"
            isolatedKey={isolatedKey}
            candles={candles}
          />
        )}
      </div>
    </div>
  );
}
