import { useState, useEffect, useCallback, useRef } from 'react';
import { X } from 'lucide-react';
import type { SimulatorParams, SimResult, LogEntry } from '../../Lib/Simulators/SimulatorTypes';
import type { AdjBar } from '../../Lib/Simulators/SimulatorTypes';
import { runLongSimulation } from '../../Lib/Simulators/LongSimulatorEngine';
import { computeIndicators } from '../../Lib/Simulators/SimulatorIndicators';
import { runOptimizer } from '../../Lib/Simulators/SimulatorOptimizer';
import type { OptimizerResult } from '../../Lib/Simulators/SimulatorOptimizer';
import { useSimulatorData } from '../../hooks/useSimulatorData';
import LongSimulatorInputPanel from './LongSimulatorInputPanel';
import SimulatorControls from './SimulatorControls';
import SimulatorPriceChart from './SimulatorPriceChart';
import SimulatorIndicatorPanels from './SimulatorIndicatorPanels';
import SimulatorEquityCurve from './SimulatorEquityCurve';
import SimulatorTradeTable from './SimulatorTradeTable';
import SimulatorDecisionLog from './SimulatorDecisionLog';
import SimulatorSummary from './SimulatorSummary';
import SimulatorStateDisplay from './SimulatorStateDisplay';

const EXIT_EVENTS = new Set(['STOP', 'STOP_GAP', 'TARGET', 'TIME_STOP', 'END_OF_TEST']);

function computeEventLines(
  log: LogEntry[],
  currentIndex: number,
): { date: string; color: string }[] {
  const colorMap = new Map<string, string>();
  for (const entry of log) {
    if (entry.barIndex > currentIndex) break;
    if (entry.event === 'TRIGGER') {
      if (!colorMap.has(entry.date)) colorMap.set(entry.date, '#ffffff');
    } else if (entry.event === 'ENTRY') {
      colorMap.set(entry.date, '#22c55e');
    } else if (EXIT_EVENTS.has(entry.event)) {
      if (colorMap.get(entry.date) !== '#22c55e') {
        colorMap.set(entry.date, '#a855f7');
      }
    }
  }
  return Array.from(colorMap.entries()).map(([date, color]) => ({ date, color }));
}

interface Props {
  onClose: () => void;
}

