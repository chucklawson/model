import type { EmaLongTradeSimulatorParams } from './EmaSimulatorTypes';
import type HistoricalPriceFull_V3 from '../HistoricalPriceFull_V3';

export interface EmaLongTradeOptimizerResult {
  params: EmaLongTradeSimulatorParams;
  totalNetPnl: number;
  tradeCount: number;
}

export async function runEmaLongTradeOptimizer(
  warmupAndDisplay: HistoricalPriceFull_V3[],
  dividends: Map<string, number>,
  baseParams: EmaLongTradeSimulatorParams,
  periodLow: number,
  periodHigh: number,
  periodStep: number,
  onProgress: (done: number, total: number) => void,
  optimizePct = false,
  pctHigh = 100,
): Promise<EmaLongTradeOptimizerResult[]> {
  const paramsBatch: EmaLongTradeSimulatorParams[] = [];
  if (optimizePct) {
    for (let p = periodLow; p <= periodHigh; p += periodStep) {
      for (let t = 0; t <= pctHigh; t += 5) {
        paramsBatch.push({ ...baseParams, emaPeriod: p, tradePct: t });
      }
    }
  } else {
    for (let p = periodLow; p <= periodHigh; p += periodStep) {
      paramsBatch.push({ ...baseParams, emaPeriod: p });
    }
  }

  const total = paramsBatch.length;
  if (total === 0) return [];

  const workerCount = Math.min(navigator.hardwareConcurrency ?? 4, total);
  const chunkSize = Math.ceil(total / workerCount);
  const dividendsEntries = Array.from(dividends.entries());

  let completed = 0;

  const promises = Array.from({ length: workerCount }, (_, i) => {
    const chunk = paramsBatch.slice(i * chunkSize, (i + 1) * chunkSize);
    if (chunk.length === 0) return Promise.resolve<EmaLongTradeOptimizerResult[]>([]);

    return new Promise<EmaLongTradeOptimizerResult[]>((resolve, reject) => {
      const worker = new Worker(
        new URL('./EmaLongTradeOptimizer.worker.ts', import.meta.url),
        { type: 'module' },
      );
      worker.postMessage({
        warmupAndDisplay,
        displayStartDate: baseParams.startDate,
        dividendsEntries,
        paramsBatch: chunk,
      });
      worker.onmessage = (e: MessageEvent<{ results: EmaLongTradeOptimizerResult[] }>) => {
        completed += chunk.length;
        onProgress(completed, total);
        worker.terminate();
        resolve(e.data.results);
      };
      worker.onerror = (err) => {
        worker.terminate();
        reject(err);
      };
    });
  });

  const all = (await Promise.all(promises)).flat();
  return all.sort((a, b) => {
    const pnlDiff = b.totalNetPnl - a.totalNetPnl;
    if (pnlDiff !== 0) return pnlDiff;
    const periodDiff = a.params.emaPeriod - b.params.emaPeriod;
    if (periodDiff !== 0) return periodDiff;
    return a.params.tradePct - b.params.tradePct;
  });
}
