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

  // Fixed window start: 2*N bars before target[0]
  const windowStartIdx = Math.max(0, startIdx - 2 * N);
  const availableWarmup = startIdx - windowStartIdx;
  if (availableWarmup < N) {
    throw new Error(
      `Not enough history for Deep Regression. Need ${2 * N} bars before ${startDate}, ` +
      `but only ${availableWarmup} are available. Try fetching more data or reducing the target period.`,
    );
  }

  const dailyOptimal: DeepRegressionDayResult[] = [];

  for (let i = 0; i < N; i++) {
    const dayBar = targetBars[i];
    const dayIdx = startIdx + i;

    // Window grows by 1 each day: from 2*N bars to (3*N - 1) bars
    const window = allBars.slice(windowStartIdx, dayIdx + 1);

    if (window.length < periodLow + 2) {
      dailyOptimal.push({ date: dayBar.date, period: periodLow, ema: null, emaSlope: null });
      onProgress(i + 1, N);
      continue;
    }

    const dayParams = {
      ticker: params.ticker,
      startDate: window[0].date,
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
        window,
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

    // Extract EMA value and slope for this specific day using the best period
    let emaValue: number | null = null;
    let emaSlope: number | null = null;
    try {
      const emaCalc = new ExponentialMovingAverage(window, bestPeriod);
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

    dailyOptimal.push({ date: dayBar.date, period: bestPeriod, ema: emaValue, emaSlope });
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
