import { describe, it, expect } from 'vitest';
import { runEmaShortSimulation } from './EmaShortSimulatorEngine';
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

describe('EmaShortSimulatorEngine', () => {

  it('short entry → EMA cover signal exit', () => {
    // slope(-0.5) <= sellSlope(-0.1) → pendingEntry; entry=100, stop=104, shares=150
    // slope becomes 0.5 → pendingExit=ema_cover; next bar covers at open
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),  // signal: slope=-0.5
      bar('2024-01-02', 100, 102, 97, 99),   // short entry at open=100
      bar('2024-01-03', 99,  101, 96, 98),   // slope=0.5 → pendingExit=ema_cover
      bar('2024-01-04', 97,  99,  94, 96),   // EMA cover fill at open=97
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0.5, 2)],
      ['2024-01-04', ind(0, 2)],
    ]);

    const result = runEmaShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.exitReason).toBe('target');
    expect(trade.entryPrice).toBe(100);  // open - slippage(0)
    expect(trade.exitPrice).toBe(97);    // open + slippage(0)
    expect(trade.shares).toBe(150);      // floor(600 / (2*2))
    expect(trade.grossPnl).toBeCloseTo(450); // (100-97)*150
    expect(result.log.some(e => e.event === 'EMA_SHORT')).toBe(true);
    expect(result.log.some(e => e.event === 'ENTRY')).toBe(true);
    expect(result.log.some(e => e.event === 'EMA_COVER')).toBe(true);
    expect(result.equityCurve).toHaveLength(bars.length);
  });

  it('short entry → time stop', () => {
    // timeStopBars=5: same fall-through pattern as long — entry bar opens at barsHeld=1,
    // falls through, increments to 2. pendingExit triggers when barsHeld=5 at the check.
    const params = { ...BASE_PARAMS, timeStopBars: 5 };
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),  // signal
      bar('2024-01-02', 100, 102, 97, 99),   // entry: barsHeld=1→2
      bar('2024-01-03', 99,  101, 96, 98),   // barsHeld=2→3
      bar('2024-01-04', 99,  101, 96, 98),   // barsHeld=3→4
      bar('2024-01-05', 99,  101, 96, 98),   // barsHeld=4→5
      bar('2024-01-06', 99,  101, 96, 98),   // barsHeld=5 → pendingExit=time_stop
      bar('2024-01-07', 97,  99,  94, 96),   // time stop fill at open=97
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

    const result = runEmaShortSimulation(bars, indicators, noDividends(), params);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.exitReason).toBe('time_stop');
    expect(trade.entryPrice).toBe(100);
    expect(trade.exitPrice).toBe(97);  // cover at open + slippage(0)
    expect(result.log.some(e => e.event === 'TIME_STOP')).toBe(true);
  });

  it('short entry → gap stop (open gaps above stop)', () => {
    // entry=100, stop=104; next bar gaps open at 107 >= 104 → fill at 107 + slippage
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),  // signal
      bar('2024-01-02', 100, 102, 97, 99),   // short entry=100, stop=104
      bar('2024-01-03', 107, 110, 105, 108), // gap open above stop → fill at 107
      bar('2024-01-04', 108, 111, 106, 109),
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
      ['2024-01-04', ind()],
    ]);

    const result = runEmaShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.exitReason).toBe('stop');
    expect(trade.exitPrice).toBe(107); // gap fill at open (slippage=0)
    expect(result.log.some(e => e.event === 'STOP_GAP')).toBe(true);
  });

  it('short entry → intraday stop (high reaches stop, open did not gap)', () => {
    // entry=100, stop=104; next bar: open=102 < 104 but high=105 >= 104 → fill at 104
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),  // signal
      bar('2024-01-02', 100, 102, 97, 99),   // short entry=100, stop=104
      bar('2024-01-03', 102, 105, 100, 103), // high=105 >= 104 → intraday stop at 104
      bar('2024-01-04', 103, 106, 101, 104),
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
      ['2024-01-04', ind()],
    ]);

    const result = runEmaShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.exitReason).toBe('stop');
    expect(trade.exitPrice).toBe(104); // stopPrice + slippage(0)
    expect(result.log.some(e => e.event === 'STOP')).toBe(true);
  });

  it('short entry → end of test (covers at last bar close)', () => {
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),  // signal
      bar('2024-01-02', 100, 102, 97, 99),   // entry
      bar('2024-01-03', 98,  100, 95, 96),   // last bar: close=96
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
    ]);

    const result = runEmaShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.exitReason).toBe('end_of_test');
    expect(trade.exitPrice).toBe(96); // last bar close
    expect(trade.grossPnl).toBeCloseTo((100 - 96) * 150); // 600
    expect(result.log.some(e => e.event === 'END_OF_TEST')).toBe(true);
  });

  it('skip entry when shares=0 (ATR too large relative to riskPerTrade)', () => {
    // riskPerTrade=1, atr=2, stopAtrMult=2 → stopDist=4, shares=floor(1/4)=0 → skip
    const params = { ...BASE_PARAMS, riskPerTrade: 1 };
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),
      bar('2024-01-02', 100, 102, 97, 99),
      bar('2024-01-03', 99,  101, 96, 98),
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
    ]);

    const result = runEmaShortSimulation(bars, indicators, noDividends(), params);

    expect(result.trades).toHaveLength(0);
    expect(result.log.some(e => e.event === 'SKIP_SHARES')).toBe(true);
  });

  it('last bar skips pending short entry', () => {
    // signal on second-to-last bar → pendingEntry; last bar → skip (IDLE log)
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),
      bar('2024-01-02', 100, 102, 97, 99),
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0, 2)],
    ]);

    const result = runEmaShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(0);
    expect(result.log.some(e => e.event === 'IDLE')).toBe(true);
  });

  it('no entries when slope stays between thresholds', () => {
    // slope=0 never crosses sellSlope(-0.1) so no short signals
    const bars: AdjBar[] = [
      bar('2024-01-01', 100, 102, 98, 101),
      bar('2024-01-02', 101, 103, 99, 102),
      bar('2024-01-03', 102, 104, 100, 103),
    ];
    const indicators = indMap([
      ['2024-01-01', ind(0, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
    ]);

    const result = runEmaShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(0);
    expect(result.finalEquity).toBe(10_000);
  });

  it('no entries when ATR is null', () => {
    // slope qualifies but atr=null blocks short signal
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),
      bar('2024-01-02', 100, 102, 97, 99),
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, null)],
      ['2024-01-02', ind(0, null)],
    ]);

    const result = runEmaShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(0);
  });

  it('dividend while short increases cost (shorts pay dividends)', () => {
    // entry=100, shares=150; $0.50 dividend → pendingDividend = +75
    // end_of_test exits at bar.close=97; grossPnl=(100-97)*150=450; netPnl=450-75=375
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),  // signal
      bar('2024-01-02', 100, 102, 97, 99),   // entry
      bar('2024-01-03', 99,  101, 96, 98),   // dividend ex-date
      bar('2024-01-04', 98,  100, 95, 97),   // last bar
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
      ['2024-01-04', ind(0, 2)],
    ]);
    const divs = new Map<string, number>([['2024-01-03', 0.5]]);

    const result = runEmaShortSimulation(bars, indicators, divs, BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.shares).toBe(150);
    expect(trade.dividendCharged).toBeCloseTo(75);  // shorts pay
    expect(trade.grossPnl).toBeCloseTo(450);         // (100-97)*150
    expect(trade.netPnl).toBeCloseTo(375);           // 450 - 75
  });

  it('P&L and equity curve are consistent', () => {
    // winning short: entry=100, exit=90, shares=150 → profit=1500
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),  // signal
      bar('2024-01-02', 100, 102, 97, 99),   // entry=100, shares=150
      bar('2024-01-03', 90,  92,  87, 90),   // last bar: close=90
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
    ]);

    const result = runEmaShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.startingEquity).toBe(10_000);
    expect(result.finalEquity).toBeCloseTo(10_000 + (100 - 90) * 150);
    expect(result.equityCurve).toHaveLength(bars.length);
    expect(result.equityCurve[result.equityCurve.length - 1].equity).toBeCloseTo(result.finalEquity);
  });

  it('slippage: short entry at open - slippage, cover at open + slippage', () => {
    // entry: open=100, slip=0.1 → entryPrice=99.9; stop=99.9+4=103.9
    // cover: open=96, slip=0.1 → exitPrice=96.1
    const params = { ...BASE_PARAMS, slippage: 0.1 };
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),
      bar('2024-01-02', 100, 102, 97, 99),   // entry: open=100 - 0.1 → 99.9
      bar('2024-01-03', 99,  101, 96, 98),   // slope=0.5 → pendingExit
      bar('2024-01-04', 96,  98,  93, 95),   // cover: open=96 + 0.1 → 96.1
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0.5, 2)],
      ['2024-01-04', ind(0, 2)],
    ]);

    const result = runEmaShortSimulation(bars, indicators, noDividends(), params);

    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].entryPrice).toBeCloseTo(99.9);
    expect(result.trades[0].exitPrice).toBeCloseTo(96.1);
  });

  it('commission is charged twice per round-trip (entry + cover)', () => {
    const params = { ...BASE_PARAMS, commission: 5 };
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),
      bar('2024-01-02', 100, 102, 97, 99),   // entry
      bar('2024-01-03', 99,  101, 96, 97),   // last bar
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
    ]);

    const result = runEmaShortSimulation(bars, indicators, noDividends(), params);

    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].commissions).toBe(10); // 5 * 2 round-trip
  });

  it('two short trades in sequence after a stop closes the first', () => {
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),  // signal 1
      bar('2024-01-02', 100, 102, 97, 99),   // short entry=100, stop=104
      bar('2024-01-03', 107, 110, 105, 108), // gap stop: open=107 >= 104 → trade 1 closes
      bar('2024-01-04', 106, 108, 103, 105), // signal 2: slope=-0.5
      bar('2024-01-05', 105, 107, 102, 104), // short entry 2
      bar('2024-01-06', 100, 102, 97, 101),  // last bar
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0, 2)],
      ['2024-01-04', ind(-0.5, 2)],
      ['2024-01-05', ind(0, 2)],
      ['2024-01-06', ind(0, 2)],
    ]);

    const result = runEmaShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(2);
    expect(result.trades[0].exitReason).toBe('stop');
    expect(result.trades[1].exitReason).toBe('end_of_test');
  });

  it('bars without indicators pass through without errors', () => {
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),  // signal
      bar('2024-01-02', 100, 102, 97, 99),   // entry; no indicator entry
      bar('2024-01-03', 98,  100, 95, 97),   // last bar
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      // bar 2 has no entry in map
      ['2024-01-03', ind(0, 2)],
    ]);

    const result = runEmaShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].exitReason).toBe('end_of_test');
    expect(result.equityCurve).toHaveLength(bars.length);
  });

  it('stop-loss takes priority over pending EMA cover exit', () => {
    // slope signals buy cover on bar 3 (pendingExit=ema_cover)
    // but bar 4 opens above stop → gap stop wins (priority 1 > priority 2)
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),  // signal
      bar('2024-01-02', 100, 102, 97, 99),   // entry=100, stop=104
      bar('2024-01-03', 99,  101, 96, 98),   // slope=0.5 → pendingExit=ema_cover
      bar('2024-01-04', 108, 111, 106, 109), // gap open=108 >= 104 → stop wins
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0, 2)],
      ['2024-01-03', ind(0.5, 2)],
      ['2024-01-04', ind(0, 2)],
    ]);

    const result = runEmaShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].exitReason).toBe('stop');
    expect(result.trades[0].exitPrice).toBe(108); // gap stop, not ema_cover open
    expect(result.log.some(e => e.event === 'STOP_GAP')).toBe(true);
  });

  it('result fields are populated correctly', () => {
    const bars: AdjBar[] = [
      bar('2024-01-01', 101, 103, 99, 100),
      bar('2024-01-02', 100, 102, 97, 97),
    ];
    const indicators = indMap([
      ['2024-01-01', ind(-0.5, 2)],
      ['2024-01-02', ind(0, 2)],
    ]);

    const result = runEmaShortSimulation(bars, indicators, noDividends(), BASE_PARAMS);

    expect(result.bars).toBe(bars);
    expect(result.indicators).toBe(indicators);
    expect(result.startingEquity).toBe(10_000);
    expect(result.recommendation).toBeNull();
    expect(result.equityCurve).toHaveLength(bars.length);
  });

});
