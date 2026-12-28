import { describe, it, expect } from 'vitest';
import { runEmaLongShortSimulation } from './EmaLongShortSimulatorEngine';
import type { AdjBar, BarIndicators } from './SimulatorTypes';
import type { EmaSimulatorParams } from './EmaSimulatorTypes';

// ── Helpers ───────────────────────────────────────────────────────────────

function bar(date: string, open: number, high: number, low: number, close: number): AdjBar {
  return { date, open, high, low, close, volume: 1000 };
}

function ind(emaSlope: number | null = null, atr: number | null = 2): BarIndicators {
  return {
    upperBand: 110, middleBand: 100, lowerBand: 90,
    rsi: null, stochK: null, adx: null, plusDI: null, minusDI: null,
    ma: null, maSlope: null,
    atr,
    emaSlope,
  };
}

function noDividends(): Map<string, number> { return new Map(); }

function indMap(entries: [string, BarIndicators][]): Map<string, BarIndicators> {
  return new Map(entries);
}

const BASE_PARAMS: EmaSimulatorParams = {
  ticker: 'TEST',
  startDate: '2024-01-01',
  endDate: '2024-12-31',
  riskPerTrade: 600,
  slippage: 0,
  commission: 0,
  emaPeriod: 10,
  buySlope: 0.1,
  sellSlope: -0.1,
  atrPeriod: 14,
  stopAtrMult: 2,
  timeStopBars: 10,
  initialShares: 0,
  initialPrice: 0,
  holdingsMode: false,
  shortPct: 100,
};

// ── Tests ─────────────────────────────────────────────────────────────────

