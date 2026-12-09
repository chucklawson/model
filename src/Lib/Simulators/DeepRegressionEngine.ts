import type HistoricalPriceFull_V3 from '../HistoricalPriceFull_V3';
import ExponentialMovingAverage from '../ChartData/ExponentialMovingAverage';
import { runEmaOptimizer } from './EmaOptimizer';
import { computeEmaIndicators } from './EmaSimulatorIndicators';
import { runEmaLongSimulation } from './EmaLongSimulatorEngine';
import type { AdjBar } from './SimulatorTypes';
import type { DeepRegressionParams, DeepRegressionDayResult, DeepRegressionResult } from './DeepRegressionTypes';

export async function runDeepRegression(
  allBars: HistoricalPriceFull_V3[],
  dividends: Map<string, number>,
  params: DeepRegressionParams,
  onProgress: (done: number, total: number) => void,
): Promise<DeepRegressionResult> {
  const { startDate, endDate, periodLow, periodHigh, periodStep } = params;

  const targetBars = allBars.filter(b => b.date >= startDate && b.date <= endDate);
  const N = targetBars.length;

  if (N === 0) throw new Error('No bars in the target date range.');

  // Find where the target period begins in allBars
  const startIdx = allBars.findIndex(b => b.date >= startDate);
  if (startIdx < 0) throw new Error('Target start date not found in loaded data.');

  // Need N-1 bars before target start to form the first rolling window
  if (startIdx < N - 1) {
    throw new Error(
      `Not enough history for Deep Regression. Need ${N - 1} bars before ${startDate}, ` +
      `but only ${startIdx} are available. Try fetching more data or reducing the target period.`,
    );
  }

  const dailyOptimal: DeepRegressionDayResult[] = [];

  for (let i = 0; i < N; i++) {
    const dayBar = targetBars[i];
    const dayIdx = startIdx + i;

    // Fixed rolling window of N bars ending at this day (the trading window)
    const windowStart = dayIdx - N + 1;
    if (windowStart < 0) {
      dailyOptimal.push({ date: dayBar.date, period: periodLow, ema: null, emaSlope: null, runPnl: null, runPct: null, tradeCount: null, longGainAmt: null, longGainPct: null });
      onProgress(i + 1, N);
      continue;
    }
    const tradingWindow = allBars.slice(windowStart, dayIdx + 1); // exactly N bars

    if (tradingWindow.length < periodLow + 2) {
      dailyOptimal.push({ date: dayBar.date, period: periodLow, ema: null, emaSlope: null, runPnl: null, runPct: null, tradeCount: null, longGainAmt: null, longGainPct: null });
      onProgress(i + 1, N);
      continue;
    }

    // Extend backwards by 3× periodHigh bars so the EMA is fully warmed up
    // before the trading window starts (3× reduces residual to < 0.1%).
    const warmupStart = Math.max(0, windowStart - periodHigh * 3);
    const warmupAndDisplay = allBars.slice(warmupStart, dayIdx + 1);

    // startDate = tradingWindow[0].date so the optimizer only counts trades
    // inside the N-bar rolling window, not in the warmup prefix.
    const dayParams = {
      ticker: params.ticker,
      startDate: tradingWindow[0].date,
      endDate: dayBar.date,
      riskPerTrade: params.riskPerTrade,
      slippage: params.slippage,
      commission: params.commission,
      emaPeriod: periodLow,
      buySlope: params.buySlope,
      sellSlope: params.sellSlope,
      atrPeriod: params.atrPeriod,
      stopAtrMult: params.stopAtrMult,
      timeStopBars: params.timeStopBars,
      initialShares: 0,
      initialPrice: 0,
    };

    let bestPeriod = periodLow;
    try {
      const results = await runEmaOptimizer(
        warmupAndDisplay,
        dividends,
        dayParams,
        periodLow,
        periodHigh,
        periodStep,
        () => {},
      );
      if (results.length > 0) bestPeriod = results[0].params.emaPeriod;
    } catch {
      // fall through with periodLow
    }

    // Extract EMA value and slope for this day using warmup history so it matches
    // what the optimizer used (no cold-start bias).
    let emaValue: number | null = null;
    let emaSlope: number | null = null;
    try {
      const emaCalc = new ExponentialMovingAverage(warmupAndDisplay, bestPeriod);
      const emaPoints = emaCalc.generateTheUnrestrictedAverages();
      if (emaPoints && emaPoints.length >= 2) {
        const last = emaPoints[emaPoints.length - 1];
        const prev = emaPoints[emaPoints.length - 2];
        emaValue = last.calculatedValue;
        if (prev.calculatedValue !== 0) {
          emaSlope = Number(((emaValue - prev.calculatedValue) / prev.calculatedValue * 100).toFixed(4));
        }
      } else if (emaPoints && emaPoints.length === 1) {
        emaValue = emaPoints[0].calculatedValue;
      }
    } catch {
      // leave null
    }

    // Run mini-simulation for bestPeriod to capture run P&L and % return.
    // Use warmupAndDisplay for EMA warmup, tradingWindow as the display/trade range.
    let runPnl: number | null = null;
    let runPct: number | null = null;
    let dayTradeCount: number | null = null;
    try {
      const bestParams = { ...dayParams, emaPeriod: bestPeriod };
      const bestIndicators = computeEmaIndicators(warmupAndDisplay, tradingWindow, bestParams);
      const windowAdjBars = tradingWindow.map(b => ({
        date: b.date, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume,
      }));
      const miniResult = runEmaLongSimulation(windowAdjBars, bestIndicators, dividends, bestParams);
      runPnl = miniResult.trades.reduce((s, t) => s + t.netPnl, 0);
      runPct = miniResult.startingEquity > 0 ? runPnl / miniResult.startingEquity * 100 : null;
      dayTradeCount = miniResult.trades.length;
    } catch {
      // leave null
    }

    // Buy-and-hold for the N-bar rolling window
    const entryClose = tradingWindow[0].close;
    const exitClose = tradingWindow[tradingWindow.length - 1].close;
    const longGainAmt = exitClose - entryClose;
    const longGainPct = entryClose > 0 ? (longGainAmt / entryClose) * 100 : null;

    dailyOptimal.push({
      date: dayBar.date,
      period: bestPeriod,
      ema: emaValue,
      emaSlope,
      runPnl,
      runPct,
      tradeCount: dayTradeCount,
      longGainAmt,
      longGainPct,
    });
    onProgress(i + 1, N);
  }

  // Build base indicators (ATR, BB, etc.) for the target period
  const baseIndicatorParams = {
    ticker: params.ticker,
    startDate: params.startDate,
    endDate: params.endDate,
    riskPerTrade: params.riskPerTrade,
    slippage: params.slippage,
    commission: params.commission,
    emaPeriod: 1,
    buySlope: params.buySlope,
    sellSlope: params.sellSlope,
    atrPeriod: params.atrPeriod,
    stopAtrMult: params.stopAtrMult,
    timeStopBars: params.timeStopBars,
    initialShares: params.initialShares,
    initialPrice: params.initialPrice,
  };
  const indicators = computeEmaIndicators(allBars, targetBars, baseIndicatorParams);

  // Override ema and emaSlope with per-day optimal values
  for (const day of dailyOptimal) {
    const ind = indicators.get(day.date);
    if (ind) {
      ind.ema = day.ema;
      ind.emaSlope = day.emaSlope;
    }
  }

  const adjBars: AdjBar[] = targetBars.map(b => ({
    date: b.date,
    open: b.open,
    high: b.high,
    low: b.low,
    close: b.close,
    volume: b.volume,
  }));

  const finalSimParams = {
    ...baseIndicatorParams,
    emaPeriod: periodLow,
  };
  const simResult = runEmaLongSimulation(adjBars, indicators, dividends, finalSimParams);

  return { ...simResult, dailyOptimal };
}
