// Pure indicator math used by chart canvases. Kept side-effect-free so it can
// run during render without touching any DOM/refs.

export function ema(values, period) {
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

export function vwapSeries(candles) {
  let num = 0;
  let den = 0;
  return candles.map((c) => {
    const tp = (c.high + c.low + c.close) / 3;
    num += tp * c.volume;
    den += c.volume;
    return den ? num / den : c.close;
  });
}

export function bollinger(values, period = 20, mult = 2) {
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

export function rsiSeries(closes, period = 14) {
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

export function macdSeries(closes) {
  const fast = ema(closes, 12);
  const slow = ema(closes, 26);
  const macd = closes.map((_, i) => fast[i] - slow[i]);
  const signal = ema(macd, 9);
  const hist = macd.map((m, i) => m - signal[i]);
  return { macd, signal, hist };
}