describe('EmaLongShortSimulatorEngine', () => {

  it('long entry → time stop', () => {
    // slope(0.5) >= buySlope(0.1) → pendingEntry_long, entry=100, stop=96, shares=150
    // timeStopBars=5: barsHeld reaches 5 → pendingExit='time_stop' → close next open
    const params = { ...BASE_PARAMS, timeStopBars: 5 };
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),   // idle: signal
      bar('2024-01-02', 100, 103, 98, 101),   // entry bar
      bar('2024-01-03', 101, 104, 99, 102),   // held
      bar('2024-01-04', 101, 104, 99, 102),   // held
      bar('2024-01-05', 101, 104, 99, 102),   // held
      bar('2024-01-06', 101, 104, 99, 102),   // barsHeld=5 → pendingExit=time_stop
      bar('2024-01-07', 102, 105, 100, 103),  // time stop fill at open
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
      ['2024-01-04', ind(0, 2)],
      ['2024-01-05', ind(0, 2)],
      ['2024-01-06', ind(0, 2)],
      ['2024-01-07', ind(0, 2)],
    ]);

    const result = runEmaLongShortSimulation(bars, indicators, noDividends(), params);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.exitReason).toBe('time_stop');
    expect(trade.entryPrice).toBe(100);
    expect(trade.exitPrice).toBe(102);
    expect(trade.shares).toBe(150); // floor(600 / (2*2))
    expect(result.log.some(e => e.event === 'EMA_BUY')).toBe(true);
    expect(result.log.some(e => e.event === 'ENTRY')).toBe(true);
    expect(result.log.some(e => e.event === 'TIME_STOP')).toBe(true);
    expect(result.equityCurve).toHaveLength(bars.length);
  });

  it('long entry → gap stop', () => {
    // entry=100, stop=96; next bar gaps open at 94 ≤ stop → fill at 94
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),   // signal
      bar('2024-01-02', 100, 103, 98, 101),   // entry
      bar('2024-01-03', 94, 96, 92, 95),      // gap open below stop
      bar('2024-01-04', 95, 98, 93, 96),
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
      ['2024-01-04', ind()],
    ]);

    const result = runEmaLongShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.exitReason).toBe('stop');
    expect(trade.exitPrice).toBe(94);
    expect(result.log.some(e => e.event === 'STOP_GAP')).toBe(true);
  });

  it('long entry → intraday stop', () => {
    // entry=100, stop=96; next bar: open=98>96 but low=94≤96 → fill at stop=96
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),
      bar('2024-01-02', 100, 103, 98, 101),
      bar('2024-01-03', 98, 100, 94, 97),     // intraday stop hit
      bar('2024-01-04', 97, 100, 95, 98),
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
      ['2024-01-04', ind()],
    ]);

    const result = runEmaLongShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].exitReason).toBe('stop');
    expect(result.trades[0].exitPrice).toBe(96); // stop price
    expect(result.log.some(e => e.event === 'STOP')).toBe(true);
  });

  it('long entry → end of test', () => {
    // position still open at last bar → close at close
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),
      bar('2024-01-02', 100, 103, 98, 101),   // entry
      bar('2024-01-03', 101, 104, 99, 103),   // last bar
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
    ]);

    const result = runEmaLongShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].exitReason).toBe('end_of_test');
    expect(result.trades[0].exitPrice).toBe(103);
    expect(result.log.some(e => e.event === 'END_OF_TEST')).toBe(true);
  });

  it('long entry → flip to short → end of test', () => {
    // slope flips negative on entry bar itself → pendingExit=flip_to_short
    // next bar: close long, open short → last bar closes short at close
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),    // signal long
      bar('2024-01-02', 100, 103, 98, 101),   // entry + flip signal detected (slope=-0.5)
      bar('2024-01-03', 102, 105, 100, 103),  // flip: close long, open short
      bar('2024-01-04', 101, 104, 99, 98),    // last bar: close short at close=98
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(-0.5, 2)],  // flip signal: slope <= sellSlope(-0.1), flipAtr=2
      ['2024-01-03', ind(0, 2)],
      ['2024-01-04', ind(0, 2)],
    ]);

    const result = runEmaLongShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(2);
    expect(result.trades[0].exitReason).toBe('target'); // long closed on flip
    expect(result.trades[0].exitPrice).toBe(102);       // bar 3 open
    expect(result.trades[1].exitReason).toBe('end_of_test');
    expect(result.trades[1].exitPrice).toBe(98);        // close of last bar
    expect(result.log.some(e => e.event === 'EMA_FLIP_SHORT')).toBe(true);
  });

  it('long flip to short → shares=0 (null flipAtr) → goes idle', () => {
    // ind.atr=null at flip bar → pos.flipAtr=null → shares=0 → SKIP_SHARES, idle
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),
      bar('2024-01-02', 100, 103, 98, 101),   // entry (uses atr=2 from bar 0)
      bar('2024-01-03', 102, 105, 100, 103),  // flip: atr=null → shares=0 → idle
      bar('2024-01-04', 101, 104, 99, 102),
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(-0.5, null)],  // flip signal but atr=null → flipAtr=null
      ['2024-01-03', ind(0, 2)],
      ['2024-01-04', ind()],
    ]);

    const result = runEmaLongShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1); // long closed at flip bar open
    expect(result.trades[0].exitReason).toBe('target');
    expect(result.log.some(e => e.event === 'SKIP_SHARES')).toBe(true);
  });

  it('short entry (from idle) → time stop', () => {
    // slope(-0.5) <= sellSlope(-0.1) → pendingEntry_short, entry=100, stop=104, shares=150
    const params = { ...BASE_PARAMS, timeStopBars: 5 };
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),
      bar('2024-01-02', 100, 103, 97, 99),    // entry
      bar('2024-01-03', 99, 102, 96, 98),
      bar('2024-01-04', 99, 102, 96, 98),
      bar('2024-01-05', 99, 102, 96, 98),
      bar('2024-01-06', 99, 102, 96, 98),     // barsHeld=5 → pendingExit=time_stop
      bar('2024-01-07', 98, 101, 95, 97),     // time stop fill at open=98
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
      ['2024-01-04', ind(0, 2)],
      ['2024-01-05', ind(0, 2)],
      ['2024-01-06', ind(0, 2)],
      ['2024-01-07', ind(0, 2)],
    ]);

    const result = runEmaLongShortSimulation(bars, indicators, noDividends(), params);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.exitReason).toBe('time_stop');
    expect(trade.entryPrice).toBe(100);
    expect(trade.exitPrice).toBe(98); // bar 7 open
    expect(trade.shares).toBe(150);
    expect(result.log.some(e => e.event === 'EMA_SHORT')).toBe(true);
    expect(result.log.some(e => e.event === 'TIME_STOP')).toBe(true);
  });

  it('short entry → gap stop', () => {
    // entry=100, stop=104; next bar gaps open at 107 ≥ stop → fill at 107
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),
      bar('2024-01-02', 100, 103, 97, 99),    // entry
      bar('2024-01-03', 107, 109, 105, 108),  // gap open above stop
      bar('2024-01-04', 108, 111, 106, 109),
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
      ['2024-01-04', ind()],
    ]);

    const result = runEmaLongShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].exitReason).toBe('stop');
    expect(result.trades[0].exitPrice).toBe(107);
    expect(result.log.some(e => e.event === 'STOP_GAP')).toBe(true);
  });

  it('short entry → intraday stop', () => {
    // entry=100, stop=104; next bar: open=102<104 but high=105≥104 → fill at 104
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),
      bar('2024-01-02', 100, 103, 97, 99),
      bar('2024-01-03', 102, 105, 100, 103),  // intraday high hits stop
      bar('2024-01-04', 103, 106, 101, 104),
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
      ['2024-01-04', ind()],
    ]);

    const result = runEmaLongShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].exitReason).toBe('stop');
    expect(result.trades[0].exitPrice).toBe(104); // stop price
    expect(result.log.some(e => e.event === 'STOP')).toBe(true);
  });

  it('short entry → end of test', () => {
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),
      bar('2024-01-02', 100, 103, 97, 99),   // entry
      bar('2024-01-03', 99, 102, 96, 97),    // last bar
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
    ]);

    const result = runEmaLongShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].exitReason).toBe('end_of_test');
    expect(result.trades[0].exitPrice).toBe(97);
    expect(result.log.some(e => e.event === 'END_OF_TEST')).toBe(true);
  });

  it('short entry → flip to long → end of test', () => {
    // slope flips positive on entry bar → pendingExit=flip_to_long
    // next bar: close short, open long → last bar closes long at close
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),
      bar('2024-01-02', 100, 103, 97, 99),    // entry + flip signal (slope=0.5)
      bar('2024-01-03', 98, 101, 96, 100),    // flip: close short, open long
      bar('2024-01-04', 101, 104, 99, 105),   // last bar: close long at close=105
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0.5, 2)],  // flip signal: slope >= buySlope(0.1), flipAtr=2
      ['2024-01-03', ind(0, 2)],
      ['2024-01-04', ind(0, 2)],
    ]);

    const result = runEmaLongShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(2);
    expect(result.trades[0].exitReason).toBe('target'); // short closed on flip
    expect(result.trades[0].exitPrice).toBe(98);        // bar 3 open + slippage(0)
    expect(result.trades[1].exitReason).toBe('end_of_test');
    expect(result.trades[1].exitPrice).toBe(105);
    expect(result.log.some(e => e.event === 'EMA_FLIP_LONG')).toBe(true);
  });

  it('short flip to long → shares=0 (null flipAtr) → goes idle', () => {
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),
      bar('2024-01-02', 100, 103, 97, 99),    // entry (uses atr=2)
      bar('2024-01-03', 98, 101, 96, 100),    // flip: atr=null → flipAtr=null → shares=0 → idle
      bar('2024-01-04', 99, 102, 97, 101),
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0.5, null)],  // flip signal but atr=null
      ['2024-01-03', ind(0, 2)],
      ['2024-01-04', ind()],
    ]);

    const result = runEmaLongShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1); // short closed at flip bar open
    expect(result.trades[0].exitReason).toBe('target');
    expect(result.log.some(e => e.event === 'SKIP_SHARES')).toBe(true);
  });

  it('skip entry when shares=0 on long (ATR too large)', () => {
    const params = { ...BASE_PARAMS, riskPerTrade: 1 }; // floor(1/4)=0
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),
      bar('2024-01-02', 100, 103, 98, 101),  // pendingEntry_long: shares=0 → SKIP_SHARES
      bar('2024-01-03', 101, 104, 99, 102),
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind()],
    ]);

    const result = runEmaLongShortSimulation(bars, indicators, noDividends(), params);

    expect(result.trades).toHaveLength(0);
    expect(result.log.some(e => e.event === 'SKIP_SHARES')).toBe(true);
  });

  it('skip entry when shares=0 on short (ATR too large)', () => {
    const params = { ...BASE_PARAMS, riskPerTrade: 1 };
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),
      bar('2024-01-02', 100, 103, 97, 99),   // pendingEntry_short: shares=0 → SKIP_SHARES
      bar('2024-01-03', 99, 102, 96, 98),
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind()],
    ]);

    const result = runEmaLongShortSimulation(bars, indicators, noDividends(), params);

    expect(result.trades).toHaveLength(0);
    expect(result.log.some(e => e.event === 'SKIP_SHARES')).toBe(true);
  });

  it('last bar skips pending long entry', () => {
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),   // signal → pendingEntry_long
      bar('2024-01-02', 100, 103, 98, 101),  // last bar → isLastBar=true → IDLE, skip entry
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(0, 2)],
    ]);

    const result = runEmaLongShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(0);
    expect(result.log.some(e => e.event === 'IDLE')).toBe(true);
  });

  it('last bar skips pending short entry', () => {
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),
      bar('2024-01-02', 100, 103, 97, 99),   // last bar → skip short entry
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0, 2)],
    ]);

    const result = runEmaLongShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(0);
    expect(result.log.some(e => e.event === 'IDLE')).toBe(true);
  });

  it('no entries when slope is between thresholds (idle stays idle)', () => {
    const bars: AdjBar[] = [
      bar('2024-01-01', 100, 103, 97, 101),
      bar('2024-01-02', 101, 104, 98, 102),
      bar('2024-01-03', 102, 105, 99, 103),
    ];
    // slope=0.05: not >= buySlope(0.1) and not <= sellSlope(-0.1)
    const indicators = indMap([
      ['2024-01-01', ind(0.05, 2)],
      ['2024-01-02', ind(0.05, 2)],
      ['2024-01-03', ind(0.05, 2)],
    ]);

    const result = runEmaLongShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(0);
    expect(result.equityCurve).toHaveLength(bars.length);
  });

  it('bars without indicators pass through without errors', () => {
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),   // signal
      bar('2024-01-02', 100, 103, 98, 101),  // entry → openLong; NO indicator
      bar('2024-01-03', 101, 104, 99, 102),  // last bar; has indicator
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      // bar 2 has no indicator entry
      ['2024-01-03', ind(0, 2)],
    ]);

    const result = runEmaLongShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    // position opens, no exit signal without indicator, closes at last bar
    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].exitReason).toBe('end_of_test');
    expect(result.equityCurve).toHaveLength(bars.length);
  });

  it('no entries when atr is null in idle', () => {
    const bars: AdjBar[] = [
      bar('2024-01-01', 100, 103, 97, 101),
      bar('2024-01-02', 101, 104, 98, 102),
    ];
    // slope would signal, but atr=null blocks entry
    const indicators = indMap([
      ['2024-01-01', ind(0.5, null)],
      ['2024-01-02', ind(-0.5, null)],
    ]);

    const result = runEmaLongShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(0);
  });

  it('dividend while long increases net P&L', () => {
    // entry=100, shares=150; $0.50 dividend on hold bar → pendingDividend=-75
    // netPnl = grossPnl - (-75) = grossPnl + 75
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),
      bar('2024-01-02', 100, 103, 98, 101),   // entry
      bar('2024-01-03', 101, 104, 99, 102),   // div ex-date
      bar('2024-01-04', 102, 105, 100, 103),  // last bar
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
      ['2024-01-04', ind(0, 2)],
    ]);
    const divs = new Map<string, number>([['2024-01-03', 0.5]]);

    const result = runEmaLongShortSimulation(bars, indicators, divs, BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.shares).toBe(150);
    expect(trade.dividendCharged).toBeCloseTo(-75); // longs receive dividends
    // grossPnl = (103-100)*150=450; netPnl = 450-(-75) = 525
    expect(trade.netPnl).toBeCloseTo(525);
  });

  it('dividend while short increases cost', () => {
    // entry=100 short, shares=150; $0.50 dividend on hold bar → pendingDividend=+75
    // netPnl = grossPnl - 75 (shorts owe dividends to lender)
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),
      bar('2024-01-02', 100, 103, 97, 99),    // entry short
      bar('2024-01-03', 99, 102, 96, 98),     // div ex-date
      bar('2024-01-04', 98, 101, 95, 97),     // last bar
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
      ['2024-01-04', ind(0, 2)],
    ]);
    const divs = new Map<string, number>([['2024-01-03', 0.5]]);

    const result = runEmaLongShortSimulation(bars, indicators, divs, BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.dividendCharged).toBeCloseTo(75); // shorts owe dividends
    // grossPnl = (100-97)*150=450; netPnl = 450-75 = 375
    expect(trade.netPnl).toBeCloseTo(375);
  });

  it('P&L and equity curve are consistent', () => {
    // win on long → finalEquity > 10000
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),
      bar('2024-01-02', 100, 103, 98, 101),   // entry=100, shares=150
      bar('2024-01-03', 110, 115, 108, 112),  // last bar: close at 112, profit=(112-100)*150=1800
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
    ]);

    const result = runEmaLongShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.finalEquity).toBeGreaterThan(10_000);
    expect(result.startingEquity).toBe(10_000);
    expect(result.finalEquity).toBeCloseTo(10_000 + 1_800);
  });

});
