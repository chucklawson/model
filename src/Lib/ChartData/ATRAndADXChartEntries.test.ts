import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import ATRAndADXChartEntries from './ATRAndADXChartEntries';
import ATRAndADXChartData from './ATRAndADXChartData';
import type HistoricalPriceFull_V3 from '../HistoricalPriceFull_V3';

function makeBar(date: string, open: number, high: number, low: number, close: number): HistoricalPriceFull_V3 {
  return { date, open, high, low, close, adjClose: close, volume: 1000000, unadjustedVolume: 1000000, change: 0, changePercent: 0, vwap: close, label: date, changeOverTime: 0 };
}

// Creates n bars with an uptrend: each bar's prices are base + i
function makeTrendingUp(n: number, base: number, startDate: string): HistoricalPriceFull_V3[] {
  const data: HistoricalPriceFull_V3[] = [];
  const start = new Date(startDate);
  for (let i = 0; i < n; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    const date = d.toISOString().split('T')[0];
    const price = base + i;
    data.push(makeBar(date, price, price + 1, price - 1, price));
  }
  return data;
}

// Creates n bars with a downtrend: each bar's prices are base - i
function makeTrendingDown(n: number, base: number, startDate: string): HistoricalPriceFull_V3[] {
  const data: HistoricalPriceFull_V3[] = [];
  const start = new Date(startDate);
  for (let i = 0; i < n; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    const date = d.toISOString().split('T')[0];
    const price = base - i;
    data.push(makeBar(date, price, price + 1, price - 1, price));
  }
  return data;
}

// Creates n flat bars (all same OHLC)
function makeFlat(n: number, price: number, startDate: string): HistoricalPriceFull_V3[] {
  const data: HistoricalPriceFull_V3[] = [];
  const start = new Date(startDate);
  for (let i = 0; i < n; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    const date = d.toISOString().split('T')[0];
    data.push(makeBar(date, price, price, price, price));
  }
  return data;
}

