/**
 * ChartCanvas — Strict React-isolated wrapper around Lightweight Charts.
 *
 * Lightweight Charts owns the DOM inside `containerRef`. React MUST NOT touch
 * its children. This component enforces that by:
 *   1. The returned <div> has NO JSX children (only `ref={containerRef}`).
 *   2. The init useEffect depends on `isolatedKey` (e.g. symbol+timeframe);
 *      whenever it changes, the chart is fully torn down and recreated.
 *   3. Before creating, `containerRef.current.innerHTML = ""` to scrub any
 *      lingering nodes, in case a previous instance left them behind.
 *   4. Cleanup order: removeSeries → chart.remove() → innerHTML = "".
 *   5. Indicator/shape effects internal to this component update via stable
 *      refs and silently bail if the chart is gone.
 */
import { useEffect, useRef } from "react";
import {
  createChart,
  CandlestickSeries,
  LineSeries,
} from "lightweight-charts";
import { ema, vwapSeries, bollinger } from "../lib/indicators";

export default function ChartCanvas({
  isolatedKey,
  candles,
  indicators,
  shapes,
  digits = 2,
  onCrosshair,
  onChartReady,
}) {
  const containerRef = useRef(null);
  const chartRef = useRef(null);
  const candleSeriesRef = useRef(null);
  const indicatorSeriesRef = useRef({});
  const priceLinesRef = useRef({});

  // -------------------- 1. Init chart on isolatedKey change --------------------
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    // Scrub any lingering DOM left by a previous instance before we hand the
    // node to lightweight-charts.
    try {
      el.innerHTML = "";
    } catch (err) {
      console.warn("container scrub failed:", err);
    }

    const chart = createChart(el, {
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
      timeScale: {
        borderColor: "#30363D",
        timeVisible: true,
        secondsVisible: false,
      },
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
      priceFormat: {
        type: "price",
        precision: digits,
        minMove: Math.pow(10, -digits),
      },
    });
    candleSeriesRef.current = candleSeries;

    if (onCrosshair) {
      chart.subscribeCrosshairMove((param) => {
        if (!param || !param.time || !param.point) {
          onCrosshair(null);
          return;
        }
        const p = param.seriesData.get(candleSeries);
        if (p) onCrosshair({ time: param.time, ...p });
      });
    }

    if (onChartReady) onChartReady({ chart, candleSeries });

    const ro = new ResizeObserver(() => {
      try {
        chart.timeScale().fitContent();
      } catch (err) {
        console.warn("fitContent failed:", err);
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      // 1) Drop indicator series first.
      Object.values(indicatorSeriesRef.current).forEach((s) => {
        try {
          chart.removeSeries(s);
        } catch (err) {
          /* chart already gone — ignore */
        }
      });
      indicatorSeriesRef.current = {};
      // 2) Drop price lines tracked.
      priceLinesRef.current = {};
      // 3) Remove the chart.
      try {
        chart.remove();
      } catch (err) {
        console.warn("chart.remove failed:", err);
      }
      chartRef.current = null;
      candleSeriesRef.current = null;
      // 4) Final scrub: ensure container is empty so React's later DOM
      //    operations don't trip over orphan canvases left by the library.
      try {
        if (el && el.innerHTML !== "") el.innerHTML = "";
      } catch (err) {
        console.warn("container final scrub failed:", err);
      }
    };
    // We intentionally only re-run when isolatedKey changes. Other props (data,
    // indicators, shapes) are handled by dedicated effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isolatedKey]);

  // -------------------- 2. Push candles --------------------
  useEffect(() => {
    const series = candleSeriesRef.current;
    if (!series || !candles || candles.length === 0) return;
    try {
      series.setData(candles);
    } catch (err) {
      console.warn("setData failed:", err);
    }
  }, [candles, isolatedKey]);

  // -------------------- 3. Indicators (overlays on price chart) --------------------
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !candles || candles.length === 0) return;
    const closes = candles.map((c) => c.close);

    const ensureLine = (key, color, lineWidth = 1) => {
      if (!chartRef.current) return null;
      if (!indicatorSeriesRef.current[key]) {
        try {
          indicatorSeriesRef.current[key] = chartRef.current.addSeries(LineSeries, {
            color,
            lineWidth,
            priceLineVisible: false,
            lastValueVisible: false,
          });
        } catch (err) {
          console.warn(`addSeries(${key}) failed:`, err);
          return null;
        }
      }
      return indicatorSeriesRef.current[key];
    };

    const removeLine = (key) => {
      const s = indicatorSeriesRef.current[key];
      if (s && chartRef.current) {
        try {
          chartRef.current.removeSeries(s);
        } catch (err) {
          /* ignore */
        }
        delete indicatorSeriesRef.current[key];
      }
    };

    const periods = [
      { id: "ema20", period: 20, color: "#FFD700" },
      { id: "ema50", period: 50, color: "#007AFF" },
      { id: "ema200", period: 200, color: "#8B949E" },
    ];
    periods.forEach(({ id, period, color }) => {
      if (indicators[id]) {
        const series = ensureLine(id, color);
        if (!series) return;
        const e = ema(closes, period);
        const data = candles
          .map((c, i) => ({ time: c.time, value: e[i] }))
          .filter((d) => !Number.isNaN(d.value));
        try {
          series.setData(data);
        } catch (err) {
          /* ignore */
        }
      } else {
        removeLine(id);
      }
    });

    if (indicators.vwap) {
      const series = ensureLine("vwap", "#FF1744");
      if (series) {
        const v = vwapSeries(candles);
        try {
          series.setData(candles.map((c, i) => ({ time: c.time, value: v[i] })));
        } catch (err) {
          /* ignore */
        }
      }
    } else {
      removeLine("vwap");
    }

    if (indicators.bb) {
      const { upper, middle, lower } = bollinger(closes, 20, 2);
      const u = ensureLine("bb_u", "#00C853");
      const m = ensureLine("bb_m", "#8B949E");
      const l = ensureLine("bb_l", "#00C853");
      const apply = (s, arr) => {
        if (!s) return;
        try {
          s.setData(
            candles
              .map((c, i) => ({ time: c.time, value: arr[i] }))
              .filter((d) => !Number.isNaN(d.value))
          );
        } catch (err) {
          /* ignore */
        }
      };
      apply(u, upper);
      apply(m, middle);
      apply(l, lower);
    } else {
      removeLine("bb_u");
      removeLine("bb_m");
      removeLine("bb_l");
    }
  }, [indicators, candles]);

  // -------------------- 4. Shapes (priceLines) --------------------
  useEffect(() => {
    const series = candleSeriesRef.current;
    if (!series) return undefined;

    // Drop any lines we previously created.
    Object.values(priceLinesRef.current).forEach((arr) => {
      arr.forEach((pl) => {
        try {
          series.removePriceLine(pl);
        } catch (err) {
          /* ignore */
        }
      });
    });
    priceLinesRef.current = {};

    if (!shapes || shapes.length === 0) return undefined;

    shapes.forEach((sh) => {
      try {
        if (sh.type === "hline") {
          const pl = series.createPriceLine({
            price: sh.price1,
            color: "#FFD700",
            lineWidth: 1,
            lineStyle: 2,
            axisLabelVisible: true,
            title: sh.label,
          });
          priceLinesRef.current[sh.id] = [pl];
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
          priceLinesRef.current[sh.id] = [pl1, pl2];
        }
      } catch (err) {
        console.warn("priceLine create failed:", err);
      }
    });

    return undefined;
  }, [shapes, digits]);

  // CRITICAL: this div has NO JSX children. Lightweight Charts owns it.
  return <div ref={containerRef} data-testid="main-chart" className="absolute inset-0" />;
}
