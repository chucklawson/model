# Trade Simulators

The Simulators page lets you back-test a trading strategy on historical price data and replay it bar-by-bar so you can see exactly how the strategy's decision logic fires. Rather than just showing end results, the simulator steps through each trading day one at a time — giving you a visual and educational look at setup conditions, trigger events, position management, and exit mechanics.

---

## Navigating to Simulators

Click the **Engines** tab in the top navigation bar (immediately after Portfolios). You will land on the simulator selection page, which shows twelve cards:

| Card | Type | Description |
|------|------|-------------|
| **Buy & Hold** | Portfolio tool | Measure buy-and-hold return for every ticker in selected portfolios; supports treasuries, money market, and dividend income |
| **Short Mean Reversion** | Single-ticker simulator | Back-test the short-side Bollinger Band mean reversion strategy |
| **Long Mean Reversion** | Single-ticker simulator | Back-test the long-side Bollinger Band mean reversion strategy |
| **EMA Long Trend** | Single-ticker simulator | Back-test a trend-following long strategy driven by EMA slope |
| **EMA Short Trend** | Single-ticker simulator | Back-test a trend-following short strategy driven by EMA slope |
| **EMA Long/Short** | Single-ticker simulator | Always-in strategy that flips long↔short on EMA slope reversals |
| **Batch Short Optimizer** | Multi-ticker optimizer | Run the short reversion optimizer across all tickers in selected portfolios |
| **Batch EMA Long Optimizer** | Multi-ticker optimizer | Run the EMA Long period optimizer across all tickers in selected portfolios |
| **Batch EMA Short Optimizer** | Multi-ticker optimizer | Run the EMA Short period optimizer across all tickers in selected portfolios |
| **Batch EMA Long/Short Optimizer** | Multi-ticker optimizer | Run the EMA Long/Short period optimizer across all tickers in selected portfolios |
| **EMA Long/Trade Optimizer** | Single-ticker optimizer | Long-only strategy: sell a configurable percentage on SELL/stop signals; reinvest proceeds on the next BUY signal |
| **Batch EMA Long/Trade Optimizer** | Multi-ticker optimizer | Run the EMA Long/Trade optimizer across all tickers in selected portfolios |
| **Deep Regression** | Single-ticker simulator | Walk-forward EMA optimization — no look-ahead bias |
| **Batch Deep Regression** | Multi-ticker optimizer | Run walk-forward EMA optimization across all tickers in selected portfolios |

Click **Launch** on any card to open the full-screen simulator or optimizer overlay.

---

## Short Mean Reversion Simulator

This simulator implements a short-selling mean reversion strategy. The core idea is that when a stock's price closes significantly above its upper Bollinger Band and momentum indicators confirm an overbought condition, it tends to revert back toward the mean. The strategy shorts into that overextension and targets the middle Bollinger Band as the exit.

---

## Long Mean Reversion Simulator

This simulator implements a long mean reversion strategy — the mirror image of the Short simulator. When a stock's price closes significantly below its lower Bollinger Band and momentum indicators confirm an oversold condition, it tends to snap back toward the mean. The strategy buys into that oversold extension and targets the middle Bollinger Band as the exit.

The layout, playback controls, and indicator panels are identical to the Short simulator. The key differences are in strategy direction (buying instead of shorting), setup thresholds (oversold instead of overbought), veto logic (downtrend blocks longs instead of uptrend blocking shorts), cost structure (no borrow rate; dividends are income rather than a cost), and an additional MA Trend Filter that blocks setups during strongly trending markets.

---

### Long Simulator — Inputs Panel Differences

The Long simulator's inputs panel differs from the Short simulator in the following ways:

- **No Borrow Rate field** — long positions do not incur a stock borrow cost.
- **RSI Oversold** (default 30) replaces RSI Overbought; **Stoch Oversold** (default 20) replaces Stoch Overbought — both appear in the Advanced section and their live values show in the Setup Filter checkboxes.
- **MA Trend Filter checkbox** — an additional setup filter, enabled by default, that blocks long entries when the moving average is trending too steeply. Not present in the Short simulator.
- **MA advanced parameters** — MA Period, MA Slope Window, and MA Slope % Max appear only in the Long simulator's Advanced section.

---

### Long Simulator — Strategy Rules Summary

| Rule | Long Simulator | Short Simulator |
|---|---|---|
| **Setup** | `close < lower BB` + `RSI < 30` + `%K < 20` + MA slope check | `close > upper BB` + `RSI > 70` + `%K > 80` |
| **Trigger** | `close > lower BB` | `close < upper BB` |
| **Veto (at trigger)** | ADX > 25 AND −DI > +DI (downtrend) | ADX > 25 AND +DI > −DI (uptrend) |
| **Entry** | Buy at next bar's open + slippage | Short at next bar's open + slippage |
| **Stop** | `entry − stopAtrMult × ATR` (stop below entry) | `entry + stopAtrMult × ATR` (stop above entry) |
| **Stop trigger** | bar's **low** ≤ stop | bar's **high** ≥ stop |
| **Target** | `close ≥ middle BB` | `close ≤ middle BB` |
| **Dividends** | Received as income (adds to P&L) | Charged as cost (deducted from P&L) |
| **Borrow cost** | None | Accrues daily at annual rate / 252 |

---

## EMA Long Trend Simulator

This simulator implements a trend-following long strategy based on the slope of an Exponential Moving Average. Rather than waiting for an oversold extreme and reverting to the mean, it enters when the EMA is rising with enough momentum and exits when that momentum fades.

**Core idea:** The EMA slope — defined as `EMA[today] − EMA[yesterday]` in dollar-per-day terms — acts as the signal line. A positive slope above the buy threshold indicates an uptrend with meaningful momentum; a slope below the sell threshold indicates the trend is losing steam and the position should close.

---

### EMA Long Trend — Strategy Rules Summary

| Rule | Detail |
|------|--------|
| **Entry signal** | EMA slope ≥ buySlope threshold |
| **Entry execution** | Long at next bar's open + slippage |
| **Exit signal** | EMA slope ≤ sellSlope threshold |
| **Exit execution** | Sell at next bar's open − slippage |
| **Stop loss** | `entry − stopAtrMult × ATR` (stop below entry) |
| **Stop trigger** | bar's **low** ≤ stop (intra-bar) or bar opens below stop (gap) |
| **Time stop** | `barsHeld ≥ timeStopBars` → queue exit at next open |
| **End of test** | Open position closed at final bar's close |
| **Dividends** | Received as income (adds to P&L) |

---

### EMA Long Trend — Inputs Panel

#### Basic Parameters

| Field | Default | Description |
|-------|---------|-------------|
| **Ticker** | — | Stock ticker symbol (e.g. AAPL). Case-insensitive. |
| **Start Date** | 2 years ago | First bar to include. The engine auto-fetches ~210 days of warm-up history before this date. |
| **End Date** | Today | Last bar to simulate. |
| **$ Risk Per Trade** | $600 | Maximum dollar loss if the stop is hit. Used to size the position: `shares = floor(riskPerTrade / stopDistance)`. |
| **Slippage ($)** | $0.01 | Dollar amount added to entry fills and subtracted from exit fills per share. |
| **Commission ($)** | $1.00 | Flat per-trade commission at both entry and exit ($2 per round trip). |

#### EMA Signal Parameters

| Field | Default | Description |
|-------|---------|-------------|
| **Period** | 10 | Lookback period (bars) for the Exponential Moving Average. |
| **Buy ≥** | 0.5 | Minimum EMA slope (EMA[i] − EMA[i−1]) to trigger a long entry. Units are dollars per day, so this threshold is relative to the stock's price level. |
| **Sell ≤** | −0.5 | EMA slope at or below this value triggers an exit. |

The relationship `Slope = EMA[i] − EMA[i−1]` is shown as a reminder beneath the fields. A slope of +0.5 on a $50 stock means the EMA is rising about 1% per day; on a $500 stock the same threshold implies only 0.1% per day — keep this in mind when evaluating results across differently priced tickers.

#### Advanced Parameters

Expand **Advanced settings** to access:

