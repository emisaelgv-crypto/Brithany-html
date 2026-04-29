/**
 * IndicatorPaneCanvas — Same strict isolation pattern as ChartCanvas, used for
 * RSI / MACD sub-panes below the main chart. The container div has no JSX
 * children; the chart instance is fully torn down and recreated whenever
 * `isolatedKey` changes (e.g. symbol switch).
 */
import { useEffect, useRef } from "react";
import { createChart, LineSeries, HistogramSeries } from "lightweight-charts";
import { rsiSeries, macdSeries } from "../lib/indicators";

function makeChart(el) {
  return createChart(el, {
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
}

export default function IndicatorPaneCanvas({ kind, isolatedKey, candles }) {
  const containerRef = useRef(null);
  const chartRef = useRef(null);
  const seriesRef = useRef({});

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    try {
      el.innerHTML = "";
    } catch (err) {
      console.warn("indicator pane scrub failed:", err);
    }
    const chart = makeChart(el);
    chartRef.current = chart;

    if (kind === "rsi") {
      seriesRef.current.line = chart.addSeries(LineSeries, {
        color: "#FFD700",
        lineWidth: 1,
        priceLineVisible: false,
      });
    } else if (kind === "macd") {
      seriesRef.current.line = chart.addSeries(LineSeries, {
        color: "#FFD700",
        lineWidth: 1,
        priceLineVisible: false,
      });
      seriesRef.current.signal = chart.addSeries(LineSeries, {
        color: "#FF1744",
        lineWidth: 1,
        priceLineVisible: false,
      });
      seriesRef.current.hist = chart.addSeries(HistogramSeries, {
        priceFormat: { type: "volume" },
      });
    }

    return () => {
      Object.values(seriesRef.current).forEach((s) => {
        try {
          chart.removeSeries(s);
        } catch (err) {
          /* ignore */
        }
      });
      seriesRef.current = {};
      try {
        chart.remove();
      } catch (err) {
        console.warn("indicator chart.remove failed:", err);
      }
      chartRef.current = null;
      try {
        if (el && el.innerHTML !== "") el.innerHTML = "";
      } catch (err) {
        /* ignore */
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isolatedKey, kind]);

  useEffect(() => {
    if (!chartRef.current || !candles || candles.length === 0) return;
    const closes = candles.map((c) => c.close);
    try {
      if (kind === "rsi") {
        const r = rsiSeries(closes, 14);
        seriesRef.current.line?.setData(
          candles.map((c, i) => ({ time: c.time, value: r[i] }))
        );
      } else if (kind === "macd") {
        const { macd, signal, hist } = macdSeries(closes);
        seriesRef.current.line?.setData(
          candles
            .map((c, i) => ({ time: c.time, value: macd[i] }))
            .filter((d) => !Number.isNaN(d.value))
        );
        seriesRef.current.signal?.setData(
          candles
            .map((c, i) => ({ time: c.time, value: signal[i] }))
            .filter((d) => !Number.isNaN(d.value))
        );
        seriesRef.current.hist?.setData(
          candles
            .map((c, i) => ({
              time: c.time,
              value: hist[i],
              color: hist[i] >= 0 ? "rgba(0,200,83,0.6)" : "rgba(255,23,68,0.6)",
            }))
            .filter((d) => !Number.isNaN(d.value))
        );
      }
    } catch (err) {
      console.warn(`${kind} setData failed:`, err);
    }
  }, [candles, kind, isolatedKey]);

  // CRITICAL: no JSX children inside the chart container.
  return <div ref={containerRef} className="w-full h-full" />;
}
