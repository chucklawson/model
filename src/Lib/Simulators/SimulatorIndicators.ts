import BollingerBands from '../ChartData/BollingerBands';
import RSIChartEntries from '../ChartData/RSIChartEntries';
import StochasticChartEntries from '../ChartData/StochasticChartEntries';
import ATRAndADXChartEntries from '../ChartData/ATRAndADXChartEntries';
import ExponentialMovingAverage from '../ChartData/ExponentialMovingAverage';
import type HistoricalPriceFull_V3 from '../HistoricalPriceFull_V3';
import type { BarIndicators, SimulatorParams } from './SimulatorTypes';

/**
 * Compute all indicator values for every bar in `displayRange` using
 * `warmupPlusDisplay` for seeding. Both arrays must be chronological (oldest first).
 * Returns a Map keyed by date string.
 */
export function computeIndicators(
  warmupPlusDisplay: HistoricalPriceFull_V3[],
  displayRange: HistoricalPriceFull_V3[],
  params: SimulatorParams
): Map<string, BarIndicators> {
  const result = new Map<string, BarIndicators>();

  if (displayRange.length === 0 || warmupPlusDisplay.length === 0) {
    return result;
  }

  // ── Bollinger Bands ──────────────────────────────────────────────────────
  const bbCalc = new BollingerBands(displayRange, warmupPlusDisplay, params.bbPeriod);
  const bbData = bbCalc.generateBollingerBands();

  // ── RSI ──────────────────────────────────────────────────────────────────
  const rsiCalc = new RSIChartEntries(displayRange, warmupPlusDisplay, params.rsiPeriod);
  const rsiData = rsiCalc.generateRsiValues();

  // ── Stochastic (%K = fast, %D = slow) ────────────────────────────────────
  const stochCalc = new StochasticChartEntries(
    displayRange, warmupPlusDisplay,
    params.stochSlowPeriod, params.stochFastPeriod
  );
  const stochData = stochCalc.generateStochasticValues();

  // ── ATR + ADX + DI ───────────────────────────────────────────────────────
  const atrAdxCalc = new ATRAndADXChartEntries(displayRange, warmupPlusDisplay, params.atrPeriod);
  const atrAdxData = atrAdxCalc.generateATRAndADXValues();

  // ── SMA (maPeriod) + slope ────────────────────────────────────────────────
  const wpdCloses = warmupPlusDisplay.map(b => b.close);
  const wpdDates = warmupPlusDisplay.map(b => b.date);
  const maValues: (number | null)[] = new Array(warmupPlusDisplay.length).fill(null);
  const displayDatesSet = new Set(displayRange.map(b => b.date));

  let maWindowSum = 0;
  for (let i = 0; i < warmupPlusDisplay.length; i++) {
    maWindowSum += wpdCloses[i];
    if (i >= params.maPeriod) maWindowSum -= wpdCloses[i - params.maPeriod];
    if (i >= params.maPeriod - 1) maValues[i] = maWindowSum / params.maPeriod;
  }

  const maMap = new Map<string, { ma: number; maSlope: number | null }>();
  for (let i = 0; i < warmupPlusDisplay.length; i++) {
    if (!displayDatesSet.has(wpdDates[i])) continue;
    const ma = maValues[i];
    if (ma === null) continue;
    let maSlope: number | null = null;
    const j = i - params.maSlopeLookback;
    if (j >= 0 && maValues[j] !== null) {
      const prevMa = maValues[j] as number;
      maSlope = prevMa > 0 ? (ma - prevMa) / prevMa * 100 : null;
    }
    maMap.set(wpdDates[i], { ma, maSlope });
  }

  // ── Build lookup maps for each indicator ─────────────────────────────────
  const bbMap = new Map<string, { upper: number; middle: number; lower: number }>();
  if (bbData) {
    for (const pt of bbData) {
      bbMap.set(pt.date, {
        upper: pt.upperBandValue,
        middle: pt.mean,
        lower: pt.lowerBandValue,
      });
    }
  }

  const rsiMap = new Map<string, number>();
  if (rsiData) {
    for (const pt of rsiData) {
      rsiMap.set(pt.dateOfClose, pt.rsiValue);
    }
  }

  const stochMap = new Map<string, number>();
  if (stochData) {
    for (const pt of stochData) {
      stochMap.set(pt.dateOfClose, pt.fastSstochasticValue);
    }
  }

  const atrMap = new Map<string, { atr: number | null; adx: number | null; plusDI: number | null; minusDI: number | null }>();
  if (atrAdxData) {
    for (const pt of atrAdxData) {
      atrMap.set(pt.dateOfClose, {
        atr: pt.atrValue,
        adx: pt.adxValue,
        plusDI: pt.plusDI,
        minusDI: pt.minusDI,
      });
    }
  }

  // ── EMA + slope ──────────────────────────────────────────────────────────
  const emaCalc = new ExponentialMovingAverage(warmupPlusDisplay, params.emaPeriod);
  const emaPoints = emaCalc.generateTheUnrestrictedAverages();
  const emaMap = new Map<string, number>();
  if (emaPoints) {
    for (const pt of emaPoints) {
      emaMap.set(pt.date, pt.calculatedValue);
    }
  }
  // Build ordered EMA values to compute per-bar slope
  const emaSlopeMap = new Map<string, number>();
  if (emaPoints && emaPoints.length > 1) {
    for (let i = 1; i < emaPoints.length; i++) {
      const slope = Number((emaPoints[i].calculatedValue - emaPoints[i - 1].calculatedValue).toFixed(2));
      emaSlopeMap.set(emaPoints[i].date, slope);
    }
  }

  // ── Merge into BarIndicators for each display-range bar ──────────────────
  for (const bar of displayRange) {
    const bb = bbMap.get(bar.date);
    if (!bb) continue; // skip bars with no Bollinger data (shouldn't happen with enough warm-up)

    const atr = atrMap.get(bar.date);
    const maEntry = maMap.get(bar.date);
    result.set(bar.date, {
      upperBand: bb.upper,
      middleBand: bb.middle,
      lowerBand: bb.lower,
      rsi: rsiMap.get(bar.date) ?? null,
      stochK: stochMap.get(bar.date) ?? null,
      adx: atr?.adx ?? null,
      plusDI: atr?.plusDI ?? null,
      minusDI: atr?.minusDI ?? null,
      atr: atr?.atr ?? null,
      ma: maEntry?.ma ?? null,
      maSlope: maEntry?.maSlope ?? null,
      ema: emaMap.get(bar.date) ?? null,
      emaSlope: emaSlopeMap.get(bar.date) ?? null,
    });
  }

  return result;
}

/**
 * Convert raw FMP HistoricalPriceFull_V3[] to split-adjusted OHLCV.
 * FMP returns unadjusted open/high/low/close alongside adjClose.
 * We scale O/H/L by the same ratio so the full bar is consistent.
 */
export function applyAdjustment(raw: HistoricalPriceFull_V3[]): HistoricalPriceFull_V3[] {
  return raw.map(bar => {
    const ratio = bar.close > 0 ? bar.adjClose / bar.close : 1;
    return {
      ...bar,
      open: bar.open * ratio,
      high: bar.high * ratio,
      low: bar.low * ratio,
      close: bar.adjClose,
    };
  });
}
