"""Trading journal + simple backtesting endpoints."""
from __future__ import annotations

import math
import statistics
import uuid
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from market import SYMBOL_MAP, _generate_candles


class JournalCreate(BaseModel):
    symbol: str
    direction: str  # BUY/SELL
    entry: float
    exit: Optional[float] = None
    size: float = 1.0
    stop_loss: Optional[float] = None
    take_profit: Optional[float] = None
    notes: Optional[str] = ""
    tags: Optional[List[str]] = []


class JournalEntry(BaseModel):
    id: str
    user_id: str
    symbol: str
    direction: str
    entry: float
    exit: Optional[float] = None
    size: float
    stop_loss: Optional[float] = None
    take_profit: Optional[float] = None
    pnl: Optional[float] = None
    notes: Optional[str] = ""
    tags: List[str] = []
    created_at: str


class BacktestRequest(BaseModel):
    symbol: str
    timeframe: str = "1h"
    strategy: str = Field(default="vwap", description="vwap | rsi | zscore")
    rsi_period: int = 14
    rsi_oversold: float = 30
    rsi_overbought: float = 70
    z_window: int = 50
    z_entry: float = 2.0
    initial_capital: float = 10000.0


def _rsi(closes: List[float], period: int = 14) -> List[float]:
    if len(closes) < period + 1:
        return [50.0] * len(closes)
    gains, losses = [0.0], [0.0]
    for i in range(1, len(closes)):
        diff = closes[i] - closes[i - 1]
        gains.append(max(diff, 0))
        losses.append(-min(diff, 0))
    avg_g = sum(gains[1 : period + 1]) / period
    avg_l = sum(losses[1 : period + 1]) / period
    rsis = [50.0] * period
    for i in range(period, len(closes)):
        avg_g = (avg_g * (period - 1) + gains[i]) / period
        avg_l = (avg_l * (period - 1) + losses[i]) / period
        rs = avg_g / avg_l if avg_l > 0 else 999
        rsis.append(100 - (100 / (1 + rs)))
    return rsis


def _vwap_series(candles: List[dict]) -> List[float]:
    out, num, den = [], 0.0, 0.0
    for c in candles:
        tp = (c["high"] + c["low"] + c["close"]) / 3
        num += tp * c["volume"]
        den += c["volume"]
        out.append(num / den if den else c["close"])
    return out


def _zscore_series(closes: List[float], window: int) -> List[float]:
    out = [0.0] * len(closes)
    for i in range(window, len(closes)):
        win = closes[i - window : i]
        mu = sum(win) / window
        sd = statistics.pstdev(win) or 1e-9
        out[i] = (closes[i] - mu) / sd
    return out


