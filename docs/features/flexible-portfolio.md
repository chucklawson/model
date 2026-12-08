# Portfolio Visualization

Analyze your portfolio's performance with interactive charts, year-to-date tracking, custom date range analysis, and technical indicators.

## Overview

The Portfolios page (also called Flexible Portfolio) provides a visual, performance-oriented view of your holdings. While the Tickers page focuses on individual lot management, the Portfolios page focuses on:

- **Today's performance** at a glance
- **Portfolio cards** showing each ticker's current holdings and evaluation
- **Year-to-Date (YTD) Performance** analysis with four chart types
- **Custom Range Performance** analysis for any date range you choose
- **Technical indicators** including moving averages, Bollinger Bands, RSI, and Stochastic Oscillator
- **High/Low overlays** marking all-time and rolling 52-week record dates directly on the chart timeline

**Navigation:** Click **Portfolios** in the top navigation bar.

**Requirement:** A configured Financial Modeling Prep API key is required for real-time data. See the [API Setup Guide](../guides/api-setup.md).

## Page Layout

### Header Section

The page header displays:

- **"Portfolios"** title with the active portfolio filter applied
- **Today's Change** - A prominent box showing:
  - Today's percentage change (green if positive, red if negative)
  - An up or down trend indicator arrow

#### Dividend Portfolio Metrics

When the **Dividend** portfolio is the only selected portfolio, two additional metric cards appear in the header to the left of Today's Change:

| Card | Description |
|------|-------------|
| **Weighted Yield** | The portfolio's blended dividend yield, where each ticker's `baseYield` is weighted by its total cost (larger positions have proportionally more influence on the result) |
| **Annual Income** | The projected annual dividend income in dollars across all tickers in the Dividend portfolio |

**How the weighted yield is calculated:**

```
Annual Income per Ticker = baseYield (%) × Total Cost Basis
Weighted Yield = (Sum of all Annual Incomes / Total Portfolio Cost) × 100
```

For example, if you hold $10,000 of a 3% yielding stock and $5,000 of a 5% yielding stock:
- Annual income: $300 + $250 = $550
- Weighted yield: $550 / $15,000 × 100 = **3.67%**

These metrics only appear when **Dividend** is the sole selected portfolio. Selecting any other portfolio or "All Portfolios" hides them.

### Portfolio Filter

A dropdown control to filter which portfolio(s) to display. Your selection is persisted to local storage so it remembers your choice between sessions.

- **All Portfolios** - Shows all holdings across every portfolio
- **Specific Portfolio** - Shows only holdings in the selected portfolio

### Portfolio Cards

Below the header, your holdings appear as individual ticker cards showing:

- Ticker symbol and company name
- Current value and allocation percentage
- Cost basis
- Gain/loss (dollar and percentage)
- Interactive selection for detailed evaluation with technical charts

---

## Year-to-Date (YTD) Performance

The YTD Performance analysis shows how your portfolio has performed from January 1 of the current year through today.

### How to Access

Look for the **YTD Performance** button or link on the Portfolios page, which opens the analysis in a modal dialog.

### Portfolio Filter

At the top of the YTD modal, you can select which portfolios to include:

- Individual checkboxes for each portfolio
- **Select All** and **Deselect All** buttons
- At least one portfolio must be selected
- Shows the count: "Selected: [Portfolio Names] (X of Y)"

### Performance Summary Cards

Five stats cards at the top provide a quick overview:

| Card | Description |
|------|-------------|
| **Current Portfolio Value** | Total market value of all selected positions today |
| **Cost Basis** | Total original investment amount |
| **YTD Baseline Value** | Portfolio value on January 1 plus any new purchases during the year |
| **All-Time Gain** | Difference between current value and cost basis (purple if positive, red if negative) |
| **YTD Gain** | Difference between current value and the YTD baseline (green if positive, red if negative) |

### Charts (4 Tabs)

#### 1. Portfolio Growth (Line Chart)

A line chart showing your portfolio's daily value from January 1 through today.

- **Line color:** Green if YTD gain is positive, red if negative
- **Gradient area fill** below the line for visual emphasis
- **Dashed reference line** at the baseline value (January 1 starting value)
- **Tooltip:** Hover to see the date, portfolio value, and gain ($ and %)

