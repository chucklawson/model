import type { SimulatorParams, AdjBar, BarIndicators } from './SimulatorTypes';

export interface OptimizerResult {
  params: SimulatorParams;
  totalNetPnl: number;
  tradeCount: number;
}

const SHORT_TOGGLES: (keyof SimulatorParams)[] = ['useBb', 'useRsi', 'useStoch', 'useAdxVeto', 'useEma'];
const LONG_TOGGLES: (keyof SimulatorParams)[] = ['useBb', 'useRsi', 'useStoch', 'useAdxVeto', 'useMaTrend', 'useEma'];

export function generateCombinations(baseParams: SimulatorParams, isLong: boolean): SimulatorParams[] {
  const toggleKeys = isLong ? LONG_TOGGLES : SHORT_TOGGLES;
  const n = toggleKeys.length;
  const combinations: SimulatorParams[] = [];

  for (let mask = 1; mask < (1 << n); mask++) {
    const params: SimulatorParams = { ...baseParams };
    for (let i = 0; i < n; i++) {
      (params as unknown as Record<string, unknown>)[toggleKeys[i]] = !!(mask & (1 << i));
    }
    combinations.push(params);
  }

  return combinations;
}

export async function runOptimizer(
  adjBars: AdjBar[],
  indicators: Map<string, BarIndicators>,
  dividends: Map<string, number>,
  baseParams: SimulatorParams,
  isLong: boolean,
  onProgress: (done: number, total: number) => void,
): Promise<OptimizerResult[]> {
  const combinations = generateCombinations(baseParams, isLong);
  const total = combinations.length;
  const workerCount = Math.min(navigator.hardwareConcurrency ?? 4, total);
  const chunkSize = Math.ceil(total / workerCount);

  const indicatorsEntries = Array.from(indicators.entries());
  const dividendsEntries = Array.from(dividends.entries());

  let completed = 0;

  const promises = Array.from({ length: workerCount }, (_, i) => {
    const chunk = combinations.slice(i * chunkSize, (i + 1) * chunkSize);
    if (chunk.length === 0) return Promise.resolve<OptimizerResult[]>([]);

    return new Promise<OptimizerResult[]>((resolve, reject) => {
      const worker = new Worker(
        new URL('./SimulatorOptimizer.worker.ts', import.meta.url),
        { type: 'module' },
      );
      worker.postMessage({ adjBars, indicatorsEntries, dividendsEntries, paramsBatch: chunk, isLong });
      worker.onmessage = (e: MessageEvent<{ results: OptimizerResult[] }>) => {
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
  return all.sort((a, b) => b.totalNetPnl - a.totalNetPnl);
}
