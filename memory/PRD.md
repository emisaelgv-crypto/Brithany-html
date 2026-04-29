# Nexus Trade — PRD

## Original Problem Statement
Build "Nexus Trade", an institutional trading platform. Three-panel dashboard (watchlist + chart + signals/GEX/orderbook), professional candlestick chart with drawing tools (rectangles for SL/TP/Buy Limit, horizontal lines), technical indicators (RSI/MACD/EMA/VWAP/Bollinger), live signal engine (VWAP+Spike, OrderBookImbalance, GEX, Z-Score, COT, Yield Curve), education module, backtesting, trading journal, JWT auth.

## Stack (per user choice)
- Backend: FastAPI + MongoDB (Motor)
- Frontend: React (CRA) + Tailwind + lightweight-charts + recharts
- Mock realistic market data (no external API keys)
- Auth: JWT email/password (httpOnly cookies, bcrypt)

## User Personas
- Retail trader wanting institutional tooling
- Quant enthusiast learning algorithmic signals
- Educator showcasing market microstructure

## Architecture
- `/app/backend/server.py` — entry; mounts auth/market/signals/journal routers under /api
- `/app/backend/auth.py` — JWT register/login/me/logout/refresh + brute-force lockout
- `/app/backend/market.py` — 28 SYMBOLS (forex, crypto, commodities, indices, stocks); deterministic random walk OHLC; quotes; orderbook
- `/app/backend/signals.py` — VWAP+Spike, OrderBookImbalance, GEX, Z-Score
- `/app/backend/journal.py` — Trading journal CRUD + stats + backtesting (vwap/rsi/zscore)
- `/app/frontend/src/pages/*` — Dashboard, Login, Register, EducationList, EducationDetail, Backtesting, Journal, Alerts, Admin
- `/app/frontend/src/components/*` — TopBar, BottomNav, Watchlist, TradingChart, SignalsPanel, GEXPanel, OrderBookPanel, ProtectedRoute

## Implemented (2026-04-29) — Phase 1 + 2 + Education + Drawing Tools
- ✅ Authentication: register, login, /me, logout, refresh, brute-force lockout
- ✅ Watchlist: 28 symbols (XAU/USD + 7 other forex/commodity/crypto/index + 20 stocks) with sparklines, category filter, search
- ✅ Symbol-aware live ticks (price flash on change, polling 2-3s)
- ✅ Professional Candlestick chart (lightweight-charts) — 7 timeframes
- ✅ Indicators: EMA 20/50/200, VWAP, Bollinger Bands, RSI sub-chart, MACD sub-chart
- ✅ Drawing tools: horizontal price line, rectangle (SL / Buy Limit / TP) — uses chart price-lines
- ✅ Signal engine: VWAP+Spike, OrderBookImbalance, Z-Score, GEX (live + persisted)
- ✅ GEX strikes panel (depth bars +/- visualization)
- ✅ Order book depth visualization (bid/ask bars + imbalance)
- ✅ Backtesting: VWAP cross / RSI 30/70 / Z-Score Mean Reversion → P&L, Sharpe, MaxDD, equity curve, trade log
- ✅ Trading journal: full CRUD + win-rate / total-PnL stats
- ✅ Education module: 8 topic pages (RSI, MACD, VWAP, Bollinger, Stop Loss, Buy Limit, GEX, Z-Score)
- ✅ Alerts feed: cross-symbol live signal stream
- ✅ Admin/Profile area
- ✅ All interactive elements have data-testid

## Backlog (Future Phases)
### P1 — Real Data Integration
- Connect OANDA fxPractice WebSocket (forex/commodities/crypto)
- Connect Polygon.io REST + WebSocket for stocks + options chain (real GEX)
- Finnhub fallback for COT, Yield Curve, news

### P1 — Persistence & UX
- Save user drawing tools to backend per-symbol
- WebSocket push to replace polling
- Mobile-optimized layout (currently desktop 1440+)

### P2 — Phase 3+
- COT (Commitments of Traders) signal — non-commercials net longs trend
- Yield Curve signal — 2Y-10Y spread alerting
- Volume profile indicator on the chart
- Fibonacci & trend-line drawing tools
- Trailing stop visualization
- Real broker connector (IBKR / OANDA live trading)
- Notifications (email / push)
- Strategy builder (combine indicator rules visually)

### P3 — Productization
- Stripe billing for premium tier (real-time data + multi-user)
- Multi-watchlist + alerts subscriptions
- Performance leaderboard (anonymized journals)

## Test Credentials
See `/app/memory/test_credentials.md`.

## Test Suite
- Backend regression: `pytest /app/backend/tests/backend_test.py -v` (33/33 passing)