def _run_backtest(req: BacktestRequest) -> dict:
    if req.symbol not in SYMBOL_MAP:
        raise HTTPException(404, "Unknown symbol")
    candles = _generate_candles(SYMBOL_MAP[req.symbol], req.timeframe, count=400)
    closes = [c["close"] for c in candles]

    cash = req.initial_capital
    position = 0.0  # units held
    trades = []
    equity_curve = []

    if req.strategy == "rsi":
        rsis = _rsi(closes, period=req.rsi_period)
        for i, c in enumerate(candles):
            price = c["close"]
            if position == 0 and rsis[i] < req.rsi_oversold:
                position = cash / price
                cash = 0
                trades.append({"side": "BUY", "price": price, "time": c["time"]})
            elif position > 0 and rsis[i] > req.rsi_overbought:
                cash = position * price
                trades.append(
                    {"side": "SELL", "price": price, "time": c["time"], "pnl": cash - req.initial_capital}
                )
                position = 0
            equity_curve.append({"time": c["time"], "equity": cash + position * price})
    elif req.strategy == "zscore":
        zs = _zscore_series(closes, window=req.z_window)
        for i, c in enumerate(candles):
            price = c["close"]
            if position == 0 and zs[i] < -req.z_entry:
                position = cash / price
                cash = 0
                trades.append({"side": "BUY", "price": price, "time": c["time"]})
            elif position > 0 and zs[i] > 0:
                cash = position * price
                trades.append({"side": "SELL", "price": price, "time": c["time"]})
                position = 0
            equity_curve.append({"time": c["time"], "equity": cash + position * price})
    else:  # vwap default
        vw = _vwap_series(candles)
        prev_above = closes[0] > vw[0]
        for i, c in enumerate(candles):
            price = c["close"]
            above = price > vw[i]
            if position == 0 and above and not prev_above:
                position = cash / price
                cash = 0
                trades.append({"side": "BUY", "price": price, "time": c["time"]})
            elif position > 0 and not above and prev_above:
                cash = position * price
                trades.append({"side": "SELL", "price": price, "time": c["time"]})
                position = 0
            prev_above = above
            equity_curve.append({"time": c["time"], "equity": cash + position * price})

    # Close any open position at the end
    if position > 0:
        last_price = closes[-1]
        cash = position * last_price
        trades.append({"side": "SELL", "price": last_price, "time": candles[-1]["time"], "forced": True})
        position = 0

    final_equity = cash
    pnl = final_equity - req.initial_capital
    returns = []
    if len(equity_curve) > 1:
        for i in range(1, len(equity_curve)):
            prev = equity_curve[i - 1]["equity"]
            cur = equity_curve[i]["equity"]
            if prev > 0:
                returns.append((cur - prev) / prev)
    sharpe = 0.0
    if returns and statistics.pstdev(returns) > 0:
        sharpe = (statistics.mean(returns) / statistics.pstdev(returns)) * math.sqrt(252)

    # Max drawdown
    peak = equity_curve[0]["equity"] if equity_curve else req.initial_capital
    max_dd = 0.0
    for pt in equity_curve:
        peak = max(peak, pt["equity"])
        dd = (peak - pt["equity"]) / peak if peak > 0 else 0
        max_dd = max(max_dd, dd)

    win_trades = [t for t in trades if t.get("side") == "SELL"]
    return {
        "symbol": req.symbol,
        "timeframe": req.timeframe,
        "strategy": req.strategy,
        "initial_capital": req.initial_capital,
        "final_equity": round(final_equity, 2),
        "pnl": round(pnl, 2),
        "return_pct": round((pnl / req.initial_capital) * 100, 3),
        "sharpe": round(sharpe, 3),
        "max_drawdown_pct": round(max_dd * 100, 3),
        "num_trades": len(win_trades),
        "trades": trades[-30:],
        "equity_curve": equity_curve[:: max(1, len(equity_curve) // 200)],
    }


def build_router(db, get_current_user) -> APIRouter:
    router = APIRouter(tags=["journal"])

    def _to_entry(doc: dict) -> dict:
        return {
            "id": doc["id"],
            "user_id": doc["user_id"],
            "symbol": doc["symbol"],
            "direction": doc["direction"],
            "entry": doc["entry"],
            "exit": doc.get("exit"),
            "size": doc.get("size", 1.0),
            "stop_loss": doc.get("stop_loss"),
            "take_profit": doc.get("take_profit"),
            "pnl": doc.get("pnl"),
            "notes": doc.get("notes", ""),
            "tags": doc.get("tags", []),
            "created_at": doc["created_at"],
        }

    @router.post("/journal", response_model=JournalEntry)
    async def create_entry(payload: JournalCreate, user: dict = Depends(get_current_user)):
        if payload.symbol not in SYMBOL_MAP:
            raise HTTPException(400, "Unknown symbol")
        pnl = None
        if payload.exit is not None:
            sign = 1 if payload.direction.upper() == "BUY" else -1
            pnl = round((payload.exit - payload.entry) * sign * payload.size, 4)
        doc = {
            "id": str(uuid.uuid4()),
            "user_id": str(user["_id"]),
            "symbol": payload.symbol,
            "direction": payload.direction.upper(),
            "entry": payload.entry,
            "exit": payload.exit,
            "size": payload.size,
            "stop_loss": payload.stop_loss,
            "take_profit": payload.take_profit,
            "pnl": pnl,
            "notes": payload.notes or "",
            "tags": payload.tags or [],
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        await db.journal.insert_one(doc)
        return _to_entry(doc)

    @router.get("/journal", response_model=List[JournalEntry])
    async def list_entries(user: dict = Depends(get_current_user)):
        docs = await db.journal.find({"user_id": str(user["_id"])}, {"_id": 0}).sort(
            "created_at", -1
        ).to_list(500)
        return [_to_entry(d) for d in docs]

    @router.delete("/journal/{entry_id}")
    async def delete_entry(entry_id: str, user: dict = Depends(get_current_user)):
        res = await db.journal.delete_one({"id": entry_id, "user_id": str(user["_id"])})
        if res.deleted_count == 0:
            raise HTTPException(404, "Entry not found")
        return {"ok": True}

    @router.get("/journal/stats")
    async def stats(user: dict = Depends(get_current_user)):
        docs = await db.journal.find(
            {"user_id": str(user["_id"]), "pnl": {"$ne": None}}, {"_id": 0}
        ).to_list(1000)
        if not docs:
            return {"total_trades": 0, "wins": 0, "losses": 0, "win_rate": 0, "total_pnl": 0}
        wins = [d for d in docs if (d.get("pnl") or 0) > 0]
        losses = [d for d in docs if (d.get("pnl") or 0) < 0]
        total_pnl = sum((d.get("pnl") or 0) for d in docs)
        return {
            "total_trades": len(docs),
            "wins": len(wins),
            "losses": len(losses),
            "win_rate": round(len(wins) / len(docs) * 100, 2) if docs else 0,
            "total_pnl": round(total_pnl, 4),
        }

    @router.post("/backtest")
    def backtest(req: BacktestRequest):
        return _run_backtest(req)

    return router
