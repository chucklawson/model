import { describe, it, expect } from 'vitest';
import { computeSummary } from './SimulatorMetrics';
import type { TradeRecord } from './SimulatorTypes';

function trade(netPnl: number): TradeRecord {
  return { netPnl } as unknown as TradeRecord;
}

function equity(date: string, value: number) {
  return { date, equity: value };
}

describe('computeSummary', () => {
  it('returns zeros for empty trades and equity curve', () => {
    const result = computeSummary([], [], 10000);
    expect(result.tradeCount).toBe(0);
    expect(result.winCount).toBe(0);
    expect(result.winRate).toBe(0);
    expect(result.avgNetPnl).toBe(0);
    expect(result.totalNetPnl).toBe(0);
    expect(result.maxDrawdown).toBe(0);
    expect(result.maxDrawdownPct).toBe(0);
  });

  it('computes win rate from mixed trades', () => {
    const trades = [trade(100), trade(-50), trade(200), trade(-75)];
    const result = computeSummary(trades, [], 10000);
    expect(result.tradeCount).toBe(4);
    expect(result.winCount).toBe(2);
    expect(result.winRate).toBe(0.5);
    expect(result.totalNetPnl).toBe(175);
    expect(result.avgNetPnl).toBe(43.75);
  });

  it('reports winRate of 1 for all winning trades', () => {
    const result = computeSummary([trade(100), trade(200)], [], 10000);
    expect(result.winRate).toBe(1);
    expect(result.winCount).toBe(2);
  });

  it('reports winRate of 0 for all losing trades', () => {
    const result = computeSummary([trade(-100), trade(-200)], [], 10000);
    expect(result.winCount).toBe(0);
    expect(result.winRate).toBe(0);
  });

  it('computes max drawdown when equity falls after a peak', () => {
    const curve = [
      equity('2024-01-01', 10000),
      equity('2024-01-02', 11000), // new peak
      equity('2024-01-03', 9500),  // dd = 1500
      equity('2024-01-04', 10200), // partial recovery, dd < 1500
    ];
    const result = computeSummary([], curve, 10000);
    expect(result.maxDrawdown).toBe(1500);
    expect(result.maxDrawdownPct).toBeCloseTo(1500 / 11000);
  });

  it('reports zero drawdown for monotonically rising equity', () => {
    const curve = [
      equity('2024-01-01', 10000),
      equity('2024-01-02', 11000),
      equity('2024-01-03', 12000),
    ];
    const result = computeSummary([], curve, 10000);
    expect(result.maxDrawdown).toBe(0);
    expect(result.maxDrawdownPct).toBe(0);
  });

  it('returns zero drawdown pct when peak is zero', () => {
    // startingEquity = 0, equity goes negative — peak stays 0, guard prevents division by zero
    const curve = [equity('2024-01-01', -100)];
    const result = computeSummary([], curve, 0);
    expect(result.maxDrawdown).toBe(100);
    expect(result.maxDrawdownPct).toBe(0);
  });
});
