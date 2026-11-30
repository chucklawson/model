# Trade Simulators

The Simulators page lets you back-test a trading strategy on historical price data and replay it bar-by-bar so you can see exactly how the strategy's decision logic fires. Rather than just showing end results, the simulator steps through each trading day one at a time — giving you a visual and educational look at setup conditions, trigger events, position management, and exit mechanics.

---

## Navigating to Simulators

Click the **Simulators** tab in the top navigation bar. You will land on the simulator selection page, which shows available strategy simulators as cards. Click **Launch** on any card to open the full-screen simulator overlay.

---

## Short Mean Reversion Simulator

This simulator implements a short-selling mean reversion strategy. The core idea is that when a stock's price closes significantly above its Bollinger Band and momentum indicators confirm an overbought condition, it tends to revert back toward the mean. The strategy shorts into that overextension and targets the middle Bollinger Band as the exit.

---

## Inputs Panel

The left column contains all strategy parameters. After entering your values click **Run Simulation** to fetch data and run the back-test.

| Field | Default | Description |
|---|---|---|
| **Ticker** | — | Stock ticker symbol (e.g. AAPL, SPY). Case-insensitive. |
| **Start Date** | — | First bar to simulate. The engine automatically fetches ~210 days of warm-up data before this date to prime the indicators. |
| **End Date** | — | Last bar to simulate. |
| **Risk Per Trade** | $600 | Maximum dollar loss if the stop is hit. Position size is calculated so that `entry − stop = 2 × ATR` and `shares × risk per bar = Risk Per Trade`. |
| **Slippage** | $0.02 | Added to the entry price on the short sale and subtracted from the exit cover price to simulate realistic fill costs. |
| **Commission** | $1.00 | Flat per-trade commission charged on both entry and exit. |
| **Borrow Rate** | 3% | Annual stock borrow cost for the short position. Accrues daily (`shares × entryPrice × rate / 252`) and is deducted at exit. |

### Advanced Parameters

Expand the **Advanced** section to override indicator periods:

| Field | Default | Description |
|---|---|---|
| **BB Period** | 20 | Bollinger Band lookback period. |
| **BB Std Dev** | 2.0 | Number of standard deviations for band width. |
| **RSI Period** | 14 | RSI lookback period. |
| **Stochastic Period** | 14 | Stochastic %K lookback period. |
| **ADX Period** | 14 | ADX and Directional Indicator lookback period. |
| **ATR Period** | 14 | ATR lookback period (also used for stop sizing). |
| **R/R Minimum** | 1.5 | Minimum reward-to-risk ratio required to take a trade. If `(entry − target) / (stop − entry) < R/R Minimum` the trade is skipped. |
| **Time Stop Bars** | 10 | Maximum bars to hold. If the target has not been reached by bar 10, the position is closed at the next open. |
| **Max Trigger Bars** | 3 | After a setup fires, the trigger must occur within this many bars or the setup resets. |

### Setup Filters

Four checkboxes control which conditions are required for a setup to fire. All are enabled by default. Unchecking one removes that condition from the engine — useful for testing how much each filter contributes to strategy performance.

| Filter | Default | What it gates |
|---|---|---|
| **BB (close > upper band)** | On | Requires price to close above the upper Bollinger Band |
| **RSI > threshold** | On | Requires RSI to be above the overbought level (default 70) |
| **Stoch %K > threshold** | On | Requires Stochastic %K to be above the overbought level (default 80) |
| **ADX Veto (> threshold)** | On | Blocks the trade at trigger time when ADX indicates a strong uptrend |

The label next to each checkbox shows the live threshold value — if you change RSI Overbought to 65 in Advanced settings, the checkbox reads "RSI > 65".

---

## Strategy Rules

Understanding what the strategy is looking for helps you interpret everything the simulator shows.

### Setup Condition

All three conditions must be true on the same bar:

- `close > upper Bollinger Band` — price has closed above the band (overextension)
- `RSI(14) > 70` — momentum is overbought
- `Stochastic %K(14) > 80` — stochastic confirms overbought

When all three are met, the engine enters the **Awaiting Trigger** phase and waits for price to pull back inside the band.

### Trigger

While in Awaiting Trigger, if `close < upper Bollinger Band` the engine moves to **Pending Entry**. The trigger must fire within `Max Trigger Bars` bars of the setup bar, or the setup resets to Idle.

### Veto

Even when a trigger fires, the trade is vetoed if `ADX(14) > 25 AND +DI > −DI`. This condition signals a strong uptrend — mean reversion shorts have a low probability of working in a trending market.

### Entry

On the bar after the trigger, the position is opened at that bar's **open price** (plus slippage). Position size is calculated as:

