import type {
  AdjBar,
  BarIndicators,
  LogEntry,
  LogEvent,
  SimResult,
  TradeRecord,
} from './SimulatorTypes';
import type { EmaLongTradeSimulatorParams } from './EmaSimulatorTypes';

const STARTING_EQUITY = 10_000;

function computeShares(holdingsMode: boolean, equity: number, price: number, riskPerTrade: number, stopDist: number): number {
  if (holdingsMode) return Math.max(1, Math.floor(equity / price));
  return stopDist > 0 ? Math.floor(riskPerTrade / stopDist) : 0;
}

type EmaLTPhase =
  | { phase: 'idle' }
  | { phase: 'pendingEntry'; atr: number }
  | {
      phase: 'openLong';
      entryDate: string;
      entryIndex: number;
      avgEntryPrice: number;
      stopPrice: number;
      shares: number;
      barsHeld: number;
      pendingExit: 'sell_partial' | 'reinvest' | 'time_stop' | null;
      cashBuffer: number;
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

function closeLongTrade(
  entryDate: string,
  entryIndex: number,
  avgEntryPrice: number,
  exitBar: AdjBar,
  exitIndex: number,
  exitPrice: number,
  shares: number,
  exitReason: TradeRecord['exitReason'],
  pendingDividend: number,
  params: EmaLongTradeSimulatorParams,
  tradeId: number
): TradeRecord {
  const grossPnl = (exitPrice - avgEntryPrice) * shares;
  const commissions = params.commission * 2;
  const netPnl = grossPnl - pendingDividend - commissions;
  return {
    id: tradeId,
    entryDate,
    entryIndex,
    exitDate: exitBar.date,
    exitIndex,
    entryPrice: avgEntryPrice,
    exitPrice,
    shares,
    exitReason,
    grossPnl,
    dividendCharged: pendingDividend,
    borrowCharged: 0,
    commissions,
    netPnl,
  };
}

export function runEmaLongTradeSimulation(
  bars: AdjBar[],
  indicators: Map<string, BarIndicators>,
  dividends: Map<string, number>,
  params: EmaLongTradeSimulatorParams
): SimResult {
  const logEntries: LogEntry[] = [];
  const trades: TradeRecord[] = [];
  const equityCurve: { date: string; equity: number }[] = [];

  const startingEquity =
    params.holdingsMode && params.initialShares > 0
      ? params.initialShares * params.initialPrice
      : params.holdingsMode
        ? 5000
        : STARTING_EQUITY;
  let equity = startingEquity;

  let state: EmaLTPhase = { phase: 'idle' };
  if (params.holdingsMode && params.initialShares > 0 && bars.length > 0) {
    const firstInd = indicators.get(bars[0].date);
    const firstAtr = firstInd?.atr ?? 0;
    const stopDist = params.stopAtrMult * firstAtr;
    const stopPrice = stopDist > 0 ? params.initialPrice - stopDist : 0;
    state = {
      phase: 'openLong',
      entryDate: bars[0].date,
      entryIndex: 0,
      avgEntryPrice: params.initialPrice,
      stopPrice,
      shares: params.initialShares,
      barsHeld: 0,
      pendingExit: null,
      cashBuffer: 0,
    };
  }

  let tradeId = 0;
  let pendingDividend = 0;

  for (let i = 0; i < bars.length; i++) {
    const bar = bars[i];
    const ind = indicators.get(bar.date);
    const isLastBar = i === bars.length - 1;

    // ── 1. PENDING ENTRY ──────────────────────────────────────────────────
    if (state.phase === 'pendingEntry') {
      if (isLastBar) {
        addLog(logEntries, i, bar.date, 'IDLE', 'Last bar reached; skipping pending long entry');
        state = { phase: 'idle' };
      } else {
        const atr: number = state.atr;
        const entryPrice = bar.open + params.slippage;
        const stopDist: number = params.stopAtrMult * atr;
        const stopPrice: number = entryPrice - stopDist;
        const shares = computeShares(params.holdingsMode, equity, entryPrice, params.riskPerTrade, stopDist);

        if (shares === 0) {
          addLog(logEntries, i, bar.date, 'SKIP_SHARES',
            `ATR ${atr.toFixed(4)} too large; shares=0`);
          state = { phase: 'idle' };
        } else {
          addLog(logEntries, i, bar.date, 'ENTRY',
            `Long ${shares} @ ${entryPrice.toFixed(2)}, stop ${stopPrice.toFixed(2)}`);
          state = {
            phase: 'openLong',
            entryDate: bar.date,
            entryIndex: i,
            avgEntryPrice: entryPrice,
            stopPrice,
            shares,
            barsHeld: 1,
            pendingExit: null,
            cashBuffer: 0,
          };
          pendingDividend = 0;
        }
      }
    }

    // ── 2. OPEN LONG ──────────────────────────────────────────────────────
    if (state.phase === 'openLong') {
      const pos = state as Extract<EmaLTPhase, { phase: 'openLong' }>;

      const divPerShare = dividends.get(bar.date) ?? 0;
      if (divPerShare > 0) {
        pendingDividend -= pos.shares * divPerShare;
      }

      // Priority 1: stop loss
      let exitPrice: number | null = null;
      let exitReason: TradeRecord['exitReason'] | null = null;
      let exitEvent: LogEvent = 'STOP';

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

      if (exitPrice !== null && exitReason !== null) {
        const trade = closeLongTrade(pos.entryDate, pos.entryIndex, pos.avgEntryPrice, bar, i, exitPrice, pos.shares, exitReason, pendingDividend, params, tradeId++);
        equity += trade.netPnl;
        trades.push(trade);
        pendingDividend = 0;
        state = { phase: 'idle' };
        equityCurve.push({ date: bar.date, equity });
        continue;
      }

      // Priority 2: pending sell_partial
      if (pos.pendingExit === 'sell_partial') {
        const sharesToSell = Math.floor(pos.shares * params.tradePct / 100);

        if (sharesToSell === 0) {
          pos.pendingExit = null;
        } else {
          const sellPrice = bar.open - params.slippage;
          const soldDivFraction = sharesToSell / pos.shares;
          const partialDividend = pendingDividend * soldDivFraction;
          const trade = closeLongTrade(pos.entryDate, pos.entryIndex, pos.avgEntryPrice, bar, i, sellPrice, sharesToSell, 'partial_sell', partialDividend, params, tradeId++);
          equity += trade.netPnl;
          trades.push(trade);
          addLog(logEntries, i, bar.date, 'EMA_SELL_PARTIAL',
            `Sold ${sharesToSell} @ ${sellPrice.toFixed(2)} (${params.tradePct}%); proceeds $${(sharesToSell * sellPrice).toFixed(2)}`);

          pos.cashBuffer = sharesToSell * sellPrice;
          pos.shares -= sharesToSell;
          pendingDividend -= partialDividend;
          pos.pendingExit = null;
        }
        equityCurve.push({ date: bar.date, equity });
        pos.barsHeld += 1;
        continue;
      }

      // Priority 3: pending reinvest
      if (pos.pendingExit === 'reinvest') {
        const buyPrice = bar.open + params.slippage;
        const additionalShares = buyPrice > 0 ? Math.floor(pos.cashBuffer / buyPrice) : 0;

        if (additionalShares > 0) {
          const totalShares = pos.shares + additionalShares;
          pos.avgEntryPrice = (pos.shares * pos.avgEntryPrice + additionalShares * buyPrice) / totalShares;
          pos.shares = totalShares;
          pos.cashBuffer = 0;
          addLog(logEntries, i, bar.date, 'EMA_REINVEST',
            `Reinvested: bought ${additionalShares} @ ${buyPrice.toFixed(2)}; total ${totalShares} shares, avg entry ${pos.avgEntryPrice.toFixed(2)}`);
        } else {
          addLog(logEntries, i, bar.date, 'SKIP_SHARES',
            `Reinvest: insufficient cashBuffer for even 1 share at ${buyPrice.toFixed(2)}`);
        }
        pos.pendingExit = null;
        equityCurve.push({ date: bar.date, equity });
        pos.barsHeld += 1;
        continue;
      }

      // Priority 4: pending time_stop
      if (pos.pendingExit === 'time_stop') {
        const closePrice = bar.open - params.slippage;
        addLog(logEntries, i, bar.date, 'TIME_STOP',
          `Time stop fill at open ${closePrice.toFixed(2)}`);
        const trade = closeLongTrade(pos.entryDate, pos.entryIndex, pos.avgEntryPrice, bar, i, closePrice, pos.shares, 'time_stop', pendingDividend, params, tradeId++);
        equity += trade.netPnl;
        trades.push(trade);
        pendingDividend = 0;
        state = { phase: 'idle' };
        equityCurve.push({ date: bar.date, equity });
        continue;
      }

      // Priority 5: end of test
      if (isLastBar) {
        const closePrice = bar.close;
        addLog(logEntries, i, bar.date, 'END_OF_TEST',
          `Final bar; closing long at close ${closePrice.toFixed(2)}`);
        const trade = closeLongTrade(pos.entryDate, pos.entryIndex, pos.avgEntryPrice, bar, i, closePrice, pos.shares, 'end_of_test', pendingDividend, params, tradeId++);
        equity += trade.netPnl;
        trades.push(trade);
        pendingDividend = 0;
        state = { phase: 'idle' };
        equityCurve.push({ date: bar.date, equity });
        continue;
      }

      // No exit: check EMA slope for signals and time stop
      if (ind) {
        const slope = ind.emaSlope ?? null;
        if (pos.pendingExit === null && slope !== null) {
          if (params.tradePct > 0 && slope <= params.sellSlope && pos.cashBuffer === 0) {
            pos.pendingExit = 'sell_partial';
            addLog(logEntries, i, bar.date, 'EMA_SELL_PARTIAL',
              `EMA slope ${slope.toFixed(3)}% <= sellSlope ${params.sellSlope}%; will sell ${params.tradePct}% next open`);
          } else if (slope >= params.buySlope && pos.cashBuffer > 0) {
            pos.pendingExit = 'reinvest';
            addLog(logEntries, i, bar.date, 'EMA_REINVEST',
              `EMA slope ${slope.toFixed(3)}% >= buySlope ${params.buySlope}%; will reinvest $${pos.cashBuffer.toFixed(2)} next open`);
          } else if (pos.barsHeld >= params.timeStopBars) {
            pos.pendingExit = 'time_stop';
            addLog(logEntries, i, bar.date, 'TIME_STOP',
              `Held ${pos.barsHeld} bars (limit ${params.timeStopBars}); will exit next open`);
          }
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

    // ── 3. IDLE: scan for first BUY signal ────────────────────────────────
    if (state.phase === 'idle' && !isLastBar && ind) {
      const slope = ind.emaSlope ?? null;
      const atr = ind.atr ?? null;
      if (atr !== null && atr > 0 && slope !== null && slope >= params.buySlope) {
        addLog(logEntries, i, bar.date, 'EMA_BUY',
          `EMA slope ${slope.toFixed(3)}% >= buySlope ${params.buySlope}%; pending long entry next bar`);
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
    startingEquity,
    recommendation: null,
  };
}
