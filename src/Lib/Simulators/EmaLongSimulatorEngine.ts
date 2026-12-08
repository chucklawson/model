import type {
  AdjBar,
  BarIndicators,
  LogEntry,
  LogEvent,
  SimResult,
  TradeRecord,
} from './SimulatorTypes';
import type { EmaSimulatorParams } from './EmaSimulatorTypes';

const STARTING_EQUITY = 10_000;

type EmaPhase =
  | { phase: 'idle' }
  | { phase: 'pendingEntry'; atr: number }
  | {
      phase: 'openPosition';
      entryDate: string;
      entryIndex: number;
      entryPrice: number;
      stopPrice: number;
      shares: number;
      barsHeld: number;
      pendingExit: 'ema_sell' | 'time_stop' | null;
    };

function addLog(
  entries: LogEntry[],
  barIndex: number,
  date: string,
  event: LogEvent,
  detail: string
): void {
  entries.push({ barIndex, date, event, detail });
}

function closePosition(
  pos: Extract<EmaPhase, { phase: 'openPosition' }>,
  exitBar: AdjBar,
  exitIndex: number,
  exitPrice: number,
  exitReason: TradeRecord['exitReason'],
  pendingDividend: number,
  params: EmaSimulatorParams,
  tradeId: number
): TradeRecord {
  const grossPnl = (exitPrice - pos.entryPrice) * pos.shares;
  const commissions = params.commission * 2;
  const netPnl = grossPnl - pendingDividend - commissions;
  return {
    id: tradeId,
    entryDate: pos.entryDate,
    entryIndex: pos.entryIndex,
    exitDate: exitBar.date,
    exitIndex,
    entryPrice: pos.entryPrice,
    exitPrice,
    shares: pos.shares,
    exitReason,
    grossPnl,
    dividendCharged: pendingDividend,
    borrowCharged: 0,
    commissions,
    netPnl,
  };
}

