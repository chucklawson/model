import { describe, it, expect } from 'vitest';
import { runLongSimulation } from './LongSimulatorEngine';
import type { AdjBar, BarIndicators, SimulatorParams } from './SimulatorTypes';

// ── Helpers ───────────────────────────────────────────────────────────────

function bar(date: string, open: number, high: number, low: number, close: number): AdjBar {
  return { date, open, high, low, close, volume: 1000 };
}

function ind(overrides: Partial<BarIndicators> = {}): BarIndicators {
  return {
    upperBand: 110,
    middleBand: 100,
    lowerBand: 90,
    rsi: 50,
    stochK: 50,
    adx: 20,
    plusDI: 20,
    minusDI: 15,
    atr: 2,
    ma: null,
    maSlope: null,
    ...overrides,
  };
}

/** Indicator that triggers the long setup condition (oversold below lower band) */
function setupIndLong(overrides: Partial<BarIndicators> = {}): BarIndicators {
  return ind({ rsi: 25, stochK: 15, upperBand: 110, middleBand: 100, lowerBand: 90, ...overrides });
}

/** Indicator for a neutral bar (not setup, not triggering) */
function triggerIndLong(overrides: Partial<BarIndicators> = {}): BarIndicators {
  return ind({ upperBand: 110, middleBand: 100, lowerBand: 90, ...overrides });
}

const BASE_PARAMS: SimulatorParams = {
  ticker: 'TEST',
  startDate: '2024-01-01',
  endDate: '2024-12-31',
  riskPerTrade: 600,
  slippage: 0,
  commission: 0,
  borrowRateAnnual: 0,
  bbPeriod: 20,
  bbStdDev: 2,
  rsiPeriod: 14,
  rsiOverbought: 70,
  rsiOversold: 30,
  stochFastPeriod: 14,
  stochSlowPeriod: 3,
  stochOverbought: 80,
  stochOversold: 20,
  useBb: true,
  useRsi: true,
  useStoch: true,
  useAdxVeto: true,
  triggerWindow: 3,
  adxPeriod: 14,
  adxThreshold: 25,
  atrPeriod: 14,
  stopAtrMult: 2,
  timeStopBars: 10,
  initialShares: 0,
  initialPrice: 0,
  useMaTrend: false,
  maPeriod: 200,
  maSlopeLookback: 20,
  maSlopeThreshold: 2.0,
  useEma: false,
  emaPeriod: 10,
  emaSlopeThreshold: 0,
  emaSlopeExitThreshold: 0,
};

function makeIndicators(entries: [string, BarIndicators][]): Map<string, BarIndicators> {
  return new Map(entries);
}

function noDividends(): Map<string, number> {
  return new Map();
}

// ── Tests ─────────────────────────────────────────────────────────────────

