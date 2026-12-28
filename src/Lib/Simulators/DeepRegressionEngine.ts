import type HistoricalPriceFull_V3 from '../HistoricalPriceFull_V3';
import ExponentialMovingAverage from '../ChartData/ExponentialMovingAverage';
import { runEmaOptimizer } from './EmaOptimizer';
import { computeEmaIndicators } from './EmaSimulatorIndicators';
import { runEmaLongSimulation } from './EmaLongSimulatorEngine';
import type { AdjBar } from './SimulatorTypes';
import type { DeepRegressionParams, DeepRegressionDayResult, DeepRegressionResult, EmaRegenPeriod } from './DeepRegressionTypes';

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

function getIsoWeek(dateStr: string): number {
  const d = new Date(dateStr);
  // ISO week: Thursday-based week numbering
  const thu = new Date(d);
  thu.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 3);
  const yearStart = new Date(thu.getFullYear(), 0, 1);
  return Math.ceil(((thu.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
}

function getIsoYear(dateStr: string): number {
  const d = new Date(dateStr);
  const thu = new Date(d);
  thu.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 3);
  return thu.getFullYear();
}

function getQuarter(dateStr: string): number {
  return Math.floor(new Date(dateStr).getMonth() / 3) + 1;
}

// Returns the set of bar indices in targetBars where the optimizer should run.
// Index 0 is always a regen day.
function buildRegenSet(targetBars: HistoricalPriceFull_V3[], period: EmaRegenPeriod): Set<number> {
  const regen = new Set<number>();
  regen.add(0);

  if (period === 'Daily') {
    for (let i = 1; i < targetBars.length; i++) regen.add(i);
    return regen;
  }

  let prevWeekKey = `${getIsoYear(targetBars[0].date)}-${getIsoWeek(targetBars[0].date)}`;
  let prevMonth = new Date(targetBars[0].date).getMonth();
  let prevQuarter = getQuarter(targetBars[0].date);
  let weekChangeCount = 0; // counts how many week transitions have occurred

  for (let i = 1; i < targetBars.length; i++) {
    const date = targetBars[i].date;

    if (period === 'Weekly') {
      const weekKey = `${getIsoYear(date)}-${getIsoWeek(date)}`;
      if (weekKey !== prevWeekKey) {
        regen.add(i);
        prevWeekKey = weekKey;
      }
    } else if (period === 'BiWeekly') {
      const weekKey = `${getIsoYear(date)}-${getIsoWeek(date)}`;
      if (weekKey !== prevWeekKey) {
        weekChangeCount++;
        // Regen on every other week transition (0-indexed: 0, 2, 4, … → transitions 1, 3, 5, …)
        if (weekChangeCount % 2 === 1) regen.add(i);
        prevWeekKey = weekKey;
      }
    } else if (period === 'Monthly') {
      const month = new Date(date).getMonth();
      if (month !== prevMonth) {
        regen.add(i);
        prevMonth = month;
      }
    } else if (period === 'Quarterly') {
      const quarter = getQuarter(date);
      if (quarter !== prevQuarter) {
        regen.add(i);
        prevQuarter = quarter;
      }
    }
  }

  return regen;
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

  // Determine which days run the full optimizer (calendar-based).
  const regenSet = buildRegenSet(targetBars, params.emaRegenPeriod);

  // Build shared window/warmup for a given day index.
  function buildWindows(i: number) {
    const dayIdx = startIdx + i;
    const windowStart = dayIdx - N + 1;
    const tradingWindow = allBars.slice(windowStart, dayIdx + 1);
    const warmupStart = Math.max(0, windowStart - periodHigh * 3);
    const warmupAndDisplay = allBars.slice(warmupStart, dayIdx + 1);
    return { dayIdx, windowStart, tradingWindow, warmupAndDisplay };
  }

  // Phase 1: run optimizer only on regen days (parallel) → bestPeriod per day index.
  const regenIndices = Array.from(regenSet);
  const regenPeriods = new Map<number, number>();

  const regenTasks = regenIndices.map(i => async () => {
    const dayBar = targetBars[i];
    const { windowStart, tradingWindow, warmupAndDisplay } = buildWindows(i);

    if (windowStart < 0 || tradingWindow.length < periodLow + 2) {
      regenPeriods.set(i, periodLow);
      return;
    }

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
      holdingsMode: false,
    };

    let best = periodLow;
    try {
      const results = await runEmaOptimizer(
        warmupAndDisplay, dividends, dayParams,
        periodLow, periodHigh, periodStep, () => {},
      );
      if (results.length > 0) best = results[0].params.emaPeriod;
    } catch {
      // fall through with periodLow
    }
    regenPeriods.set(i, best);
  });

  await runWithConcurrency(regenTasks, dayConcurrency());

  // Forward-fill periods: each day gets the period from its most recent regen day.
  const dayPeriods: number[] = new Array(N);
  let lastPeriod = periodLow;
  for (let i = 0; i < N; i++) {
    if (regenSet.has(i)) lastPeriod = regenPeriods.get(i) ?? periodLow;
    dayPeriods[i] = lastPeriod;
  }

  // Phase 2: compute EMA value/slope + mini-sim for every day using its assigned period.
  let daysCompleted = 0;

  async function computeDayResult(i: number): Promise<DeepRegressionDayResult> {
    const dayBar = targetBars[i];
    const { windowStart, tradingWindow, warmupAndDisplay } = buildWindows(i);
    const bestPeriod = dayPeriods[i];

    if (windowStart < 0 || tradingWindow.length < periodLow + 2) {
      onProgress(++daysCompleted, N);
      return { date: dayBar.date, period: bestPeriod, ...NULL_FIELDS };
    }

    // EMA value and slope.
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

    // Mini-simulation for the assigned period.
    let runPnl: number | null = null;
    let runPct: number | null = null;
    let dayTradeCount: number | null = null;
    try {
      const dayParams = {
        ticker: params.ticker,
        startDate: tradingWindow[0].date,
        endDate: dayBar.date,
        riskPerTrade: params.riskPerTrade,
        slippage: params.slippage,
        commission: params.commission,
        emaPeriod: bestPeriod,
        buySlope: params.buySlope,
        sellSlope: params.sellSlope,
        atrPeriod: params.atrPeriod,
        stopAtrMult: params.stopAtrMult,
        timeStopBars: params.timeStopBars,
        initialShares: 0,
        initialPrice: 0,
        holdingsMode: false,
      };
      const bestIndicators = computeEmaIndicators(warmupAndDisplay, tradingWindow, dayParams);
      const windowAdjBars = tradingWindow.map(b => ({
        date: b.date, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume,
      }));
      const miniResult = runEmaLongSimulation(windowAdjBars, bestIndicators, dividends, dayParams);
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

  const tasks = Array.from({ length: N }, (_, i) => () => computeDayResult(i));
  const dailyOptimal = await runWithConcurrency(tasks, dayConcurrency());

  // Find the EMA period that won the most rolling windows — this is what we
  // actually trade with.
  const { period: modalPeriod, count: modalPeriodCount } = findModalPeriod(dailyOptimal, periodLow);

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
    holdingsMode: false,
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
