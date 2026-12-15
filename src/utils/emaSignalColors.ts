export type EmaSignal = 'buy' | 'sell' | 'hold' | null;

export interface EmaSignalOptions {
  buyThresh: number;
  sellThresh: number;
  emaSignal?: EmaSignal;
  emaFlash?: boolean;
}

export interface EmaSignalFields {
  emaBuy: number | null;
  emaHold: number | null;
  emaSell: number | null;
  emaFlashValue: number | null;
}

/**
 * Maps an array of data points with EMA values to per-point colored signal fields.
 *
 * Each point's slope = (ema[i] - ema[i-1]) / ema[i-1] * 100.
 * Signals: buy (slope >= buyThresh), sell (slope <= sellThresh), hold (between).
 *
 * Bridge overlap: when a signal changes, the first point of the new segment also
 * appears in the previous segment so adjacent Recharts lines connect visually.
 *
 * Flash run: when emaFlash is true, emaFlashValue is set for the last consecutive
 * streak of emaSignal points (the "fresh" segment matching the badge color).
 */
export function computeEmaSignalData<T extends { expMovingAverage: number | null }>(
  data: T[],
  options: EmaSignalOptions
): (T & EmaSignalFields)[] {
  const { buyThresh, sellThresh, emaSignal, emaFlash } = options;

  const signals: EmaSignal[] = data.map((pt, i) => {
    if (pt.expMovingAverage === null || i === 0) return null;
    const prev = data[i - 1].expMovingAverage;
    if (prev === null || prev === 0) return null;
    const slopePct = (pt.expMovingAverage - prev) / prev * 100;
    if (slopePct >= buyThresh) return 'buy';
    if (slopePct <= sellThresh) return 'sell';
    return 'hold';
  });

  let runStart = -1;
  if (emaFlash && emaSignal) {
    runStart = signals.length;
    while (runStart > 0 && signals[runStart - 1] === emaSignal) runStart--;
  }

  return data.map((pt, i) => {
    const sig = signals[i];
    const prevSig = i > 0 ? signals[i - 1] : null;
    const inFlashRun = runStart >= 0 && i >= runStart && sig === emaSignal;
    return {
      ...pt,
      emaBuy:        (sig === 'buy'  || prevSig === 'buy')  ? pt.expMovingAverage : null,
      emaHold:       (sig === 'hold' || prevSig === 'hold') ? pt.expMovingAverage : null,
      emaSell:       (sig === 'sell' || prevSig === 'sell') ? pt.expMovingAverage : null,
      emaFlashValue: inFlashRun ? pt.expMovingAverage : null,
    };
  });
}
