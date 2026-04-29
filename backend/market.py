"""Realistic mock market data generator + endpoints for Nexus Trade.

Generates deterministic-ish OHLC candles per (symbol, timeframe) using a
random-walk model seeded by the symbol so refreshes look stable, while the
last (live) candle moves each call to simulate real-time ticks.
"""
from __future__ import annotations

import math
import random
import time
from dataclasses import dataclass
from typing import Dict, List, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel


@dataclass(frozen=True)
class SymbolMeta:
    symbol: str
    name: str
    category: str  # forex, crypto, index, commodity, stock
    base_price: float
    volatility: float  # daily stdev as fraction
    digits: int


SYMBOLS: List[SymbolMeta] = [
    SymbolMeta("XAU/USD", "Gold Spot", "commodity", 2036.21, 0.012, 2),
    SymbolMeta("EUR/USD", "Euro / US Dollar", "forex", 1.0892, 0.006, 4),
    SymbolMeta("USD/JPY", "US Dollar / Yen", "forex", 156.34, 0.006, 2),
    SymbolMeta("BCO/USD", "Brent Crude Oil", "commodity", 82.45, 0.018, 2),
    SymbolMeta("XCU/USD", "Copper Spot", "commodity", 4.21, 0.020, 3),
    SymbolMeta("BTC/USD", "Bitcoin", "crypto", 67313.0, 0.030, 1),
    SymbolMeta("SPX", "S&P 500", "index", 5410.05, 0.010, 2),
    SymbolMeta("NDX", "NASDAQ 100", "index", 18950.5, 0.013, 2),
    SymbolMeta("MSFT", "Microsoft", "stock", 412.10, 0.018, 2),
    SymbolMeta("AAPL", "Apple", "stock", 188.45, 0.018, 2),
    SymbolMeta("GOOGL", "Alphabet", "stock", 175.20, 0.020, 2),
    SymbolMeta("AMZN", "Amazon", "stock", 184.30, 0.022, 2),
    SymbolMeta("NVDA", "Nvidia", "stock", 875.60, 0.035, 2),
    SymbolMeta("V", "Visa", "stock", 274.10, 0.014, 2),
    SymbolMeta("MA", "Mastercard", "stock", 462.50, 0.014, 2),
    SymbolMeta("ASML", "ASML Holding", "stock", 945.20, 0.025, 2),
    SymbolMeta("MC.PA", "LVMH", "stock", 745.30, 0.018, 2),
    SymbolMeta("NVO", "Novo Nordisk", "stock", 132.15, 0.020, 2),
    SymbolMeta("JNJ", "Johnson & Johnson", "stock", 158.40, 0.012, 2),
    SymbolMeta("PG", "Procter & Gamble", "stock", 162.80, 0.011, 2),
    SymbolMeta("UNH", "UnitedHealth", "stock", 530.10, 0.018, 2),
    SymbolMeta("HD", "Home Depot", "stock", 367.45, 0.015, 2),
    SymbolMeta("COST", "Costco", "stock", 731.20, 0.014, 2),
    SymbolMeta("JPM", "JPMorgan Chase", "stock", 198.60, 0.015, 2),
    SymbolMeta("META", "Meta Platforms", "stock", 502.30, 0.024, 2),
    SymbolMeta("TSM", "TSMC", "stock", 142.10, 0.022, 2),
    SymbolMeta("LLY", "Eli Lilly", "stock", 765.40, 0.020, 2),
    SymbolMeta("PEP", "PepsiCo", "stock", 173.25, 0.011, 2),
]

SYMBOL_MAP: Dict[str, SymbolMeta] = {s.symbol: s for s in SYMBOLS}

TIMEFRAME_SECONDS = {
    "1m": 60,
    "5m": 300,
    "15m": 900,
    "1h": 3600,
    "4h": 14400,
    "1D": 86400,
    "1W": 604800,
}


def _seed_for(symbol: str, timeframe: str) -> int:
    return abs(hash((symbol, timeframe))) % (2**32)


def _generate_candles(meta: SymbolMeta, timeframe: str, count: int = 300) -> List[dict]:
    sec = TIMEFRAME_SECONDS[timeframe]
    rng = random.Random(_seed_for(meta.symbol, timeframe))
    now = int(time.time())
    # Align "now" to the current candle bucket
    bucket_now = now - (now % sec)

    # Per-step volatility scaled from daily volatility
    steps_per_day = 86400 / sec
    sigma = meta.volatility / math.sqrt(max(steps_per_day, 1))

    price = meta.base_price * (1 + rng.uniform(-0.05, 0.05))
    candles: List[dict] = []
    for i in range(count, 0, -1):
        t = bucket_now - (i - 1) * sec
        # Drift towards base price slightly to keep series anchored
        drift = (meta.base_price - price) / meta.base_price * 0.02
        ret = rng.gauss(drift, sigma)
        open_p = price
        close_p = max(0.0001, price * (1 + ret))
        high_p = max(open_p, close_p) * (1 + abs(rng.gauss(0, sigma * 0.5)))
        low_p = min(open_p, close_p) * (1 - abs(rng.gauss(0, sigma * 0.5)))
        vol = int(abs(rng.gauss(1.0, 0.4)) * 1_000_000 / max(steps_per_day / 24, 1))
        candles.append(
            {
                "time": t,
                "open": round(open_p, meta.digits + 1),
                "high": round(high_p, meta.digits + 1),
                "low": round(low_p, meta.digits + 1),
                "close": round(close_p, meta.digits + 1),
                "volume": vol,
            }
        )
        price = close_p

    # Live tick: nudge the last candle's close so it animates each request
    live_rng = random.Random(int(time.time() / 2))  # ticks every ~2s
    last = candles[-1]
    nudge = live_rng.gauss(0, sigma * 0.5)
    new_close = max(0.0001, last["close"] * (1 + nudge))
    last["close"] = round(new_close, meta.digits + 1)
    last["high"] = round(max(last["high"], new_close), meta.digits + 1)
    last["low"] = round(min(last["low"], new_close), meta.digits + 1)
    return candles


