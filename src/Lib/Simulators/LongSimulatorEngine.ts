import type {
  AdjBar,
  BarIndicators,
  LogEntry,
  LogEvent,
  SimResult,
  SimulatorParams,
  TradeRecord,
} from './SimulatorTypes';

const STARTING_EQUITY = 10_000;

type LongPhase =
  | { phase: 'idle' }
  | {
      phase: 'awaitingTrigger';
      setupDate: string;
      lowerBand: number;
      midBand: number;
      atr: number;
      count: number;
    }
  | { phase: 'pendingEntry'; triggerDate: string; midBand: number; atr: number }
  | {
      phase: 'openPosition';
      entryDate: string;
      entryIndex: number;
      entryPrice: number;
      stopPrice: number;
      shares: number;
      midBand: number;
      barsHeld: number;
      pendingExit: 'target' | 'time_stop' | null;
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

function checkSetup(bar: AdjBar, ind: BarIndicators, params: SimulatorParams): boolean {
  if (
    params.useMaTrend &&
    ind.maSlope !== null &&
    Math.abs(ind.maSlope) > params.maSlopeThreshold
  ) return false;
  if (
    params.useEma &&
    ind.emaSlope !== null &&
    ind.emaSlope < params.emaSlopeThreshold
  ) return false;
  return (
    (!params.useBb || bar.close < ind.lowerBand) &&
    (!params.useRsi || (ind.rsi !== null && ind.rsi < params.rsiOversold)) &&
    (!params.useStoch || (ind.stochK !== null && ind.stochK < params.stochOversold))
  );
}

function setupLogDetail(bar: AdjBar, ind: BarIndicators, params: SimulatorParams): string {
  const parts: string[] = [];
  if (params.useBb) parts.push(`close ${bar.close.toFixed(2)} < LB ${ind.lowerBand.toFixed(2)}`);
  if (params.useRsi && ind.rsi !== null) parts.push(`RSI ${ind.rsi.toFixed(1)}`);
  if (params.useStoch && ind.stochK !== null) parts.push(`%K ${ind.stochK.toFixed(1)}`);
  if (params.useMaTrend && ind.maSlope !== null) parts.push(`MAslope ${ind.maSlope.toFixed(1)}%`);
  return parts.join(', ');
}

function tryNewSetup(
  bar: AdjBar,
  ind: BarIndicators | undefined,
  params: SimulatorParams,
  logEntries: LogEntry[],
  barIndex: number
): LongPhase {
  if (ind && checkSetup(bar, ind, params)) {
    addLog(logEntries, barIndex, bar.date, 'SETUP', setupLogDetail(bar, ind, params));
    return {
      phase: 'awaitingTrigger',
      setupDate: bar.date,
      lowerBand: ind.lowerBand,
      midBand: ind.middleBand,
      atr: ind.atr ?? 0,
      count: 0,
    };
  }
  return { phase: 'idle' };
}

function closePosition(
  pos: Extract<LongPhase, { phase: 'openPosition' }>,
  exitBar: AdjBar,
  exitIndex: number,
  exitPrice: number,
  exitReason: TradeRecord['exitReason'],
  pendingDividend: number,
  params: SimulatorParams,
  tradeId: number
): TradeRecord {
  const grossPnl = (exitPrice - pos.entryPrice) * pos.shares;
  const commissions = params.commission * 2;
  // pendingDividend is negative (income received), so subtracting it adds to netPnl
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

export function runLongSimulation(
  bars: AdjBar[],
  indicators: Map<string, BarIndicators>,
  dividends: Map<string, number>,
  params: SimulatorParams
): SimResult {
  const logEntries: LogEntry[] = [];
  const trades: TradeRecord[] = [];
  const equityCurve: { date: string; equity: number }[] = [];

  let state: LongPhase = { phase: 'idle' };
  let equity = STARTING_EQUITY;
  let tradeId = 0;
  let pendingDividend = 0;

  if (params.initialShares > 0 && params.initialPrice > 0 && bars.length > 0) {
    const ind0 = indicators.get(bars[0].date);
    if (ind0 && ind0.atr !== null && ind0.atr > 0) {
      const stopPrice = params.initialPrice - params.stopAtrMult * ind0.atr;
      state = {
        phase: 'openPosition',
        entryDate: bars[0].date,
        entryIndex: 0,
        entryPrice: params.initialPrice,
        stopPrice,
        shares: params.initialShares,
        midBand: ind0.middleBand,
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
        const midBand: number = state.midBand;
        const atr: number = state.atr;
        const entryPrice = bar.open + params.slippage; // buying at ask
        const stopDist: number = params.stopAtrMult * atr;
        const stopPrice: number = entryPrice - stopDist; // stop below entry

        const shares = Math.floor(params.riskPerTrade / stopDist);

        if (shares === 0) {
          addLog(logEntries, i, bar.date, 'SKIP_SHARES',
            `ATR ${atr.toFixed(4)} too large; shares=0`);
          state = { phase: 'idle' };
        } else if ((midBand - entryPrice) / stopDist < 1) {
          addLog(logEntries, i, bar.date, 'SKIP_RR',
            `R/R (${((midBand - entryPrice) / stopDist).toFixed(2)}) < 1`);
          state = { phase: 'idle' };
        } else {
          addLog(logEntries, i, bar.date, 'ENTRY',
            `Long ${shares} @ ${entryPrice.toFixed(2)}, stop ${stopPrice.toFixed(2)}, midTarget ${midBand.toFixed(2)}`);
          state = {
            phase: 'openPosition',
            entryDate: bar.date,
            entryIndex: i,
            entryPrice,
            stopPrice,
            shares,
            midBand,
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

      // Per-bar dividend (long position receives dividend on ex-date)
      const divPerShare = dividends.get(bar.date) ?? 0;
      if (divPerShare > 0) {
        pendingDividend -= pos.shares * divPerShare; // negative = income
      }

      let exitPrice: number | null = null;
      let exitReason: TradeRecord['exitReason'] | null = null;
      let exitEvent: LogEvent = 'STOP';

      // Priority 1: stop loss (gap down through stop)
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

      // Priority 2: pending exit from previous bar's close (target / time stop)
      if (exitPrice === null && pos.pendingExit !== null) {
        exitPrice = bar.open - params.slippage; // selling at bid
        exitReason = pos.pendingExit;
        exitEvent = pos.pendingExit === 'target' ? 'TARGET' : 'TIME_STOP';
        addLog(logEntries, i, bar.date, exitEvent,
          `${pos.pendingExit === 'target' ? 'Target' : 'Time stop'} fill at open ${exitPrice.toFixed(2)}`);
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
        const trade = closePosition(
          pos, bar, i, exitPrice, exitReason,
          pendingDividend, params, tradeId++
        );
        equity += trade.netPnl;
        trades.push(trade);
        pendingDividend = 0;
        state = !isLastBar ? tryNewSetup(bar, ind, params, logEntries, i) : { phase: 'idle' };
        equityCurve.push({ date: bar.date, equity });
        continue;
      }

      // No exit: check for pending exit conditions at close
      if (ind) {
        if (pos.pendingExit === null && bar.close >= ind.middleBand) {
          pos.pendingExit = 'target';
          addLog(logEntries, i, bar.date, 'TARGET',
            `Close ${bar.close.toFixed(2)} >= midBand ${ind.middleBand.toFixed(2)}; will exit next open`);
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

    // ── 3. AWAITING TRIGGER ───────────────────────────────────────────────
    if (state.phase === 'awaitingTrigger') {
      const st: Extract<LongPhase, { phase: 'awaitingTrigger' }> = state;

      if (!ind) {
        equityCurve.push({ date: bar.date, equity });
        continue;
      }

      // New setup bar on this bar → restart count
      if (checkSetup(bar, ind, params)) {
        addLog(logEntries, i, bar.date, 'SETUP', `Restart: ${setupLogDetail(bar, ind, params)}`);
        state = {
          phase: 'awaitingTrigger',
          setupDate: bar.date,
          lowerBand: ind.lowerBand,
          midBand: ind.middleBand,
          atr: ind.atr ?? st.atr,
          count: 0,
        };
        equityCurve.push({ date: bar.date, equity });
        continue;
      }

      st.count += 1;

      if (st.count > params.triggerWindow) {
        addLog(logEntries, i, bar.date, 'IDLE',
          `Missed trigger (${st.count} > ${params.triggerWindow} bars since setup ${st.setupDate})`);
        state = { phase: 'idle' };
        // Fall through to IDLE → setup scan below
      } else if (!isLastBar && bar.close > ind.lowerBand) {
        // Trigger bar — check ADX veto (downtrend blocks longs)
        const adxVeto =
          params.useAdxVeto &&
          ind.adx !== null &&
          ind.plusDI !== null &&
          ind.minusDI !== null &&
          ind.adx > params.adxThreshold &&
          ind.minusDI > ind.plusDI;

        if (adxVeto) {
          addLog(logEntries, i, bar.date, 'VETO',
            `ADX ${ind.adx?.toFixed(1)} > ${params.adxThreshold} and -DI ${ind.minusDI?.toFixed(1)} > +DI ${ind.plusDI?.toFixed(1)}`);
          state = { phase: 'idle' };
        } else {
          addLog(logEntries, i, bar.date, 'TRIGGER',
            `Trigger: close ${bar.close.toFixed(2)} > LB ${ind.lowerBand.toFixed(2)}; pending entry next bar`);
          state = {
            phase: 'pendingEntry',
            triggerDate: bar.date,
            midBand: ind.middleBand,
            atr: ind.atr ?? st.atr,
          };
        }
        equityCurve.push({ date: bar.date, equity });
        continue;
      } else {
        equityCurve.push({ date: bar.date, equity });
        continue;
      }
    }

    // ── 4. IDLE: scan for setup ───────────────────────────────────────────
    if (state.phase === 'idle' && !isLastBar) {
      state = tryNewSetup(bar, ind, params, logEntries, i);
    }

    equityCurve.push({ date: bar.date, equity });
  }

  let recommendation: import('./SimulatorTypes').Recommendation = null;
  if (state.phase === 'openPosition') {
    recommendation = state.pendingExit !== null ? 'sell' : 'hold';
  } else if (state.phase === 'awaitingTrigger' || state.phase === 'pendingEntry') {
    recommendation = 'buy';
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
    recommendation,
  };
}
