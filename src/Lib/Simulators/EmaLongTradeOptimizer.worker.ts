/// <reference lib="webworker" />
import type { EmaLongTradeSimulatorParams } from './EmaSimulatorTypes';
import type { BarIndicators, AdjBar } from './SimulatorTypes';
import type HistoricalPriceFull_V3 from '../HistoricalPriceFull_V3';
import { computeEmaIndicators } from './EmaSimulatorIndicators';
import { runEmaLongTradeSimulation } from './EmaLongTradeSimulatorEngine';

interface WorkerInput {
  warmupAndDisplay: HistoricalPriceFull_V3[];
  displayStartDate: string;
  dividendsEntries: [string, number][];
  paramsBatch: EmaLongTradeSimulatorParams[];
}

interface WorkerResult {
  params: EmaLongTradeSimulatorParams;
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
    const result = runEmaLongTradeSimulation(adjBars, indicators, dividends, params);
    // Use finalEquity - startingEquity so unrealized position value at EOT is included in ranking
    const totalNetPnl = result.finalEquity - result.startingEquity;
    return { params, totalNetPnl, tradeCount: result.trades.length };
  });

  self.postMessage({ results });
};
