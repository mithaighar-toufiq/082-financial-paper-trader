# #82 Financial Paper Trader — Advanced

A **paper-trading simulator**: fictional symbols, generated prices and fake money.
No real market data, no real orders, no real money — and not financial advice.

## What it does
- Simulated market engine: 6 fictional symbols (TOUS, NOVA, ATLS, KITE, ORBL, FERN), each a
  **seeded random walk** with its own drift and volatility, ticking every 900 ms
  (pausable, or step one tick manually). 55 history candles are pre-generated per symbol.
- **Candlestick chart on canvas** (1 candle = 5 ticks) with price axis, last-price line,
  watchlist with session % change, and symbol switching.
- Buy/sell paper orders with quantity validation (whole shares, 1–100000), clear
  **insufficient-funds** and **insufficient-shares** errors (including max-affordable hint),
  and a live estimated total before you trade. No short selling.
- Portfolio: paper cash (starts ₹1,00,000), holdings with quantity, average cost, current
  value, **unrealised P&L** per holding and overall, **realised P&L** on sells, equity and
  total P&L vs starting cash. Full order history.
- Everything (account, holdings, orders, market state) persists in `localStorage`;
  **Reset account** restores ₹1,00,000 and regenerates the market.

## Architecture
- One self-contained `index.html`: inline CSS/JS, no CDN, fonts, images or APIs; works from `file://`.
- Market state per symbol: price, completed candles, in-progress candle, seeded RNG stream.
  Each tick moves every symbol, updates the live candle, and rolls it into history every 5 ticks.
- Trade engine is a pure function over account state: validate -> check funds/shares ->
  update average cost (buys) or realised P&L (sells) -> append order -> persist -> re-render.

## How to run
Open `index.html` in any modern browser. Pick a symbol, enter a quantity, Buy/Sell.
Watch equity and P&L move as the simulated market ticks; reset any time.

## Tech
Vanilla HTML/CSS/JavaScript, Canvas 2D candlesticks, `localStorage` persistence, INR formatting.

## Honest limits
- Prices are a random walk, not a market: no order book, spread, slippage, fees, taxes,
  dividends, corporate actions, or correlation between symbols. Fills are instant at the
  last simulated price, which real trading never guarantees.
- Past simulated performance means nothing; this teaches order/portfolio mechanics only.
- Data lives only in this browser's localStorage — clearing site data wipes the account.

Built by MITHAIGHAR TOUFIQ
