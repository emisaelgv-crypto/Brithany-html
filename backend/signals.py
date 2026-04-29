"""Signal engine: VWAP+Spike, Order Book Imbalance, GEX, Z-Score."""
from __future__ import annotations

import math
import random
import time
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, HTTPException

from market import SYMBOL_MAP, _generate_candles, _orderbook_for, _quote_for


SIGNAL_TYPES = ["VWAP+Spike", "OrderBookImbalance", "GEX", "Z-Score", "COT", "YieldCurve"]
DIRECTIONS = ["BUY", "SELL", "NEUTRAL", "ALERT"]


def _vwap(candles: List[dict]) -> float:
    num = sum(((c["high"] + c["low"] + c["close"]) / 3) * c["volume"] for c in candles)
    den = sum(c["volume"] for c in candles) or 1
    return num / den


def _zscore(candles: List[dict], window: int = 50) -> float:
    closes = [c["close"] for c in candles[-window:]]
    if len(closes) < 5:
        return 0.0
    mu = sum(closes) / len(closes)
    var = sum((x - mu) ** 2 for x in closes) / len(closes)
    sd = math.sqrt(var) or 1e-9
    return (closes[-1] - mu) / sd


def _gex_strikes(symbol: str, mid: float):
    rng = random.Random(int(time.time() / 60) ^ hash(symbol))
    step = mid * 0.005
    out = []
    for i in (-3, -2, -1, 0, 1, 2, 3):
        strike = round(mid + i * step, 2)
        gex = round(rng.uniform(-5, 5), 2)
        out.append({"strike": strike, "gex": gex})
    out.sort(key=lambda r: r["gex"], reverse=True)
    return out


def _generate_signals_for(symbol: str) -> List[dict]:
    """Compute current signals for a symbol based on mock data."""
    if symbol not in SYMBOL_MAP:
        return []
    candles = _generate_candles(SYMBOL_MAP[symbol], "5m", count=120)
    last = candles[-1]
    vwap = _vwap(candles[-60:])
    z = _zscore(candles, window=80)
    ob = _orderbook_for(symbol)

    signals: List[dict] = []
    # 1) VWAP + volume spike
    avg_vol = sum(c["volume"] for c in candles[-15:-1]) / 14
    spike = last["volume"] > avg_vol * 1.6
    if last["close"] > vwap and spike:
        signals.append(
            {
                "type": "VWAP+Spike",
                "direction": "BUY",
                "price": last["close"],
                "note": f"Price {last['close']:.4f} above VWAP {vwap:.4f} with volume spike",
                "strength": min(1.0, (last["volume"] / max(avg_vol, 1) - 1) / 2),
            }
        )
    elif last["close"] < vwap and spike:
        signals.append(
            {
                "type": "VWAP+Spike",
                "direction": "SELL",
                "price": last["close"],
                "note": f"Price {last['close']:.4f} below VWAP {vwap:.4f} with volume spike",
                "strength": min(1.0, (last["volume"] / max(avg_vol, 1) - 1) / 2),
            }
        )
    else:
        signals.append(
            {
                "type": "VWAP+Spike",
                "direction": "NEUTRAL",
                "price": last["close"],
                "note": f"VWAP {vwap:.4f} | last {last['close']:.4f}",
                "strength": 0.2,
            }
        )

    # 2) Order Book Imbalance
    imb = ob["imbalance"]
    if imb > 0.35:
        signals.append(
            {
                "type": "OrderBookImbalance",
                "direction": "BUY",
                "price": last["close"],
                "note": f"Bid pressure dominant (imbalance {imb:+.2f})",
                "strength": min(1.0, abs(imb)),
            }
        )
    elif imb < -0.35:
        signals.append(
            {
                "type": "OrderBookImbalance",
                "direction": "SELL",
                "price": last["close"],
                "note": f"Ask pressure dominant (imbalance {imb:+.2f})",
                "strength": min(1.0, abs(imb)),
            }
        )
    else:
        signals.append(
            {
                "type": "OrderBookImbalance",
                "direction": "NEUTRAL",
                "price": last["close"],
                "note": f"Balanced book (imbalance {imb:+.2f})",
                "strength": 0.1,
            }
        )

    # 3) Z-Score
    if z < -2.0:
        signals.append(
            {
                "type": "Z-Score",
                "direction": "BUY",
                "price": last["close"],
                "note": f"Oversold reversion (z={z:+.2f})",
                "strength": min(1.0, abs(z) / 3),
            }
        )
    elif z > 2.0:
        signals.append(
            {
                "type": "Z-Score",
                "direction": "SELL",
                "price": last["close"],
                "note": f"Overbought reversion (z={z:+.2f})",
                "strength": min(1.0, abs(z) / 3),
            }
        )
    else:
        signals.append(
            {
                "type": "Z-Score",
                "direction": "NEUTRAL",
                "price": last["close"],
                "note": f"Within band (z={z:+.2f})",
                "strength": 0.15,
            }
        )

    # 4) GEX alert (simulated)
    gex = _gex_strikes(symbol, last["close"])
    top = gex[0]
    if abs(top["gex"]) > 3:
        signals.append(
            {
                "type": "GEX",
                "direction": "ALERT",
                "price": top["strike"],
                "note": f"High GEX {top['gex']:+.2f} at strike {top['strike']}",
                "strength": min(1.0, abs(top["gex"]) / 5),
            }
        )

    # Add timestamps
    now_iso = datetime.now(timezone.utc).isoformat()
    for s in signals:
        s["symbol"] = symbol
        s["ts"] = now_iso
    return signals


def build_router(db) -> APIRouter:
    router = APIRouter(prefix="/signals", tags=["signals"])

    @router.get("/recent")
    async def recent_signals(symbol: Optional[str] = None, limit: int = 30):
        sym = (symbol or "XAU/USD").upper()
        if sym not in SYMBOL_MAP:
            raise HTTPException(404, "Unknown symbol")
        live = _generate_signals_for(sym)

        # Persist them (best-effort, ignore duplicates) for the journal trail.
        try:
            await db.signals.insert_many([dict(s) for s in live])
        except Exception:
            pass

        # Get a few recent stored signals from DB for richer history.
        cursor = db.signals.find({"symbol": sym}, {"_id": 0}).sort("ts", -1).limit(limit)
        history = await cursor.to_list(length=limit)
        # Combine: live first, deduplicate by (type, ts) loosely
        seen = set()
        merged = []
        for s in live + history:
            key = (s.get("type"), s.get("direction"), s.get("note"))
            if key in seen:
                continue
            seen.add(key)
            merged.append(s)
            if len(merged) >= limit:
                break
        return merged

    @router.get("/gex/{symbol:path}")
    def gex(symbol: str):
        sym = symbol.upper()
        if sym not in SYMBOL_MAP:
            raise HTTPException(404, "Unknown symbol")
        q = _quote_for(sym)
        return {"symbol": sym, "spot": q["price"], "strikes": _gex_strikes(sym, q["price"])}

    return router
