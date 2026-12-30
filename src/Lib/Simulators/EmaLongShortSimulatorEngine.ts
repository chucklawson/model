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

function computeShares(holdingsMode: boolean, equity: number, price: number, riskPerTrade: number, stopDist: number): number {
  if (holdingsMode) return Math.max(1, Math.floor(equity / price));
  return stopDist > 0 ? Math.floor(riskPerTrade / stopDist) : 0;
}

type EmaLSPhase =
  | { phase: 'idle' }
  | { phase: 'pendingEntry_long'; atr: number }
  | { phase: 'pendingEntry_short'; atr: number }
  | {
      phase: 'openLong';
      entryDate: string;
      entryIndex: number;
      entryPrice: number;
      stopPrice: number;
      shares: number;
      barsHeld: number;
      pendingExit: 'flip_to_short' | 'time_stop' | null;
      flipAtr: number | null;
    }
  | {
      phase: 'openShort';
      entryDate: string;
      entryIndex: number;
      entryPrice: number;
      stopPrice: number;
      shares: number;
      barsHeld: number;
      pendingExit: 'flip_to_long' | 'time_stop' | null;
      flipAtr: number | null;
    }
  | {
      phase: 'openPartialBox';
      longEntryDate: string;
      longEntryIndex: number;
      longEntryPrice: number;
      longStopPrice: number;
      longShares: number;
      longBarsHeld: number;
      longPendingDividend: number;
      shortEntryDate: string;
      shortEntryIndex: number;
      shortEntryPrice: number;
      shortStopPrice: number;
      shortShares: number;
      shortBarsHeld: number;
      shortPendingDividend: number;
      shortSaleProceeds: number;
      pendingExit: 'cover_short' | 'time_stop_short' | null;
      flipAtr: number | null;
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

function closeLong(
  pos: Extract<EmaLSPhase, { phase: 'openLong' }>,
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

function closeShort(
  pos: Extract<EmaLSPhase, { phase: 'openShort' }>,
  exitBar: AdjBar,
  exitIndex: number,
  exitPrice: number,
  exitReason: TradeRecord['exitReason'],
  pendingDividend: number,
  params: EmaSimulatorParams,
  tradeId: number
): TradeRecord {
  const grossPnl = (pos.entryPrice - exitPrice) * pos.shares;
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

export function runEmaLongShortSimulation(
  bars: AdjBar[],
  indicators: Map<string, BarIndicators>,
  dividends: Map<string, number>,
  params: EmaSimulatorParams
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

  let state: EmaLSPhase = { phase: 'idle' };
  if (params.holdingsMode && params.initialShares > 0 && bars.length > 0) {
    const firstInd = indicators.get(bars[0].date);
    const firstAtr = firstInd?.atr ?? 0;
    const stopDist = params.stopAtrMult * firstAtr;
    const stopPrice = stopDist > 0 ? params.initialPrice - stopDist : 0;
    state = {
      phase: 'openLong',
      entryDate: bars[0].date,
      entryIndex: 0,
      entryPrice: params.initialPrice,
      stopPrice,
      shares: params.initialShares,
      barsHeld: 0,
      pendingExit: null,
      flipAtr: null,
    };
  }

  let tradeId = 0;
  let pendingDividend = 0;

  for (let i = 0; i < bars.length; i++) {
    const bar = bars[i];
    const ind = indicators.get(bar.date);
    const isLastBar = i === bars.length - 1;

    // ── 1. PENDING LONG ENTRY ─────────────────────────────────────────────
    if (state.phase === 'pendingEntry_long') {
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
            entryPrice,
            stopPrice,
            shares,
            barsHeld: 1,
            pendingExit: null,
            flipAtr: null,
          };
          pendingDividend = 0;
        }
      }
    }

    // ── 2. PENDING SHORT ENTRY ────────────────────────────────────────────
    if (state.phase === 'pendingEntry_short') {
      if (isLastBar) {
        addLog(logEntries, i, bar.date, 'IDLE', 'Last bar reached; skipping pending short entry');
        state = { phase: 'idle' };
      } else {
        const atr: number = state.atr;
        const entryPrice = bar.open - params.slippage;
        const stopDist: number = params.stopAtrMult * atr;
        const stopPrice: number = entryPrice + stopDist;
        const shares = computeShares(params.holdingsMode, equity, entryPrice, params.riskPerTrade, stopDist);

        if (shares === 0) {
          addLog(logEntries, i, bar.date, 'SKIP_SHARES',
            `ATR ${atr.toFixed(4)} too large; shares=0`);
          state = { phase: 'idle' };
        } else {
          addLog(logEntries, i, bar.date, 'ENTRY',
            `Short ${shares} @ ${entryPrice.toFixed(2)}, stop ${stopPrice.toFixed(2)}`);
          state = {
            phase: 'openShort',
            entryDate: bar.date,
            entryIndex: i,
            entryPrice,
            stopPrice,
            shares,
            barsHeld: 1,
            pendingExit: null,
            flipAtr: null,
          };
          pendingDividend = 0;
        }
      }
    }

    // ── 3. OPEN LONG ──────────────────────────────────────────────────────
    if (state.phase === 'openLong') {
      const pos = state as Extract<EmaLSPhase, { phase: 'openLong' }>;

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

      if (exitPrice !== null && exitReason !== null) {
        // Stop hit: close long, go idle
        const trade = closeLong(pos, bar, i, exitPrice, exitReason, pendingDividend, params, tradeId++);
        equity += trade.netPnl;
        trades.push(trade);
        pendingDividend = 0;
        state = { phase: 'idle' };
        equityCurve.push({ date: bar.date, equity });
        continue;
      }

      // Priority 2: pending flip or time stop
      if (pos.pendingExit === 'flip_to_short') {
        if ((params.shortPct ?? 100) === 0) {
          // Long-only mode: discard the flip signal
          pos.pendingExit = null;
          pos.flipAtr = null;
          // fall through to detection section below
        } else if ((params.shortPct ?? 100) === 100) {
          // Full flip: existing behavior
          const closePrice = bar.open - params.slippage;
          const trade = closeLong(pos, bar, i, closePrice, 'target', pendingDividend, params, tradeId++);
          equity += trade.netPnl;
          trades.push(trade);
          addLog(logEntries, i, bar.date, 'EMA_FLIP_SHORT',
            `Flip: closed long @ ${closePrice.toFixed(2)}, opening short`);

          const atr: number = pos.flipAtr ?? 0;
          const shortEntry = bar.open - params.slippage;
          const stopDist: number = params.stopAtrMult * atr;
          const stopPrice: number = shortEntry + stopDist;
          const shares: number = atr > 0 ? computeShares(params.holdingsMode, equity, shortEntry, params.riskPerTrade, stopDist) : 0;

          if (shares === 0) {
            addLog(logEntries, i, bar.date, 'SKIP_SHARES', 'Flip short: ATR too large; shares=0, going idle');
            state = { phase: 'idle' };
          } else {
            addLog(logEntries, i, bar.date, 'ENTRY',
              `Short ${shares} @ ${shortEntry.toFixed(2)}, stop ${stopPrice.toFixed(2)}`);
            state = {
              phase: 'openShort',
              entryDate: bar.date,
              entryIndex: i,
              entryPrice: shortEntry,
              stopPrice,
              shares,
              barsHeld: 1,
              pendingExit: null,
              flipAtr: null,
            };
          }
          pendingDividend = 0;
          equityCurve.push({ date: bar.date, equity });
          continue;
        } else {
          // Partial box: sell shortPct% of longs, go short with proceeds
          const sharesToSell = Math.floor(pos.shares * (params.shortPct ?? 100) / 100);

          if (sharesToSell === 0) {
            pos.pendingExit = null;
            pos.flipAtr = null;
            equityCurve.push({ date: bar.date, equity });
            pos.barsHeld += 1;
            continue;
          }

          const closePrice = bar.open - params.slippage;
          const fakeLongPos: Extract<EmaLSPhase, { phase: 'openLong' }> = {
            phase: 'openLong',
            entryDate: pos.entryDate,
            entryIndex: pos.entryIndex,
            entryPrice: pos.entryPrice,
            stopPrice: pos.stopPrice,
            shares: sharesToSell,
            barsHeld: pos.barsHeld,
            pendingExit: null,
            flipAtr: null,
          };
          const soldDivFraction = sharesToSell / pos.shares;
          const partialDividend = pendingDividend * soldDivFraction;
          const longTrade = closeLong(fakeLongPos, bar, i, closePrice, 'target', partialDividend, params, tradeId++);
          equity += longTrade.netPnl;
          trades.push(longTrade);

          const remainingShares = pos.shares - sharesToSell;
          pendingDividend = pendingDividend * (1 - soldDivFraction);

          const shortEntry = bar.open - params.slippage;
          const shortSaleProceeds = sharesToSell * closePrice;
          const shortShares = Math.floor(shortSaleProceeds / shortEntry);

          if (shortShares === 0) {
            addLog(logEntries, i, bar.date, 'SKIP_SHARES',
              `Partial short: proceeds insufficient; staying long with ${remainingShares} shares`);
            state = {
              phase: 'openLong',
              entryDate: pos.entryDate,
              entryIndex: pos.entryIndex,
              entryPrice: pos.entryPrice,
              stopPrice: pos.stopPrice,
              shares: remainingShares,
              barsHeld: pos.barsHeld,
              pendingExit: null,
              flipAtr: null,
            };
            equityCurve.push({ date: bar.date, equity });
            continue;
          }

          const atr = pos.flipAtr ?? 0;
          const shortStop = shortEntry + params.stopAtrMult * atr;
          addLog(logEntries, i, bar.date, 'EMA_PARTIAL_SHORT',
            `Partial flip: sold ${sharesToSell}→short ${shortShares} @ ${shortEntry.toFixed(2)}, ` +
            `kept ${remainingShares} long; short stop ${shortStop.toFixed(2)}`);

          state = {
            phase: 'openPartialBox',
            longEntryDate: pos.entryDate,
            longEntryIndex: pos.entryIndex,
            longEntryPrice: pos.entryPrice,
            longStopPrice: pos.stopPrice,
            longShares: remainingShares,
            longBarsHeld: pos.barsHeld,
            longPendingDividend: pendingDividend,
            shortEntryDate: bar.date,
            shortEntryIndex: i,
            shortEntryPrice: shortEntry,
            shortStopPrice: shortStop,
            shortShares,
            shortBarsHeld: 1,
            shortPendingDividend: 0,
            shortSaleProceeds,
            pendingExit: null,
            flipAtr: null,
          };
          pendingDividend = 0;
          equityCurve.push({ date: bar.date, equity });
          continue;
        }
      }

      if (pos.pendingExit === 'time_stop') {
        const closePrice = bar.open - params.slippage;
        addLog(logEntries, i, bar.date, 'TIME_STOP',
          `Time stop fill at open ${closePrice.toFixed(2)}`);
        const trade = closeLong(pos, bar, i, closePrice, 'time_stop', pendingDividend, params, tradeId++);
        equity += trade.netPnl;
        trades.push(trade);
        pendingDividend = 0;
        state = { phase: 'idle' };
        equityCurve.push({ date: bar.date, equity });
        continue;
      }

      // Priority 3: end of test
      if (isLastBar) {
        const closePrice = bar.close;
        addLog(logEntries, i, bar.date, 'END_OF_TEST',
          `Final bar; closing long at close ${closePrice.toFixed(2)}`);
        const trade = closeLong(pos, bar, i, closePrice, 'end_of_test', pendingDividend, params, tradeId++);
        equity += trade.netPnl;
        trades.push(trade);
        pendingDividend = 0;
        state = { phase: 'idle' };
        equityCurve.push({ date: bar.date, equity });
        continue;
      }

      // No exit: check EMA slope for flip signal or time stop
      if (ind) {
        const slope = ind.emaSlope ?? null;
        const atr = ind.atr ?? null;
        if (pos.pendingExit === null && slope !== null && slope <= params.sellSlope) {
          pos.pendingExit = 'flip_to_short';
          pos.flipAtr = atr;
          addLog(logEntries, i, bar.date, 'EMA_FLIP_SHORT',
            `EMA slope ${slope.toFixed(3)}% <= sellSlope ${params.sellSlope}%; will flip to short next open`);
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

    // ── 3b. OPEN PARTIAL BOX ─────────────────────────────────────────────
    if (state.phase === 'openPartialBox') {
      const pos = state as Extract<EmaLSPhase, { phase: 'openPartialBox' }>;

      const divPerShare = dividends.get(bar.date) ?? 0;
      if (divPerShare > 0) {
        pos.longPendingDividend -= pos.longShares * divPerShare;
        pos.shortPendingDividend += pos.shortShares * divPerShare;
      }

      // Helper: cover short and reinvest proceeds back into the long position
      const reinvestIntoLong = (coverPrice: number, exitReason: TradeRecord['exitReason']) => {
        const fakeShortPos: Extract<EmaLSPhase, { phase: 'openShort' }> = {
          phase: 'openShort',
          entryDate: pos.shortEntryDate,
          entryIndex: pos.shortEntryIndex,
          entryPrice: pos.shortEntryPrice,
          stopPrice: pos.shortStopPrice,
          shares: pos.shortShares,
          barsHeld: pos.shortBarsHeld,
          pendingExit: null,
          flipAtr: null,
        };
        const shortTrade = closeShort(fakeShortPos, bar, i, coverPrice, exitReason, pos.shortPendingDividend, params, tradeId++);
        equity += shortTrade.netPnl;
        trades.push(shortTrade);

        const reinvestCash = pos.shortSaleProceeds + shortTrade.grossPnl;
        const buyPrice = coverPrice + params.slippage * 2; // already slipped for cover; add for buy
        const additionalShares = reinvestCash > 0 ? Math.floor(reinvestCash / buyPrice) : 0;
        const totalShares = pos.longShares + additionalShares;
        const blendedEntry = totalShares > 0
          ? (pos.longShares * pos.longEntryPrice + additionalShares * buyPrice) / totalShares
          : pos.longEntryPrice;

        state = {
          phase: 'openLong',
          entryDate: pos.longEntryDate,
          entryIndex: pos.longEntryIndex,
          entryPrice: blendedEntry,
          stopPrice: pos.longStopPrice,
          shares: totalShares > 0 ? totalShares : pos.longShares,
          barsHeld: pos.longBarsHeld,
          pendingExit: null,
          flipAtr: null,
        };
        pendingDividend = pos.longPendingDividend;
      };

      // Priority 1a: Long stop — gap open
      if (bar.open <= pos.longStopPrice) {
        const exitPrice = bar.open - params.slippage;
        const fakeLongPos: Extract<EmaLSPhase, { phase: 'openLong' }> = {
          phase: 'openLong',
          entryDate: pos.longEntryDate,
          entryIndex: pos.longEntryIndex,
          entryPrice: pos.longEntryPrice,
          stopPrice: pos.longStopPrice,
          shares: pos.longShares,
          barsHeld: pos.longBarsHeld,
          pendingExit: null,
          flipAtr: null,
        };
        const longTrade = closeLong(fakeLongPos, bar, i, exitPrice, 'stop', pos.longPendingDividend, params, tradeId++);
        equity += longTrade.netPnl;
        trades.push(longTrade);
        addLog(logEntries, i, bar.date, 'STOP_GAP',
          `Partial box: long gap stop at ${exitPrice.toFixed(2)}; continuing short`);
        state = {
          phase: 'openShort',
          entryDate: pos.shortEntryDate,
          entryIndex: pos.shortEntryIndex,
          entryPrice: pos.shortEntryPrice,
          stopPrice: pos.shortStopPrice,
          shares: pos.shortShares,
          barsHeld: pos.shortBarsHeld,
          pendingExit: null,
          flipAtr: null,
        };
        pendingDividend = pos.shortPendingDividend;
        equityCurve.push({ date: bar.date, equity });
        continue;
      }

      // Priority 1b: Long stop — intraday
      if (bar.low <= pos.longStopPrice) {
        const exitPrice = pos.longStopPrice - params.slippage;
        const fakeLongPos: Extract<EmaLSPhase, { phase: 'openLong' }> = {
          phase: 'openLong',
          entryDate: pos.longEntryDate,
          entryIndex: pos.longEntryIndex,
          entryPrice: pos.longEntryPrice,
          stopPrice: pos.longStopPrice,
          shares: pos.longShares,
          barsHeld: pos.longBarsHeld,
          pendingExit: null,
          flipAtr: null,
        };
        const longTrade = closeLong(fakeLongPos, bar, i, exitPrice, 'stop', pos.longPendingDividend, params, tradeId++);
        equity += longTrade.netPnl;
        trades.push(longTrade);
        addLog(logEntries, i, bar.date, 'STOP',
          `Partial box: long intraday stop at ${exitPrice.toFixed(2)}; continuing short`);
        state = {
          phase: 'openShort',
          entryDate: pos.shortEntryDate,
          entryIndex: pos.shortEntryIndex,
          entryPrice: pos.shortEntryPrice,
          stopPrice: pos.shortStopPrice,
          shares: pos.shortShares,
          barsHeld: pos.shortBarsHeld,
          pendingExit: null,
          flipAtr: null,
        };
        pendingDividend = pos.shortPendingDividend;
        equityCurve.push({ date: bar.date, equity });
        continue;
      }

      // Priority 2a: Short stop — gap open
      if (bar.open >= pos.shortStopPrice) {
        const coverPrice = bar.open + params.slippage;
        addLog(logEntries, i, bar.date, 'STOP_GAP',
          `Partial box: short gap stop covered at ${coverPrice.toFixed(2)}; reinvesting into long`);
        reinvestIntoLong(coverPrice, 'stop');
        equityCurve.push({ date: bar.date, equity });
        continue;
      }

      // Priority 2b: Short stop — intraday
      if (bar.high >= pos.shortStopPrice) {
        const coverPrice = pos.shortStopPrice + params.slippage;
        addLog(logEntries, i, bar.date, 'STOP',
          `Partial box: short intraday stop covered at ${coverPrice.toFixed(2)}; reinvesting into long`);
        reinvestIntoLong(coverPrice, 'stop');
        equityCurve.push({ date: bar.date, equity });
        continue;
      }

      // Priority 3: pending cover or time stop
      if (pos.pendingExit === 'cover_short' || pos.pendingExit === 'time_stop_short') {
        const coverPrice = bar.open + params.slippage;
        const exitReason: TradeRecord['exitReason'] =
          pos.pendingExit === 'time_stop_short' ? 'time_stop' : 'target';
        addLog(logEntries, i, bar.date, 'EMA_COVER_PARTIAL',
          `Partial box: covering short @ ${coverPrice.toFixed(2)} (${pos.pendingExit}); reinvesting into long`);
        reinvestIntoLong(coverPrice, exitReason);
        equityCurve.push({ date: bar.date, equity });
        continue;
      }

      // Priority 4: end of test — close both legs
      if (isLastBar) {
        const longClosePrice = bar.close;
        const fakeLongPos: Extract<EmaLSPhase, { phase: 'openLong' }> = {
          phase: 'openLong',
          entryDate: pos.longEntryDate,
          entryIndex: pos.longEntryIndex,
          entryPrice: pos.longEntryPrice,
          stopPrice: pos.longStopPrice,
          shares: pos.longShares,
          barsHeld: pos.longBarsHeld,
          pendingExit: null,
          flipAtr: null,
        };
        const longTrade = closeLong(fakeLongPos, bar, i, longClosePrice, 'end_of_test', pos.longPendingDividend, params, tradeId++);
        equity += longTrade.netPnl;
        trades.push(longTrade);

        const fakeShortPos: Extract<EmaLSPhase, { phase: 'openShort' }> = {
          phase: 'openShort',
          entryDate: pos.shortEntryDate,
          entryIndex: pos.shortEntryIndex,
          entryPrice: pos.shortEntryPrice,
          stopPrice: pos.shortStopPrice,
          shares: pos.shortShares,
          barsHeld: pos.shortBarsHeld,
          pendingExit: null,
          flipAtr: null,
        };
        const shortTrade = closeShort(fakeShortPos, bar, i, longClosePrice, 'end_of_test', pos.shortPendingDividend, params, tradeId++);
        equity += shortTrade.netPnl;
        trades.push(shortTrade);

        addLog(logEntries, i, bar.date, 'END_OF_TEST',
          `Partial box end-of-test: closed long & covered short @ ${longClosePrice.toFixed(2)}`);
        state = { phase: 'idle' };
        equityCurve.push({ date: bar.date, equity });
        continue;
      }

      // Detection: EMA slope signal or time stop for short leg
      if (ind) {
        const slope = ind.emaSlope ?? null;
        const atr = ind.atr ?? null;
        if (pos.pendingExit === null && slope !== null && slope >= params.buySlope) {
          pos.pendingExit = 'cover_short';
          pos.flipAtr = atr;
          addLog(logEntries, i, bar.date, 'EMA_COVER_PARTIAL',
            `EMA slope ${slope.toFixed(3)}% >= buySlope; will cover short next open`);
        } else if (pos.pendingExit === null && pos.shortBarsHeld >= params.timeStopBars) {
          pos.pendingExit = 'time_stop_short';
          addLog(logEntries, i, bar.date, 'TIME_STOP',
            `Short leg held ${pos.shortBarsHeld} bars; will cover next open`);
        }
      }

      equityCurve.push({ date: bar.date, equity });
      pos.longBarsHeld += 1;
      pos.shortBarsHeld += 1;
      continue;
    }

    // ── 4. OPEN SHORT ─────────────────────────────────────────────────────
    if (state.phase === 'openShort') {
      const pos = state as Extract<EmaLSPhase, { phase: 'openShort' }>;

      // Shorts PAY dividends
      const divPerShare = dividends.get(bar.date) ?? 0;
      if (divPerShare > 0) {
        pendingDividend += pos.shares * divPerShare;
      }

      let exitPrice: number | null = null;
      let exitReason: TradeRecord['exitReason'] | null = null;
      let exitEvent: LogEvent = 'STOP';

      // Priority 1: stop loss (gap up or intraday high)
      if (bar.open >= pos.stopPrice) {
        exitPrice = bar.open + params.slippage;
        exitReason = 'stop';
        exitEvent = 'STOP_GAP';
        addLog(logEntries, i, bar.date, exitEvent,
          `Gap open ${bar.open.toFixed(2)} >= stop ${pos.stopPrice.toFixed(2)}; fill ${exitPrice!.toFixed(2)}`);
      } else if (bar.high >= pos.stopPrice) {
        exitPrice = pos.stopPrice + params.slippage;
        exitReason = 'stop';
        exitEvent = 'STOP';
        addLog(logEntries, i, bar.date, exitEvent,
          `High ${bar.high.toFixed(2)} >= stop ${pos.stopPrice.toFixed(2)}; fill ${exitPrice.toFixed(2)}`);
      }

      if (exitPrice !== null && exitReason !== null) {
        // Stop hit: close short, go idle
        const trade = closeShort(pos, bar, i, exitPrice, exitReason, pendingDividend, params, tradeId++);
        equity += trade.netPnl;
        trades.push(trade);
        pendingDividend = 0;
        state = { phase: 'idle' };
        equityCurve.push({ date: bar.date, equity });
        continue;
      }

      // Priority 2: pending flip or time stop
      if (pos.pendingExit === 'flip_to_long') {
        const closePrice = bar.open + params.slippage;
        const trade = closeShort(pos, bar, i, closePrice, 'target', pendingDividend, params, tradeId++);
        equity += trade.netPnl;
        trades.push(trade);
        addLog(logEntries, i, bar.date, 'EMA_FLIP_LONG',
          `Flip: covered short @ ${closePrice.toFixed(2)}, opening long`);

        const atr: number = pos.flipAtr ?? 0;
        const longEntry = bar.open + params.slippage;
        const stopDist: number = params.stopAtrMult * atr;
        const stopPrice: number = longEntry - stopDist;
        const shares: number = atr > 0 ? computeShares(params.holdingsMode, equity, longEntry, params.riskPerTrade, stopDist) : 0;

        if (shares === 0) {
          addLog(logEntries, i, bar.date, 'SKIP_SHARES', 'Flip long: ATR too large; shares=0, going idle');
          state = { phase: 'idle' };
        } else {
          addLog(logEntries, i, bar.date, 'ENTRY',
            `Long ${shares} @ ${longEntry.toFixed(2)}, stop ${stopPrice.toFixed(2)}`);
          state = {
            phase: 'openLong',
            entryDate: bar.date,
            entryIndex: i,
            entryPrice: longEntry,
            stopPrice,
            shares,
            barsHeld: 1,
            pendingExit: null,
            flipAtr: null,
          };
        }
        pendingDividend = 0;
        equityCurve.push({ date: bar.date, equity });
        continue;
      }

      if (pos.pendingExit === 'time_stop') {
        const closePrice = bar.open + params.slippage;
        addLog(logEntries, i, bar.date, 'TIME_STOP',
          `Time stop fill at open ${closePrice.toFixed(2)}`);
        const trade = closeShort(pos, bar, i, closePrice, 'time_stop', pendingDividend, params, tradeId++);
        equity += trade.netPnl;
        trades.push(trade);
        pendingDividend = 0;
        state = { phase: 'idle' };
        equityCurve.push({ date: bar.date, equity });
        continue;
      }

      // Priority 3: end of test
      if (isLastBar) {
        const closePrice = bar.close;
        addLog(logEntries, i, bar.date, 'END_OF_TEST',
          `Final bar; covering short at close ${closePrice.toFixed(2)}`);
        const trade = closeShort(pos, bar, i, closePrice, 'end_of_test', pendingDividend, params, tradeId++);
        equity += trade.netPnl;
        trades.push(trade);
        pendingDividend = 0;
        state = { phase: 'idle' };
        equityCurve.push({ date: bar.date, equity });
        continue;
      }

      // No exit: check EMA slope for flip signal or time stop
      if (ind) {
        const slope = ind.emaSlope ?? null;
        const atr = ind.atr ?? null;
        if (pos.pendingExit === null && slope !== null && slope >= params.buySlope) {
          pos.pendingExit = 'flip_to_long';
          pos.flipAtr = atr;
          addLog(logEntries, i, bar.date, 'EMA_FLIP_LONG',
            `EMA slope ${slope.toFixed(3)}% >= buySlope ${params.buySlope}%; will flip to long next open`);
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

    // ── 5. IDLE: scan for first signal ────────────────────────────────────
    if (state.phase === 'idle' && !isLastBar && ind) {
      const slope = ind.emaSlope ?? null;
      const atr = ind.atr ?? null;
      if (atr !== null && atr > 0) {
        if (slope !== null && slope >= params.buySlope) {
          addLog(logEntries, i, bar.date, 'EMA_BUY',
            `EMA slope ${slope.toFixed(3)}% >= buySlope ${params.buySlope}%; pending long entry next bar`);
          state = { phase: 'pendingEntry_long', atr };
        } else if ((params.shortPct ?? 100) !== 0 && slope !== null && slope <= params.sellSlope) {
          addLog(logEntries, i, bar.date, 'EMA_SHORT',
            `EMA slope ${slope.toFixed(3)}% <= sellSlope ${params.sellSlope}%; pending short entry next bar`);
          state = { phase: 'pendingEntry_short', atr };
        }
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
