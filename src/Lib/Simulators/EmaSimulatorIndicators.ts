import ExponentialMovingAverage from '../ChartData/ExponentialMovingAverage';
import type HistoricalPriceFull_V3 from '../HistoricalPriceFull_V3';
import type { BarIndicators } from './SimulatorTypes';
import { DEFAULT_PARAMS } from './SimulatorTypes';
import { computeIndicators } from './SimulatorIndicators';
import type { EmaSimulatorParams } from './EmaSimulatorTypes';

export function computeEmaIndicators(
  warmupPlusDisplay: HistoricalPriceFull_V3[],
  displayRange: HistoricalPriceFull_V3[],
  params: EmaSimulatorParams
): Map<string, BarIndicators> {
  // Use existing computeIndicators for BB, ATR, RSI, Stoch (chart display only)
  const fakeParams = {
    ...DEFAULT_PARAMS,
    ticker: params.ticker,
    startDate: params.startDate,
    endDate: params.endDate,
    atrPeriod: params.atrPeriod,
  };
  const result = computeIndicators(warmupPlusDisplay, displayRange, fakeParams);

  // Compute EMA using the same algorithm and period as the portfolios page
  const emaCalc = new ExponentialMovingAverage(warmupPlusDisplay, params.emaPeriod);
  const emaPoints = emaCalc.generateTheUnrestrictedAverages();

  if (!emaPoints || emaPoints.length === 0) {
    return result;
  }

  // Build a date-indexed map of EMA values
  const emaMap = new Map<string, number>();
  for (const pt of emaPoints) {
    emaMap.set(pt.date, pt.calculatedValue);
  }

  // Build ordered EMA date array to find previous EMA value for slope
  const emaDates = emaPoints.map(pt => pt.date);

  for (const bar of displayRange) {
    const ind = result.get(bar.date);
    if (!ind) continue;

    const emaValue = emaMap.get(bar.date) ?? null;

    let emaSlope: number | null = null;
    if (emaValue !== null) {
      const idx = emaDates.indexOf(bar.date);
      if (idx > 0) {
        const prevEma = emaPoints[idx - 1].calculatedValue;
        emaSlope = prevEma !== 0
          ? Number(((emaValue - prevEma) / prevEma * 100).toFixed(4))
          : null;
      }
    }

    ind.ema = emaValue;
    ind.emaSlope = emaSlope;
  }

  return result;
}