```
stopDistance = 2 × ATR(14)
shares = floor(riskPerTrade / stopDistance)
```

The trade is also skipped if `shares < 1` or if the reward-to-risk ratio (entry-to-target vs entry-to-stop) is below the R/R Minimum threshold.

### Stop Loss

Stop price = `entryPrice + 2 × ATR(14)`. If the bar's **high** exceeds the stop price (gap-through), the position closes at the stop price. If the close exceeds the stop, it closes at the next open.

### Target Exit

The target is the **middle Bollinger Band**. If `close ≤ middleBand`, the position closes at the following bar's open.

### Time Stop

If `barsHeld ≥ Time Stop Bars` (entry bar counts as bar 1) and the target has not been hit, the position closes at the next open.

### End of Test

Any open position on the final simulated bar is closed at that bar's close.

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
| **Show setups** | Checkbox that overlays white dashed vertical lines on all charts at every bar where a setup condition fired. |
| **Bar counter** | Shows current bar position and total bars (e.g. "Bar 42 / 150"). |
| **Load** | Total wall-clock time from clicking Run Simulation to results appearing (includes network fetch, indicator computation, and engine run). |
| **Play** | Wall-clock time from pressing ▶ to the last bar appearing. Resets each time you press play. Also captured when using the All button. |

---

## Status Badge

The colored badge at the top of the results area shows the current strategy phase:

| Badge | Meaning |
|---|---|
| **Idle** | No active setup. The engine is scanning for a new setup condition. |
| **Awaiting Trigger** | Setup conditions were met. Waiting for price to close back inside the upper Bollinger Band. |
| **Pending Entry** | Trigger fired. Position will open at the next bar's open. |
| **In Position** | A short position is open. Monitoring for target, stop, and time-stop. |
| **Idle (Vetoed)** | Trigger fired but ADX/DI conditions blocked the trade. Resetting to Idle. |
| **Idle (Stopped)** | Position was closed by the stop loss. |
| **Target Pending** | Close ≤ middle band; position will close at next open. |
| **Time Stop Pending** | Time limit reached; position will close at next open. |
| **End of Test** | Simulation complete. |

---

## Summary Statistics

The stats bar shows running totals up to the current bar:

| Stat | Description |
|---|---|
| **Trades** | Number of fully completed trades (entries and exits both visible). |
| **Win Rate** | Percentage of trades that closed with a net profit. |
| **Avg P&L** | Average net profit/loss per trade after all costs. |
| **Total P&L** | Sum of all net profits and losses. |
| **Max Drawdown** | Largest peak-to-trough equity decline in dollar terms and as a percentage of peak equity. |
| **Equity** | Current account equity (starting equity + total net P&L to date). |

---

## Price Chart

The main chart shows the price action up to and including the current bar.

- **Blue shaded area** — daily close price
- **Periwinkle lines** — upper and lower Bollinger Bands
- **Magenta line** — middle Bollinger Band (the target exit line)
- **Green dots** — trade entry points (short sale)
- **Red dots** — trade exit points (cover)

The Y-axis auto-scales to the visible price range (bands included) with a 2% buffer. As you advance bars the chart extends to the right.

**Reading the chart:** When you see the price area cross above the upper periwinkle band you are in setup territory. When a green dot appears, the short was entered at that price on that bar's open. Watch for the price to reach the magenta middle band — that is where a target exit fires (red dot on the following bar).

---

## Indicator Panels

Five sub-charts below the price chart show the indicators driving the strategy. All panels share the same time axis as the price chart and scroll forward with the current bar.

### %B (BB Position)

%B tells you exactly where price sits within the Bollinger Bands:

```
%B = (close − lower band) / (upper band − lower band)
```

| Reference Line | Value | Meaning |
|---|---|---|
| Periwinkle dashed | 1.0 | Upper Bollinger Band — setup territory when above |
| Magenta dashed | 0.5 | Middle Bollinger Band — target exit threshold |
| Slate dashed | 0.0 | Lower Bollinger Band |

**How to read it:** When the cyan line rises above 1.0, the setup condition (price above upper band) is active. When it crosses back below 1.0, that is the trigger bar. The trade targets %B reaching 0.5. Values below 0.0 mean price has extended below the lower band — rare in a healthy mean reversion trade.

### RSI (14)

The Relative Strength Index measures momentum on a 0–100 scale.

| Reference Line | Value | Meaning |
|---|---|---|
| Orange dashed | 70 | Overbought threshold — required for setup |
| Green dashed | 30 | Oversold threshold |

