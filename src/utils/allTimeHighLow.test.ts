import { describe, it, expect } from 'vitest';
import { computeAllTimeHighLowDates, computeRolling52WeekHighLowDates } from './allTimeHighLow';
import type HistoricalPriceFull_V3 from '../Lib/HistoricalPriceFull_V3';

function bar(date: string, high: number, low: number): HistoricalPriceFull_V3 {
  return { date, high, low, open: low, close: low, adjClose: low, volume: 0, unadjustedVolume: 0, change: 0, changePercent: 0, vwap: low, label: date, changeOverTime: 0 };
}

// FMP returns newest-first; reverse a chronological array to simulate that
function newestFirst(bars: HistoricalPriceFull_V3[]): HistoricalPriceFull_V3[] {
  return [...bars].reverse();
}

describe('computeAllTimeHighLowDates', () => {
  it('returns empty array for empty input', () => {
    expect(computeAllTimeHighLowDates([])).toEqual([]);
  });

  it('marks the first bar as both an all-time high and low', () => {
    const result = computeAllTimeHighLowDates(newestFirst([bar('2024-01-01', 110, 90)]));
    expect(result).toContainEqual({ date: '2024-01-01', type: 'high' });
    expect(result).toContainEqual({ date: '2024-01-01', type: 'low' });
  });

  it('marks subsequent highs and lows correctly', () => {
    const bars = [
      bar('2024-01-01', 110, 90),
      bar('2024-01-02', 120, 85), // new high and new low
      bar('2024-01-03', 115, 87), // neither — within existing range
    ];
    const result = computeAllTimeHighLowDates(newestFirst(bars));
    const highs = result.filter(r => r.type === 'high').map(r => r.date);
    const lows  = result.filter(r => r.type === 'low').map(r => r.date);
    expect(highs).toContain('2024-01-01');
    expect(highs).toContain('2024-01-02');
    expect(highs).not.toContain('2024-01-03');
    expect(lows).toContain('2024-01-01');
    expect(lows).toContain('2024-01-02');
    expect(lows).not.toContain('2024-01-03');
  });
});

describe('computeRolling52WeekHighLowDates', () => {
  it('returns empty array for empty input', () => {
    expect(computeRolling52WeekHighLowDates([], '2024-01-01', '2024-12-31')).toEqual([]);
  });

  it('marks first bar in view as both high and low when no prior window data exists', () => {
    const bars = [bar('2024-06-01', 110, 90)];
    const result = computeRolling52WeekHighLowDates(newestFirst(bars), '2024-01-01', '2024-12-31');
    expect(result).toContainEqual({ date: '2024-06-01', type: 'high' });
    expect(result).toContainEqual({ date: '2024-06-01', type: 'low' });
  });

  it('skips bars outside the view date range', () => {
    const bars = [
      bar('2023-01-01', 200, 50), // before viewStart
      bar('2025-06-01', 200, 50), // after viewEnd
    ];
    const result = computeRolling52WeekHighLowDates(newestFirst(bars), '2024-01-01', '2024-12-31');
    expect(result).toHaveLength(0);
  });

  it('pushes high and low when in-window bar breaks the 52-week record', () => {
    const bars = [
      bar('2023-07-01', 100, 50), // history bar within 52-week window of 2024-06-01
      bar('2024-06-01', 150, 30), // 150 > 100 → new high; 30 < 50 → new low
    ];
    const result = computeRolling52WeekHighLowDates(newestFirst(bars), '2024-01-01', '2024-12-31');
    const inView = result.filter(r => r.date === '2024-06-01');
    expect(inView).toContainEqual({ date: '2024-06-01', type: 'high' });
    expect(inView).toContainEqual({ date: '2024-06-01', type: 'low' });
  });

  it('does not push when price stays within the 52-week range', () => {
    const bars = [
      bar('2023-07-01', 200, 10), // wide-range history
      bar('2024-06-01', 100, 50), // 100 < 200 (not new high); 50 > 10 (not new low)
    ];
    const result = computeRolling52WeekHighLowDates(newestFirst(bars), '2024-01-01', '2024-12-31');
    const inView = result.filter(r => r.date === '2024-06-01');
    expect(inView).toHaveLength(0);
  });
});
