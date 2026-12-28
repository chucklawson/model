import { describe, it, expect } from 'vitest';
import { runEmaLongSimulation } from './EmaLongSimulatorEngine';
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
};

// ── Tests ─────────────────────────────────────────────────────────────────

describe('EmaLongSimulatorEngine', () => {

  it('long entry → EMA sell signal exit', () => {
    // slope(0.5) >= buySlope(0.1) → pendingEntry; entry=100, stop=96, shares=150
    // slope becomes -0.5 → pendingExit=ema_sell; next bar exits at open
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),   // signal: slope=0.5
      bar('2024-01-02', 100, 103, 98, 101),  // entry
      bar('2024-01-03', 101, 104, 99, 102),  // slope=-0.5 → pendingExit=ema_sell
      bar('2024-01-04', 102, 105, 100, 103), // EMA sell fill at open=102
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(-0.5, 2)],
      ['2024-01-04', ind(0, 2)],
    ]);

    const result = runEmaLongSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.exitReason).toBe('target');
    expect(trade.entryPrice).toBe(100);
    expect(trade.exitPrice).toBe(102);
    expect(trade.shares).toBe(150); // floor(600 / (2*2))
    expect(trade.grossPnl).toBeCloseTo(300); // (102-100)*150
    expect(result.log.some(e => e.event === 'EMA_BUY')).toBe(true);
    expect(result.log.some(e => e.event === 'ENTRY')).toBe(true);
    expect(result.log.some(e => e.event === 'EMA_SELL')).toBe(true);
    expect(result.equityCurve).toHaveLength(bars.length);
  });

  it('long entry → time stop', () => {
    // timeStopBars=5: entry bar opens barsHeld=1 (falls through), so pendingExit
    // triggers at bar where barsHeld=5 at the check, then fills at next open.
    // Entry(barsHeld=1→2), holds 2→3, 3→4, 4→5, 5-check→pendingExit, fill.
    const params = { ...BASE_PARAMS, timeStopBars: 5 };
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),   // signal
      bar('2024-01-02', 100, 103, 98, 101),  // entry: barsHeld=1→2
      bar('2024-01-03', 101, 104, 99, 102),  // barsHeld=2→3
      bar('2024-01-04', 101, 104, 99, 102),  // barsHeld=3→4
      bar('2024-01-05', 101, 104, 99, 102),  // barsHeld=4→5
      bar('2024-01-06', 101, 104, 99, 102),  // barsHeld=5 → pendingExit=time_stop
      bar('2024-01-07', 103, 106, 101, 104), // time stop fill at open=103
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

    const result = runEmaLongSimulation(bars, indicators, noDividends(), params);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.exitReason).toBe('time_stop');
    expect(trade.entryPrice).toBe(100);
    expect(trade.exitPrice).toBe(103);
    expect(result.log.some(e => e.event === 'TIME_STOP')).toBe(true);
  });

  it('long entry → gap stop', () => {
    // entry=100, stop=96; next bar gaps open at 93 <= stop → fill at 93
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),   // signal
      bar('2024-01-02', 100, 103, 98, 101),  // entry
      bar('2024-01-03', 93, 96, 91, 94),     // gap open below stop
      bar('2024-01-04', 94, 97, 92, 95),
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
      ['2024-01-04', ind()],
    ]);

    const result = runEmaLongSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.exitReason).toBe('stop');
    expect(trade.exitPrice).toBe(93); // gap fill at open (slippage=0)
    expect(result.log.some(e => e.event === 'STOP_GAP')).toBe(true);
  });

  it('long entry → intraday stop', () => {
    // entry=100, stop=96; next bar: open=98>96 but low=94<=96 → fill at stop=96
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),
      bar('2024-01-02', 100, 103, 98, 101),  // entry
      bar('2024-01-03', 98, 100, 94, 97),    // intraday low hits stop
      bar('2024-01-04', 97, 100, 95, 98),
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
      ['2024-01-04', ind()],
    ]);

    const result = runEmaLongSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].exitReason).toBe('stop');
    expect(result.trades[0].exitPrice).toBe(96); // stop price (slippage=0)
    expect(result.log.some(e => e.event === 'STOP')).toBe(true);
  });

  it('long entry → end of test', () => {
    // position still open at last bar → close at close price
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),
      bar('2024-01-02', 100, 103, 98, 101),  // entry
      bar('2024-01-03', 101, 104, 99, 105),  // last bar
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
    ]);

    const result = runEmaLongSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].exitReason).toBe('end_of_test');
    expect(result.trades[0].exitPrice).toBe(105);
    expect(result.log.some(e => e.event === 'END_OF_TEST')).toBe(true);
  });

  it('skip entry when shares=0 (ATR too large relative to riskPerTrade)', () => {
    // riskPerTrade=1, atr=2 → stopDist=4, shares=floor(1/4)=0 → SKIP_SHARES, idle
    const params = { ...BASE_PARAMS, riskPerTrade: 1 };
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),
      bar('2024-01-02', 100, 103, 98, 101),  // pendingEntry → shares=0 → skip
      bar('2024-01-03', 101, 104, 99, 102),
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind()],
    ]);

    const result = runEmaLongSimulation(bars, indicators, noDividends(), params);

    expect(result.trades).toHaveLength(0);
    expect(result.log.some(e => e.event === 'SKIP_SHARES')).toBe(true);
  });

  it('last bar skips pending long entry', () => {
    // signal on second-to-last bar; last bar is the entry bar → entry skipped
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),   // signal
      bar('2024-01-02', 100, 103, 98, 101),  // last bar → skip pending entry
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(0, 2)],
    ]);

    const result = runEmaLongSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(0);
    expect(result.log.some(e => e.event === 'IDLE')).toBe(true);
  });

  it('no entries when slope stays between thresholds', () => {
    const bars: AdjBar[] = [
      bar('2024-01-01', 100, 103, 97, 101),
      bar('2024-01-02', 101, 104, 98, 102),
      bar('2024-01-03', 102, 105, 99, 103),
    ];
    // slope=0.05: not >= buySlope(0.1), so never signals
    const indicators = indMap([
      ['2024-01-01', ind(0.05, 2)],
      ['2024-01-02', ind(0.05, 2)],
      ['2024-01-03', ind(0.05, 2)],
    ]);

    const result = runEmaLongSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(0);
    expect(result.equityCurve).toHaveLength(bars.length);
  });

  it('no entries when ATR is null', () => {
    // slope would trigger buy, but atr=null blocks pendingEntry
    const bars: AdjBar[] = [
      bar('2024-01-01', 100, 103, 97, 101),
      bar('2024-01-02', 101, 104, 98, 102),
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, null)],
      ['2024-01-02', ind(0.5, null)],
    ]);

    const result = runEmaLongSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(0);
  });

  it('dividend while long increases net P&L (longs receive dividends)', () => {
    // entry=100, shares=150; $0.50 dividend → pendingDividend = -75
    // end_of_test exits at bar.close=104; grossPnl=(104-100)*150=600; netPnl=600-(-75)=675
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),
      bar('2024-01-02', 100, 103, 98, 101),   // entry
      bar('2024-01-03', 101, 104, 99, 102),   // dividend ex-date
      bar('2024-01-04', 103, 106, 101, 104),  // last bar
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
      ['2024-01-04', ind(0, 2)],
    ]);
    const divs = new Map<string, number>([['2024-01-03', 0.5]]);

    const result = runEmaLongSimulation(bars, indicators, divs, BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.shares).toBe(150);
    expect(trade.dividendCharged).toBeCloseTo(-75); // longs receive dividends
    expect(trade.grossPnl).toBeCloseTo(600); // (104-100)*150
    expect(trade.netPnl).toBeCloseTo(675);   // 600 - (-75)
  });

  it('P&L and equity curve are consistent', () => {
    // winning long: entry=100, exit=110, shares=150 → profit=1500
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),
      bar('2024-01-02', 100, 103, 98, 101),   // entry=100, shares=150
      bar('2024-01-03', 110, 115, 108, 112),  // last bar: close=112
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
    ]);

    const result = runEmaLongSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.startingEquity).toBe(10_000);
    expect(result.finalEquity).toBeCloseTo(10_000 + (112 - 100) * 150);
    expect(result.equityCurve).toHaveLength(bars.length);
    expect(result.equityCurve[result.equityCurve.length - 1].equity).toBeCloseTo(result.finalEquity);
  });

  it('slippage reduces entry price (buy at open + slippage) and exit price', () => {
    const params = { ...BASE_PARAMS, slippage: 0.1 };
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),
      bar('2024-01-02', 100, 103, 98, 101),  // entry: open=100 + slip=0.1 → 100.1; stop=100.1-4=96.1
      bar('2024-01-03', 101, 104, 99, 102),  // slope=-0.5 → pendingExit
      bar('2024-01-04', 102, 105, 100, 103), // exit: open=102 - slip=0.1 → 101.9
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(-0.5, 2)],
      ['2024-01-04', ind(0, 2)],
    ]);

    const result = runEmaLongSimulation(bars, indicators, noDividends(), params);

    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].entryPrice).toBeCloseTo(100.1);
    expect(result.trades[0].exitPrice).toBeCloseTo(101.9);
  });

  it('commission is charged twice per round-trip (entry + exit)', () => {
    const params = { ...BASE_PARAMS, commission: 5 };
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),
      bar('2024-01-02', 100, 103, 98, 101),  // entry
      bar('2024-01-03', 101, 104, 99, 102),  // last bar
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
    ]);

    const result = runEmaLongSimulation(bars, indicators, noDividends(), params);

    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].commissions).toBe(10); // 5 * 2 round-trip
  });

  it('initial position opens immediately with given shares and price', () => {
    // initialShares=50, initialPrice=100, atr=2 → stop=96; last bar closes at 110
    const params = { ...BASE_PARAMS, initialShares: 50, initialPrice: 100 };
    const bars: AdjBar[] = [
      bar('2024-01-01', 100, 103, 97, 101),  // position opens here
      bar('2024-01-02', 101, 104, 98, 110),  // last bar
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0, 2)],
      ['2024-01-02', ind(0, 2)],
    ]);

    const result = runEmaLongSimulation(bars, indicators, noDividends(), params);

    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].shares).toBe(50);
    expect(result.trades[0].entryPrice).toBe(100);
    expect(result.trades[0].exitReason).toBe('end_of_test');
    expect(result.trades[0].exitPrice).toBe(110);
    expect(result.log.some(e => e.event === 'ENTRY')).toBe(true);
  });

  it('initial position is skipped when ATR is null', () => {
    const params = { ...BASE_PARAMS, initialShares: 50, initialPrice: 100 };
    const bars: AdjBar[] = [
      bar('2024-01-01', 100, 103, 97, 101),
      bar('2024-01-02', 101, 104, 98, 102),
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0, null)],  // atr=null blocks initial position
      ['2024-01-02', ind(0, 2)],
    ]);

    const result = runEmaLongSimulation(bars, indicators, noDividends(), params);

    expect(result.trades).toHaveLength(0);
  });

  it('two trades in sequence after a stop closes the first', () => {
    // Trade 1: entry=100, stop at 96 hit → Trade 2: new signal, entry=97
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),   // signal 1
      bar('2024-01-02', 100, 103, 98, 101),  // entry 1 at 100, stop=96
      bar('2024-01-03', 93, 96, 91, 94),     // stop gap: open=93 <= 96 → trade 1 closes
      bar('2024-01-04', 97, 100, 95, 98),    // signal 2: slope=0.5
      bar('2024-01-05', 97, 100, 95, 98),    // entry 2 at 97
      bar('2024-01-06', 100, 103, 98, 101),  // last bar
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
      ['2024-01-04', ind(0.5, 2)],
      ['2024-01-05', ind(0, 2)],
      ['2024-01-06', ind(0, 2)],
    ]);

    const result = runEmaLongSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(2);
    expect(result.trades[0].exitReason).toBe('stop');
    expect(result.trades[1].exitReason).toBe('end_of_test');
  });

  it('bars without indicators pass through without errors', () => {
    // entry bar has no indicator entry — position should still open and close
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),   // signal
      bar('2024-01-02', 100, 103, 98, 101),  // entry; no indicator on this bar
      bar('2024-01-03', 101, 104, 99, 102),  // last bar
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      // bar 2 has no entry in map
      ['2024-01-03', ind(0, 2)],
    ]);

    const result = runEmaLongSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].exitReason).toBe('end_of_test');
    expect(result.equityCurve).toHaveLength(bars.length);
  });

  it('stop-loss takes priority over pending EMA sell exit', () => {
    // slope signals sell on bar 3, sets pendingExit=ema_sell
    // but bar 4 opens below stop → stop wins (priority 1 > priority 2)
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),   // signal
      bar('2024-01-02', 100, 103, 98, 101),  // entry=100, stop=96
      bar('2024-01-03', 101, 104, 99, 102),  // slope=-0.5 → pendingExit=ema_sell
      bar('2024-01-04', 93, 96, 91, 94),     // gap stop (open=93 <= 96) wins over ema_sell
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(-0.5, 2)],
      ['2024-01-04', ind(0, 2)],
    ]);

    const result = runEmaLongSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].exitReason).toBe('stop');
    expect(result.trades[0].exitPrice).toBe(93); // gap stop, not ema_sell open
    expect(result.log.some(e => e.event === 'STOP_GAP')).toBe(true);
  });

  it('result fields are populated correctly', () => {
    const bars: AdjBar[] = [
      bar('2024-01-01', 99, 101, 97, 100),
      bar('2024-01-02', 100, 103, 98, 102),
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0.5, 2)],
      ['2024-01-02', ind(0, 2)],
    ]);

    const result = runEmaLongSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.bars).toBe(bars);
    expect(result.indicators).toBe(indicators);
    expect(result.startingEquity).toBe(10_000);
    expect(result.recommendation).toBeNull();
    expect(result.equityCurve).toHaveLength(bars.length);
  });

});