describe('LongSimulatorEngine', () => {

  it('happy path: setup → trigger → entry → target exit', () => {
    // close < LB (90), RSI < 30, %K < 20 for setup bar
    const setupBar  = bar('2024-01-02', 90, 91, 85, 87); // close=87 < LB=90
    const triggerB  = bar('2024-01-03', 91, 93, 89, 92); // close=92 > LB=90 → trigger
    const entryBar  = bar('2024-01-04', 93, 96, 91, 94); // entry=93, stop=89; low=91 > 89 ✓
    const holdBar   = bar('2024-01-05', 95, 108, 93, 102); // close=102 >= mid=100 → pending target
    const targetBar = bar('2024-01-06', 103, 108, 100, 105); // fill at open=103
    const extraBar  = bar('2024-01-07', 104, 109, 101, 106);

    const indicators = makeIndicators([
      ['2024-01-02', setupIndLong({ lowerBand: 90, middleBand: 100, upperBand: 110, rsi: 25, stochK: 15, atr: 2 })],
      ['2024-01-03', triggerIndLong({ lowerBand: 90, middleBand: 100, upperBand: 110, atr: 2 })],
      ['2024-01-04', ind({ lowerBand: 90, middleBand: 100, upperBand: 110, atr: 2 })],
      ['2024-01-05', ind({ lowerBand: 90, middleBand: 100, upperBand: 110, atr: 2 })],
      ['2024-01-06', ind({ lowerBand: 90, middleBand: 100, upperBand: 110, atr: 2 })],
      ['2024-01-07', ind({ lowerBand: 90, middleBand: 100, upperBand: 110, atr: 2 })],
    ]);

    const result = runLongSimulation(
      [setupBar, triggerB, entryBar, holdBar, targetBar, extraBar],
      indicators, noDividends(), BASE_PARAMS
    );

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.exitReason).toBe('target');
    // entry = 93 + slippage(0) = 93; exit = 103 - 0 = 103
    // long: profit = (103 - 93) * shares; shares = floor(600/(2*2)) = 150
    expect(trade.shares).toBe(150);
    expect(trade.entryPrice).toBe(93);
    expect(trade.exitPrice).toBe(103);
    expect(trade.grossPnl).toBeCloseTo((103 - 93) * 150);
    expect(result.log.some(e => e.event === 'SETUP')).toBe(true);
    expect(result.log.some(e => e.event === 'TRIGGER')).toBe(true);
    expect(result.log.some(e => e.event === 'ENTRY')).toBe(true);
    expect(result.log.some(e => e.event === 'TARGET')).toBe(true);
  });

  it('veto: ADX > threshold and -DI > +DI cancels the trigger', () => {
    const setupBar = bar('2024-01-02', 90, 91, 85, 87);
    const triggerB = bar('2024-01-03', 91, 93, 89, 92);
    const extraBar = bar('2024-01-04', 92, 95, 90, 93);

    const indicators = makeIndicators([
      ['2024-01-02', setupIndLong({ lowerBand: 90, middleBand: 100, atr: 2 })],
      // Trigger bar with veto: ADX=30 > 25, -DI=30 > +DI=15
      ['2024-01-03', ind({ lowerBand: 90, middleBand: 100, atr: 2, adx: 30, minusDI: 30, plusDI: 15 })],
      ['2024-01-04', ind()],
    ]);

    const result = runLongSimulation([setupBar, triggerB, extraBar], indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(0);
    expect(result.log.some(e => e.event === 'VETO')).toBe(true);
    expect(result.log.some(e => e.event === 'ENTRY')).toBe(false);
  });

  it('no veto when +DI > -DI (uptrend favors longs)', () => {
    const setupBar = bar('2024-01-02', 90, 91, 85, 87);
    const triggerB = bar('2024-01-03', 91, 93, 89, 92);
    const entryBar = bar('2024-01-04', 93, 96, 91, 94);
    const holdBar  = bar('2024-01-05', 95, 108, 93, 102);
    const exitBar  = bar('2024-01-06', 103, 108, 100, 105);
    const extraBar = bar('2024-01-07', 104, 109, 101, 106);

    const indicators = makeIndicators([
      ['2024-01-02', setupIndLong({ lowerBand: 90, middleBand: 100, atr: 2 })],
      // Trigger bar: ADX=30 but +DI > -DI → no veto for longs
      ['2024-01-03', ind({ lowerBand: 90, middleBand: 100, atr: 2, adx: 30, plusDI: 30, minusDI: 15 })],
      ['2024-01-04', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-05', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-06', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-07', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
    ]);

    const result = runLongSimulation([setupBar, triggerB, entryBar, holdBar, exitBar, extraBar], indicators, noDividends(), BASE_PARAMS);

    expect(result.log.some(e => e.event === 'VETO')).toBe(false);
    expect(result.trades).toHaveLength(1);
  });

  it('gap through stop: bar opens at or below stop → fill at open', () => {
    // entry=93, stop=89
    const setupBar  = bar('2024-01-02', 90, 91, 85, 87);
    const triggerB  = bar('2024-01-03', 91, 93, 89, 92);
    const entryBar  = bar('2024-01-04', 93, 96, 91, 94); // entry=93, stop=89; low=91>89 ✓
    const gapBar    = bar('2024-01-05', 86, 88, 84, 87);  // open(86) <= stop(89): gap fill at 86
    const extraBar  = bar('2024-01-06', 87, 90, 85, 88);

    const indicators = makeIndicators([
      ['2024-01-02', setupIndLong({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-03', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-04', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-05', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-06', ind()],
    ]);

    const result = runLongSimulation([setupBar, triggerB, entryBar, gapBar, extraBar], indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.exitReason).toBe('stop');
    expect(trade.exitPrice).toBe(gapBar.open); // fill at gap open (slippage=0)
    expect(result.log.some(e => e.event === 'STOP_GAP')).toBe(true);
  });

  it('intra-bar stop: low <= stop, fill at stop price', () => {
    // entry=93, stop=89
    const setupBar  = bar('2024-01-02', 90, 91, 85, 87);
    const triggerB  = bar('2024-01-03', 91, 93, 89, 92);
    const entryBar  = bar('2024-01-04', 93, 96, 91, 94);
    const stopBar   = bar('2024-01-05', 91, 93, 88, 90); // open=91 > stop=89; low=88 <= 89 → fill at 89
    const extraBar  = bar('2024-01-06', 90, 93, 88, 91);

    const indicators = makeIndicators([
      ['2024-01-02', setupIndLong({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-03', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-04', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-05', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-06', ind()],
    ]);

    const result = runLongSimulation([setupBar, triggerB, entryBar, stopBar, extraBar], indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.exitReason).toBe('stop');
    // stop = 93 - (2*2) = 89, slippage=0
    expect(trade.exitPrice).toBe(89);
    expect(result.log.some(e => e.event === 'STOP')).toBe(true);
  });

  it('time stop: exits at next open after bar 10', () => {
    const params = { ...BASE_PARAMS, timeStopBars: 10 };
    const all: AdjBar[] = [];
    const indMap = new Map<string, BarIndicators>();

    // date 01: setup (close < LB=90, rsi=25, stoch=15)
    all.push(bar('2024-01-01', 90, 91, 84, 87));
    indMap.set('2024-01-01', ind({ lowerBand: 90, middleBand: 100, upperBand: 110, rsi: 25, stochK: 15, atr: 2 }));
    // date 02: trigger (close > LB=90)
    all.push(bar('2024-01-02', 91, 93, 89, 92));
    indMap.set('2024-01-02', ind({ lowerBand: 90, middleBand: 100, upperBand: 110, atr: 2 }));
    // date 03: entry at open=93 → stop=89
    // bars 03-12: 10 bars held (barsHeld: 1..10), close < mid(100)
    for (let d = 3; d <= 13; d++) {
      const dateStr = `2024-01-${String(d).padStart(2, '0')}`;
      all.push(bar(dateStr, 93, 96, 91, 94)); // close=94 < mid=100, low=91 > stop=89 ✓
      indMap.set(dateStr, ind({ lowerBand: 90, middleBand: 100, upperBand: 110, atr: 2 }));
    }
    // date 14: time stop fill at open
    all.push(bar('2024-01-14', 94, 97, 92, 95));
    indMap.set('2024-01-14', ind({ lowerBand: 90, middleBand: 100, upperBand: 110, atr: 2 }));

    const result = runLongSimulation(all, indMap, noDividends(), params);

    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].exitReason).toBe('time_stop');
    expect(result.log.some(e => e.event === 'TIME_STOP')).toBe(true);
  });

  it('end of test: open position closes at final bar close', () => {
    const setupBar = bar('2024-01-02', 90, 91, 85, 87);
    const triggerB = bar('2024-01-03', 91, 93, 89, 92);
    const entryBar = bar('2024-01-04', 93, 96, 91, 94); // entry=93, stop=89; low=91>89 ✓
    const lastBar  = bar('2024-01-05', 94, 98, 92, 97); // final bar: close at 97

    const indicators = makeIndicators([
      ['2024-01-02', setupIndLong({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-03', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-04', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-05', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
    ]);

    const result = runLongSimulation([setupBar, triggerB, entryBar, lastBar], indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.exitReason).toBe('end_of_test');
    expect(trade.exitPrice).toBe(97);
    expect(result.log.some(e => e.event === 'END_OF_TEST')).toBe(true);
  });

  it('no entries before display range starts (warm-up simulation)', () => {
    const b0 = bar('2024-01-02', 90, 91, 85, 87); // setup
    const b1 = bar('2024-01-03', 91, 93, 89, 92); // trigger
    // b1 is last bar: pendingEntry would be on the last bar → skipped
    const indicators = makeIndicators([
      ['2024-01-02', setupIndLong({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-03', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
    ]);
    const result = runLongSimulation([b0, b1], indicators, noDividends(), BASE_PARAMS);
    expect(result.trades).toHaveLength(0);
  });

  it('missed trigger: count exceeds triggerWindow → idle', () => {
    const setupBar = bar('2024-01-02', 90, 91, 85, 87);
    // 4 bars with close <= LB (not triggering, not a new setup)
    const hold1 = bar('2024-01-03', 90, 91, 86, 88); // close=88 < LB=90 but RSI=50 → not setup; not > LB → not trigger
    const hold2 = bar('2024-01-04', 90, 91, 86, 88);
    const hold3 = bar('2024-01-05', 90, 91, 86, 88);
    const hold4 = bar('2024-01-06', 90, 91, 86, 88); // count=4 > triggerWindow(3)
    const extra = bar('2024-01-07', 91, 93, 89, 92);

    const indicators = makeIndicators([
      ['2024-01-02', setupIndLong({ lowerBand: 90, middleBand: 100, atr: 2 })],
      // These bars: close < LB but RSI/stochK above oversold → no new setup; close <= LB → no trigger
      ['2024-01-03', ind({ lowerBand: 90, middleBand: 100, atr: 2, rsi: 55, stochK: 55 })],
      ['2024-01-04', ind({ lowerBand: 90, middleBand: 100, atr: 2, rsi: 55, stochK: 55 })],
      ['2024-01-05', ind({ lowerBand: 90, middleBand: 100, atr: 2, rsi: 55, stochK: 55 })],
      ['2024-01-06', ind({ lowerBand: 90, middleBand: 100, atr: 2, rsi: 55, stochK: 55 })],
      ['2024-01-07', ind()],
    ]);

    const result = runLongSimulation([setupBar, hold1, hold2, hold3, hold4, extra], indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(0);
    const idleLog = result.log.filter(e => e.event === 'IDLE');
    expect(idleLog.length).toBeGreaterThan(0);
    expect(idleLog[0].detail).toMatch(/Missed trigger/);
  });

  it('new setup bar during awaitingTrigger resets the count', () => {
    const b0 = bar('2024-01-02', 90, 91, 85, 87); // setup 1
    const b1 = bar('2024-01-03', 90, 91, 85, 87); // new setup (restarts)
    const b2 = bar('2024-01-04', 91, 93, 89, 92); // trigger (count=1 ≤ 3)
    const b3 = bar('2024-01-05', 93, 96, 91, 94); // entry
    const b4 = bar('2024-01-06', 95, 108, 93, 102); // close >= mid → pending target
    const b5 = bar('2024-01-07', 103, 108, 100, 105); // fill target at open

    const indicators = makeIndicators([
      ['2024-01-02', setupIndLong({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-03', setupIndLong({ lowerBand: 90, middleBand: 100, atr: 2 })], // also setup
      ['2024-01-04', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-05', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-06', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-07', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
    ]);

    const result = runLongSimulation([b0, b1, b2, b3, b4, b5], indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    const setupLogs = result.log.filter(e => e.event === 'SETUP');
    expect(setupLogs.length).toBeGreaterThanOrEqual(2);
    expect(setupLogs.some(e => e.detail.includes('Restart'))).toBe(true);
  });

  it('skip entry when shares = 0 (ATR too large)', () => {
    // riskPerTrade=600, stopAtrMult=2, atr=1000 → stopDist=2000, shares=floor(600/2000)=0
    const params = { ...BASE_PARAMS, riskPerTrade: 600, stopAtrMult: 2 };
    const b0 = bar('2024-01-02', 90, 91, 85, 87);
    const b1 = bar('2024-01-03', 91, 93, 89, 92);
    const b2 = bar('2024-01-04', 93, 96, 91, 94);
    const b3 = bar('2024-01-05', 94, 97, 92, 95);

    const indicators = makeIndicators([
      ['2024-01-02', setupIndLong({ lowerBand: 90, middleBand: 100, atr: 1000 })],
      ['2024-01-03', ind({ lowerBand: 90, middleBand: 100, atr: 1000 })],
      ['2024-01-04', ind({ lowerBand: 90, middleBand: 100, atr: 1000 })],
      ['2024-01-05', ind()],
    ]);

    const result = runLongSimulation([b0, b1, b2, b3], indicators, noDividends(), params);

    expect(result.trades).toHaveLength(0);
    expect(result.log.some(e => e.event === 'SKIP_SHARES')).toBe(true);
  });

  it('skip entry when risk/reward < 1', () => {
    // entry=93, midBand=93.5, stopDist=4 → (93.5-93)/4 = 0.125 < 1 → skip
    const b0 = bar('2024-01-02', 90, 91, 85, 87);
    const b1 = bar('2024-01-03', 91, 93, 89, 92);
    const b2 = bar('2024-01-04', 93, 96, 91, 94); // entry at open 93
    const b3 = bar('2024-01-05', 94, 97, 92, 95);

    const indicators = makeIndicators([
      // midBand=93.5 → (93.5-93)/(2*2)=0.125 < 1
      ['2024-01-02', setupIndLong({ lowerBand: 90, middleBand: 93.5, atr: 2 })],
      ['2024-01-03', ind({ lowerBand: 90, middleBand: 93.5, atr: 2 })],
      ['2024-01-04', ind({ lowerBand: 90, middleBand: 93.5, atr: 2 })],
      ['2024-01-05', ind()],
    ]);

    const result = runLongSimulation([b0, b1, b2, b3], indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(0);
    expect(result.log.some(e => e.event === 'SKIP_RR')).toBe(true);
  });

  it('dividend received while long', () => {
    const params = { ...BASE_PARAMS, commission: 0, slippage: 0 };
    const b0 = bar('2024-01-02', 90, 91, 85, 87); // setup
    const b1 = bar('2024-01-03', 91, 93, 89, 92); // trigger
    const b2 = bar('2024-01-04', 93, 96, 91, 94); // entry=93, stop=89; low=91>89 ✓
    const b3 = bar('2024-01-05', 95, 98, 93, 96); // div ex-date, close=96 < mid=100
    const b4 = bar('2024-01-06', 97, 108, 95, 102); // close=102 >= mid=100 → pending target
    const b5 = bar('2024-01-07', 103, 108, 100, 105); // target fill at open=103
    const b6 = bar('2024-01-08', 104, 109, 101, 106); // extra bar

    const divs = new Map<string, number>([['2024-01-05', 0.5]]); // $0.50/share on b3

    const indicators = makeIndicators([
      ['2024-01-02', setupIndLong({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-03', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-04', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-05', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-06', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-07', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-08', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
    ]);

    const result = runLongSimulation([b0, b1, b2, b3, b4, b5, b6], indicators, divs, params);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    // shares = floor(600/(2*2)) = 150
    expect(trade.shares).toBe(150);
    // dividend received = 150 * 0.5 = 75 (income, so dividendCharged is negative)
    expect(trade.dividendCharged).toBeCloseTo(-75);
    // grossPnl = (103-93)*150 = 1500; netPnl = 1500 - (-75) = 1575
    expect(trade.netPnl).toBeCloseTo(1575);
  });

  it('no look-ahead: equity curve has one entry per bar', () => {
    const b0 = bar('2024-01-02', 90, 91, 85, 87);
    const b1 = bar('2024-01-03', 91, 93, 89, 92);
    const b2 = bar('2024-01-04', 93, 96, 91, 94);
    const b3 = bar('2024-01-05', 95, 108, 93, 102);
    const b4 = bar('2024-01-06', 103, 108, 100, 105);
    const bars = [b0, b1, b2, b3, b4];

    const indicators = makeIndicators([
      ['2024-01-02', setupIndLong({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-03', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-04', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-05', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-06', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
    ]);

    const result = runLongSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.equityCurve).toHaveLength(bars.length);
    result.equityCurve.forEach((e, idx) => {
      expect(e.date).toBe(bars[idx].date);
    });
  });

  it('one position at a time: second setup ignored while in position', () => {
    const b0 = bar('2024-01-02', 90, 91, 85, 87); // setup
    const b1 = bar('2024-01-03', 91, 93, 89, 92); // trigger
    const b2 = bar('2024-01-04', 93, 96, 91, 94); // entry
    const b3 = bar('2024-01-05', 90, 91, 85, 87); // would-be setup (we're in a position)
    const b4 = bar('2024-01-06', 95, 108, 93, 102); // close >= mid → pending target
    const b5 = bar('2024-01-07', 103, 108, 100, 105); // target fill

    const indicators = makeIndicators([
      ['2024-01-02', setupIndLong({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-03', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-04', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-05', setupIndLong({ lowerBand: 90, middleBand: 100, atr: 2 })], // setup conditions met, but in position
      ['2024-01-06', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
      ['2024-01-07', ind({ lowerBand: 90, middleBand: 100, atr: 2 })],
    ]);

    const result = runLongSimulation([b0, b1, b2, b3, b4, b5], indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
  });

});