RSI must be above 70 for the setup to fire. During a position you can watch RSI fall from overbought back toward neutral — that declining RSI is consistent with a healthy mean reversion in progress.

### Stochastic %K (14)

The Stochastic oscillator compares the closing price to the high-low range over the lookback period. Range is 0–100.

| Reference Line | Value | Meaning |
|---|---|---|
| Orange dashed | 80 | Overbought threshold — required for setup |
| Green dashed | 20 | Oversold threshold |

%K must be above 80 for the setup to fire. Like RSI, watch for it to roll back down from overbought during the trade.

### ADX / DI (14)

The Average Directional Index measures trend strength regardless of direction. The Directional Indicators (+DI and −DI) show which direction is dominant.

| Line | Color | Meaning |
|---|---|---|
| ADX | Blue | Overall trend strength (0–100). Above 25 = trending. |
| +DI | Green | Upward directional strength |
| −DI | Red | Downward directional strength |
| Reference | Slate dashed | 25 — veto threshold |

**Veto logic:** If `ADX > 25 AND +DI > −DI` when the trigger fires, the trade is skipped. High ADX with upward directional bias means the stock is trending strongly upward — the worst environment for a short reversion trade. When ADX is low or −DI dominates, the veto does not apply.

### ATR (14)

The Average True Range measures average daily price volatility in dollar terms.

ATR has two roles in this strategy:

1. **Stop placement** — the stop is set at `entry + 2 × ATR`
2. **Position sizing** — `riskPerTrade / (2 × ATR)` determines share count

Higher ATR means wider stops and smaller position size (risk is constant). Watch ATR to understand why some trades take larger or smaller positions.

---

## Equity Curve

The equity curve shows how account equity changes over the simulation period. Each point represents the account value at the close of that bar.

- **Green line** — equity is above the starting value
- **Red line** — equity is below the starting value
- **Horizontal reference line** — starting equity baseline

Gaps (flat sections) are normal and reflect bars where no trade is active and equity is unchanged. Sharp drops correspond to stop-loss exits; step-ups correspond to profitable target exits.

---

## Decision Log

The scrollable log on the lower left records every significant engine decision. It auto-scrolls to the latest visible entry as you step forward.

| Event | Color | Meaning |
|---|---|---|
| IDLE | Gray | Scanning; no active condition |
| SETUP | Yellow | All three setup conditions met on this bar |
| TRIGGER | Orange | Price closed back below upper band; entry pending |
| VETO | Red | Trade blocked by ADX/+DI condition |
| ENTRY | Green | Short position opened at today's open |
| TARGET | Cyan | Close ≤ middle band; exit pending at next open |
| TIME_STOP | Purple | Time limit reached; exit pending at next open |
| STOP | Red | Position closed by stop loss |
| STOP_GAP | Red | Stop was gapped through (high > stop); closed at stop price |
| END_OF_TEST | Gray | Open position closed at final bar's close |
| SKIP_SHARES | Slate | Trade skipped — position size rounded to 0 shares |
| SKIP_RR | Slate | Trade skipped — reward-to-risk ratio below minimum |

Each entry shows the bar date and a detail message with key prices or values.

---

## Trade Table

The table on the lower right shows every completed trade (exits visible at the current bar). Columns:

| Column | Description |
|---|---|
| **Entry Date** | Date the short was opened |
| **Entry Price** | Fill price (open + slippage) |
| **Exit Date** | Date the position was closed |
| **Exit Price** | Fill price at close |
| **Exit Reason** | Stop / Target / Time / EOT (End of Test) |
| **Shares** | Number of shares shorted |
| **Net P&L** | Profit or loss after slippage, commission, borrow costs, and any dividends paid |

Net P&L is green for winners and red for losers.

---

## Tips for Best Results

- **Use at least 1–2 years of data** — short setups are relatively rare; a larger date range gives you more trade samples for meaningful statistics.
- **Watch warm-up requirements** — indicators need ~150–200 bars before the first valid reading. The engine silently skips bars without valid indicators, so always leave the start date well after the ticker's listing date.
- **Step through trades one bar at a time** — use the step forward button on trade entry bars to watch the setup → trigger → entry sequence in the decision log and %B panel simultaneously.
- **Compare ADX to the veto line** — when ADX is near 25, small changes in +DI vs −DI determine whether a trade fires. This is the most common reason a seemingly perfect setup gets blocked.
- **ATR spikes after earnings or news** — a large ATR causes small position sizes. This is by design: the strategy automatically reduces risk when volatility is elevated.
- **Dividends are real costs** — if the stock goes ex-dividend while you hold a short, the dividend amount is charged to your P&L. The decision log does not show a separate dividend event, but it is reflected in the net P&L of the trade.