def _quote_for(symbol: str) -> dict:
    meta = SYMBOL_MAP[symbol]
    candles = _generate_candles(meta, "1m", count=120)
    last = candles[-1]
    prev_day_close = candles[-min(60, len(candles))]["close"]
    change = last["close"] - prev_day_close
    change_pct = (change / prev_day_close) * 100 if prev_day_close else 0.0
    spread_pct = 0.0001 if meta.category == "forex" else 0.0005
    bid = last["close"] * (1 - spread_pct / 2)
    ask = last["close"] * (1 + spread_pct / 2)
    sparkline = [c["close"] for c in candles[-30:]]
    return {
        "symbol": meta.symbol,
        "name": meta.name,
        "category": meta.category,
        "price": round(last["close"], meta.digits + 1),
        "bid": round(bid, meta.digits + 1),
        "ask": round(ask, meta.digits + 1),
        "change": round(change, meta.digits + 1),
        "change_pct": round(change_pct, 3),
        "high_24h": round(max(c["high"] for c in candles), meta.digits + 1),
        "low_24h": round(min(c["low"] for c in candles), meta.digits + 1),
        "volume_24h": sum(c["volume"] for c in candles),
        "sparkline": [round(v, meta.digits + 1) for v in sparkline],
        "digits": meta.digits,
    }


def _orderbook_for(symbol: str, depth: int = 12) -> dict:
    meta = SYMBOL_MAP[symbol]
    q = _quote_for(symbol)
    mid = q["price"]
    rng = random.Random(int(time.time() / 1) ^ hash(symbol))
    step = max(mid * 0.0002, 10 ** (-meta.digits)) if meta.category != "crypto" else mid * 0.0005
    bids, asks = [], []
    for i in range(depth):
        bid_p = mid - step * (i + 1)
        ask_p = mid + step * (i + 1)
        bid_size = abs(rng.gauss(50, 30)) + 5
        ask_size = abs(rng.gauss(50, 30)) + 5
        bids.append({"price": round(bid_p, meta.digits + 1), "size": round(bid_size, 2)})
        asks.append({"price": round(ask_p, meta.digits + 1), "size": round(ask_size, 2)})
    bid_total = sum(b["size"] for b in bids[:5])
    ask_total = sum(a["size"] for a in asks[:5])
    imbalance = (bid_total - ask_total) / (bid_total + ask_total) if (bid_total + ask_total) else 0
    return {
        "symbol": symbol,
        "mid": mid,
        "bids": bids,
        "asks": asks,
        "imbalance": round(imbalance, 3),
    }


# ---------- API models ----------
class Candle(BaseModel):
    time: int
    open: float
    high: float
    low: float
    close: float
    volume: int


class CandlesResponse(BaseModel):
    symbol: str
    timeframe: str
    candles: List[Candle]


# ---------- Router ----------
def build_router() -> APIRouter:
    router = APIRouter(prefix="/market", tags=["market"])

    @router.get("/symbols")
    def list_symbols():
        return [
            {
                "symbol": s.symbol,
                "name": s.name,
                "category": s.category,
                "digits": s.digits,
            }
            for s in SYMBOLS
        ]

    @router.get("/quotes")
    def all_quotes(category: Optional[str] = None):
        out = []
        for s in SYMBOLS:
            if category and s.category != category:
                continue
            out.append(_quote_for(s.symbol))
        return out

    @router.get("/quote/{symbol:path}")
    def quote(symbol: str):
        sym = symbol.upper()
        if sym not in SYMBOL_MAP:
            raise HTTPException(404, "Unknown symbol")
        return _quote_for(sym)

    @router.get("/candles/{symbol:path}", response_model=CandlesResponse)
    def candles(symbol: str, timeframe: str = "1h", limit: int = 300):
        sym = symbol.upper()
        if sym not in SYMBOL_MAP:
            raise HTTPException(404, "Unknown symbol")
        if timeframe not in TIMEFRAME_SECONDS:
            raise HTTPException(400, "Invalid timeframe")
        limit = max(50, min(limit, 500))
        cs = _generate_candles(SYMBOL_MAP[sym], timeframe, count=limit)
        return {"symbol": sym, "timeframe": timeframe, "candles": cs}

    @router.get("/orderbook/{symbol:path}")
    def orderbook(symbol: str):
        sym = symbol.upper()
        if sym not in SYMBOL_MAP:
            raise HTTPException(404, "Unknown symbol")
        return _orderbook_for(sym)

    return router
