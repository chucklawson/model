import { useState, useEffect, useCallback, useRef } from 'react';
import { X } from 'lucide-react';
import type { LogEntry } from '../../Lib/Simulators/SimulatorTypes';
import type { DeepRegressionParams, DeepRegressionResult } from '../../Lib/Simulators/DeepRegressionTypes';
import { runDeepRegression } from '../../Lib/Simulators/DeepRegressionEngine';
import { useSimulatorData } from '../../hooks/useSimulatorData';
import DeepRegressionInputPanel from './DeepRegressionInputPanel';
import DeepRegressionPeriodChart from './DeepRegressionPeriodChart';
import SimulatorControls from './SimulatorControls';
import SimulatorPriceChart from './SimulatorPriceChart';
import SimulatorIndicatorPanels from './SimulatorIndicatorPanels';
import SimulatorEquityCurve from './SimulatorEquityCurve';
import SimulatorTradeTable from './SimulatorTradeTable';
import SimulatorDecisionLog from './SimulatorDecisionLog';
import SimulatorSummary from './SimulatorSummary';
import SimulatorStateDisplay from './SimulatorStateDisplay';

const EXIT_EVENTS = new Set(['STOP', 'STOP_GAP', 'EMA_SELL', 'TIME_STOP', 'END_OF_TEST']);

function computeEventLines(
  log: LogEntry[],
  currentIndex: number,
): { date: string; color: string }[] {
  const colorMap = new Map<string, string>();
  for (const entry of log) {
    if (entry.barIndex > currentIndex) break;
    if (entry.event === 'EMA_BUY') {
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

function daysBetween(a: string, b: string): number {
  return Math.ceil((new Date(b).getTime() - new Date(a).getTime()) / 86_400_000);
}

function subtractCalendarDays(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

interface Props {
  onClose: () => void;
}

export default function DeepRegressionModal({ onClose }: Props) {
  const { adjustedData, dividends, loading, error, fetch } = useSimulatorData();
  const [result, setResult] = useState<DeepRegressionResult | null>(null);
  const [currentParams, setCurrentParams] = useState<DeepRegressionParams | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(500);
  const [showSetupLines, setShowSetupLines] = useState(false);
  const [simDurationMs, setSimDurationMs] = useState<number | null>(null);
  const [playDurationMs, setPlayDurationMs] = useState<number | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const runStartRef = useRef<number | null>(null);
  const playStartRef = useRef<number | null>(null);
  const deepRegAfterFetchRef = useRef<boolean>(false);

  useEffect(() => {
    if (!adjustedData || !currentParams || !deepRegAfterFetchRef.current) return;
    deepRegAfterFetchRef.current = false;
    setRunError(null);

    const params = currentParams;
    runDeepRegression(
      adjustedData,
      dividends,
      params,
      (done, total) => setProgress({ done, total }),
    ).then(deepResult => {
      const totalMs = runStartRef.current != null
        ? Math.round(performance.now() - runStartRef.current)
        : null;
      setSimDurationMs(totalMs);
      setResult(deepResult);
      setCurrentIndex(0);
      setIsPlaying(false);
      setIsRunning(false);
    }).catch(err => {
      setRunError(err instanceof Error ? err.message : 'Deep Regression error');
      setIsRunning(false);
    });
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
    if (result && currentIndex >= result.bars.length - 1 && playStartRef.current != null) {
      setPlayDurationMs(Math.round(performance.now() - playStartRef.current));
      playStartRef.current = null;
    }
  }, [currentIndex, result]);

  const handleRun = useCallback((params: DeepRegressionParams) => {
    setCurrentParams(params);
    setResult(null);
    setRunError(null);
    setSimDurationMs(null);
    setPlayDurationMs(null);
    setIsPlaying(false);
    setIsRunning(true);
    setProgress({ done: 0, total: 0 });
    deepRegAfterFetchRef.current = true;
    runStartRef.current = performance.now();

    // Need N-1 bars for the first rolling window + 3×periodHigh for EMA warmup.
    // 3× reduces residual to < 0.1%, matching standalone optimizer convergence.
    // Multiply trading days by 1.5 to convert to calendar days + buffer.
    // useSimulatorData adds another 210 days on top.
    const targetCalDays = daysBetween(params.startDate, params.endDate);
    const warmupCalDays = Math.ceil(params.periodHigh * 4.5); // 3× period → calendar
    const extraDays = Math.ceil(targetCalDays + warmupCalDays + 100);
    const deepFetchStart = subtractCalendarDays(params.startDate, extraDays);

    fetch(params.ticker, deepFetchStart, params.endDate);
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

        <div className="flex items-center justify-between px-4 py-3 bg-slate-800 border-b border-slate-700 flex-shrink-0">
          <h2 className="text-lg font-bold text-purple-300">Deep Regression Simulator</h2>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-700 rounded-lg transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="flex flex-1 min-h-0 overflow-hidden">

          <div className="overflow-y-auto flex-shrink-0 p-3">
            <DeepRegressionInputPanel
              onRun={handleRun}
              loading={loading}
              running={isRunning}
            />
          </div>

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

            {isRunning && !loading && (
              <div className="bg-slate-800 rounded-lg px-4 py-3 text-sm flex-shrink-0">
                <div className="flex justify-between text-slate-300 mb-1.5">
                  <span>
                    Analyzing day {progress.done} of {progress.total}
                    {currentParams ? ` — ${currentParams.ticker} ${currentParams.startDate} → ${currentParams.endDate}` : ''}
                  </span>
                </div>
                <div className="w-full bg-slate-700 rounded-full h-2">
                  <div
                    className="bg-purple-500 h-2 rounded-full transition-all"
                    style={{ width: progress.total > 0 ? `${(progress.done / progress.total) * 100}%` : '0%' }}
                  />
                </div>
                <div className="text-xs text-slate-500 mt-1.5">
                  This may take 10–30 seconds for multi-year periods. Smaller step sizes take longer.
                </div>
              </div>
            )}

            {result && (
              <>
                <div className="bg-slate-800 rounded-lg px-4 py-2.5 flex items-center gap-3 flex-shrink-0">
                  <span className="text-xs text-slate-400 uppercase tracking-wide">Selected by Deep Regression</span>
                  <span className="text-purple-300 font-bold text-lg">EMA Period {result.modalPeriod}</span>
                  <span className="text-slate-500 text-xs">
                    ({result.modalPeriodCount} of {result.dailyOptimal.length} windows)
                  </span>
                </div>

                <SimulatorStateDisplay log={result.log} currentIndex={currentIndex} />

                <SimulatorSummary
                  result={result}
                  currentIndex={currentIndex}
                  buySlope={currentParams?.buySlope}
                  sellSlope={currentParams?.sellSlope}
                />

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

                <SimulatorPriceChart
                  bars={result.bars}
                  indicators={result.indicators}
                  trades={result.trades}
                  currentIndex={currentIndex}
                  setupLines={setupLines}
                />

                <SimulatorIndicatorPanels
                  bars={result.bars}
                  indicators={result.indicators}
                  currentIndex={currentIndex}
                  setupLines={setupLines}
                />

                <DeepRegressionPeriodChart
                  dailyOptimal={result.dailyOptimal}
                  currentIndex={currentIndex}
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

            {!result && !loading && !isRunning && !error && !runError && (
              <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">
                Enter parameters and click Run Deep Regression to begin.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
