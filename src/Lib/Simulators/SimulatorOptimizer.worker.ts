/// <reference lib="webworker" />

import { runSimulation } from './SimulatorEngine';
import { runLongSimulation } from './LongSimulatorEngine';
import type { SimulatorParams, AdjBar, BarIndicators } from './SimulatorTypes';

interface WorkerInput {
  adjBars: AdjBar[];
  indicatorsEntries: [string, BarIndicators][];
  dividendsEntries: [string, number][];
  paramsBatch: SimulatorParams[];
  isLong: boolean;
}

interface WorkerResult {
  params: SimulatorParams;
  totalNetPnl: number;
  tradeCount: number;
}

self.onmessage = (e: MessageEvent<WorkerInput>) => {
  const { adjBars, indicatorsEntries, dividendsEntries, paramsBatch, isLong } = e.data;
  const indicators = new Map<string, BarIndicators>(indicatorsEntries);
  const dividends = new Map<string, number>(dividendsEntries);

  const results: WorkerResult[] = paramsBatch.map(params => {
    const result = isLong
      ? runLongSimulation(adjBars, indicators, dividends, params)
      : runSimulation(adjBars, indicators, dividends, params);
    const totalNetPnl = result.trades.reduce((sum, t) => sum + t.netPnl, 0);
    return { params, totalNetPnl, tradeCount: result.trades.length };
  });

  self.postMessage({ results });
};
