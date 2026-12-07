import { describe, it, expect } from 'vitest';
import { runSimulation } from './SimulatorEngine';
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
    plusDI: 15,
    minusDI: 20,
    atr: 2,
    ma: null,
    maSlope: null,
    ...overrides,
  };
}

/** Indicator that triggers the setup condition */
function setupInd(overrides: Partial<BarIndicators> = {}): BarIndicators {
  return ind({ rsi: 75, stochK: 85, upperBand: 100, middleBand: 90, lowerBand: 80, ...overrides });
}

/** Indicator that triggers the setup condition + close for the bar must be > upperBand */
function triggerInd(overrides: Partial<BarIndicators> = {}): BarIndicators {
  // close < upperBand triggers the state machine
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

describe('SimulatorEngine', () => {

  it('happy path: setup → trigger → entry → target exit', () => {
    // close > UB, RSI > 70, %K > 80 for setup bar
    const setupBar  = bar('2024-01-02', 100, 115, 99,  112); // close > UB (100)
    const triggerB  = bar('2024-01-03',  98, 109, 95,   98); // close < UB
    const entryBar  = bar('2024-01-04',  97, 100, 95,  103); // entry at open 97, stop=97+4=101; high 100 < 101 ✓
    const holdBar   = bar('2024-01-05',  95, 100, 90,   88); // close <= middleBand (90) → pending target
    const targetBar = bar('2024-01-06',  89,  92,  87,  91); // fill at open (89)
    const extraBar  = bar('2024-01-07',  90,  92,  88,  90); // just to avoid isLastBar on targetBar

    const indicators = makeIndicators([
      ['2024-01-02', setupInd({ upperBand: 100, middleBand: 90, lowerBand: 80, rsi: 75, stochK: 85, atr: 2 })],
      ['2024-01-03', triggerInd({ upperBand: 100, middleBand: 90, lowerBand: 80, atr: 2 })],
      ['2024-01-04', ind({ upperBand: 100, middleBand: 90, lowerBand: 80, atr: 2 })],
      ['2024-01-05', ind({ upperBand: 100, middleBand: 90, lowerBand: 80, atr: 2 })],
      ['2024-01-06', ind({ upperBand: 100, middleBand: 90, lowerBand: 80, atr: 2 })],
      ['2024-01-07', ind({ upperBand: 100, middleBand: 90, lowerBand: 80, atr: 2 })],
    ]);

    const result = runSimulation(
      [setupBar, triggerB, entryBar, holdBar, targetBar, extraBar],
      indicators, noDividends(), BASE_PARAMS
    );

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.exitReason).toBe('target');
    // entry = 97 + slippage(0) = 97; exit = 89 + 0 = 89
    // short: profit when price falls. grossPnl = (97 - 89) * shares
    // shares = floor(600 / (2*2)) = floor(150) = 150
    expect(trade.shares).toBe(150);
    expect(trade.entryPrice).toBe(97);
    expect(trade.exitPrice).toBe(89);
    expect(trade.grossPnl).toBeCloseTo((97 - 89) * 150);
    expect(result.log.some(e => e.event === 'SETUP')).toBe(true);
    expect(result.log.some(e => e.event === 'TRIGGER')).toBe(true);
    expect(result.log.some(e => e.event === 'ENTRY')).toBe(true);
    expect(result.log.some(e => e.event === 'TARGET')).toBe(true);
  });

  it('veto: ADX > threshold and +DI > -DI cancels the trigger', () => {
    const setupBar = bar('2024-01-02', 100, 115, 99, 112);
    const triggerB = bar('2024-01-03',  98, 109, 95,  98);
    const extraBar = bar('2024-01-04',  95, 100, 92,  95);

    const indicators = makeIndicators([
      ['2024-01-02', setupInd({ upperBand: 100, middleBand: 90, atr: 2 })],
      // Trigger bar with veto: ADX=30 > 25, +DI=30 > -DI=15
      ['2024-01-03', ind({ upperBand: 100, middleBand: 90, atr: 2, adx: 30, plusDI: 30, minusDI: 15 })],
      ['2024-01-04', ind()],
    ]);

    const result = runSimulation([setupBar, triggerB, extraBar], indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(0);
    expect(result.log.some(e => e.event === 'VETO')).toBe(true);
    expect(result.log.some(e => e.event === 'ENTRY')).toBe(false);
  });

  it('gap through stop: bar opens at or above stop → fill at open', () => {
    const setupBar  = bar('2024-01-02', 100, 115, 99, 112);
    const triggerB  = bar('2024-01-03',  98, 109, 95,  98);
    const entryBar  = bar('2024-01-04',  97, 100, 95, 102); // entry=97, stop=101; high=100 < 101 ✓
    const gapBar    = bar('2024-01-05', 105, 110, 103, 106); // open(105) >= stop(101): gap fill at 105
    const extraBar  = bar('2024-01-06',  90,  95,  88,  92);

    const indicators = makeIndicators([
      ['2024-01-02', setupInd({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-03', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-04', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-05', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-06', ind()],
    ]);

    const result = runSimulation([setupBar, triggerB, entryBar, gapBar, extraBar], indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.exitReason).toBe('stop');
    expect(trade.exitPrice).toBe(gapBar.open); // fill at gap open (slippage=0)
    expect(result.log.some(e => e.event === 'STOP_GAP')).toBe(true);
  });

  it('intra-bar stop: high >= stop, fill at stop price', () => {
    // entry=97, stop=101
    const setupBar  = bar('2024-01-02', 100, 115, 99, 112);
    const triggerB  = bar('2024-01-03',  98, 109, 95,  98);
    const entryBar  = bar('2024-01-04',  97, 105, 95, 102);
    const stopBar   = bar('2024-01-05',  95, 102, 93,  98); // high(102) >= stop(101), open(95) < stop → fill at 101
    const extraBar  = bar('2024-01-06',  90,  95,  88,  92);

    const indicators = makeIndicators([
      ['2024-01-02', setupInd({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-03', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-04', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-05', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-06', ind()],
    ]);

    const result = runSimulation([setupBar, triggerB, entryBar, stopBar, extraBar], indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.exitReason).toBe('stop');
    // stop=97+(2*2)=101, slippage=0
    expect(trade.exitPrice).toBe(101);
    expect(result.log.some(e => e.event === 'STOP')).toBe(true);
  });

  it('time stop: exits at next open after bar 10', () => {
    // entry=100, stop=104, mid=90, timeStopBars=10
    const params = { ...BASE_PARAMS, riskPerTrade: 600, timeStopBars: 10, slippage: 0, commission: 0 };
    const all: AdjBar[] = [];
    const indMap = new Map<string, BarIndicators>();

    // date 01: setup
    all.push(bar('2024-01-01', 105, 115, 104, 112));
    indMap.set('2024-01-01', ind({ upperBand: 100, middleBand: 90, lowerBand: 80, rsi: 75, stochK: 85, atr: 2 }));
    // date 02: trigger (close < UB=100)
    all.push(bar('2024-01-02', 98, 109, 96, 95));
    indMap.set('2024-01-02', ind({ upperBand: 100, middleBand: 90, lowerBand: 80, atr: 2 }));
    // date 03: entry at open=100 → stop=104
    // bars 03-12: 10 bars held (barsHeld: 1..10)
    for (let d = 3; d <= 13; d++) {
      const dateStr = `2024-01-${String(d).padStart(2, '0')}`;
      all.push(bar(dateStr, 100, 102, 98, 100)); // close > mid(90), no stop hit
      indMap.set(dateStr, ind({ upperBand: 100, middleBand: 90, lowerBand: 80, atr: 2 }));
    }
    // date 14: time stop fill at open
    all.push(bar('2024-01-14', 99, 101, 97, 100));
    indMap.set('2024-01-14', ind({ upperBand: 100, middleBand: 90, lowerBand: 80, atr: 2 }));

    const result = runSimulation(all, indMap, noDividends(), params);

    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].exitReason).toBe('time_stop');
    expect(result.log.some(e => e.event === 'TIME_STOP')).toBe(true);
  });

  it('end of test: open position closes at final bar close', () => {
    const setupBar = bar('2024-01-02', 100, 115, 99, 112);
    const triggerB = bar('2024-01-03',  98, 109, 95,  98);
    const entryBar = bar('2024-01-04',  97, 100, 95, 102); // entry=97, stop=101; high=100 < 101 ✓
    const lastBar  = bar('2024-01-05',  95, 100, 93,  94); // final bar: close at 94

    const indicators = makeIndicators([
      ['2024-01-02', setupInd({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-03', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-04', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-05', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
    ]);

    const result = runSimulation([setupBar, triggerB, entryBar, lastBar], indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.exitReason).toBe('end_of_test');
    expect(trade.exitPrice).toBe(94);
    expect(result.log.some(e => e.event === 'END_OF_TEST')).toBe(true);
  });

  it('no entries before display range starts (warm-up simulation)', () => {
    // All bars have setup conditions; we just verify no look-ahead or pre-range entries
    // The bars[] IS the display range — engine only processes those bars
    const b0 = bar('2024-01-02', 100, 115, 99, 112); // setup
    const b1 = bar('2024-01-03',  98, 109, 95,  98); // trigger
    // b1 is last bar: pendingEntry would be on the last bar → skipped
    const indicators = makeIndicators([
      ['2024-01-02', setupInd({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-03', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
    ]);
    const result = runSimulation([b0, b1], indicators, noDividends(), BASE_PARAMS);
    expect(result.trades).toHaveLength(0);
  });

  it('missed trigger: count exceeds triggerWindow → idle', () => {
    const setupBar = bar('2024-01-02', 100, 115, 99, 112);
    // 3 bars with close >= UB (not triggering)
    // close >= UB but RSI/stochK below threshold — not a new setup, not a trigger
    const hold1 = bar('2024-01-03', 98, 109, 97, 101); // close still above UB=100
    const hold2 = bar('2024-01-04', 98, 109, 97, 101);
    const hold3 = bar('2024-01-05', 98, 109, 97, 101);
    const hold4 = bar('2024-01-06', 98, 109, 97, 101); // count=4 > triggerWindow(3)
    const extra = bar('2024-01-07', 98, 109, 97, 101);

    const indicators = makeIndicators([
      ['2024-01-02', setupInd({ upperBand: 100, middleBand: 90, atr: 2 })],
      // These bars: close > UB, but RSI/stochK below → no new setup; close >= UB → no trigger
      ['2024-01-03', ind({ upperBand: 100, middleBand: 90, atr: 2, rsi: 55, stochK: 55 })],
      ['2024-01-04', ind({ upperBand: 100, middleBand: 90, atr: 2, rsi: 55, stochK: 55 })],
      ['2024-01-05', ind({ upperBand: 100, middleBand: 90, atr: 2, rsi: 55, stochK: 55 })],
      ['2024-01-06', ind({ upperBand: 100, middleBand: 90, atr: 2, rsi: 55, stochK: 55 })],
      ['2024-01-07', ind()],
    ]);

    const result = runSimulation([setupBar, hold1, hold2, hold3, hold4, extra], indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(0);
    const idleLog = result.log.filter(e => e.event === 'IDLE');
    expect(idleLog.length).toBeGreaterThan(0);
    expect(idleLog[0].detail).toMatch(/Missed trigger/);
  });

  it('new setup bar during awaitingTrigger resets the count', () => {
    const b0 = bar('2024-01-02', 100, 115, 99, 112); // setup 1
    const b1 = bar('2024-01-03', 100, 115, 99, 112); // new setup (restarts)
    const b2 = bar('2024-01-04',  98, 109, 95,  98); // trigger (count=1 ≤ 3)
    const b3 = bar('2024-01-05',  97, 105, 95, 102); // entry
    const b4 = bar('2024-01-06',  95, 100, 85,  88); // close <= mid → pending target
    const b5 = bar('2024-01-07',  87,  92,  85,  90); // fill target at open

    const indicators = makeIndicators([
      ['2024-01-02', setupInd({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-03', setupInd({ upperBand: 100, middleBand: 90, atr: 2 })], // also setup
      ['2024-01-04', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-05', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-06', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-07', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
    ]);

    const result = runSimulation([b0, b1, b2, b3, b4, b5], indicators, noDividends(), BASE_PARAMS);

    // Should still get a trade (trigger happened at count=1 after restart)
    expect(result.trades).toHaveLength(1);
    const setupLogs = result.log.filter(e => e.event === 'SETUP');
    expect(setupLogs.length).toBeGreaterThanOrEqual(2); // original + restart
    expect(setupLogs.some(e => e.detail.includes('Restart'))).toBe(true);
  });

  it('skip entry when shares = 0 (ATR too large)', () => {
    // riskPerTrade=600, stopAtrMult=2, atr=1000 → stopDist=2000, shares=floor(600/2000)=0
    const params = { ...BASE_PARAMS, riskPerTrade: 600, stopAtrMult: 2 };
    const b0 = bar('2024-01-02', 100, 115, 99, 112);
    const b1 = bar('2024-01-03',  98, 109, 95,  98);
    const b2 = bar('2024-01-04',  97, 105, 95, 102);
    const b3 = bar('2024-01-05',  95, 100, 93,  94);

    const indicators = makeIndicators([
      ['2024-01-02', setupInd({ upperBand: 100, middleBand: 90, atr: 1000 })],
      ['2024-01-03', ind({ upperBand: 100, middleBand: 90, atr: 1000 })],
      ['2024-01-04', ind({ upperBand: 100, middleBand: 90, atr: 1000 })],
      ['2024-01-05', ind()],
    ]);

    const result = runSimulation([b0, b1, b2, b3], indicators, noDividends(), params);

    expect(result.trades).toHaveLength(0);
    expect(result.log.some(e => e.event === 'SKIP_SHARES')).toBe(true);
  });

  it('skip entry when risk/reward < 1', () => {
    // entry=97, midBand=96.5, stopDist=4 → (97-96.5)/4 = 0.125 < 1 → skip
    const b0 = bar('2024-01-02', 100, 115, 99, 112);
    const b1 = bar('2024-01-03',  98, 109, 95,  98);
    const b2 = bar('2024-01-04',  97, 105, 95, 102); // entry at open 97
    const b3 = bar('2024-01-05',  95, 100, 93,  94);

    const indicators = makeIndicators([
      // midBand=96.5 → (97-96.5)/(2*2)=0.125 < 1
      ['2024-01-02', setupInd({ upperBand: 100, middleBand: 96.5, atr: 2 })],
      ['2024-01-03', ind({ upperBand: 100, middleBand: 96.5, atr: 2 })],
      ['2024-01-04', ind({ upperBand: 100, middleBand: 96.5, atr: 2 })],
      ['2024-01-05', ind()],
    ]);

    const result = runSimulation([b0, b1, b2, b3], indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(0);
    expect(result.log.some(e => e.event === 'SKIP_RR')).toBe(true);
  });

  it('dividend charged while short', () => {
    const params = { ...BASE_PARAMS, borrowRateAnnual: 0, commission: 0, slippage: 0 };
    const b0 = bar('2024-01-02', 100, 115, 99, 112); // setup
    const b1 = bar('2024-01-03',  98, 109, 95,  98); // trigger
    const b2 = bar('2024-01-04',  97, 100, 95, 102); // entry=97, stop=101; high=100 < 101 ✓
    // b3: dividend ex-date, close <= mid → target pending
    const b3 = bar('2024-01-05',  95, 100, 85,  88); // close(88) <= mid(90)
    const b4 = bar('2024-01-06',  87,  92,  85,  90); // target fill at open=87
    const b5 = bar('2024-01-07',  90,  93,  88,  91); // extra bar so b4 is not last

    const divs = new Map<string, number>([['2024-01-05', 0.5]]); // $0.50/share on b3

    const indicators = makeIndicators([
      ['2024-01-02', setupInd({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-03', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-04', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-05', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-06', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-07', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
    ]);

    const result = runSimulation([b0, b1, b2, b3, b4, b5], indicators, divs, params);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    // shares = floor(600/(2*2)) = 150
    expect(trade.shares).toBe(150);
    expect(trade.dividendCharged).toBeCloseTo(150 * 0.5); // 75
    // grossPnl = (97 - 87) * 150 = 1500; netPnl = 1500 - 75 = 1425
    expect(trade.netPnl).toBeCloseTo(1500 - 75);
  });

  it('no look-ahead: equity curve has one entry per bar', () => {
    const b0 = bar('2024-01-02', 100, 115, 99, 112);
    const b1 = bar('2024-01-03',  98, 109, 95,  98);
    const b2 = bar('2024-01-04',  97, 105, 95, 102);
    const b3 = bar('2024-01-05',  95, 100, 85,  88);
    const b4 = bar('2024-01-06',  87,  92,  85,  90);
    const bars = [b0, b1, b2, b3, b4];

    const indicators = makeIndicators([
      ['2024-01-02', setupInd({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-03', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-04', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-05', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-06', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
    ]);

    const result = runSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    // Equity curve must have exactly one entry per bar (no future data)
    expect(result.equityCurve).toHaveLength(bars.length);
    // Each equity curve entry must match a bar date in order
    result.equityCurve.forEach((e, idx) => {
      expect(e.date).toBe(bars[idx].date);
    });
  });

  it('one position at a time: second setup ignored while in position', () => {
    // Setup at b0, trigger at b1, entry at b2, another setup at b3 (should be ignored)
    const b0 = bar('2024-01-02', 100, 115, 99, 112); // setup
    const b1 = bar('2024-01-03',  98, 109, 95,  98); // trigger
    const b2 = bar('2024-01-04',  97, 105, 95, 102); // entry
    const b3 = bar('2024-01-05', 100, 115, 99, 112); // would-be setup (we're in a position)
    const b4 = bar('2024-01-06',  87,  92,  85,  88); // close <= mid → target pending
    const b5 = bar('2024-01-07',  85,  90,  83,  87); // target fill

    const indicators = makeIndicators([
      ['2024-01-02', setupInd({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-03', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-04', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-05', setupInd({ upperBand: 100, middleBand: 90, atr: 2 })], // setup conditions met
      ['2024-01-06', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
      ['2024-01-07', ind({ upperBand: 100, middleBand: 90, atr: 2 })],
    ]);

    const result = runSimulation([b0, b1, b2, b3, b4, b5], indicators, noDividends(), BASE_PARAMS);

    // Should have exactly 1 trade (second setup ignored while in position)
    expect(result.trades).toHaveLength(1);
  });

});