export function runEmaLongSimulation(
  bars: AdjBar[],
  indicators: Map<string, BarIndicators>,
  dividends: Map<string, number>,
  params: EmaSimulatorParams
): SimResult {
  const logEntries: LogEntry[] = [];
  const trades: TradeRecord[] = [];
  const equityCurve: { date: string; equity: number }[] = [];

  let state: EmaPhase = { phase: 'idle' };
  let equity = STARTING_EQUITY;
  let tradeId = 0;
  let pendingDividend = 0;

  if (params.initialShares > 0 && params.initialPrice > 0 && bars.length > 0) {
    const ind0 = indicators.get(bars[0].date);
    if (ind0 && ind0.atr !== null && ind0.atr !== undefined && ind0.atr > 0) {
      const stopPrice = params.initialPrice - params.stopAtrMult * ind0.atr;
      state = {
        phase: 'openPosition',
        entryDate: bars[0].date,
        entryIndex: 0,
        entryPrice: params.initialPrice,
        stopPrice,
        shares: params.initialShares,
        barsHeld: 1,
        pendingExit: null,
      };
      addLog(logEntries, 0, bars[0].date, 'ENTRY',
        `Initial position: long ${params.initialShares} @ ${params.initialPrice.toFixed(2)}, stop ${stopPrice.toFixed(2)}`);
    }
  }

  for (let i = 0; i < bars.length; i++) {
    const bar = bars[i];
    const ind = indicators.get(bar.date);
    const isLastBar = i === bars.length - 1;

    // ── 1. PENDING ENTRY: execute at today's open ─────────────────────────
    if (state.phase === 'pendingEntry') {
      if (isLastBar) {
        addLog(logEntries, i, bar.date, 'IDLE', 'Last bar reached; skipping pending entry');
        state = { phase: 'idle' };
      } else {
        const atr: number = (state as Extract<EmaPhase, { phase: 'pendingEntry' }>).atr;
        const entryPrice = bar.open + params.slippage;
        const stopDist: number = params.stopAtrMult * atr;
        const stopPrice: number = entryPrice - stopDist;
        const shares = Math.floor(params.riskPerTrade / stopDist);

        if (shares === 0) {
          addLog(logEntries, i, bar.date, 'SKIP_SHARES',
            `ATR ${atr.toFixed(4)} too large; shares=0`);
          state = { phase: 'idle' };
        } else {
          addLog(logEntries, i, bar.date, 'ENTRY',
            `Long ${shares} @ ${entryPrice.toFixed(2)}, stop ${stopPrice.toFixed(2)}`);
          state = {
            phase: 'openPosition',
            entryDate: bar.date,
            entryIndex: i,
            entryPrice,
            stopPrice,
            shares,
            barsHeld: 1,
            pendingExit: null,
          };
          pendingDividend = 0;
        }
      }
    }

    // ── 2. OPEN POSITION: accumulate dividends, check exits ───────────────
    if (state.phase === 'openPosition') {
      const pos = state;

      const divPerShare = dividends.get(bar.date) ?? 0;
      if (divPerShare > 0) {
        pendingDividend -= pos.shares * divPerShare;
      }

      let exitPrice: number | null = null;
      let exitReason: TradeRecord['exitReason'] | null = null;
      let exitEvent: LogEvent = 'STOP';

      // Priority 1: stop loss
      if (bar.open <= pos.stopPrice) {
        exitPrice = bar.open - params.slippage;
        exitReason = 'stop';
        exitEvent = 'STOP_GAP';
        addLog(logEntries, i, bar.date, exitEvent,
          `Gap open ${bar.open.toFixed(2)} <= stop ${pos.stopPrice.toFixed(2)}; fill ${exitPrice.toFixed(2)}`);
      } else if (bar.low <= pos.stopPrice) {
        exitPrice = pos.stopPrice - params.slippage;
        exitReason = 'stop';
        exitEvent = 'STOP';
        addLog(logEntries, i, bar.date, exitEvent,
          `Low ${bar.low.toFixed(2)} <= stop ${pos.stopPrice.toFixed(2)}; fill ${exitPrice.toFixed(2)}`);
      }

      // Priority 2: pending exit from previous bar
      if (exitPrice === null && pos.pendingExit !== null) {
        exitPrice = bar.open - params.slippage;
        exitReason = pos.pendingExit === 'ema_sell' ? 'target' : 'time_stop';
        exitEvent = pos.pendingExit === 'ema_sell' ? 'EMA_SELL' : 'TIME_STOP';
        addLog(logEntries, i, bar.date, exitEvent,
          `${pos.pendingExit === 'ema_sell' ? 'EMA sell' : 'Time stop'} fill at open ${(bar.open - params.slippage).toFixed(2)}`);
      }

      // Priority 3: end of test
      if (exitPrice === null && isLastBar) {
        exitPrice = bar.close;
        exitReason = 'end_of_test';
        exitEvent = 'END_OF_TEST';
        addLog(logEntries, i, bar.date, exitEvent,
          `Final bar; closing long at close ${bar.close.toFixed(2)}`);
      }

      if (exitPrice !== null && exitReason !== null) {
        const trade = closePosition(pos, bar, i, exitPrice, exitReason, pendingDividend, params, tradeId++);
        equity += trade.netPnl;
        trades.push(trade);
        pendingDividend = 0;
        state = { phase: 'idle' };
        equityCurve.push({ date: bar.date, equity });
        continue;
      }

      // No exit: check EMA slope for sell signal or time stop
      if (ind) {
        const slope = ind.emaSlope ?? null;
        if (pos.pendingExit === null && slope !== null && slope <= params.sellSlope) {
          pos.pendingExit = 'ema_sell';
          addLog(logEntries, i, bar.date, 'EMA_SELL',
            `EMA slope ${slope.toFixed(3)}% <= sellSlope ${params.sellSlope}%; will exit next open`);
        } else if (pos.pendingExit === null && pos.barsHeld >= params.timeStopBars) {
          pos.pendingExit = 'time_stop';
          addLog(logEntries, i, bar.date, 'TIME_STOP',
            `Held ${pos.barsHeld} bars (limit ${params.timeStopBars}); will exit next open`);
        }
      }

      equityCurve.push({ date: bar.date, equity });
      pos.barsHeld += 1;
      continue;
    }

    // ── 3. IDLE: scan for EMA buy signal ─────────────────────────────────
    if (state.phase === 'idle' && !isLastBar && ind) {
      const slope = ind.emaSlope ?? null;
      const atr = ind.atr ?? null;
      if (slope !== null && slope >= params.buySlope && atr !== null && atr > 0) {
        addLog(logEntries, i, bar.date, 'EMA_BUY',
          `EMA slope ${slope.toFixed(3)}% >= buySlope ${params.buySlope}%; pending entry next bar`);
        state = { phase: 'pendingEntry', atr };
      }
    }

    equityCurve.push({ date: bar.date, equity });
  }

  return {
    bars,
    indicators,
    dividends,
    log: logEntries,
    trades,
    equityCurve,
    finalEquity: equity,
    startingEquity: STARTING_EQUITY,
    recommendation: null,
  };
}
