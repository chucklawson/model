/// <reference lib="webworker" />
import type { EmaSimulatorParams } from './EmaSimulatorTypes';
import type { BarIndicators, AdjBar } from './SimulatorTypes';
import type HistoricalPriceFull_V3 from '../HistoricalPriceFull_V3';
import { computeEmaIndicators } from './EmaSimulatorIndicators';
import { runEmaLongShortSimulation } from './EmaLongShortSimulatorEngine';

interface WorkerInput {
  warmupAndDisplay: HistoricalPriceFull_V3[];
  displayStartDate: string;
  dividendsEntries: [string, number][];
  paramsBatch: EmaSimulatorParams[];
}

interface WorkerResult {
  params: EmaSimulatorParams;
  totalNetPnl: number;
  tradeCount: number;
}

self.onmessage = (e: MessageEvent<WorkerInput>) => {
  const { warmupAndDisplay, displayStartDate, dividendsEntries, paramsBatch } = e.data;
  const dividends = new Map<string, number>(dividendsEntries);
  const displayRange = warmupAndDisplay.filter(b => b.date >= displayStartDate);
  const adjBars: AdjBar[] = displayRange.map(b => ({
    date: b.date,
    open: b.open,
    high: b.high,
    low: b.low,
    close: b.close,
    volume: b.volume,
  }));

  const results: WorkerResult[] = paramsBatch.map(params => {
    const indicators: Map<string, BarIndicators> = computeEmaIndicators(warmupAndDisplay, displayRange, params);
    if (indicators.size === 0) return { params, totalNetPnl: 0, tradeCount: 0 };
    const result = runEmaLongShortSimulation(adjBars, indicators, dividends, params);
    const totalNetPnl = result.trades.reduce((s, t) => s + t.netPnl, 0);
    return { params, totalNetPnl, tradeCount: result.trades.length };
  });

  self.postMessage({ results });
};