#### 2. Top Performers (Bar Chart)

A bar chart ranking every ticker in your portfolio by its YTD gain percentage.

- **Green bars** for positive gainers, **red bars** for losers
- **Reference line** at 0%
- For large portfolios (30+ tickers), shows the top 15 and bottom 15
- **Clickable bars** to drill into individual ticker details
- **Tooltip:** Shows ticker, YTD gain %, dollar gain, and current value

#### 3. Allocation (Pie/Donut Chart)

A donut chart showing the current allocation of your portfolio by ticker.

- Labels appear only for positions above 3% allocation
- **Clickable slices** to view ticker details
- **Legend** on the right side with ticker names and colors
- **Total portfolio value** displayed below the chart
- **Tooltip:** Shows ticker, dollar value, and allocation percentage

#### 4. Breakdown (Stacked Area Chart)

A stacked area chart showing how each ticker has contributed to total portfolio value over time.

- Shows the **top 10 tickers** by current value
- Remaining tickers grouped as **"Others"**
- **Gradient fills** for each area
- **Tooltip:** Shows the date, total value, and every ticker's contribution sorted by size

### Data Quality Warnings

If any ticker has incomplete or missing price data, a yellow warning box appears listing the affected tickers and issues.

---

## Custom Range Performance

Analyze your portfolio's performance over any date range you choose, not just year-to-date.

### How to Access

Look for the **Custom Range Performance** button or link on the Portfolios page, which opens the analysis in a modal dialog.

### Selecting a Date Range

#### Preset Buttons

Quick-select buttons for common lookback periods:

| Button | Period |
|--------|--------|
| **YTD** | January 1 to today |
| **1M** | Last 30 days |
| **3M** | Last 90 days |
| **6M** | Last 180 days |
| **9M** | Last 270 days |
| **1Y** | Last 365 days |
| **All Time** | From the earliest purchase date in your portfolio |

The active preset is highlighted with a blue/emerald background and ring.

#### Custom Dates

You can also enter specific start and end dates manually:

- **Start Date** - Constrained to be on or before the end date
- **End Date** - Constrained to be on or before today

After changing dates, click **Recalculate** to update the analysis. The display shows "Showing X days of performance data" for context.

### Portfolio Filter

Same as the YTD modal: individual portfolio checkboxes with Select All / Deselect All options.

### Performance Summary Cards

Six stats cards (same as YTD but referencing the custom range instead):

| Card | Description |
|------|-------------|
| **Current Portfolio Value** | Total market value today |
| **Cost Basis** | Total original investment amount |
| **Range Start Value** | Portfolio value at the start of the selected range plus any new purchases |
| **All-Time Gain** | Gains from original cost basis |
| **Range Gain** | Gains within the selected date range only |

### Charts (4 Tabs)

The Custom Range modal offers the same four chart types as YTD:

1. **Portfolio Growth** (Line Chart) - Value over the custom date range with a baseline reference line
2. **Top Performers** (Bar Chart) - Tickers ranked by range gain percentage
3. **Allocation** (Pie/Donut Chart) - Current portfolio allocation
4. **Breakdown** (Stacked Area Chart) - Ticker contribution over time, with top 10 tickers and "Others"

All charts function the same as their YTD equivalents but use data from the selected date range.

### Gain / Loss by Stock (Bar Chart)

Below the main chart area (visible on all tabs), an additional bar chart displays the dollar gain or loss for every stock in your portfolio over the selected date range.

- **One bar per stock**, sorted alphabetically by ticker symbol
- **Green bars** for gains, **red bars** for losses
- **Reference line** at $0 for quick visual separation of winners and losers
- **Dynamic height** - the chart grows taller as more tickers are included

**Tooltip (hover over a bar):**
- Ticker symbol
- Total gain/loss in dollars and percentage for the selected range
- **Portfolio breakdown** - lists each portfolio that owns the stock along with that portfolio's proportional share of the gain/loss

This chart provides a quick way to see which individual stocks are driving your portfolio's performance and how those gains or losses are distributed across your portfolios.

