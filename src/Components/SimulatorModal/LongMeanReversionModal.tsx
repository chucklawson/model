import { useState, useEffect, useCallback, useRef } from 'react';
import { X } from 'lucide-react';
import type { SimulatorParams, SimResult, LogEntry } from '../../Lib/Simulators/SimulatorTypes';
import type { AdjBar } from '../../Lib/Simulators/SimulatorTypes';
import { runLongSimulation } from '../../Lib/Simulators/LongSimulatorEngine';
import { computeIndicators } from '../../Lib/Simulators/SimulatorIndicators';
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

function computeSetupLines(
  log: LogEntry[],
  currentIndex: number,
  entryColor: string
): { date: string; color: string }[] {
  const colorMap = new Map<string, string>();
  let pendingSetupDate: string | null = null;
  for (const entry of log) {
    if (entry.barIndex > currentIndex) break;
    if (entry.event === 'SETUP') {
      if (pendingSetupDate !== null) colorMap.set(pendingSetupDate, '#ffffff');
      pendingSetupDate = entry.date;
      colorMap.set(entry.date, '#ffffff');
    } else if (entry.event === 'ENTRY' && pendingSetupDate !== null) {
      colorMap.set(pendingSetupDate, entryColor);
      pendingSetupDate = null;
    } else if ((entry.event === 'IDLE' || entry.event === 'VETO') && pendingSetupDate !== null) {
      pendingSetupDate = null;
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
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const runStartRef = useRef<number | null>(null);
  const playStartRef = useRef<number | null>(null);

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

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setCurrentIndex(0);
  }, []);

  const totalBars = result?.bars.length ?? 0;
  const setupLines = showSetupLines && result
    ? computeSetupLines(result.log, currentIndex, '#22c55e')
    : [];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-stretch justify-stretch overflow-hidden">
      <div className="flex flex-col w-full h-full bg-slate-900 text-white overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-800 border-b border-slate-700 flex-shrink-0">
          <h2 className="text-lg font-bold text-cyan-300">Long Mean Reversion Simulator</h2>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-700 rounded-lg transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-1 min-h-0 overflow-hidden">

          {/* Left: Input panel */}
          <div className="overflow-y-auto flex-shrink-0 p-3">
            <LongSimulatorInputPanel onRun={handleRun} loading={loading} />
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
