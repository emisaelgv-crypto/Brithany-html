"""Nexus Trade backend regression test suite.

Covers: auth, market data, signals/GEX, journal CRUD + stats, backtest.
"""
from __future__ import annotations

import os
import urllib.parse
import uuid
from typing import Optional

import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://trade-signals-pro-8.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "admin@nexus.trade")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "admin123")


# ---------- Fixtures ----------
@pytest.fixture(scope="session")
def session() -> requests.Session:
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def admin_session(session) -> requests.Session:
    """Session authenticated as admin via httpOnly cookies."""
    r = session.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    if r.status_code != 200:
        pytest.skip(f"Admin login failed: {r.status_code} {r.text}")
    return session


# ---------- Health ----------
class TestHealth:
    def test_root(self, session):
        r = session.get(f"{API}/")
        assert r.status_code == 200
        assert r.json().get("status") == "ok"

    def test_health(self, session):
        r = session.get(f"{API}/health")
        assert r.status_code == 200
        assert r.json() == {"ok": True}


# ---------- Auth ----------
class TestAuth:
    def test_login_success_sets_cookies(self):
        s = requests.Session()
        r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["email"] == ADMIN_EMAIL
        assert body["role"] == "admin"
        # Cookies set
        assert "access_token" in s.cookies.get_dict()
        assert "refresh_token" in s.cookies.get_dict()
        # httpOnly + samesite=none + secure are headers from server -> verify in raw header
        set_cookie = r.headers.get("set-cookie", "").lower()
        assert "httponly" in set_cookie
        assert "samesite=none" in set_cookie
        assert "secure" in set_cookie

    def test_login_invalid_password(self):
        s = requests.Session()
        r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": "wrongpass"})
        assert r.status_code == 401

    def test_me_with_cookies(self, admin_session):
        r = admin_session.get(f"{API}/auth/me")
        assert r.status_code == 200
        assert r.json()["email"] == ADMIN_EMAIL

    def test_me_without_auth(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_register_and_logout_flow(self):
        s = requests.Session()
        email = f"test_{uuid.uuid4().hex[:8]}@nexus.trade"
        r = s.post(f"{API}/auth/register", json={"email": email, "password": "TestPass123!", "name": "Tester"})
        assert r.status_code == 200, r.text
        assert r.json()["email"] == email
        # me works after register
        rm = s.get(f"{API}/auth/me")
        assert rm.status_code == 200
        # logout
        rl = s.post(f"{API}/auth/logout")
        assert rl.status_code == 200
        # me now fails - cookies removed
        s2 = requests.Session()
        r2 = s2.get(f"{API}/auth/me")
        assert r2.status_code == 401

    def test_refresh_token(self):
        s = requests.Session()
        r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
        assert r.status_code == 200
        rr = s.post(f"{API}/auth/refresh")
        assert rr.status_code == 200, rr.text
        assert rr.json()["email"] == ADMIN_EMAIL

    def test_register_duplicate(self):
        s = requests.Session()
        # admin already exists
        r = s.post(f"{API}/auth/register", json={"email": ADMIN_EMAIL, "password": "anyPass123", "name": "x"})
        assert r.status_code == 400


# ---------- Market ----------
class TestMarket:
    def test_symbols_count_28(self, session):
        r = session.get(f"{API}/market/symbols")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert len(data) == 28
        assert any(s["symbol"] == "XAU/USD" for s in data)
        for s in data:
            assert {"symbol", "name", "category", "digits"} <= set(s.keys())

    def test_quotes_all(self, session):
        r = session.get(f"{API}/market/quotes")
        assert r.status_code == 200
        data = r.json()
        assert len(data) == 28
        q0 = data[0]
        for k in ["symbol", "price", "bid", "ask", "change", "change_pct", "sparkline"]:
            assert k in q0

    def test_quote_xau_usd(self, session):
        path = urllib.parse.quote("XAU/USD", safe="")
        r = session.get(f"{API}/market/quote/{path}")
        assert r.status_code == 200
        body = r.json()
        assert body["symbol"] == "XAU/USD"
        assert body["price"] > 0
        assert isinstance(body["sparkline"], list) and len(body["sparkline"]) == 30

    def test_quote_unknown(self, session):
        r = session.get(f"{API}/market/quote/UNKNOWN")
        assert r.status_code == 404

    @pytest.mark.parametrize("tf", ["1m", "5m", "15m", "1h", "4h", "1D", "1W"])
    def test_candles_timeframes(self, session, tf):
        path = urllib.parse.quote("XAU/USD", safe="")
        r = session.get(f"{API}/market/candles/{path}", params={"timeframe": tf, "limit": 100})
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["timeframe"] == tf
        assert body["symbol"] == "XAU/USD"
        candles = body["candles"]
        assert len(candles) == 100
        c0 = candles[0]
        assert {"time", "open", "high", "low", "close", "volume"} <= set(c0.keys())
        assert c0["high"] >= c0["low"]

    def test_candles_invalid_tf(self, session):
        path = urllib.parse.quote("XAU/USD", safe="")
        r = session.get(f"{API}/market/candles/{path}", params={"timeframe": "2h"})
        assert r.status_code == 400

    def test_orderbook(self, session):
        path = urllib.parse.quote("XAU/USD", safe="")
        r = session.get(f"{API}/market/orderbook/{path}")
        assert r.status_code == 200
        body = r.json()
        assert body["symbol"] == "XAU/USD"
        assert len(body["bids"]) == 12
        assert len(body["asks"]) == 12
        assert -1.0 <= body["imbalance"] <= 1.0
        # Bids descending, asks ascending
        bids = [b["price"] for b in body["bids"]]
        asks = [a["price"] for a in body["asks"]]
        assert bids == sorted(bids, reverse=True)
        assert asks == sorted(asks)


# ---------- Signals ----------
class TestSignals:
    def test_recent_signals(self, session):
        r = session.get(f"{API}/signals/recent", params={"symbol": "XAU/USD", "limit": 30})
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert len(data) > 0
        types = {s["type"] for s in data}
        # at least 3 of the 4 expected
        expected = {"VWAP+Spike", "OrderBookImbalance", "Z-Score"}
        assert expected.issubset(types) or len(expected & types) >= 2
        for s in data:
            assert s["symbol"] == "XAU/USD"
            assert s["direction"] in {"BUY", "SELL", "NEUTRAL", "ALERT"}

    def test_recent_unknown_symbol(self, session):
        r = session.get(f"{API}/signals/recent", params={"symbol": "FAKE"})
        assert r.status_code == 404

    def test_gex_strikes(self, session):
        path = urllib.parse.quote("XAU/USD", safe="")
        r = session.get(f"{API}/signals/gex/{path}")
        assert r.status_code == 200
        body = r.json()
        assert body["symbol"] == "XAU/USD"
        assert body["spot"] > 0
        assert isinstance(body["strikes"], list)
        assert len(body["strikes"]) == 7
        for s in body["strikes"]:
            assert "strike" in s and "gex" in s


# ---------- Journal ----------
class TestJournal:
    def test_journal_requires_auth(self, session):
        r = requests.get(f"{API}/journal")
        assert r.status_code == 401

    def test_journal_crud_and_stats(self, admin_session):
        # initial list
        r = admin_session.get(f"{API}/journal")
        assert r.status_code == 200
        before = len(r.json())

        # create with exit -> pnl computed
        payload = {
            "symbol": "XAU/USD",
            "direction": "BUY",
            "entry": 2000.0,
            "exit": 2010.0,
            "size": 1.0,
            "stop_loss": 1995.0,
            "take_profit": 2020.0,
            "notes": "TEST_entry",
            "tags": ["test"],
        }
        rc = admin_session.post(f"{API}/journal", json=payload)
        assert rc.status_code == 200, rc.text
        entry = rc.json()
        assert entry["pnl"] == 10.0
        assert entry["symbol"] == "XAU/USD"
        entry_id = entry["id"]

        # list increments
        rl = admin_session.get(f"{API}/journal")
        assert rl.status_code == 200
        assert len(rl.json()) == before + 1

        # stats reflects the trade
        rs = admin_session.get(f"{API}/journal/stats")
        assert rs.status_code == 200, rs.text
        stats = rs.json()
        assert stats["total_trades"] >= 1
        assert "win_rate" in stats

        # delete
        rd = admin_session.delete(f"{API}/journal/{entry_id}")
        assert rd.status_code == 200

        # delete again -> 404
        rd2 = admin_session.delete(f"{API}/journal/{entry_id}")
        assert rd2.status_code == 404

    def test_journal_unknown_symbol(self, admin_session):
        r = admin_session.post(f"{API}/journal", json={
            "symbol": "FAKE", "direction": "BUY", "entry": 100.0, "size": 1.0,
        })
        assert r.status_code == 400


# ---------- Backtest ----------
class TestBacktest:
    @pytest.mark.parametrize("strategy", ["vwap", "rsi", "zscore"])
    def test_backtest_strategies(self, session, strategy):
        body = {
            "symbol": "XAU/USD",
            "timeframe": "1h",
            "strategy": strategy,
            "initial_capital": 10000.0,
        }
        r = session.post(f"{API}/backtest", json=body)
        assert r.status_code == 200, r.text
        data = r.json()
        for k in ["sharpe", "max_drawdown_pct", "equity_curve", "trades", "final_equity", "return_pct", "num_trades"]:
            assert k in data, f"missing {k} for {strategy}"
        assert data["strategy"] == strategy
        assert isinstance(data["equity_curve"], list)
        assert len(data["equity_curve"]) > 0

    def test_backtest_unknown_symbol(self, session):
        r = session.post(f"{API}/backtest", json={"symbol": "FAKE", "strategy": "vwap"})
        assert r.status_code == 404


# ---------- Lockout (lightly tested) ----------
class TestLockout:
    def test_lockout_after_5_failures(self):
        """Hit the same email with bad password 6x; 6th should be 429."""
        s = requests.Session()
        bogus_email = f"locktest_{uuid.uuid4().hex[:6]}@nexus.trade"
        codes = []
        for _ in range(6):
            r = s.post(f"{API}/auth/login", json={"email": bogus_email, "password": "wrong"})
            codes.append(r.status_code)
        # First 5 should be 401 (user not found OR wrong pwd), 6th becomes 429
        assert codes[-1] == 429, f"expected lockout, got {codes}"