---

## Technical Indicators

When you drill into an individual ticker from the portfolio cards, the application can display several technical analysis charts.

### Chart Controls

Two rows of checkboxes above the charts control which overlays are active:

**Row 1 — Chart Panes & Core Overlays**

| Checkbox | Description |
|----------|-------------|
| **Bollinger Bands** | Upper/lower bands and mean line overlaid on the price chart |
| **RSI Oscillator** | Opens the RSI pane below the price chart |
| **Stochastic Oscillator** | Opens the Stochastic pane below the price chart |
| **ADX / ATR** | Opens two panes: ADX (trend strength/direction) and ATR (volatility) |
| **OBV** | Opens the On-Balance Volume pane below the price chart |
| **Price to Earnings** | Opens the P/E bar chart pane |

**Row 2 — Overlays & EMA Controls**

| Control | Description |
|---------|-------------|
| **All-Time H/L** | Marks every date a new all-time high (green) or all-time low (red) was first set, from the beginning of available data for the ticker |
| **Last 12 Months H/L** | Marks every date a new rolling 52-week high (purple) or rolling 52-week low (orange) was first set within the selected timeframe |
| **Purchase Indicators** | Blue dashed vertical lines marking your purchase dates on the chart |
| **EMA Period** | Numeric input (1–225) controlling the lookback period for the Exponential Moving Average line on the price chart. Resets to 10 each time you select a new ticker. |
| **Auto-Fit button** | Runs the EMA Long Trend optimizer (EMA periods 2–225, 2-year window, time stop 90 bars) in the background for the currently selected ticker and sets the EMA Period to the best-performing value. |
| **BUY / SELL / HOLD badge** | Appears after Auto-Fit completes. Green **BUY** when EMA slope ≥ 0.5, red **SELL** when slope ≤ −0.5, amber **HOLD** otherwise. BUY and SELL badges flash for the first 2 consecutive bars of the signal. Cleared when you select a different ticker or run a new Auto-Fit. |

All vertical line overlays span every open chart pane simultaneously (price, RSI, Stochastic, ADX, ATR, OBV).

---

### Price & Moving Averages (Composed Chart)

An overlay chart combining price data with multiple moving average indicators:

| Indicator | Color | Description |
|-----------|-------|-------------|
| **Daily Closing Price** | Blue-purple area + line | Actual daily closing prices |
| **Simple Moving Average (SMA)** | Blue | Average price over a rolling period |
| **Exponential Moving Average (EMA)** | Red | Weighted average giving more weight to recent prices |
| **50-Day Moving Average** | Pink | Medium-term trend indicator |
| **200-Day Moving Average** | Cyan | Long-term trend indicator |
| **Upper Bollinger Band** | Light blue (optional) | 2 standard deviations above the SMA |
| **Lower Bollinger Band** | Light blue (optional) | 2 standard deviations below the SMA |
| **Bollinger Mean** | Pink-magenta (optional) | Middle Bollinger Band (same as SMA) |

**Purchase Indicators:** Blue dashed vertical lines and dots mark the dates you purchased this ticker. When a ticker has both long and short positions, the chart shows only the purchases matching the currently selected position type — long purchases appear on the long button, short purchases on the short button.

**How to read it:**
- Price above the 200-day MA generally indicates an uptrend
- Price below the 200-day MA generally indicates a downtrend
- Price touching the upper Bollinger Band may indicate overbought conditions
- Price touching the lower Bollinger Band may indicate oversold conditions

### Relative Strength Index (RSI)

A momentum oscillator that measures the speed and magnitude of price changes.

- **RSI Line:** Plotted on a 0-100 scale
- **Overbought Line:** Dashed reference at 70 (configurable)
- **Oversold Line:** Dashed reference at 30 (configurable)

**How to read it:**
- RSI above 70 = potentially overbought (price may be due for a pullback)
- RSI below 30 = potentially oversold (price may be due for a bounce)
- Divergence between RSI and price can signal trend reversals

### Stochastic Oscillator

A momentum indicator comparing a stock's closing price to its price range over a given period.

