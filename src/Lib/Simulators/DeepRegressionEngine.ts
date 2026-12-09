import type HistoricalPriceFull_V3 from '../HistoricalPriceFull_V3';
import ExponentialMovingAverage from '../ChartData/ExponentialMovingAverage';
import { runEmaOptimizer } from './EmaOptimizer';
import { computeEmaIndicators } from './EmaSimulatorIndicators';
import { runEmaLongSimulation } from './EmaLongSimulatorEngine';
import type { AdjBar } from './SimulatorTypes';
import type { DeepRegressionParams, DeepRegressionDayResult, DeepRegressionResult } from './DeepRegressionTypes';

// Runs `tasks` in parallel, at most `limit` at a time, preserving result order.
async function runWithConcurrency<T>(
  tasks: (() => Promise<T>)[],
  limit: number,
): Promise<T[]> {
  const results: T[] = new Array(tasks.length);
  let nextIdx = 0;

  async function drain() {
    while (nextIdx < tasks.length) {
      const i = nextIdx++;
      results[i] = await tasks[i]();
    }
  }

  const slots = Math.min(limit, tasks.length);
  await Promise.all(Array.from({ length: slots }, drain));
  return results;
}

// Returns the EMA period that appeared most often across all rolling windows.
function findModalPeriod(dailyOptimal: DeepRegressionDayResult[], fallback: number): { period: number; count: number } {
  const freq = new Map<number, number>();
  for (const day of dailyOptimal) {
    freq.set(day.period, (freq.get(day.period) ?? 0) + 1);
  }
  let bestPeriod = fallback;
  let bestCount = 0;
  for (const [period, count] of freq) {
    if (count > bestCount || (count === bestCount && period < bestPeriod)) {
      bestCount = count;
      bestPeriod = period;
    }
  }
  return { period: bestPeriod, count: bestCount };
}

// Cap concurrent day-optimizations so total live workers ≈ 2× hardwareConcurrency.
// Each runEmaOptimizer call spawns up to hardwareConcurrency workers internally,
// so concurrency = floor(hc / 2) keeps total workers around 2×hc.
function dayConcurrency(): number {
  const hc = navigator.hardwareConcurrency ?? 4;
  return Math.min(Math.max(2, Math.floor(hc / 2)), 8);
}

const NULL_FIELDS = {
  ema: null, emaSlope: null,
  runPnl: null, runPct: null, tradeCount: null,
  longGainAmt: null, longGainPct: null,
} as const;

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

  const startIdx = allBars.findIndex(b => b.date >= startDate);
  if (startIdx < 0) throw new Error('Target start date not found in loaded data.');

  if (startIdx < N - 1) {
    throw new Error(
      `Not enough history for Deep Regression. Need ${N - 1} bars before ${startDate}, ` +
      `but only ${startIdx} are available. Try fetching more data or reducing the target period.`,
    );
  }

  let daysCompleted = 0;

  async function processDay(i: number): Promise<DeepRegressionDayResult> {
    const dayBar = targetBars[i];
    const dayIdx = startIdx + i;
    const windowStart = dayIdx - N + 1;

    if (windowStart < 0) {
      onProgress(++daysCompleted, N);
      return { date: dayBar.date, period: periodLow, ...NULL_FIELDS };
    }

    const tradingWindow = allBars.slice(windowStart, dayIdx + 1);

    if (tradingWindow.length < periodLow + 2) {
      onProgress(++daysCompleted, N);
      return { date: dayBar.date, period: periodLow, ...NULL_FIELDS };
    }

    // Extend backwards by 3× periodHigh for EMA warmup (reduces residual to < 0.1%).
    const warmupStart = Math.max(0, windowStart - periodHigh * 3);
    const warmupAndDisplay = allBars.slice(warmupStart, dayIdx + 1);

    // startDate = tradingWindow[0].date — optimizer scores trades only inside
    // the N-bar rolling window, not the warmup prefix.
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

    // EMA value and slope with warmup history (matches what optimizer used).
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

    // Mini-simulation for the best period — gives run P&L and % return.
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

    // Buy-and-hold over the N-bar rolling window.
    const entryClose = tradingWindow[0].close;
    const exitClose = tradingWindow[tradingWindow.length - 1].close;
    const longGainAmt = exitClose - entryClose;
    const longGainPct = entryClose > 0 ? (longGainAmt / entryClose) * 100 : null;

    onProgress(++daysCompleted, N);
    return { date: dayBar.date, period: bestPeriod, ema: emaValue, emaSlope, runPnl, runPct, tradeCount: dayTradeCount, longGainAmt, longGainPct };
  }

  const tasks = Array.from({ length: N }, (_, i) => () => processDay(i));
  const dailyOptimal = await runWithConcurrency(tasks, dayConcurrency());

  // Find the EMA period that won the most rolling windows — this is what we
  // actually trade with. Using it consistently avoids the whipsaw that comes
  // from switching periods day-by-day.
  const { period: modalPeriod, count: modalPeriodCount } = findModalPeriod(dailyOptimal, periodLow);

  // Build indicators using the modal period so the final simulation uses a
  // single consistent EMA — same approach as the standalone optimizer.
  const finalSimParams = {
    ticker: params.ticker,
    startDate: params.startDate,
    endDate: params.endDate,
    riskPerTrade: params.riskPerTrade,
    slippage: params.slippage,
    commission: params.commission,
    emaPeriod: modalPeriod,
    buySlope: params.buySlope,
    sellSlope: params.sellSlope,
    atrPeriod: params.atrPeriod,
    stopAtrMult: params.stopAtrMult,
    timeStopBars: params.timeStopBars,
    initialShares: params.initialShares,
    initialPrice: params.initialPrice,
  };
  const indicators = computeEmaIndicators(allBars, targetBars, finalSimParams);

  const adjBars: AdjBar[] = targetBars.map(b => ({
    date: b.date,
    open: b.open,
    high: b.high,
    low: b.low,
    close: b.close,
    volume: b.volume,
  }));

  const simResult = runEmaLongSimulation(adjBars, indicators, dividends, finalSimParams);

  return { ...simResult, dailyOptimal, modalPeriod, modalPeriodCount };
}
