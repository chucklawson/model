import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { X } from 'lucide-react';
import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../../amplify/data/resource';
import type { SimResult, LogEntry } from '../../Lib/Simulators/SimulatorTypes';
import type { AdjBar } from '../../Lib/Simulators/SimulatorTypes';
import type { EmaLongTradeSimulatorParams } from '../../Lib/Simulators/EmaSimulatorTypes';
import { runEmaLongTradeSimulation } from '../../Lib/Simulators/EmaLongTradeSimulatorEngine';
import { computeEmaIndicators } from '../../Lib/Simulators/EmaSimulatorIndicators';
import { runEmaLongTradeOptimizer } from '../../Lib/Simulators/EmaLongTradeOptimizer';
import type { EmaLongTradeOptimizerResult } from '../../Lib/Simulators/EmaLongTradeOptimizer';
import { useSimulatorData } from '../../hooks/useSimulatorData';
import { useSnapshot } from '../../contexts/SnapshotContext';
import type { TickerLot } from '../../types';
import EmaLongTradeSimulatorInputPanel from './EmaLongTradeSimulatorInputPanel';
import SimulatorControls from './SimulatorControls';
import SimulatorPriceChart from './SimulatorPriceChart';
import SimulatorIndicatorPanels from './SimulatorIndicatorPanels';
import SimulatorEquityCurve from './SimulatorEquityCurve';
import SimulatorTradeTable from './SimulatorTradeTable';
import SimulatorDecisionLog from './SimulatorDecisionLog';
import SimulatorSummary from './SimulatorSummary';
import SimulatorStateDisplay from './SimulatorStateDisplay';
import logger from '../../utils/logger';

const client = generateClient<Schema>();

const EXIT_EVENTS = new Set(['STOP', 'STOP_GAP', 'TIME_STOP', 'END_OF_TEST']);

function computeEventLines(
  log: LogEntry[],
  currentIndex: number,
): { date: string; color: string }[] {
  const colorMap = new Map<string, string>();
  for (const entry of log) {
    if (entry.barIndex > currentIndex) break;
    if (entry.event === 'EMA_BUY') {
      if (!colorMap.has(entry.date)) colorMap.set(entry.date, '#86efac');
    } else if (entry.event === 'EMA_SELL_PARTIAL') {
      colorMap.set(entry.date, '#f97316');
    } else if (entry.event === 'EMA_REINVEST') {
      colorMap.set(entry.date, '#38bdf8');
    } else if (entry.event === 'ENTRY') {
      if (!colorMap.has(entry.date)) colorMap.set(entry.date, '#22c55e');
    } else if (EXIT_EVENTS.has(entry.event)) {
      if (colorMap.get(entry.date) !== '#22c55e' &&
          colorMap.get(entry.date) !== '#f97316' &&
          colorMap.get(entry.date) !== '#38bdf8') {
        colorMap.set(entry.date, '#a855f7');
      }
    }
  }
  return Array.from(colorMap.entries()).map(([date, color]) => ({ date, color }));
}

interface Props {
  onClose: () => void;
}