export default function LongMeanReversionModal({ onClose }: Props) {
  const { adjustedData, dividends, loading, error, fetch } = useSimulatorData();
  const [result, setResult] = useState<SimResult | null>(null);
  const [currentParams, setCurrentParams] = useState<SimulatorParams | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(500);
  const [showSetupLines, setShowSetupLines] = useState(false);
  const [simDurationMs, setSimDurationMs] = useState<number | null>(null);
  const [playDurationMs, setPlayDurationMs] = useState<number | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [optimizerProgress, setOptimizerProgress] = useState({ done: 0, total: 0 });
  const [optimizerResults, setOptimizerResults] = useState<OptimizerResult[] | null>(null);
  const [optimizerToggles, setOptimizerToggles] = useState<SimulatorParams | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const runStartRef = useRef<number | null>(null);
  const playStartRef = useRef<number | null>(null);
  const optimizeAfterFetchRef = useRef(false);

  // Run the engine whenever data arrives for the submitted params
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

      const indicators = computeIndicators(adjustedData, displayRange, currentParams);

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

      if (optimizeAfterFetchRef.current) {
        optimizeAfterFetchRef.current = false;
        runOptimizer(adjBars, indicators, dividends, currentParams, true, (done, total) => {
          setOptimizerProgress({ done, total });
        }).then(results => {
          setOptimizerResults(results);
          setIsOptimizing(false);
          if (results.length > 0) {
            setOptimizerToggles(results[0].params);
            setCurrentParams(results[0].params);
          }
        }).catch(err => {
          setRunError(err instanceof Error ? err.message : 'Optimizer error');
          setIsOptimizing(false);
        });
        return;
      }

      const simResult = runLongSimulation(adjBars, indicators, dividends, currentParams);
      const totalMs = runStartRef.current !== null
        ? Math.round(performance.now() - runStartRef.current)
        : null;
      setSimDurationMs(totalMs);
      setResult(simResult);
      setCurrentIndex(0);
      setIsPlaying(false);
    } catch (err) {
      setRunError(err instanceof Error ? err.message : 'Simulation error');
    }
  }, [adjustedData, dividends, currentParams]);

  // Playback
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

  // Capture playback duration when the last bar is reached
  useEffect(() => {
    if (result && currentIndex >= result.bars.length - 1 && playStartRef.current !== null) {
      setPlayDurationMs(Math.round(performance.now() - playStartRef.current));
      playStartRef.current = null;
    }
  }, [currentIndex, result]);

  const handleRun = useCallback((params: SimulatorParams) => {
    setCurrentParams(params);
    setResult(null);
    setSimDurationMs(null);
    setPlayDurationMs(null);
    setIsPlaying(false);
    runStartRef.current = performance.now();
    fetch(params.ticker, params.startDate, params.endDate);
  }, [fetch]);

  const handleMaximizeProfit = useCallback((params: SimulatorParams) => {
    optimizeAfterFetchRef.current = true;
    setCurrentParams(params);
    setResult(null);
    setOptimizerResults(null);
    setIsOptimizing(true);
    setOptimizerProgress({ done: 0, total: 0 });
    runStartRef.current = performance.now();
    fetch(params.ticker, params.startDate, params.endDate);
  }, [fetch]);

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
          <h2 className="text-lg font-bold text-cyan-300">Long Mean Reversion Simulator</h2>
          <div className="flex items-center gap-3">
            {result?.recommendation === 'buy' && (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-green-600 text-white tracking-wide">BUY</span>
            )}
            {result?.recommendation === 'hold' && (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-600 text-white tracking-wide">HOLD</span>
            )}
            {result?.recommendation === 'sell' && (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-cyan-600 text-white tracking-wide">SELL</span>
            )}
            <button onClick={onClose} className="p-1.5 hover:bg-slate-700 rounded-lg transition-colors">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex flex-1 min-h-0 overflow-hidden">

          {/* Left: Input panel */}
          <div className="overflow-y-auto flex-shrink-0 p-3">
            <LongSimulatorInputPanel
              onRun={handleRun}
              onMaximizeProfit={handleMaximizeProfit}
              loading={loading}
              optimizing={isOptimizing}
              optimizerToggles={optimizerToggles}
            />
          </div>

          {/* Right: Charts + controls */}
          <div className="flex flex-col flex-1 min-w-0 p-3 gap-2 overflow-y-auto">

            {/* Error / status messages */}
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

            {/* Optimizer progress */}
            {isOptimizing && (
              <div className="bg-slate-800 rounded-lg px-4 py-3 text-sm flex-shrink-0">
                <div className="flex justify-between text-slate-300 mb-1.5">
                  <span>Optimizing… {optimizerProgress.done} / {optimizerProgress.total} combinations</span>
                </div>
                <div className="w-full bg-slate-700 rounded-full h-2">
                  <div
                    className="bg-amber-400 h-2 rounded-full transition-all"
                    style={{ width: optimizerProgress.total > 0 ? `${(optimizerProgress.done / optimizerProgress.total) * 100}%` : '0%' }}
                  />
                </div>
              </div>
            )}

            {/* Optimizer results */}
            {optimizerResults && !isOptimizing && (
              <div className="bg-slate-800 rounded-lg p-3 text-xs flex-shrink-0">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-amber-300 font-bold">
                    Optimizer Results — {optimizerResults.length} combinations tested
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
                      <th className="pb-1 pr-3">BB</th>
                      <th className="pb-1 pr-3">RSI</th>
                      <th className="pb-1 pr-3">Stch</th>
                      <th className="pb-1 pr-3">ADX</th>
                      <th className="pb-1 pr-3">MA</th>
                      <th className="pb-1 pr-3">EMA</th>
                      <th className="pb-1 pr-3 text-right">Net P&amp;L</th>
                      <th className="pb-1 pr-3 text-right">Trades</th>
                      <th className="pb-1"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {optimizerResults.slice(0, 5).map((r, i) => (
                      <tr key={i} className={`border-b border-slate-700/50 ${i === 0 ? 'text-amber-200' : 'text-slate-300'}`}>
                        <td className="py-1 pr-3">{r.params.useBb ? '✓' : '✗'}</td>
                        <td className="py-1 pr-3">{r.params.useRsi ? '✓' : '✗'}</td>
                        <td className="py-1 pr-3">{r.params.useStoch ? '✓' : '✗'}</td>
                        <td className="py-1 pr-3">{r.params.useAdxVeto ? '✓' : '✗'}</td>
                        <td className="py-1 pr-3">{r.params.useMaTrend ? '✓' : '✗'}</td>
                        <td className="py-1 pr-3">{r.params.useEma ? '✓' : '✗'}</td>
                        <td className={`py-1 pr-3 text-right font-mono ${r.totalNetPnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                          {r.totalNetPnl >= 0 ? '+' : ''}{r.totalNetPnl.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
                        </td>
                        <td className="py-1 pr-3 text-right">{r.tradeCount}</td>
                        <td className="py-1">
                          {i === 0 ? (
                            <span className="text-amber-400">← applied</span>
                          ) : (
                            <button
                              onClick={() => {
                                setOptimizerToggles(r.params);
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
                {/* State display */}
                <SimulatorStateDisplay log={result.log} currentIndex={currentIndex} />

                {/* Summary stats */}
                <SimulatorSummary result={result} currentIndex={currentIndex} />

                {/* Playback controls */}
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

                {/* Price chart */}
                <SimulatorPriceChart
                  bars={result.bars}
                  indicators={result.indicators}
                  trades={result.trades}
                  currentIndex={currentIndex}
                  setupLines={setupLines}
                />

                {/* Indicator panels */}
                <SimulatorIndicatorPanels
                  bars={result.bars}
                  indicators={result.indicators}
                  currentIndex={currentIndex}
                  setupLines={setupLines}
                />

                {/* Equity curve */}
                <SimulatorEquityCurve
                  equityCurve={result.equityCurve}
                  startingEquity={result.startingEquity}
                  currentIndex={currentIndex}
                />

                {/* Two-column bottom section */}
                <div className="grid grid-cols-2 gap-3 min-h-0">
                  <SimulatorDecisionLog log={result.log} currentIndex={currentIndex} />
                  <SimulatorTradeTable trades={result.trades} currentIndex={currentIndex} />
                </div>
              </>
            )}

            {!result && !loading && !error && !runError && (
              <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">
                Enter parameters and click Run Simulation to begin.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