- **%K Line (Fast):** Green line, more sensitive to recent price changes
- **%D Line (Slow):** Blue line, smoothed version of %K
- **Overbought Line:** Dashed reference at 80
- **Oversold Line:** Dashed reference at 20

**How to read it:**
- Both lines above 80 = overbought condition
- Both lines below 20 = oversold condition
- %K crossing above %D = potential buy signal
- %K crossing below %D = potential sell signal

### Average Directional Index (ADX)

The ADX pane answers one question: **how strong is the current trend?** It does not tell you whether the price is going up or down — only whether the market is trending at all versus drifting sideways. It is displayed together with two Directional Indicator lines (+DI and -DI) that add the directional dimension ADX alone lacks.

**Enable:** Check **ADX / ATR** in the first row of chart controls. Both the ADX and ATR panes open together.

#### Lines and Colors

| Line | Color | What it measures |
|------|-------|-----------------|
| **ADX** | Steel-blue | Trend strength — how decisively the market is moving in one direction (up or down) |
| **+DI (Positive Directional Indicator)** | Green | Upward directional pressure — derived from how much today's high exceeds the previous high |
| **-DI (Negative Directional Indicator)** | Red | Downward directional pressure — derived from how much today's low falls below the previous low |

A dashed reference line sits at **25**, the conventional threshold that separates a ranging market from a trending one.

#### How ADX is Calculated

ADX uses **Wilder smoothing** (the same algorithm as RSI) over a 14-bar period. The process runs in three stages:

1. **True Range (TR)** is computed for each bar: the largest of (today's high − today's low), (|today's high − yesterday's close|), and (|today's low − yesterday's close|). This captures overnight gaps as well as intraday range.

2. **Directional Movement (+DM / −DM):** If today's high exceeds yesterday's high more than yesterday's low exceeds today's low, that upward move is recorded as +DM; otherwise it is 0. The reverse logic applies for −DM.

3. **Smoothed averages** of TR, +DM, and −DM are computed using the Wilder formula `(previous × 13 + current) / 14`. From these, +DI and −DI are derived as percentages of ATR. DX (the raw directional index) measures the separation between +DI and −DI. ADX is then a Wilder-smoothed average of DX.

**Warm-up period:** The chart requires at least 14 bars of price history before +DI and −DI appear, and at least 27 bars before ADX appears. During this period the lines are absent; they begin drawing once enough data is available. In practice, since the application fetches an extended history, the warm-up period is rarely visible in the chart view.

#### How to Read ADX

**ADX value (blue line):**

| ADX Range | Interpretation |
|-----------|---------------|
| Below 20 | Weak or no trend — the market is ranging or consolidating |
| 20–25 | Trend developing or borderline |
| Above 25 | Trend confirmed — price is moving with meaningful conviction |
| Above 50 | Strong trend — often associated with momentum continuation |
| Above 75 | Very strong trend, relatively rare |

ADX rises when the spread between +DI and −DI is large and consistent. It falls when the spread narrows, signaling that directional conviction is fading even if price continues to move.

**Important:** ADX measures trend *strength*, not trend *direction*. A rising ADX above 25 simply means the market is trending — it could be trending up or down. Look at whether +DI or −DI is on top to know which direction.

**+DI and −DI lines (green and red):**

The relationship between +DI (green) and −DI (red) shows which directional force is dominant:

- **+DI above −DI:** Upward pressure is stronger — buyers are in control
- **−DI above +DI:** Downward pressure is stronger — sellers are in control
- **Crossover (+DI crosses above −DI):** Potential shift to upward momentum; often used as a buy signal when ADX is also above 25
- **Crossover (−DI crosses above +DI):** Potential shift to downward momentum; often used as a sell or exit signal when ADX is also above 25

#### Combining ADX with +DI / −DI

The classic **ADX system** uses all three lines together:

1. Wait for ADX to be above 25 (trend is real, not random noise)
2. If ADX is rising and +DI > −DI → trending upward; look for long opportunities
3. If ADX is rising and −DI > +DI → trending downward; consider exits or short opportunities
4. If ADX is below 20 or falling → avoid trend-following strategies; the market is ranging and momentum signals will produce false starts