| Field | Default | Description |
|-------|---------|-------------|
| **ATR Period** | 14 | ATR lookback period. Used for stop placement and position sizing. |
| **Stop ATR Mult** | 2.0 | Number of ATRs from entry to stop. `stopDistance = stopAtrMult × ATR`. |
| **Time Stop (bars)** | 90 | Maximum bars to hold a position before a time-stop exit is queued. |

#### Starting Position (Optional)

Same as the Mean Reversion simulators: enter **Shares** and **@ Price** to start the simulation with an already-open long position. See [Starting Position](#starting-position-optional) for full details.

---

### EMA Long Trend — Period Optimizer

Below the **Run Simulation** button, a **Period Sweep** section lets you find the optimal EMA period for the given ticker and date range.

| Field | Default | Description |
|-------|---------|-------------|
| **Low** | 10 | Lowest EMA period to test |
| **High** | 225 | Highest EMA period to test |
| **Step** | 1 | Increment between tested periods |

Click **Optimize Period** to run a full sweep. All periods in the range are tested with the current parameter set; results are ranked by total net P&L and displayed in a table showing the top 10 periods. The best-performing period is automatically applied to the simulator and a new simulation runs immediately. You can click **Apply** on any other row to switch to that period.

The optimizer uses the same date range, slope thresholds, stop multiplier, and time stop as the current simulation, changing only the EMA period on each pass.

---

### EMA Long Trend — BUY / SELL / HOLD Badge

The summary statistics bar displays a signal badge based on the current bar's EMA slope:

| Badge | Condition | Behavior |
|-------|-----------|----------|
| **BUY** (green) | slope ≥ buySlope | Flashes for the first 2 consecutive bars at this signal |
| **SELL** (red) | slope ≤ sellSlope | Flashes for the first 2 consecutive bars at this signal |
| **HOLD** (amber) | between thresholds | Never flashes |

The badge updates live as you step through bars. A flashing badge indicates a recent signal transition — the EMA slope just crossed a threshold.

---

## Batch Short Optimizer

Runs the short mean reversion optimizer across every ticker in one or more of your portfolios simultaneously, letting you identify which holdings currently have favorable short-side conditions.

### How It Works

1. **Select portfolios** — check one or more portfolios in the left panel. The optimizer collects every unique ticker across all selected portfolios. By default, **General**, **Reserve**, **Rollover**, and **Roth-JPM** are pre-selected.
2. **Configure parameters** — set the same parameters as the single-ticker Short simulator (risk per trade, slippage, commission, borrow rate, start/end date, indicator periods, and filter thresholds).
3. **Click Run** — the optimizer processes each ticker sequentially. Progress is shown with a progress bar and "X / Y tickers complete" counter.

### Results Table

Each row shows one ticker with the following columns:

| Column | Description |
|--------|-------------|
| **Ticker** | Ticker symbol |
| **Signal** | BUY / SELL / HOLD badge (or status: *pending*, *running*, *error label*) |
| **Trades** | Number of completed trades |
| **Win Rate** | Percentage of winning trades |
| **Avg P&L** | Average net P&L per trade |
| **Total P&L** | Cumulative net P&L with percentage return |
| **Max DD** | Maximum drawdown in dollars |
| **Equity** | Final account equity (starting from $10,000) |
| **Ticker Ret** | The ticker's raw buy-and-hold return over the period |

### Portfolio Summary

Once all tickers complete, the header shows:

```
Portfolio Net P&L: +$X,XXX (+XX.X%)
```

The percentage is calculated as `totalNetPnl / (completedTickers × $10,000) × 100`.

### Error Labels

If a ticker cannot be processed, the Signal column shows a plain-language label:

| Label | Cause |
|-------|-------|
| **Insufficient data** | Not enough warm-up history to compute indicators |
| **No price data** | The API returned no historical prices |
| **No data in range** | Prices exist but none fall within the selected date range |
| **Too little data** | Optimizer ran but produced no valid results |

---

## Batch EMA Long Optimizer

Runs the EMA Long period optimizer (sweep 10–225, step 1) across every ticker in one or more of your portfolios, finding each ticker's best EMA period and reporting the current signal.

### How It Works

For each ticker, the optimizer:
1. Fetches ~210 days of warm-up data before the start date
2. Runs the full period sweep (10–225, step 1) with the configured parameters
3. Selects the best-performing EMA period by total net P&L
4. Runs a full simulation with that best period
5. Computes the current BUY / SELL / HOLD signal from the final bar's EMA slope

### Configuration

Same portfolio selection and parameter controls as the Batch Short Optimizer. By default **General**, **Reserve**, **Rollover**, and **Roth-JPM** are pre-selected. Start date defaults to 1 year before today; end date defaults to today — matching the Auto-Fit logic on the Portfolios page.

### Results Table

| Column | Description |
|--------|-------------|
| **Ticker** | Ticker symbol |
| **Signal** | BUY / SELL / HOLD badge. BUY and SELL flash for the first 2 consecutive bars of that signal (same flash logic as EMA Long Trend Simulator). |
| **Best EMA** | The EMA period that produced the highest net P&L |
| **Trades** | Number of completed trades using the best period |
| **Win Rate** | Percentage of winning trades |
| **Avg P&L** | Average net P&L per trade |
| **Total P&L** | Cumulative net P&L with percentage return |
| **Max DD** | Maximum drawdown in dollars |
| **Equity** | Final account equity (starting from $10,000) |
| **Ticker Ret** | The ticker's raw buy-and-hold return over the period |

### Portfolio Summary

Same as Batch Short: the header shows total Portfolio Net P&L and % return once all tickers complete.

---

## EMA Short Trend Simulator

This simulator implements a trend-following short strategy — the mirror of EMA Long Trend. It enters a short position when the EMA slope turns sufficiently negative and covers when that negative momentum fades.

**Core idea:** When the EMA slope drops below the sell threshold (default −0.5), a downtrend with meaningful momentum is confirmed and a short is entered. The position is covered when the slope recovers to or above the buy threshold (default +0.5).

### EMA Short Trend — Strategy Rules Summary

| Rule | Detail |
|------|--------|
| **Entry signal** | EMA slope ≤ sellSlope threshold |
| **Entry execution** | Short at next bar's open + slippage |
| **Exit signal** | EMA slope ≥ buySlope threshold |
| **Exit execution** | Cover at next bar's open + slippage |
| **Stop loss** | `entry + stopAtrMult × ATR` (stop above entry) |
| **Stop trigger** | bar's **high** ≥ stop (intra-bar) or bar opens above stop (gap) |
| **Time stop** | `barsHeld ≥ timeStopBars` → queue exit at next open |
| **End of test** | Open short closed at final bar's close |
| **Dividends** | Charged as cost (deducted from P&L) |
| **Borrow cost** | Accrues daily at annual rate / 252 |

The inputs panel, playback controls, indicator charts, decision log, and trade table are identical to EMA Long Trend. See [EMA Long Trend Simulator](#ema-long-trend-simulator) for full detail on those panels.

---

## EMA Long/Short Simulator

This simulator keeps you always in a position — either long or short. It enters long on a BUY signal (EMA slope ≥ buySlope) and immediately flips to short when a SELL signal fires (EMA slope ≤ sellSlope). There is no flat/idle period between trades; each exit is simultaneously the other side's entry.

### EMA Long/Short — Strategy Rules Summary

| Rule | Detail |
|------|--------|
| **Long entry** | EMA slope ≥ buySlope; buy at next open |
| **Short entry** | EMA slope ≤ sellSlope; short at next open |
| **Flip long → short** | Cover long and enter short at same open |
| **Flip short → long** | Cover short and enter long at same open |
| **Stop loss** | `entry ± stopAtrMult × ATR`; closes position only — does **not** immediately open the reverse |
| **After a stop** | Returns to Idle; waits for next BUY or SELL signal to re-enter |
| **Time stop** | Same as single-direction simulators |
| **HOLD** | When slope is between thresholds, any open position is held; no new entry from idle |

The BUY / SELL / HOLD badge on the results bar reflects the current EMA slope relative to both thresholds.

---

## EMA Long/Trade Optimizer

The EMA Long/Trade Optimizer is a **long-only** strategy that never goes short. Instead of exiting fully on a SELL signal, it trims a configurable percentage of the position and holds the proceeds in a cash buffer. When the EMA slope recovers to a BUY signal, those proceeds are reinvested — adding shares back and blending into the existing cost basis. This lets you stay invested in a position while still managing exposure during weak trend periods.

**Core idea:** The position is always long. The only question is *how much* of it is deployed at any given time. `Trade %` controls the size of each trim and each reinvestment. Setting Trade % to 0 is equivalent to pure buy-and-hold — no signals ever cause a sell.

---

### EMA Long/Trade — Strategy Rules Summary

| Rule | Detail |
|------|--------|
| **Entry signal** | EMA slope ≥ buySlope; buy at next bar's open + slippage |
| **SELL signal** | EMA slope ≤ sellSlope; sell `tradePct`% of shares at next open |
| **Reinvest signal** | EMA slope ≥ buySlope with cash in buffer; buy max shares from buffer at next open |
| **Stop loss** | Triggered when bar's low ≤ stopPrice (or open gaps below): sell `tradePct`% of remaining shares; reset stop at current ATR distance; **stay in position** |
| **Time stop** | `barsHeld ≥ timeStopBars`: sell `tradePct`% at next open; reset bar counter; **stay in position** |
| **Trade % = 0** | All exit signals and stops are disabled; pure buy-and-hold mode |
| **End of test** | Position is **not** sold; unrealized P&L is recorded and included in final equity |
| **Dividends** | Always received as income (always holding longs) |

The stop and time stop **trim** the position rather than close it. After a trim, the stop price is recalculated from the current ATR. After a time stop, `barsHeld` resets to 0 and the position continues to be held.

---

### EMA Long/Trade — Inputs Panel

#### Basic Parameters

| Field | Default | Description |
|-------|---------|-------------|
| **Ticker** | — | Stock ticker symbol (e.g. AAPL). Case-insensitive. |
| **Start Date** | 2 years ago | First bar to include. ~210 days of warm-up data is auto-fetched before this date. |
| **End Date** | Today | Last bar to simulate. |
| **$ Risk Per Trade** | $600 | Dollar risk used to size the initial entry: `shares = floor(riskPerTrade / stopDistance)`. |
| **Slippage ($)** | $0.01 | Added to buys and subtracted from sells per share. |
| **Commission ($)** | $1.00 | Flat per-trade commission at both entry and exit ($2 round trip). |

#### EMA Signal Parameters

| Field | Default | Description |
|-------|---------|-------------|
| **EMA Signal Period** | 10 | Lookback period for the Exponential Moving Average. |
| **Buy ≥** | 0.1 | EMA slope threshold to enter or reinvest. Units are % change per bar (price-normalized). |
| **Sell ≤** | −0.1 | EMA slope threshold to trim the position. |

Slope is computed as `(EMA[today] − EMA[yesterday]) / EMA[yesterday] × 100` — a price-normalized percentage.

#### Trade %

| Field | Default | Description |
|-------|---------|-------------|
| **Trade %** | 50 | Percentage of current shares to sell on any exit signal. Also the percentage of reinvestable cash used on a BUY reinvest. Set to 0 to disable all exits (buy-and-hold). |

#### Advanced Parameters

| Field | Default | Description |
|-------|---------|-------------|
| **ATR Period** | 14 | Lookback period for ATR (used to place and reset the stop price). |
| **Stop ATR Mult** | 2.0 | Multiplier applied to ATR to set the stop distance below the last fill price. |
| **Time Stop (bars)** | 365 | Maximum bars to hold without a trim before triggering a time-stop sell of `tradePct`%. |

---

### EMA Long/Trade — Period Optimizer

The **Optimize Period** button sweeps EMA periods from Low to High (default 10–225, step 1) with the current parameters and ranks them by final equity (realized P&L + unrealized position value at end of test).

**Optimize Trade %** checkbox — when checked, the optimizer also sweeps Trade % from 0 to 100 in steps of 5 for every period tested (21 values per period × the period range = up to 21× more tests). The best `(period, tradePct)` combination is selected automatically.

After optimization:
- The best EMA period is applied to the **EMA Signal Period** field
- If **Optimize Trade %** was checked, the best Trade % is applied to the **Trade %** field
- A new simulation runs immediately with the optimal parameters
- Results are shown in a ranked table; click **Apply** on any row to switch to that combination

---

### EMA Long/Trade — Position Basis

When **Current Holdings** is selected, the simulation starts with your actual share count already in position at the first bar's open price — no BUY signal is needed to enter. This models what would happen to your existing position under the strategy's rules going forward.

When **Fixed $ / Ticker** is selected, the simulation starts with no position and enters on the first BUY signal, using the fixed dollar amount to size the initial entry.

---

### EMA Long/Trade — Summary Statistics

The stats bar shows:

| Stat | Description |
|------|-------------|
| **Trades** | Number of partial-sell trades that executed (each trim = one trade) |
| **Win Rate** | Percentage of partial-sell trades with positive net P&L |
| **Avg P&L** | Average net P&L per partial-sell trade |
| **Total P&L** | `finalEquity − startingEquity` — includes unrealized position value at the current bar |
| **Max Drawdown** | Largest peak-to-trough decline in the equity curve |
| **Equity** | Current account value including unrealized position value |
| **Ticker Return** | Raw buy-and-hold return over the same period for reference |

**Note:** Total P&L reflects the full position value including unrealized gains, not just closed trade P&L. Because the position is never fully sold at end of test, this is the most meaningful performance measure.

---

## Batch EMA Long/Trade Optimizer

Runs the EMA Long/Trade optimizer across every ticker in one or more of your portfolios simultaneously, finding the best EMA period (and optionally the best Trade %) per ticker.

### How It Works

For each ticker, the optimizer:
1. Fetches ~210 days of warm-up data before the start date
2. Sweeps EMA periods (and optionally Trade % 0–100 in steps of 5) using parallel web workers
3. Selects the best-performing `(period, tradePct)` combination by `finalEquity − startingEquity`
4. Runs a full simulation with that best combination
5. Computes the current BUY / SELL / HOLD signal from the final bar's EMA slope

### Configuration

| Field | Default | Description |
|-------|---------|-------------|
| **Portfolios** | — | Select one or more portfolios. All unique tickers across selected portfolios are processed. |
| **Start / End Date** | Last 12 months | Simulation date range. |
| **$ Risk Per Trade** | $600 | Only used in Fixed $ / Ticker mode when **Optimize Trade %** is off — sizes the entry to risk this amount at the stop. Has no effect in Current Holdings mode or when Trade % is optimized (position is sized to the fixed value instead). |
| **Slippage / Commission** | $0.01 / $1.00 | Cost parameters applied per fill. |
| **Buy ≥ / Sell ≤** | 0.1 / −0.1 | EMA slope thresholds (% per bar, price-normalized). |
| **Trade %** | 50 | Percentage of shares to sell on any exit signal. Only used when **Optimize Trade %** is unchecked. |
| **Optimize Trade %** | On | When checked (default), sweeps Trade % 0–100 in steps of 5 for every period tested — 21× more combinations. The best `(period, tradePct)` pair is selected per ticker. |
| **Period Sweep (Low / High / Step)** | 10–225, step 1 | Range of EMA periods to test. |
| **Position Basis** | — | See below. |
| **Exclude Boxed Positions** | On | (Current Holdings only) Nets long and short lots; excludes tickers with net ≤ 0 shares. |

**Advanced settings:** ATR Period (14), Stop ATR Mult (2.0), Time Stop bars (365).

#### Position Basis

| Mode | Behavior |
|------|----------|
| **Current Holdings** | Each ticker's simulation starts with your actual share count already in position at the first bar's open — no BUY signal required to enter. Starting equity = shares × first open price. |
| **Fixed $ / Ticker** | Each ticker's simulation starts with no shares. Starting equity is set to the fixed dollar amount (default **$5,000**). The first BUY signal buys as many shares as the fixed amount allows at the entry price (`floor(fixedValue / entryPrice)`). This is comparable across tickers regardless of share price. |

In Fixed $ / Ticker mode, **$ Risk Per Trade has no effect** — position sizing is driven entirely by the fixed dollar amount.

### Results Table

Every column header is **clickable to sort** the table. Click once to sort descending, click again to flip to ascending. A chevron icon (▲ / ▼) indicates the active sort column and direction. Non-completed rows (pending, running, error) always sort to the bottom regardless of direction.

| Column | Description |
|--------|-------------|
| **Ticker** | Ticker symbol — sorts alphabetically |
| **Shares** | Net shares held (hidden in Fixed $ mode) |
| **Net Invested** | Cost basis (Current Holdings) or fixed dollar amount (Fixed $ mode), with % of total |
| **Signal** | Current recommendation badge based on the final bar's EMA slope — see Signal Badges below |
| **Best EMA** | EMA period that maximized `finalEquity − startingEquity` |
| **Trade %** | Best Trade % found — only shown when **Optimize Trade %** was checked for this run |
| **Trades** | Number of partial-sell trades that executed |
| **Win Rate** | Percentage of winning partial-sell trades |
| **Avg P&L** | Average net P&L per trade |
| **Total P&L** | `finalEquity − startingEquity` with percentage return |
| **Max DD** | Maximum drawdown in dollars |
| **Equity** | Final account equity including unrealized position value |
| **Ticker Ret** | Raw buy-and-hold return over the period for comparison |

#### Signal Badges

| Badge | Color | Condition |
|-------|-------|-----------|
| **BUY** | Green | EMA slope ≥ buySlope; flashes for the first 2 consecutive bars |
| **SELL** | Amber | EMA slope ≤ sellSlope; flashes for the first 2 consecutive bars |
| **HOLD** | Slate | Slope between thresholds |
| **B&H** | Mint green | Best Trade % = 0 (buy-and-hold mode — the strategy never sells). Flashes if the underlying slope would have triggered a BUY signal. |

### Portfolio Summary

The header shows:
- **Portfolio Net P&L** — combined `finalEquity − startingEquity` across all completed tickers, with percentage
- **Buy & Hold** — combined raw buy-and-hold return for the same tickers and date range

### Export CSV

The **Export CSV** button downloads a file containing the run metadata (date range, portfolios), portfolio-level totals, and one row per ticker. The Signal column reflects the badge shown in the table (including "B&H" for zero-trade-percent tickers). When **Optimize Trade %** was active for the run, a Trade % column is included.

---

## Batch EMA Short Optimizer

Runs the EMA Short period optimizer (sweep 10–225, step 1) across every ticker in one or more of your portfolios, finding each ticker's best EMA period for the short-side strategy and reporting the current signal.

### How It Works

For each ticker, the optimizer:
1. Fetches ~210 days of warm-up data before the start date
2. Runs the full period sweep (10–225, step 1) with the configured parameters
3. Selects the best-performing EMA period by total net P&L
4. Runs a full simulation with that best period
5. Computes the current SHORT / COVER / HOLD signal from the final bar's EMA slope

### Results Table

| Column | Description |
|--------|-------------|
| **Ticker** | Ticker symbol |
| **Signal** | SHORT / COVER / HOLD badge |
| **Best EMA** | The EMA period that produced the highest net P&L |
| **Trades** | Number of completed trades using the best period |
| **Win Rate** | Percentage of winning trades |
| **Avg P&L** | Average net P&L per trade |
| **Total P&L** | Cumulative net P&L with percentage return |
| **Max DD** | Maximum drawdown in dollars |
| **Equity** | Final account equity (starting from $10,000) |
| **Ticker Ret** | The ticker's raw buy-and-hold return over the period |

---

## Batch EMA Long/Short Optimizer

Runs the EMA Long/Short period optimizer (sweep 10–225, step 1) across every ticker in selected portfolios, finding each ticker's best always-in EMA period.

### How It Works

Same as Batch EMA Long Optimizer but uses the Long/Short (always-in) strategy on each sweep pass. The best period maximizes net P&L across both long and short legs combined.

### Results Table

| Column | Description |
|--------|-------------|
| **Ticker** | Ticker symbol |
| **Signal** | LONG / SHORT / HOLD badge based on final bar's EMA slope |
| **Best EMA** | The EMA period with highest combined long/short net P&L |
| **Trades** | Number of completed trades using the best period |
| **Win Rate** | Percentage of winning trades |
| **Avg P&L** | Average net P&L per trade |
| **Total P&L** | Cumulative net P&L with percentage return |
| **Max DD** | Maximum drawdown in dollars |
| **Equity** | Final account equity (starting from $10,000) |
| **Ticker Ret** | The ticker's raw buy-and-hold return over the period |

---

## Deep Regression Simulator

Deep Regression is a walk-forward EMA optimization simulation. It eliminates look-ahead bias by ensuring that every trading day's EMA period is chosen using **only past data**.

### How It Works

For each trading day in the simulation range:
1. The optimizer sweeps EMA periods 10–225 on all history **up to and including that day**
2. The best period for that day is recorded
3. The strategy's signal for that day is computed using that day's optimal period

The final simulation then plays back using each day's historically-optimal period, showing what returns you would have achieved if you had been running the EMA optimizer and acting on its recommendation every single day.

### What Makes It Different

| Feature | Standard EMA Simulator | Deep Regression |
|---------|------------------------|-----------------|
| EMA period | Fixed throughout | Changes daily based on walk-forward optimization |
| Look-ahead | None | None — each day only uses past data |
| Computation | Fast (single run) | Slow (full sweep × number of days) |
| Use case | Test a specific period | Model real daily usage of the EMA optimizer |

### Results

- **Day-by-day optimal period chart** — shows how the best EMA period shifts over time
- **Equity curve, trade table, decision log** — same as EMA Long Trend Simulator
- **Modal period** — the most frequently selected EMA period across all days (shown in the summary stats)

---

## Batch Deep Regression

Runs the Deep Regression walk-forward optimization across every ticker in one or more of your portfolios.

### How It Works

For each ticker, runs the full Deep Regression — sweeping 10–225 EMA periods at every date in the simulation window. Reports the modal period (the period selected most often across all rolling windows) and the resulting simulation statistics.

### Results Table

| Column | Description |
|--------|-------------|
| **Ticker** | Ticker symbol |
| **Signal** | BUY / SELL / HOLD badge using the modal period at the final bar |
| **Modal EMA** | The EMA period most frequently selected by the walk-forward optimizer |
| **Trades** | Number of completed trades using the modal period |
| **Win Rate** | Percentage of winning trades |
| **Avg P&L** | Average net P&L per trade |
| **Total P&L** | Cumulative net P&L with percentage return |
| **Max DD** | Maximum drawdown in dollars |
| **Equity** | Final account equity (starting from $10,000) |
| **Ticker Ret** | The ticker's raw buy-and-hold return over the period |

---

## Buy & Hold

The Buy & Hold tool measures the buy-and-hold return for every ticker across your selected portfolios over a chosen date range. Unlike the strategy simulators, it does not apply any buy/sell signals — it simply measures what would have happened if you had held your positions from the start date to the end date.

It also supports fixed-income positions (Treasuries, Money Market) and dividend income, so you can model your complete portfolio including cash-equivalent holdings.

### Opening Buy & Hold

Click **Launch Tool** on the Buy & Hold card. The modal opens full-screen with the configuration panel on the left and results on the right.

---

### Configuration Panel

#### Portfolios

Check one or more portfolios to include. The tool collects every unique ticker across all checked portfolios, summing shares from multiple lots. If the same ticker appears in multiple portfolios, its shares are combined into a single row. By default **General**, **Reserve**, **Rollover**, and **Roth-JPM** are pre-selected.

#### Fixed Income / Cash

This section manages Treasury and Money Market positions saved to your account. These positions persist across sessions.

**Adding a position:**

Click the **+** icon to expand the add form:

| Field | Description |
|-------|-------------|
| **Type** | Treasury or Money Market |
| **Label** | Display name (e.g. "10Y Treasury", "Fidelity MM") |
| **Principal ($)** | Dollar amount invested |
| **Annual Yield (%)** | Annual interest rate (e.g. 4.5) |
| **Maturity / End Date** | Optional. If set, interest stops accruing after this date — useful for Treasuries with a fixed maturity. Leave blank for open-ended positions like Money Market. |

Click **Save** to store the position. It will appear in the list and persist when you close and reopen the modal.

Each saved position has a checkbox (checked by default) to include or exclude it from the current run, and a trash icon to delete it permanently.

#### Date Range

**Start Date** and **End Date** define the simulation period. Both default to a 1-year window ending today.

Four preset buttons let you jump to common periods instantly — the active preset is highlighted in blue:

| Button | Sets date range to |
|--------|--------------------|
| **YTD** | January 1 of this year → today |
| **Last 12 Months** | 12 months ago → today (default) |
| **Last 6 Months** | 6 months ago → today |
| **Last 3 Months** | 3 months ago → today |

Editing the date fields manually clears the active preset indicator.

#### Position Basis

| Option | Description |
|--------|-------------|
| **Use actual share counts** (default) | Uses the real share quantities from your lots. Each ticker's starting value = shares × first open price in the date range. |
| **Fixed $ per ticker** | Allocates the same dollar amount to every ticker at the start of the period (default $10,000). Useful for normalized comparisons regardless of actual holdings. |

**Drop Boxed** (checkbox, default checked; hidden in Fixed $ per ticker mode): When enabled, the tool detects tickers where you hold both long and short lots (a "boxed" position) and reduces the simulated shares to the net long exposure (`long shares − short shares`). Tickers with net shares ≤ 0 are excluded entirely. This reflects the actual economic exposure rather than the gross share count. When unchecked, all lots are summed regardless of direction.

#### Include Dividend Income

Checked by default. When enabled, the tool fetches actual dividend payment history from the FMP API for each ticker over the simulation period and shows the cash income received in a **Dividends** column in the results table. Dividend income is also included in the **Portfolio Return** header stat when this checkbox is on.

**Note on prices:** The equity curve and P&L figures use split- and dividend-adjusted prices, which reflect total return including dividends. The Dividends column shows the actual cash payments received as a separate line item.

---

### Running the Simulation

Click **Run Buy & Hold**. At least one portfolio **or** at least one fixed-income position must be selected before the button is active. You can run with only fixed-income positions selected — useful for modeling a pure fixed-income scenario without any equities.

The tool:

1. Fetches historical price data for each ticker
2. Computes starting equity, final equity, return %, and P&L per ticker
3. If dividend income is enabled, fetches dividend history for each ticker
4. Displays results in the table and equity curve

A progress bar and counter track completion. Results appear ticker by ticker as they complete.

---

### Results

#### Portfolio Return and Capital Invested (Header)

The header bar shows two summary stats once results are ready:

- **Portfolio Return** — combined dollar P&L and percentage return across all completed tickers, selected fixed-income positions, and (when checked) dividend income.
- **Capital Invested** — your actual dollars deployed: sum of each ticker's net invested cost plus total cash position principal. This is the real cost basis of the simulated portfolio, not the period-start market value.

#### Equity Curve

The chart at the top of the results area shows combined portfolio value over time:

- **Ticker equity**: summed daily close value across all tickers (using adjusted prices)
- **Treasury / Money Market**: linear accrual added to the curve. Each position grows as `principal + principal × (yield/100) × (daysElapsed/365)`. If a maturity date is set, the curve flattens to the matured value after that date.

#### Results Table

Each row represents one instrument:

**Equity rows** (one per ticker):

| Column | Description |
|--------|-------------|
| **Ticker** | Ticker symbol |
| **Shares** | Number of shares held (or computed from fixed value) |
| **Net Invested** | Your actual cost basis for this position — long lot average cost × net shares. Excludes short lots. Shown with a percentage of the total net invested across all tickers. |
| **Pro Rated** | Period-start price × shares — the theoretical market value of the position at the start of the period. Shown with a percentage of total pro rated across all tickers. |
| **Start Price** | Adjusted open price at the first bar in the date range |
| **End Price** | Adjusted close price at the last bar in the date range |
| **Return** | Percentage return over the period |
| **Dividends** | Cash dividend income received (only shown when Include Dividend Income is checked) |
| **P&L** | Dollar profit or loss |
| **Final Value** | Ending portfolio value for this ticker, with its percentage of total portfolio final value |

**Net Invested %** helps you gauge concentration risk. Equal weighting across all tickers is the target; a ticker with a significantly higher percentage than others represents an overweight position.

**Pro Rated %** reflects what the period-start price implies about allocation — useful for comparing how market price weight differs from your actual cost basis weight.

**Final Value %** shows each position's share of the total ending portfolio value (equity + cash principal + cash interest).

---

#### Fixed Income Section

A separate grid below the equity table shows your selected Treasury and Money Market positions:

| Column | Description |
|--------|-------------|
| **Label** | Position name |
| **Type** | Treasury or Money Market |
| **Principal** | Dollar amount invested |
| **Annual Yield** | Annual interest rate |
| **Period Return** | Interest earned as a % of principal over the simulation period |
| **Interest Earned** | Dollar interest earned (capped at maturity date if set) |
| **Final Value** | Principal + interest earned, with its % of total portfolio final value |

The section header shows **Fixed Income Return** — the total interest earned across all selected cash positions.

---

#### Dividends Section

When Include Dividend Income is checked and at least one ticker paid dividends, a compact table below the Fixed Income section lists each dividend-paying ticker and its total cash income for the period. The section header shows **Dividends Return** — the total dividend income across all tickers.

---

#### Separator Note

A line between the equity table and the two lower sections reads:

> *The following two charts break out Fixed and Dividend income ($X which represents Y% of the profits generated)*

This tells you at a glance how much of your total portfolio return came from income (fixed interest + dividends) versus equity appreciation.

---

### Export CSV

After a simulation completes, the header shows an **Export CSV** button. The downloaded file `buy-and-hold-results.csv` mirrors everything visible on screen, structured for easy analysis in Excel or Google Sheets.

**File structure:**

1. **Summary rows** — the first two rows contain:
   - `Portfolio Return:` with the combined P&L and percentage
   - `Capital Invested:` with the total capital deployed

2. **Equity section** — a header row followed by one row per ticker with these columns:

   | Column | Notes |
   |--------|-------|
   | Ticker | |
   | Shares | Fractional shares shown to 3 decimal places |
   | Net Invested | Dollar amount |
   | Net Invested % | Bare number (no % suffix) — sum to 100 across tickers |
   | Pro Rated | Dollar amount |
   | Pro Rated % | Bare number |
   | Start Price | |
   | End Price | |
   | Return % | |
   | Dividends | Only present when Include Dividend Income is checked |
   | P&L | Signed dollar amount |
   | Final Value | Dollar amount |
   | Final Value % | Bare number |

3. **Separator row** — matches the on-screen note about fixed and dividend income totals and their share of profits.

4. **Fixed Income section** — a header row (with Fixed Income Return total) followed by one row per selected cash position: Label, Type, Principal, Annual Yield %, Period Return %, Interest Earned, Final Value, Final Value %.

5. **Dividends section** (when Include Dividend Income is checked and dividends > 0) — a header row (with Dividends Return total) followed by one row per dividend-paying ticker.

**Tip:** The percentage columns (Net Invested %, Pro Rated %, Final Value %) are exported as plain numbers without a `%` suffix so Excel can sum and chart them directly without conversion.

---

## Inputs Panel

The left column contains all strategy parameters. After entering your values click **Run Simulation** to fetch data and run the back-test.

### Basic Parameters

| Field | Default | Description |
|---|---|---|
| **Ticker** | — | Stock ticker symbol (e.g. AAPL, SPY). Case-insensitive. |
| **Start Date** | — | First bar to include in the simulation. The engine automatically fetches approximately 210 extra days of history before this date to warm up all indicators. |
| **End Date** | — | Last bar to simulate. |
| **$ Risk Per Trade** | $600 | Target maximum dollar loss if the stop is hit. Used to size the position: `shares = floor(riskPerTrade / stopDistance)`. Because of the floor, actual risk per trade is at or slightly below this value. |
| **Slippage ($)** | $0.01 | Dollar amount added to entry fills and subtracted from exit fills to simulate bid-ask spread cost. Applied per share on every entry and exit. |
| **Commission ($)** | $1.00 | Flat per-trade commission charged at both entry and exit (total $2 per round trip). |
| **Borrow Rate (% / yr)** | 3% | Annual stock borrow cost for short positions. Accrues each bar as `shares × entryPrice × rate / 252` and is deducted from P&L at exit. **Short simulator only.** |

### Starting Position (Optional)

Both simulators accept an optional starting position. This places an already-open trade at the first bar of the simulation range, useful for testing what would happen to a position you already hold.

| Field | Default | Description |
|---|---|---|
| **Shares** | 0 | Number of shares already held. Leave at 0 (or blank) to start with no position. |
| **@ Price ($)** | 0 | Your cost basis per share. Must also be non-zero for the starting position to activate. |

**How it works:** When both Shares and Price are non-zero, the engine initializes in `openPosition` state before bar 1 runs. The stop price is computed at that moment using the ATR at the first display bar: `initialPrice − stopAtrMult × ATR` for longs, `initialPrice + stopAtrMult × ATR` for shorts. The initial position is then subject to all the same exit rules as any strategy-generated trade — stop loss, target, time stop, and end-of-test close all apply. It appears in the trade table and decision log as an ENTRY event on bar 1 with the detail "Initial position: ...".

If ATR is not yet available at the first bar (insufficient warm-up history), the starting position is silently ignored.

### Advanced Parameters

Click **Advanced settings** to expand these controls. They tune the indicator lookback periods and risk management thresholds.

**Indicator periods:**

| Field | Default | Description |
|---|---|---|
| **BB Period** | 20 | Bollinger Band lookback period (number of bars for the moving average and standard deviation calculation). |
| **RSI Period** | 14 | RSI lookback period. |
| **RSI Overbought** | 70 | RSI threshold for the short setup. Bar qualifies only if RSI > this value. *(Short simulator only — appears in Advanced section.)* |
| **RSI Oversold** | 30 | RSI threshold for the long setup. Bar qualifies only if RSI < this value. *(Long simulator only.)* |
| **Stoch %K Period** | 14 | Stochastic %K (%K = fast line) lookback period. The %D smoothing period is fixed at 3 and not user-configurable. |
| **Stoch Overbought** | 80 | Stochastic %K threshold for the short setup. Bar qualifies only if %K > this value. *(Short simulator only.)* |
| **Stoch Oversold** | 20 | Stochastic %K threshold for the long setup. Bar qualifies only if %K < this value. *(Long simulator only.)* |
| **ATR Period** | 14 | ATR lookback period. Used for stop placement and position sizing. |

**Risk management:**

| Field | Default | Description |
|---|---|---|
| **Stop ATR Mult** | 2.0 | Number of ATRs from entry to stop. `stopDistance = stopAtrMult × ATR`. Increasing this gives wider stops and smaller position sizes (risk stays constant). |
| **Time Stop (bars)** | 10 | Maximum bars to hold a position. The entry bar counts as bar 1. If the target has not been reached by bar `timeStopBars`, a time-stop exit is queued for the next open. |
| **Trigger Window** | 3 | Maximum bars the engine will wait in Awaiting Trigger before giving up. If a trigger bar does not occur within this many bars after the setup bar, the setup resets to Idle. |
| **ADX Threshold** | 25 | ADX level above which the veto applies. If `ADX > adxThreshold` and the directional bias opposes the trade direction, the entry is blocked at trigger time. |

**MA Trend Filter (Long simulator only):**

| Field | Default | Description |
|---|---|---|
| **MA Period** | 200 | Lookback period (bars) for the simple moving average used by the trend filter. |
| **MA Slope Window** | 20 | Number of bars over which the MA slope is measured. Default 20 ≈ one trading month. |
| **MA Slope % Max** | 2.0 | Maximum allowed MA slope magnitude before setups are suppressed. Computed as `(ma_today − ma_N_bars_ago) / ma_N_bars_ago × 100`. If `|slope| > threshold`, no setup fires on that bar. |

**Fixed parameters (not user-configurable):**

The following values are built into the engine and cannot be changed from the UI:

| Parameter | Fixed Value | Notes |
|---|---|---|
| Bollinger Band std deviations | 2.0 | Bands are always set at ±2 standard deviations from the moving average. |
| ADX / DI period | 14 | The ADX and ±DI lookback period is fixed at 14. |
| Stochastic smoothing (%D) period | 3 | The %D slow line uses a 3-bar simple moving average. |
| Reward-to-risk minimum | 1.0 | A trade is skipped (SKIP_RR) if the reward-to-risk ratio is below 1.0 at entry time. This is not adjustable. |

### Setup Filters

Checkboxes control which conditions must be met for a setup to fire. All are enabled by default. Unchecking one removes that condition entirely — useful for isolating how much each filter contributes.

**Short simulator (4 filters):**

| Filter | Default | Condition gated |
|---|---|---|
| **BB (close > upper band)** | On | Setup requires `close > upperBand` |
| **RSI > {threshold}** | On | Setup requires `RSI > rsiOverbought` (default 70) |
| **Stoch %K > {threshold}** | On | Setup requires `%K > stochOverbought` (default 80) |
| **ADX Veto (> {threshold})** | On | At trigger time, blocks entry if `ADX > adxThreshold AND +DI > −DI` |

**Long simulator (5 filters):**

| Filter | Default | Condition gated |
|---|---|---|
| **BB (close < lower band)** | On | Setup requires `close < lowerBand` |
| **RSI < {threshold}** | On | Setup requires `RSI < rsiOversold` (default 30) |
| **Stoch %K < {threshold}** | On | Setup requires `%K < stochOversold` (default 20) |
| **ADX Veto (> {threshold})** | On | At trigger time, blocks entry if `ADX > adxThreshold AND −DI > +DI` |
| **MA Trend Filter (slope < {threshold}%)** | On | Setup requires `|maSlope| ≤ maSlopeThreshold` |

The label next to each checkbox updates live — if you change RSI Oversold to 25 in Advanced settings, the checkbox reads "RSI < 25".

---

## Strategy Rules — Step by Step

Each bar the engine evaluates the current state and transitions forward. Understanding this sequence is key to interpreting the decision log and status badge.

### State Machine Overview

The engine moves through four phases in order:

```
Idle → Awaiting Trigger → Pending Entry → Open Position → (exits back to Idle or Awaiting Trigger)
```

### 1. Setup Condition

The engine scans for a setup on every bar when it is in the **Idle** phase (and also re-evaluates while in **Awaiting Trigger** to handle restarts).

**Short simulator** — all active conditions must be true simultaneously:
- `close > upper Bollinger Band`
- `RSI > rsiOverbought` (if RSI filter enabled)
- `Stochastic %K > stochOverbought` (if Stoch filter enabled)

**Long simulator** — all active conditions must be true simultaneously:
- `|MA slope| ≤ maSlopeThreshold` (if MA Trend Filter enabled — evaluated first; if this fails, the bar is skipped silently with no log entry)
- `close < lower Bollinger Band` (if BB filter enabled)
- `RSI < rsiOversold` (if RSI filter enabled)
- `Stochastic %K < stochOversold` (if Stoch filter enabled)

When all conditions pass, the engine logs a **SETUP** event and enters **Awaiting Trigger**.

**Restart:** If setup conditions are met again on a subsequent bar while already in Awaiting Trigger, the engine logs a SETUP event with the prefix "Restart: " and resets the trigger countdown with the updated indicator values. The old setup date is replaced by the new one.

**MA filter silence:** When the MA Trend Filter blocks a setup, no log entry is written. If you enable Show Setups and see long stretches with no vertical lines, the MA slope is likely above the threshold throughout that period. Visually confirm using the gold MA line on the price chart.

### 2. Awaiting Trigger

After a setup fires the engine waits up to `triggerWindow` bars for a trigger bar.

- **Short**: trigger fires when `close < upper Bollinger Band` on a bar after the setup bar
- **Long**: trigger fires when `close > lower Bollinger Band` on a bar after the setup bar

If `triggerWindow` bars pass without a trigger, the engine logs an **IDLE** event ("Missed trigger") and returns to Idle.

### 3. Veto (at trigger time)

Immediately when a trigger fires, the ADX Veto is evaluated:

- **Short**: veto if `ADX > adxThreshold AND +DI > −DI` — strong uptrend, bad for shorts
- **Long**: veto if `ADX > adxThreshold AND −DI > +DI` — strong downtrend, bad for longs

If vetoed, the engine logs a **VETO** event and returns to Idle. If not vetoed, it logs a **TRIGGER** event and enters **Pending Entry**.

### 4. Entry

On the bar after the trigger, the engine opens the position at that bar's **open price**:

- Long entry price = `open + slippage`
- Short entry price = `open + slippage`

Stop and position size are calculated:
```
stopDistance = stopAtrMult × ATR
stopPrice    = entryPrice − stopDistance   (long: stop below)
stopPrice    = entryPrice + stopDistance   (short: stop above)
shares       = floor(riskPerTrade / stopDistance)
```

The entry is **skipped** (logged as SKIP_SHARES or SKIP_RR) if:
- `shares < 1` — ATR so large that riskPerTrade / stopDistance rounds down to 0
- `reward / risk < 1.0` — the distance from entry to the target (middle band) is less than the distance from entry to the stop. A negative ratio means the entry price has already overshot the target, most commonly from a gap open past the middle band.

If neither skip condition applies, the engine logs an **ENTRY** event and enters **Open Position**. The entry bar counts as `barsHeld = 1`.

### 5. Open Position — Exit Priority

Each bar while in Open Position, the engine checks three exit conditions **in priority order**. Only the highest-priority exit fires:

**Priority 1 — Stop loss (checked on today's bar):**
- Gap through stop: if `bar.open` is on the wrong side of `stopPrice`, close at `open` (worst case fill)
- Intra-bar stop: if `bar.low ≤ stopPrice` (long) or `bar.high ≥ stopPrice` (short), close at `stopPrice`
- Both cases apply slippage in the adverse direction

**Priority 2 — Pending exit from previous bar's close:**
- Target or time-stop signals set on the previous bar's close execute at today's open
- Exit price = `open − slippage` (selling at bid for longs; buying to cover at a lower price for shorts)

**Priority 3 — End of test:**
- If no exit has fired and this is the last bar, close at `bar.close` with no additional slippage

### 6. End-of-Bar Checks (no exit fired)

If none of the above exits triggered, the engine evaluates whether to queue an exit for the next bar:

- **Target pending**: long `close ≥ middleBand` or short `close ≤ middleBand` → sets `pendingExit = 'target'`
- **Time stop pending**: `barsHeld ≥ timeStopBars` → sets `pendingExit = 'time_stop'`

After checking, `barsHeld` is incremented by 1.

### MA Trend Filter — Why It Exists

Mean reversion relies on the stock oscillating around a relatively stable mean. In a strongly trending market this assumption breaks down:

- **Strong uptrend**: dips below the lower band are shallow and brief; the strategy captures tiny bounces while missing the sustained appreciation. The stock rarely creates deep enough setups to re-enter after the first exit.
- **Strong downtrend**: buying "oversold" dips in a falling stock is dangerous — oversold conditions can persist and deepen.

The filter uses the slope of a long-period moving average as a proxy for trend strength:
```
maSlope = (ma_today − ma_N_bars_ago) / ma_N_bars_ago × 100
```

If `|maSlope| > maSlopeThreshold` the bar is excluded from setup scanning entirely. The 200-period MA at 2% per 20-bar window blocks stocks appreciating or declining at more than roughly 24% annualized — the threshold where mean reversion trades historically degrade in quality.

---

## Playback Controls

After running a simulation the data loads and playback begins paused at bar 0. Use the controls bar to step through the simulation:

| Control | Description |
|---|---|
| **◀◀ Reset** | Return to bar 0. |
| **◀ Step Back** | Move one bar backward. |
| **▶ Play** | Automatically advance one bar at the selected speed. |
| **⏸ Pause** | Stop auto-play. |
| **▶ Step Forward** | Move one bar forward. |
| **Speed buttons** | 0.5/s, 1/s, 2/s, 5/s, 10/s — bars advanced per second. |
| **All** | Jumps instantly to the final bar, skipping the animation entirely. |
| **Show setups** | Checkbox that overlays color-coded vertical dashed lines on all charts at every bar where a setup condition fired. |
| **Bar counter** | Shows current bar position and total bars (e.g. "Bar 42 / 150"). |
| **Load** | Total wall-clock time from clicking Run Simulation to results appearing (includes network fetch, indicator computation, and engine run). |
| **Play** | Wall-clock time from pressing ▶ to the last bar appearing. Resets each time you press play. Also captured when using the All button. |

### Setup Line Colors

When **Show setups** is enabled, each vertical dashed line is color-coded based on what happened to that setup:

| Color | Meaning |
|---|---|
| **White** | Setup fired but no trade resulted — trigger window expired, trigger was vetoed, or setup is still pending at the current bar |
| **Green** | Setup led to a successful long buy entry (Long simulator) |
| **Purple** | Setup led to a successful short sell entry (Short simulator) |

Lines update in real time as you step forward. A white line turns green or purple on the bar when the corresponding entry executes. This lets you quickly identify which setups converted to trades and which were blocked.

---

## Status Badge

The colored badge at the top of the results area shows the current strategy phase:

| Badge | Meaning |
|---|---|
| **Idle** | No active setup. The engine is scanning for a new setup condition. |
| **Awaiting Trigger** | Setup conditions were met. Waiting for price to close back inside the band within the trigger window. |
| **Pending Entry** | Trigger fired; veto did not apply. Position will open at the next bar's open. |
| **In Position** | A position is open. Monitoring for target, stop, and time-stop exits. |
| **Idle (Vetoed)** | Trigger fired but ADX/DI conditions blocked the trade. Engine has reset to Idle. |
| **Idle (Stopped)** | Position was closed by the stop loss. Engine scanning for next setup. |
| **Target Pending** | Target condition met at close; position will close at tomorrow's open. |
| **Time Stop Pending** | Time limit reached at close; position will close at tomorrow's open. |
| **End of Test** | Simulation complete. Final bar reached. |

---

## Summary Statistics

The stats bar shows running totals up to the current bar. All calculations include only trades whose exit has become visible at or before the current bar.

| Stat | Description |
|---|---|
| **Trades** | Number of fully completed trades (both entry and exit visible at current bar). |
| **Win Rate** | Percentage of completed trades that closed with positive net P&L. |
| **Avg P&L** | Average net P&L per completed trade after all costs. |
| **Total P&L** | `currentEquity − startingEquity` — includes unrealized position value at the current bar in addition to closed-trade P&L. |
| **Max Drawdown** | Largest peak-to-trough decline in the equity curve, shown in dollars and as a percentage of the peak value. |
| **Equity** | Current account value. Includes unrealized position value at the current bar. |

---

## Price Chart

The main chart shows the price action up to and including the current bar.

| Element | Color | Description |
|---|---|---|
| Price area | Blue shaded | Daily close price |
| Upper Band | Periwinkle | Upper Bollinger Band |
| Lower Band | Periwinkle | Lower Bollinger Band |
| Middle Band | Magenta | Middle Bollinger Band — the target exit line |
| Moving Average | Gold dashed | N-period simple moving average (default 200). Visual reference for the MA Trend Filter. Appears on both simulators. |
| Entry dots | Green | Trade entry points (price at which position was opened) |
| Exit dots | Red | Trade exit points (price at which position was closed) |

The Y-axis auto-scales to the visible price range (Bollinger Bands included) with a 2% buffer.

**Reading the gold MA line:** When the line is visibly sloping upward or downward, the MA Trend Filter is likely suppressing long setups during those periods. A flat or gently drifting MA indicates the range-bound conditions where long mean reversion works best.

---

## Indicator Panels

Five sub-charts below the price chart show the indicator values driving the strategy. All panels share the same time axis as the price chart and scroll forward with the current bar. When **Show setups** is enabled, the same color-coded vertical lines appear on every indicator panel.

### %B (BB Position)

%B tells you exactly where price sits within the Bollinger Bands:

```
%B = (close − lower band) / (upper band − lower band)
```

| Reference Line | Value | Meaning |
|---|---|---|
| Periwinkle dashed | 1.0 | Upper band — short setup territory when %B > 1 |
| Magenta dashed | 0.5 | Middle band — target exit threshold |
| Slate dashed | 0.0 | Lower band — long setup territory when %B < 0 |

For the Short simulator: when the cyan %B line rises above 1.0, the BB setup condition is active; when it crosses back below 1.0, that is the trigger bar. The trade targets %B reaching 0.5 (middle band).

For the Long simulator: the same logic inverted — %B below 0.0 is setup territory, crossing back above 0.0 is the trigger, and the target is %B reaching 0.5.

### RSI (14)

The Relative Strength Index measures momentum on a 0–100 scale.

| Reference Line | Value | Meaning |
|---|---|---|
| Orange dashed | 70 | Overbought — required for short setup |
| Green dashed | 30 | Oversold — required for long setup |

The RSI period (default 14) and threshold are both configurable in Advanced settings. During a position, watch RSI move away from the extreme back toward neutral — that declining/recovering RSI is consistent with healthy mean reversion in progress.

### Stochastic %K (14)

The Stochastic oscillator compares the closing price to the high-low range over the lookback period. Range is 0–100.

| Reference Line | Value | Meaning |
|---|---|---|
| Orange dashed | 80 | Overbought — required for short setup |
| Green dashed | 20 | Oversold — required for long setup |

The %K period (default 14) and threshold are configurable. The %D smoothing period is fixed at 3.

### ADX / DI (14)

The Average Directional Index measures trend strength regardless of direction. The Directional Indicators (+DI and −DI) show which direction is dominant.

| Line | Color | Meaning |
|---|---|---|
| ADX | Blue | Trend strength 0–100. Above 25 = trending. |
| +DI | Green | Upward directional movement strength |
| −DI | Red | Downward directional movement strength |
| Reference | Slate dashed | adxThreshold (default 25) — the veto cutoff |

**How to use it:** Watch ADX and the DI lines at trigger bars. If ADX is above the reference line AND the DI bias opposes the trade (uptrend for shorts, downtrend for longs), the veto will fire. The most common reason a perfect-looking setup gets blocked is ADX being just above 25 with the wrong DI dominance.

The ADX period is fixed at 14 and not user-configurable.

### ATR (14)

The Average True Range measures average daily price volatility in dollar terms.

ATR drives two calculations on every entry:

1. **Stop placement**: `stopPrice = entryPrice ± stopAtrMult × ATR`
2. **Position sizing**: `shares = floor(riskPerTrade / (stopAtrMult × ATR))`

Higher ATR = wider stop = fewer shares (risk stays constant at riskPerTrade). Watch ATR to understand why some trades take larger or smaller positions. ATR spikes after earnings releases or major news events will cause position sizes to shrink automatically.

---

## Equity Curve

The equity curve shows how account equity changes over the simulation period. Each point represents the account value after the bar closes.

- **Starting value**: $10,000
- **Green line** — equity is above $10,000
- **Red line** — equity is below $10,000
- **Horizontal reference line** — $10,000 baseline

Flat sections reflect bars where no trade is active and equity is unchanged. Sharp downward moves correspond to stop-loss exits; step-up moves correspond to profitable target exits.

If a Starting Position was entered, the equity curve begins with that position already open. Equity remains flat until the initial position exits.

---

## Decision Log

The scrollable log on the lower left records every significant engine decision. It auto-scrolls to the latest visible entry as you step forward.

| Event | Color | Meaning |
|---|---|---|
| IDLE | Gray | Engine returned to scanning — setup window expired, entry skipped, or position closed |
| SETUP | Yellow | All active setup conditions met. Detail shows indicator values at the time. |
| TRIGGER | Orange | Price closed back inside the band; veto check passed; entry pending at next open |
| VETO | Red | Trigger fired but ADX/DI condition blocked the entry |
| ENTRY | Green | Position opened at today's open. Detail shows shares, price, stop, and target. |
| TARGET | Cyan | Target condition met at close; exit queued for next open |
| TIME_STOP | Purple | `barsHeld ≥ timeStopBars`; exit queued for next open |
| STOP | Red | Position closed intra-bar by stop loss |
| STOP_GAP | Red | Position closed on open because bar opened past the stop price |
| END_OF_TEST | Gray | Open position closed at final bar's close |
| SKIP_SHARES | Slate | Entry skipped — `floor(riskPerTrade / stopDistance) = 0`. ATR too large to size a position. |
| SKIP_RR | Slate | Entry skipped — reward-to-risk ratio below 1.0. The distance from entry to target is less than the distance from entry to stop. A negative R/R value means the entry price already overshot the target (typically caused by a large overnight gap). |

**SETUP detail format:**
`close 88.42 < LB 90.10, RSI 24.3, %K 14.1, MAslope −0.8%`
Only the active filters appear in the detail. MAslope is included only when the MA Trend Filter is enabled.

**SETUP restart:** If setup conditions are re-met while already in Awaiting Trigger, the event logs as a SETUP with the prefix "Restart: " and resets the trigger countdown. The original setup date is replaced.

**MA filter silence:** When the MA Trend Filter suppresses a potential setup, no log entry is written. If you are stepping through a period with no setups and the chart shows a steeply sloping gold MA line, the filter is the cause.

**ENTRY initial position format:**
`Initial position: long 100 @ 150.00, stop 144.20`

---

## Trade Table

The table on the lower right shows every completed trade (exits visible at the current bar).

| Column | Description |
|---|---|
| **Entry Date** | Date the position was opened |
| **Entry Price** | Fill price at entry (`open ± slippage`) |
| **Exit Date** | Date the position was closed |
| **Exit Price** | Fill price at exit |
| **Exit Reason** | Stop / Target / Time / EOT (End of Test) |
| **Shares** | Number of shares in the position |
| **Net P&L** | Profit or loss after slippage, commission, borrow costs (shorts only), and dividends |

Net P&L is green for winners and red for losers.

A Starting Position appears as the first row with the entry date set to the first bar of the simulation range and "Initial position" in the detail.

---

## Tips for Best Results

**Data range:**
- Use at least 1–2 years of data. Mean reversion setups are relatively infrequent; a wider range gives more trade samples for meaningful statistics.
- Always leave the start date well after the ticker's listing date. The 200-period MA requires the most warm-up. If the gold MA line does not appear at the left edge of the price chart, extend your start date earlier or reduce the MA Period in Advanced settings. The warm-up fetch is automatic but requires sufficient history to exist.

**Stepping through trades:**
- Use the step forward button on trade entry bars to watch the setup → trigger → entry sequence in the decision log and %B panel simultaneously.
- Step back to the trigger bar and check the ADX / DI panel. ADX near 25 is the most common reason a perfect-looking setup gets vetoed.

**Interpreting the MA Trend Filter:**
- When running the Long simulator on a strongly trending stock, the MA Trend Filter will suppress most or all setups. This is intentional — in a strong trend the strategy captures only shallow bounces while missing the sustained move.
- Uncheck **MA Trend Filter** in Setup Filters to see how many setups would have fired without it, then compare the results to understand how much the filter is protecting you.
- Raise the **MA Slope % Max** threshold (e.g., from 2.0 to 4.0) to allow setups in moderately trending markets.

**Reading setup line colors:**
- After enabling **Show setups**, white lines indicate setups that did not convert to trades (missed window, vetoed, or still pending); green lines (Long) or purple lines (Short) indicate setups that led to actual entries.
- A run with mostly white lines means market conditions are frequently blocking the strategy. Check whether it is the trigger window, ADX veto, or MA filter doing the blocking by reviewing the IDLE and VETO events in the decision log.

**Position sizing and ATR:**
- ATR spikes after earnings or major news events cause the engine to size down or skip positions entirely (SKIP_SHARES). This is the risk management working correctly — wider stops require fewer shares to keep dollar risk constant.
- Lower the **Stop ATR Mult** to narrow stops and increase share count, but be aware this also increases the probability of stop outs on normal intra-day volatility.

**Starting Position:**
- Use this to simulate what happens to a position you already hold. The stop is set from ATR at bar 1, so the position is immediately subject to the same exit rules as any strategy-generated trade.
- The Starting Position competes with the strategy's normal setup scanning — while the initial position is open, no new setups are entered. Once it closes, the engine resumes normal scanning.

**Dividends and borrow costs:**
- For long positions, dividends received on ex-dividend dates are added to net P&L.
- For short positions, dividends are charged as a cost, and borrow accrues daily throughout the hold. Neither shows as a separate log event; both are reflected in the trade's Net P&L column.