export default function EmaLongTradeSimulatorModal({ onClose }: Props) {
  const { adjustedData, dividends, loading, error, fetch } = useSimulatorData();
  const { isSnapshotMode, snapshotLots } = useSnapshot();
  const [lots, setLots] = useState<TickerLot[]>([]);
  const [trackedTicker, setTrackedTicker] = useState('');
  const [holdingsModeActive, setHoldingsModeActive] = useState(true);
  const [result, setResult] = useState<SimResult | null>(null);
  const [currentParams, setCurrentParams] = useState<EmaLongTradeSimulatorParams | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(500);
  const [showSetupLines, setShowSetupLines] = useState(false);
  const [simDurationMs, setSimDurationMs] = useState<number | null>(null);
  const [playDurationMs, setPlayDurationMs] = useState<number | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [optimizerProgress, setOptimizerProgress] = useState({ done: 0, total: 0 });
  const [optimizerResults, setOptimizerResults] = useState<EmaLongTradeOptimizerResult[] | null>(null);
  const [optimizerPeriod, setOptimizerPeriod] = useState<number | null>(null);
  const [optimizerTradePct, setOptimizerTradePct] = useState<number | null>(null);
  const [optimizePctActive, setOptimizePctActive] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const runStartRef = useRef<number | null>(null);
  const playStartRef = useRef<number | null>(null);
  const optimizeAfterFetchRef = useRef<{ periodLow: number; periodHigh: number; periodStep: number; optimizePct: boolean } | null>(null);

  useEffect(() => {
    if (isSnapshotMode) {
      setLots(snapshotLots);
      return;
    }
    const sub = client.models.TickerLot.observeQuery().subscribe({
      next: ({ items }) => {
        setLots(items
          .filter(item => item !== null)
          .map(item => ({
            id: item.id,
            ticker: item.ticker,
            shares: item.shares,
            costPerShare: item.costPerShare,
            purchaseDate: item.purchaseDate,
            portfolios: (item.portfolios ?? []).filter((p: string | null): p is string => p !== null),
            calculateAccumulatedProfitLoss: item.calculateAccumulatedProfitLoss ?? true,
            isDividend: item.isDividend ?? false,
            isShort: item.isShort ?? false,
            baseYield: item.baseYield ?? 0,
            notes: item.notes ?? '',
            totalCost: item.totalCost ?? item.shares * item.costPerShare,
          }))
        );
      },
      error: (err: Error) => logger.error({ error: err }, 'EmaLongTradeSimulatorModal: TickerLot subscription error'),
    });
    return () => sub.unsubscribe();
  }, [isSnapshotMode, snapshotLots]);

  const resolveSharesFromLots = useCallback((ticker: string): number => {
    const t = ticker.trim().toUpperCase();
    let longShares = 0;
    let shortShares = 0;
    for (const lot of lots) {
      if (lot.ticker.toUpperCase() === t) {
        if (lot.isShort) shortShares += lot.shares;
        else longShares += lot.shares;
      }
    }
    const net = longShares - shortShares;
    return net > 0 ? net : 0;
  }, [lots]);

  const resolvedSharesDisplay = useMemo(() => {
    if (!holdingsModeActive || !trackedTicker.trim()) return null;
    return resolveSharesFromLots(trackedTicker);
  }, [holdingsModeActive, trackedTicker, resolveSharesFromLots]);

  useEffect(() => {
    if (!adjustedData || !currentParams) return;
    setRunError(null);

    try {
      const { startDate } = currentParams;
      const displayRange = adjustedData.filter(b => b.date >= startDate);

      if (displayRange.length === 0) {
        setRunError('No bars in the selected date range.');
        return;
      }

      const indicators = computeEmaIndicators(adjustedData, displayRange, currentParams);

      if (indicators.size === 0) {
        setRunError('Not enough warm-up data for indicators. Try an earlier start date or longer range.');
        return;
      }

      const adjBars: AdjBar[] = displayRange.map(b => ({
        date: b.date,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
        volume: b.volume,
      }));

      if (optimizeAfterFetchRef.current !== null) {
        const { periodLow, periodHigh, periodStep, optimizePct } = optimizeAfterFetchRef.current;
        optimizeAfterFetchRef.current = null;

        let paramsForOptimizer = currentParams;
        if (currentParams.holdingsMode && displayRange.length > 0) {
          const firstOpen = displayRange[0].open;
          const resolvedShares = currentParams.initialShares === 0
            ? Math.floor(5000 / firstOpen)
            : currentParams.initialShares;
          paramsForOptimizer = { ...currentParams, initialShares: resolvedShares, initialPrice: firstOpen };
        }

        setOptimizePctActive(optimizePct);
        runEmaLongTradeOptimizer(adjustedData, dividends, paramsForOptimizer, periodLow, periodHigh, periodStep,
          (done, total) => setOptimizerProgress({ done, total }),
          optimizePct,
        ).then(results => {
          setOptimizerResults(results);
          setIsOptimizing(false);
          if (results.length > 0) {
            setOptimizerPeriod(results[0].params.emaPeriod);
            setOptimizerTradePct(results[0].params.tradePct);
            setCurrentParams(results[0].params);
          }
        }).catch(err => {
          setRunError(err instanceof Error ? err.message : 'Optimizer error');
          setIsOptimizing(false);
        });
        return;
      }

      let resolvedParams = currentParams;
      if (currentParams.holdingsMode && displayRange.length > 0) {
        const firstOpen = displayRange[0].open;
        const resolvedShares = currentParams.initialShares === 0
          ? Math.floor(5000 / firstOpen)
          : currentParams.initialShares;
        resolvedParams = { ...currentParams, initialShares: resolvedShares, initialPrice: firstOpen };
      }

      const simResult = runEmaLongTradeSimulation(adjBars, indicators, dividends, resolvedParams);
      const totalMs = runStartRef.current !== null
        ? Math.round(performance.now() - runStartRef.current)
        : null;
      setSimDurationMs(totalMs);
      setResult(simResult);
      setCurrentIndex(simResult.bars.length - 1);
      setIsPlaying(false);
    } catch (err) {
      setRunError(err instanceof Error ? err.message : 'Simulation error');
    }
  }, [adjustedData, dividends, currentParams]);

  useEffect(() => {
    if (!isPlaying || !result || speedMs === 0) return;

    intervalRef.current = setInterval(() => {
      setCurrentIndex(prev => {
        const next = prev + 1;
        if (next >= result.bars.length) {
          setIsPlaying(false);
          return prev;
        }
        return next;
      });
    }, speedMs);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isPlaying, speedMs, result]);

  useEffect(() => {
    if (result && currentIndex >= result.bars.length - 1 && playStartRef.current !== null) {
      setPlayDurationMs(Math.round(performance.now() - playStartRef.current));
      playStartRef.current = null;
    }
  }, [currentIndex, result]);

  const handleOptimizePeriod = useCallback((
    params: EmaLongTradeSimulatorParams,
    periodLow: number,
    periodHigh: number,
    periodStep: number,
    optimizePct: boolean,
  ) => {
    const resolved: EmaLongTradeSimulatorParams = params.holdingsMode
      ? { ...params, initialShares: resolveSharesFromLots(params.ticker), initialPrice: 0 }
      : params;
    optimizeAfterFetchRef.current = { periodLow, periodHigh, periodStep, optimizePct };
    setCurrentParams(resolved);
    setResult(null);
    setOptimizerResults(null);
    setOptimizerPeriod(null);
    setOptimizerTradePct(null);
    setIsOptimizing(true);
    setOptimizerProgress({ done: 0, total: 0 });
    runStartRef.current = performance.now();
    fetch(params.ticker, params.startDate, params.endDate);
  }, [fetch, resolveSharesFromLots]);

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setCurrentIndex(0);
  }, []);

  const totalBars = result?.bars.length ?? 0;
  const setupLines = showSetupLines && result
    ? computeEventLines(result.log, currentIndex)
    : [];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-stretch justify-stretch overflow-hidden">
      <div className="flex flex-col w-full h-full bg-slate-900 text-white overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-800 border-b border-slate-700 flex-shrink-0">
          <h2 className="text-lg font-bold text-cyan-300">EMA Long/Trade Optimizer</h2>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-700 rounded-lg transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-1 min-h-0 overflow-hidden">

          {/* Left: Input panel */}
          <div className="overflow-y-auto flex-shrink-0 p-3">
            <EmaLongTradeSimulatorInputPanel
              resolvedSharesDisplay={resolvedSharesDisplay}
              onOptimizePeriod={handleOptimizePeriod}
              onTickerChange={setTrackedTicker}
              onHoldingsModeChange={setHoldingsModeActive}
              loading={loading}
              optimizing={isOptimizing}
              optimizerPeriod={optimizerPeriod}
              optimizerTradePct={optimizerTradePct}
            />
          </div>

          {/* Right: Charts + controls */}
          <div className="flex flex-col flex-1 min-w-0 p-3 gap-2 overflow-y-auto">

            {(error || runError) && (
              <div className="bg-red-900/50 border border-red-700 rounded-lg px-4 py-2 text-red-300 text-sm">
                {error || runError}
              </div>
            )}
            {loading && (
              <div className="bg-slate-800 rounded-lg px-4 py-3 text-slate-400 text-sm">
                Fetching price data…
              </div>
            )}

            {isOptimizing && (
              <div className="bg-slate-800 rounded-lg px-4 py-3 text-sm flex-shrink-0">
                <div className="flex justify-between text-slate-300 mb-1.5">
                  <span>Optimizing… {optimizerProgress.done} / {optimizerProgress.total} {optimizePctActive ? 'combinations' : 'periods'}</span>
                </div>
                <div className="w-full bg-slate-700 rounded-full h-2">
                  <div
                    className="bg-cyan-400 h-2 rounded-full transition-all"
                    style={{ width: optimizerProgress.total > 0 ? `${(optimizerProgress.done / optimizerProgress.total) * 100}%` : '0%' }}
                  />
                </div>
              </div>
            )}

            {optimizerResults && !isOptimizing && (
              <div className="bg-slate-800 rounded-lg p-3 text-xs flex-shrink-0">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-cyan-300 font-bold">
                    {optimizePctActive
                      ? `Period + % Sweep — ${optimizerResults.length} combinations tested`
                      : `Period Sweep — ${optimizerResults.length} periods tested`}
                  </span>
                  <button
                    onClick={() => setOptimizerResults(null)}
                    className="text-slate-400 hover:text-white px-2 py-0.5 rounded hover:bg-slate-700 transition-colors"
                  >
                    Close
                  </button>
                </div>
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-700">
                      <th className="pb-1 pr-3">Period</th>
                      {optimizePctActive && <th className="pb-1 pr-3 text-right">Trade%</th>}
                      <th className="pb-1 pr-3 text-right">Net P&amp;L</th>
                      <th className="pb-1 pr-3 text-right">Trades</th>
                      <th className="pb-1"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {optimizerResults.slice(0, 10).map((r, i) => (
                      <tr key={i} className={`border-b border-slate-700/50 ${i === 0 ? 'text-cyan-200' : 'text-slate-300'}`}>
                        <td className="py-1 pr-3 font-mono font-bold">{r.params.emaPeriod}</td>
                        {optimizePctActive && (
                          <td className="py-1 pr-3 text-right font-mono">{r.params.tradePct}%</td>
                        )}
                        <td className={`py-1 pr-3 text-right font-mono ${r.totalNetPnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                          {r.totalNetPnl >= 0 ? '+' : ''}{r.totalNetPnl.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
                        </td>
                        <td className="py-1 pr-3 text-right">{r.tradeCount}</td>
                        <td className="py-1">
                          {i === 0 ? (
                            <span className="text-cyan-400">← applied</span>
                          ) : (
                            <button
                              onClick={() => {
                                setOptimizerPeriod(r.params.emaPeriod);
                                setOptimizerTradePct(r.params.tradePct);
                                setCurrentParams(r.params);
                              }}
                              className="text-cyan-400 hover:text-cyan-200 px-1.5 py-0.5 rounded hover:bg-slate-700 transition-colors"
                            >
                              Apply
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {result && (
              <>
                <SimulatorStateDisplay log={result.log} currentIndex={currentIndex} />

                <SimulatorSummary result={result} currentIndex={currentIndex} buySlope={currentParams?.buySlope} sellSlope={currentParams?.sellSlope} sellLabel="SELL" />

                <SimulatorControls
                  isPlaying={isPlaying}
                  currentIndex={currentIndex}
                  totalBars={totalBars}
                  speedMs={speedMs}
                  showSetupLines={showSetupLines}
                  simDurationMs={simDurationMs}
                  playDurationMs={playDurationMs}
                  onPlay={() => {
                    playStartRef.current = performance.now();
                    setPlayDurationMs(null);
                    if (speedMs === 0) {
                      setCurrentIndex(totalBars - 1);
                    } else {
                      if (currentIndex >= totalBars - 1) setCurrentIndex(0);
                      setIsPlaying(true);
                    }
                  }}
                  onPause={() => setIsPlaying(false)}
                  onStepForward={() => setCurrentIndex(i => Math.min(i + 1, totalBars - 1))}
                  onStepBack={() => setCurrentIndex(i => Math.max(i - 1, 0))}
                  onReset={handleReset}
                  onSpeedChange={setSpeedMs}
                  onToggleSetupLines={() => setShowSetupLines(v => !v)}
                />

                <SimulatorPriceChart
                  bars={result.bars}
                  indicators={result.indicators}
                  trades={result.trades}
                  currentIndex={currentIndex}
                  setupLines={setupLines}
                  emaPeriod={currentParams?.emaPeriod}
                />

                <SimulatorIndicatorPanels
                  bars={result.bars}
                  indicators={result.indicators}
                  currentIndex={currentIndex}
                  setupLines={setupLines}
                />

                <SimulatorEquityCurve
                  equityCurve={result.equityCurve}
                  startingEquity={result.startingEquity}
                  currentIndex={currentIndex}
                />

                <div className="grid grid-cols-2 gap-3 min-h-0">
                  <SimulatorDecisionLog log={result.log} currentIndex={currentIndex} />
                  <SimulatorTradeTable trades={result.trades} currentIndex={currentIndex} />
                </div>
              </>
            )}

            {!result && !loading && !error && !runError && !isOptimizing && (
              <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">
                Enter parameters and click Optimize Period to begin.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