**Divergence warning:** If price makes a new high but ADX is falling (or remains flat below 25), the move may lack follow-through. A high ADX that starts declining while price continues is often the first warning that a trend is exhausting.

---

### Average True Range (ATR)

ATR measures **market volatility** — specifically, the average size of a single day's price movement including any overnight gap. It is a pure volatility tool with no built-in direction; a high ATR means large daily swings regardless of whether the market is going up or down.

**Enable:** Check **ADX / ATR** in the first row of chart controls. Both the ADX and ATR panes open together.

#### Line and Color

| Line | Color | What it measures |
|------|-------|-----------------|
| **ATR** | Orange | The 14-period Wilder-smoothed average of daily True Range, expressed in price (dollars per share) |

The Y-axis scales automatically to the ATR values for the selected ticker and timeframe. There is no fixed reference line because ATR values differ widely across stocks — a $500 stock and a $20 stock will have very different ATR readings in dollar terms.

#### How ATR is Calculated

For each bar, the **True Range (TR)** is the largest of three values:

```
TR = max(
  Today's High − Today's Low,
  |Today's High − Yesterday's Close|,
  |Today's Low  − Yesterday's Close|
)
```

The second and third options capture gap openings. If a stock closes at $100 and opens the next day at $95 (a $5 gap down), that gap is included in the True Range even if the intraday range that day is small.

ATR is then a **Wilder-smoothed average** of TR over 14 bars: `(previous ATR × 13 + current TR) / 14`. This gives more weight to recent bars while still smoothing out single-day spikes.

**Warm-up period:** ATR requires 14 bars before the first value appears. The line starts drawing from bar 14 of the extended history.

#### How to Read ATR

**Absolute value (the orange line height):**

ATR is expressed in the same units as the stock price — dollars per share. A stock with an ATR of $3.50 is typically moving about $3.50 from low to high in a single day (including any overnight gap). Use this to calibrate:

- **Stop-loss placement:** A common rule of thumb is to place a stop 1.5–2× ATR below an entry price. This keeps the stop wide enough to survive normal daily noise while still cutting a genuinely adverse move.
- **Position sizing:** Traders targeting a fixed dollar risk per trade (e.g., $500) can divide that by ATR to determine the number of shares: `shares = risk budget / ATR`.
- **Profit targets:** An ATR-based target (e.g., 3× ATR from entry) sets an expectation grounded in how much the stock actually moves.

**Rising ATR:**
- Volatility is expanding — daily price swings are getting larger
- Often accompanies news events, earnings releases, or the beginning of a strong directional move
- Higher ATR = wider stops needed; smaller position sizes to maintain the same dollar risk
- In a downtrend, sharply rising ATR can indicate panic selling (capitulation), which sometimes precedes a reversal

**Falling ATR:**
- Volatility is contracting — daily price swings are getting smaller
- Common during consolidation, low-volume periods, or summer/holiday trading
- Low ATR that persists for many weeks often precedes a breakout (the market is coiling); when ATR starts rising again, a new trend may be beginning
- Lower ATR = tighter stops are more viable; larger position sizes can be used for the same dollar risk

**Comparing ATR across time for the same stock:**
- Look at the chart from left to right: peaks in the orange line correspond to periods of high uncertainty or sharp moves; troughs correspond to calm, directionless markets
- ATR naturally tends to be higher during downtrends (fear drives larger swings) than during slow bull markets

#### Combining ADX and ATR

The two indicators in this pane complement each other directly:

| Scenario | ADX | ATR | Interpretation |
|----------|-----|-----|---------------|
| Trending with normal volatility | Above 25, rising | Moderate, stable | Clean directional move — trend-following strategies are in their element |
| Trending with expanding volatility | Above 25, rising | Rising sharply | Strong move with increasing conviction — but also increased risk; widen stops |
| Trending with shrinking volatility | Above 25 but flattening | Falling | Trend losing steam; consider tightening stops or reducing position |
| No trend, low volatility | Below 20 | Low, flat | Consolidation — wait for a breakout before committing to a direction |
| No trend, high volatility | Below 20 | Rising | Choppy, news-driven conditions — both directions are fighting; avoid trend strategies |