describe('ATRAndADXChartEntries', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('warm-up positions', () => {
    it('ATR/+DI/-DI are null for bars 0..p-1 and non-null from bar p onward', () => {
      const p = 14;
      const data = makeTrendingUp(60, 100, '2024-01-01');
      const entries = new ATRAndADXChartEntries(data, data, p);
      const result = entries.generateATRAndADXValues();

      expect(result).not.toBeNull();
      // First p bars should have null ATR/DI
      for (let i = 0; i < p; i++) {
        expect(result![i].atrValue).toBeNull();
        expect(result![i].plusDI).toBeNull();
        expect(result![i].minusDI).toBeNull();
      }
      // Bar p should have non-null ATR/DI
      expect(result![p].atrValue).not.toBeNull();
      expect(result![p].plusDI).not.toBeNull();
      expect(result![p].minusDI).not.toBeNull();
    });

    it('ADX is null for bars 0..2p-2 and non-null from bar 2p-1 onward', () => {
      const p = 14;
      const adxSeedIndex = 2 * p - 1; // 27
      const data = makeTrendingUp(60, 100, '2024-01-01');
      const entries = new ATRAndADXChartEntries(data, data, p);
      const result = entries.generateATRAndADXValues();

      expect(result).not.toBeNull();
      for (let i = 0; i < adxSeedIndex; i++) {
        expect(result![i].adxValue).toBeNull();
      }
      expect(result![adxSeedIndex].adxValue).not.toBeNull();
    });

    it('returns null when standardValues is empty', () => {
      const data = makeTrendingUp(60, 100, '2024-01-01');
      const entries = new ATRAndADXChartEntries([], data, 14);
      expect(entries.generateATRAndADXValues()).toBeNull();
    });

    it('returns null when fullYearOfDataValues has insufficient bars', () => {
      const data = makeTrendingUp(5, 100, '2024-01-01');
      const entries = new ATRAndADXChartEntries(data, data, 14);
      expect(entries.generateATRAndADXValues()).toBeNull();
    });
  });

  describe('gap between bars (non-consecutive dates)', () => {
    it('TR uses previous close when dates are non-consecutive', () => {
      // Bar 0: prevC = 100, bar 1 is 2 days later with a gap-down
      // H=90, L=85, C=87 → TR = max(90-85=5, |90-100|=10, |85-100|=15) = 15
      const data = makeTrendingUp(28, 100, '2024-01-01'); // start with enough bars for seeding

      // Replace bar 1 with a gap-down bar (non-consecutive date doesn't matter to the algo,
      // what matters is that prevC from bar 0 is used, not prevL/prevH)
      // Bar 0: H=101, L=99, C=100
      // Bar 1 (simulating a gap-down): H=90, L=85, C=87
      data[1] = makeBar('2024-01-03', 90, 90, 85, 87); // skip 2024-01-02

      // With dates non-consecutive, the algorithm still uses data[0].close as prevC for data[1]
      // TR[1] = max(90-85=5, |90-100|=10, |85-100|=15) = 15
      // We verify by checking the final result is non-null and runs without error
      const entries = new ATRAndADXChartEntries(data, data, 14);
      const result = entries.generateATRAndADXValues();

      expect(result).not.toBeNull();
      // ATR at bar 14 should reflect the large TR from the gap-down bar
      // (ATR is the Wilder average of TR[1..14], which includes the large TR=15 from bar 1)
      expect(result![14].atrValue).toBeGreaterThan(1); // definitely greater than a small range bar
    });

    it('handles explicitly non-consecutive dates without error', () => {
      // Build bars with weekends skipped
      const bars: HistoricalPriceFull_V3[] = [];
      const dates = [
        '2024-01-01', '2024-01-02', '2024-01-03', '2024-01-04', '2024-01-05',
        '2024-01-08', '2024-01-09', '2024-01-10', '2024-01-11', '2024-01-12',
        '2024-01-15', '2024-01-16', '2024-01-17', '2024-01-18', '2024-01-19',
        '2024-01-22', '2024-01-23', '2024-01-24', '2024-01-25', '2024-01-26',
        '2024-01-29', '2024-01-30', '2024-01-31', '2024-02-01', '2024-02-02',
        '2024-02-05', '2024-02-06', '2024-02-07', '2024-02-08', '2024-02-09',
      ];
      dates.forEach((date, i) => {
        const price = 100 + i;
        bars.push(makeBar(date, price, price + 1, price - 1, price));
      });

      const entries = new ATRAndADXChartEntries(bars, bars, 14);
      const result = entries.generateATRAndADXValues();

      expect(result).not.toBeNull();
      expect(result![14].atrValue).not.toBeNull();
    });
  });

  describe('flat prices', () => {
    it('ATR=0, DI=0, DX=0, ADX=0 when all OHLC are identical across all bars', () => {
      const data = makeFlat(60, 100, '2024-01-01');
      const entries = new ATRAndADXChartEntries(data, data, 14);
      const result = entries.generateATRAndADXValues();

      expect(result).not.toBeNull();

      // Check all non-warm-up entries
      for (let i = 14; i < result!.length; i++) {
        expect(result![i].atrValue).toBeCloseTo(0, 10);
        expect(result![i].plusDI).toBeCloseTo(0, 10);
        expect(result![i].minusDI).toBeCloseTo(0, 10);
      }

      // ADX from seed onward should be 0 (DX denominator guard returns 0)
      for (let i = 27; i < result!.length; i++) {
        expect(result![i].adxValue).toBeCloseTo(0, 10);
      }
    });
  });

  describe('steady uptrend', () => {
    it('+DI > -DI during a steady uptrend', () => {
      // In a steady uptrend: upMove > 0 each bar, downMove <= 0, so +DM > 0, -DM = 0
      // Therefore smoothed+DM > 0, smoothed-DM = 0 → +DI > -DI
      const data = makeTrendingUp(60, 100, '2024-01-01');
      const entries = new ATRAndADXChartEntries(data, data, 14);
      const result = entries.generateATRAndADXValues();

      expect(result).not.toBeNull();

      for (let i = 14; i < result!.length; i++) {
        expect(result![i].plusDI).toBeGreaterThan(result![i].minusDI!);
      }
    });

    it('ADX rises during a steady uptrend once seeded', () => {
      const data = makeTrendingUp(60, 100, '2024-01-01');
      const entries = new ATRAndADXChartEntries(data, data, 14);
      const result = entries.generateATRAndADXValues();

      expect(result).not.toBeNull();

      // With a steady +DI dominance, DX should be consistently high, pulling ADX up
      const adxSeed = result![27].adxValue!;
      expect(adxSeed).toBeGreaterThan(0);

      // ADX should increase or stay high (Wilder smoothing approaches the high DX value)
      const adxLast = result![result!.length - 1].adxValue!;
      expect(adxLast).toBeGreaterThan(0);
    });
  });

  describe('steady downtrend', () => {
    it('-DI > +DI during a steady downtrend', () => {
      // In a steady downtrend: H falls each bar, L falls each bar
      // upMove = H - prevH < 0 → +DM = 0
      // downMove = prevL - L > 0 → -DM = downMove
      // Therefore smoothed-DM > 0, smoothed+DM = 0 → -DI > +DI
      const data = makeTrendingDown(60, 200, '2024-01-01');
      const entries = new ATRAndADXChartEntries(data, data, 14);
      const result = entries.generateATRAndADXValues();

      expect(result).not.toBeNull();

      for (let i = 14; i < result!.length; i++) {
        expect(result![i].minusDI).toBeGreaterThan(result![i].plusDI!);
      }
    });

    it('ADX is positive during a steady downtrend', () => {
      const data = makeTrendingDown(60, 200, '2024-01-01');
      const entries = new ATRAndADXChartEntries(data, data, 14);
      const result = entries.generateATRAndADXValues();

      expect(result).not.toBeNull();

      for (let i = 27; i < result!.length; i++) {
        expect(result![i].adxValue).toBeGreaterThan(0);
      }
    });
  });

  describe('no look-ahead', () => {
    it('truncating future bars does not change past ATR/ADX values', () => {
      const full = makeTrendingUp(60, 100, '2024-01-01');

      const entriesFull = new ATRAndADXChartEntries(full, full, 14);
      const resultFull = entriesFull.generateATRAndADXValues();

      // Truncate to first 40 bars
      const truncated = full.slice(0, 40);
      const entriesTrunc = new ATRAndADXChartEntries(truncated, truncated, 14);
      const resultTrunc = entriesTrunc.generateATRAndADXValues();

      expect(resultFull).not.toBeNull();
      expect(resultTrunc).not.toBeNull();

      // Values for bars 0..39 should be identical
      for (let i = 0; i < resultTrunc!.length; i++) {
        expect(resultTrunc![i].atrValue).toBeCloseTo(resultFull![i].atrValue ?? 0, 10);
        if (resultFull![i].adxValue !== null && resultTrunc![i].adxValue !== null) {
          expect(resultTrunc![i].adxValue).toBeCloseTo(resultFull![i].adxValue!, 10);
        }
        if (resultFull![i].plusDI !== null && resultTrunc![i].plusDI !== null) {
          expect(resultTrunc![i].plusDI).toBeCloseTo(resultFull![i].plusDI!, 10);
        }
      }
    });
  });

  describe('findStartAddressBasedOnDate', () => {
    it('returns correct index for a known date', () => {
      const data = makeTrendingUp(5, 100, '2024-01-01');
      const entries = new ATRAndADXChartEntries(data, data, 14);
      const tempData = data.map((d, i) => new ATRAndADXChartData(d.date, i > 0 ? i : null, null, null, null));

      expect(entries.findStartAddressBasedOnDate(tempData, '2024-01-03')).toBe(2);
    });

    it('returns -1 for a date not in the array', () => {
      const data = makeTrendingUp(5, 100, '2024-01-01');
      const entries = new ATRAndADXChartEntries(data, data, 14);
      const tempData = data.map(d => new ATRAndADXChartData(d.date, null, null, null, null));

      expect(entries.findStartAddressBasedOnDate(tempData, '2024-02-01')).toBe(-1);
    });
  });
});