---

### On-Balance Volume (OBV)

OBV is a volume-based momentum indicator that runs a cumulative total of trading volume, adding volume on up days and subtracting it on down days:

```
If close > previous close:  OBV = OBV + today's volume
If close < previous close:  OBV = OBV − today's volume
If close = previous close:  OBV unchanged
```

The absolute OBV value has no meaning on its own — only the **direction and slope of the OBV line** matter.

**Enable:** Check **OBV** in the first row of chart controls.

#### How to Read OBV

| OBV Pattern | Interpretation |
|-------------|---------------|
| OBV rising with price | Healthy uptrend — buying pressure is confirming the price move |
| OBV flat while price rises | Weak rally — volume is not behind the move; potential for reversal |
| OBV falling while price rises | Bearish divergence — sellers are quietly distributing; price may follow OBV lower |
| OBV rising while price falls | Bullish divergence — buyers are accumulating during the dip; price may recover |
| OBV falling with price | Healthy downtrend — selling pressure is confirming the decline |

**Divergences are the primary OBV signal.** When OBV and price move in opposite directions for several bars, it warns that the trend lacks volume support and may reverse. These divergences often appear before the price actually turns.

**Trend confirmation:** During a sustained uptrend, each price pullback should hold on declining volume (OBV dipping only slightly), while each rally leg should come on rising volume (OBV making new highs). If OBV fails to make new highs alongside price, the uptrend may be weakening.

---

### All-Time High/Low Overlay

Dashed vertical lines marking every date a new all-time record was established for the selected ticker, going back to the earliest data available from the data provider.

| Line | Color | Meaning |
|------|-------|---------|
| New all-time high | Green dashed | That day's high exceeded every prior high since the ticker's first available data point |
| New all-time low | Red dashed | That day's low fell below every prior low since the ticker's first available data point |

Lines appear on the main price chart and on any open RSI or Stochastic panes at the same dates. Only lines whose dates fall within the currently selected timeframe are shown; records set outside the visible window do not render.

**Enable:** Check **All-Time H/L** in the second row of chart controls.

---

### Last 12 Months High/Low Overlay

Dashed vertical lines marking every date a new **rolling 52-week** record was set within the selected timeframe. For each trading day D in the view, the prior 365 calendar days are scanned; if D's high exceeds every high in that window, or D's low falls below every low, that date is marked.

| Line | Color | Meaning |
|------|-------|---------|
| New 52-week high | Purple dashed | That day's high exceeded the highest high in the prior 365 days |
| New 52-week low | Orange dashed | That day's low broke the lowest low in the prior 365 days |

**Precedence rule:** When both **All-Time H/L** and **Last 12 Months H/L** are enabled simultaneously, all-time lines take precedence on any date where both would otherwise appear. Dates where only the rolling 52-week window caught a record — not an all-time record — still render in purple/orange.

**Enable:** Check **Last 12 Months H/L** in the second row of chart controls.

---

### Price-to-Earnings (P/E) Chart

A bar chart showing how the company's P/E ratio has changed over multiple reporting periods.

- **Green bars** for each period's P/E ratio
- **Reference line** at 0
- Helps visualize whether the stock is becoming more or less expensive relative to earnings

---

## Ticker Selection Bar

When you select a ticker from the portfolio cards, a **Ticker Selection Bar** appears showing details for that position. This bar also hosts the chip buttons for switching between tickers.

### Standard Position Display

For a normal long position, the bar shows:

```
AAPL • $150.25/share • 100 shares • Total: $15,025.00
```

### Short Positions

Short positions are displayed with a red **SHORT** badge and relabeled fields:

```
COFSHORT • Sale: $192.00/share • 100 shares • Short P&L: +$992.00
```

- **Sale** — the price per share at which the short was opened
- **Short P&L** — the profit or loss if covered at the current market price (green when positive, red when negative)
  - Formula: `(shares × sale price) − (shares × current price)`
  - Positive when the stock price has fallen since you shorted it

### Boxed Positions

A **boxed position** is when you hold both a long and a short on the same ticker simultaneously. When selected, the bar shows an additional indicator for the counterpart position and a combined value metric:

```
COF • $150.25/share • 500 shares • Total: $75,125.00 • Short position also open: 100 shares @ $192.00 • Net proceeds if liquidated: $89,125.00
```

**Net proceeds if liquidated** is the total cash you would receive if you simultaneously:
1. Sold all long shares at the current market price
2. Covered the short position at the current market price

Formula:
```
(long shares × current price) + (short proceeds − short cover cost)
= long market value + short P&L
```

This tells you the real worth of the combined position at today's prices — not what you paid, but what you'd walk away with. The label appears in purple when the net value is positive, red when negative. If no live price is available yet, the display shows "Net proceeds if liquidated: awaiting price."

---

## Tips and Best Practices

### Daily Monitoring

- Check **Today's Change** on the Portfolios page header for a quick daily pulse
- The trend arrow gives you an instant visual signal

### Dividend Portfolio Monitoring

- Select only the **Dividend** portfolio to instantly see your **Weighted Yield** and projected **Annual Income** in the header
- As you add or resize positions, the weighted yield updates automatically to reflect the new allocation
- Use the weighted yield alongside the [Historical Dividends](historical-dividends.md) page to compare your portfolio's blended yield against individual ticker yields

### Performance Reviews

- Use **YTD Performance** for annual reviews and tracking against benchmarks
- Use **Custom Range Performance** to evaluate performance over specific market events
- Compare different portfolios by toggling the portfolio filter

### Technical Analysis

- Use moving averages to identify the trend direction
- Combine RSI and Stochastic readings for stronger signals
- Watch for price approaching Bollinger Bands for potential reversal zones
- The purchase overlay helps you visualize your entry points relative to technical levels
- Use **All-Time H/L** to identify structural support/resistance levels where long-term records were set
- Use **Last 12 Months H/L** to spot recent momentum shifts — purple lines show where the stock broke to new 52-week highs, orange lines show where it broke to new 52-week lows
- When both H/L overlays are on, all-time records are shown in green/red and 52-week-only records fill in between in purple/orange, giving a layered view of price history significance
- Use **ADX / ATR** to avoid acting on false signals: only trade momentum when ADX (blue) is above 25, confirming the move is a real trend rather than random noise
- In the ADX pane, follow the green (+DI) and red (−DI) lines for direction — green above red means upward pressure dominates; red above green means sellers are in control
- Watch the orange ATR line to size your stops correctly — if ATR is elevated, a tighter stop will get triggered by normal daily noise; use at least 1.5–2× ATR below your entry
- A long period of low, flat ATR (orange line near a floor) often precedes a breakout — when ATR starts rising again, a new directional move may be beginning; check ADX to confirm it is developing into a trend
- Use **OBV** to validate price moves: a rising price with rising OBV confirms the uptrend; a rising price with flat or falling OBV (bearish divergence) warns that volume is not supporting the move
- Use **Auto-Fit** on any ticker to instantly find the EMA period that maximized back-tested return over the past 2 years, then read the **BUY / SELL / HOLD** badge to see the current signal — a flashing badge means the signal just changed within the last 2 bars

### Portfolio Allocation

- Use the **Allocation pie chart** to check if any single position dominates your portfolio
- Review allocation quarterly and rebalance if needed
- Compare allocation across different portfolios using the filter

---

## Troubleshooting

### No Data Showing

- Verify your API key is configured in Settings
- Ensure you have positions in the selected portfolio
- Refresh the page

### Charts Not Loading

- Check your internet connection
- Verify you haven't exceeded your API request limit
- Try a shorter date range for Custom Range analysis

### YTD Shows $0 Gain

- If all positions were purchased this year, the YTD baseline equals the cost basis
- Check that historical price data is available for your tickers

---

## Related Documentation

- [Portfolio Management](portfolio-management.md) - Detailed position tracking on the Tickers page
- [Historical Dividends](historical-dividends.md) - Dividend income tracking
- [Research Tools](research-tools.md) - News and market research
- [Calculators](calculators.md) - Investment analysis calculators
- [Getting Started](../getting-started/quick-start-guide.md) - Initial setup
