import { useState, useEffect, useCallback } from 'react';
import { X } from 'lucide-react';
import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../../amplify/data/resource';
import type { DeepRegressionParams } from '../../Lib/Simulators/DeepRegressionTypes';
import { applyAdjustment } from '../../Lib/Simulators/SimulatorIndicators';
import { runDeepRegression } from '../../Lib/Simulators/DeepRegressionEngine';
import { computeSummary } from '../../Lib/Simulators/SimulatorMetrics';
import { callFmpApi } from '../../utils/fmpApiClient';
import type HistoricalPriceFull_V3 from '../../Lib/HistoricalPriceFull_V3';
import type { Portfolio, TickerLot } from '../../types';
import BatchDeepRegressionConfigPanel from './BatchDeepRegressionConfigPanel';
import logger from '../../utils/logger';
import { useSnapshot } from '../../contexts/SnapshotContext';

interface DividendRecord { date: string; dividend: number; }

interface TickerResult {
  ticker: string;
  status: 'pending' | 'running' | 'done' | 'error';
  recommendation: 'buy' | 'sell' | 'hold' | null;
  recommendationFlash: boolean;
  modalPeriod: number | null;
  modalPeriodCount: number | null;
  tradeCount: number;
  winRate: number;
  avgPnl: number;
  totalNetPnl: number;
  maxDrawdown: number;
  finalEquity: number;
  tickerReturn: number | null;
  errorMsg?: string;
}

function daysBetween(a: string, b: string): number {
  return Math.ceil((new Date(b).getTime() - new Date(a).getTime()) / 86_400_000);
}

// Mirrors the combined warmup from DeepRegressionModal (extraDays) + useSimulatorData (210 days).
function deepRegressionFetchStart(startDate: string, endDate: string, periodHigh: number): string {
  const targetCalDays = daysBetween(startDate, endDate);
  const warmupCalDays = Math.ceil(periodHigh * 4.5);
  const extraDays = Math.ceil(targetCalDays + warmupCalDays + 100);
  const totalDays = extraDays + 210;
  const d = new Date(startDate);
  d.setDate(d.getDate() - totalDays);
  return d.toISOString().slice(0, 10);
}

interface Props {
  onClose: () => void;
}

const client = generateClient<Schema>();

export default function BatchDeepRegressionModal({ onClose }: Props) {
  const { isSnapshotMode, snapshotLots, snapshotPortfolios } = useSnapshot();
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [lots, setLots] = useState<TickerLot[]>([]);
  const [selectedPortfolios, setSelectedPortfolios] = useState<string[]>(['General', 'Reserve', 'Rollover', 'Roth-JPM']);
  const [results, setResults] = useState<TickerResult[]>([]);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  useEffect(() => {
    if (isSnapshotMode) {
      setLots(snapshotLots);
      setPortfolios(snapshotPortfolios);
      return;
    }

    const portfolioSub = client.models.Portfolio.observeQuery().subscribe({
      next: ({ items }) => {
        setPortfolios(items.map(item => ({
          id: item.id,
          name: item.name,
          description: item.description ?? '',
          createdAt: item.createdAt ?? undefined,
          updatedAt: item.updatedAt ?? undefined,
          owner: item.owner ?? undefined,
        })));
      },
      error: (err: Error) => logger.error({ error: err }, 'BatchDeepRegression: Portfolio subscription error'),
    });

    const lotSub = client.models.TickerLot.observeQuery().subscribe({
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
            createdAt: item.createdAt ?? undefined,
            updatedAt: item.updatedAt ?? undefined,
            owner: item.owner ?? undefined,
          }))
        );
      },
      error: (err: Error) => logger.error({ error: err }, 'BatchDeepRegression: TickerLot subscription error'),
    });

    return () => {
      portfolioSub.unsubscribe();
      lotSub.unsubscribe();
    };
  }, [isSnapshotMode, snapshotLots, snapshotPortfolios]);

  const handleTogglePortfolio = useCallback((name: string) => {
    setSelectedPortfolios(prev =>
      prev.includes(name) ? prev.filter(p => p !== name) : [...prev, name]
    );
  }, []);

  const handleRun = useCallback(async (baseParams: Omit<DeepRegressionParams, 'ticker'>) => {
    const tickerSet = new Set<string>();
    for (const lot of lots) {
      if (lot.portfolios.some(p => selectedPortfolios.includes(p))) {
        tickerSet.add(lot.ticker.toUpperCase());
      }
    }
    const tickers = Array.from(tickerSet).sort();

    if (tickers.length === 0) return;

    setRunning(true);
    setProgress({ done: 0, total: tickers.length });
    setResults(tickers.map(ticker => ({
      ticker,
      status: 'pending',
      recommendation: null,
      recommendationFlash: false,
      modalPeriod: null,
      modalPeriodCount: null,
      tradeCount: 0,
      winRate: 0,
      avgPnl: 0,
      totalNetPnl: 0,
      maxDrawdown: 0,
      finalEquity: 10_000,
      tickerReturn: null,
    })));

    for (let i = 0; i < tickers.length; i++) {
      const ticker = tickers[i];

      setResults(prev => prev.map(r =>
        r.ticker === ticker ? { ...r, status: 'running' } : r
      ));

      try {
        const fetchStart = deepRegressionFetchStart(baseParams.startDate, baseParams.endDate, baseParams.periodHigh);

        const [priceResp, divResp] = await Promise.all([
          callFmpApi<{ historical: HistoricalPriceFull_V3[] }>({
            endpoint: `/api/v3/historical-price-full/${ticker}`,
            queryParams: { from: fetchStart, to: baseParams.endDate },
          }),
          callFmpApi<{ historical: DividendRecord[] }>({
            endpoint: `/api/v3/stock_dividend/${ticker}`,
            queryParams: { from: baseParams.startDate, to: baseParams.endDate },
          }).catch(() => ({ historical: [] as DividendRecord[] })),
        ]);

        if (!priceResp.historical || priceResp.historical.length === 0) {
          throw new Error(`No price data for ${ticker}`);
        }

        const chronological = [...priceResp.historical].reverse();
        const adjusted = applyAdjustment(chronological);

        const divMap = new Map<string, number>();
        if (divResp.historical) {
          for (const d of divResp.historical) {
            if (d.dividend > 0) divMap.set(d.date, d.dividend);
          }
        }

        const params: DeepRegressionParams = { ...baseParams, ticker };

        const simResult = await runDeepRegression(
          adjusted,
          divMap,
          params,
          () => {},
        );

        const summary = computeSummary(simResult.trades, simResult.equityCurve, simResult.startingEquity);

        const tickerReturn = simResult.bars.length >= 2
          ? (simResult.bars[simResult.bars.length - 1].close - simResult.bars[0].open) / simResult.bars[0].open * 100
          : null;

        const lastBar = simResult.bars[simResult.bars.length - 1];
        const lastSlope = simResult.indicators.get(lastBar.date)?.emaSlope ?? null;
        let recommendation: TickerResult['recommendation'] = null;
        if (lastSlope !== null) {
          if (lastSlope >= baseParams.buySlope) recommendation = 'buy';
          else if (lastSlope <= baseParams.sellSlope) recommendation = 'sell';
          else recommendation = 'hold';
        }

        let recommendationFlash = false;
        if (recommendation === 'buy' || recommendation === 'sell') {
          let count = 0;
          for (let j = simResult.bars.length - 1; j >= 0; j--) {
            const s = simResult.indicators.get(simResult.bars[j].date)?.emaSlope ?? null;
            if (s === null) break;
            const sig = s >= baseParams.buySlope ? 'buy' : s <= baseParams.sellSlope ? 'sell' : 'hold';
            if (sig === recommendation) count++;
            else break;
          }
          recommendationFlash = count <= 2;
        }

        setResults(prev => prev.map(r =>
          r.ticker === ticker ? {
            ticker,
            status: 'done',
            recommendation,
            recommendationFlash,
            modalPeriod: simResult.modalPeriod,
            modalPeriodCount: simResult.modalPeriodCount,
            tradeCount: summary.tradeCount,
            winRate: summary.winRate,
            avgPnl: summary.avgNetPnl,
            totalNetPnl: summary.totalNetPnl,
            maxDrawdown: summary.maxDrawdown,
            finalEquity: simResult.finalEquity,
            tickerReturn,
          } : r
        ));
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Error';
        logger.error({ error: err, ticker }, 'BatchDeepRegression: ticker failed');
        setResults(prev => prev.map(r =>
          r.ticker === ticker ? { ...r, status: 'error', errorMsg: msg } : r
        ));
      }

      setProgress({ done: i + 1, total: tickers.length });
    }

    setRunning(false);
  }, [lots, selectedPortfolios]);

  const doneCount = results.filter(r => r.status === 'done').length;
  const totalNetPnlAll = results.filter(r => r.status === 'done').reduce((s, r) => s + r.totalNetPnl, 0);

  function errorLabel(msg?: string): string {
    if (!msg) return 'Error';
    if (msg.includes('warm-up') || msg.includes('indicators')) return 'Insufficient data';
    if (msg.includes('No price data')) return 'No price data';
    if (msg.includes('No bars') || msg.includes('target date range')) return 'No data in range';
    if (msg.includes('Not enough history')) return 'Insufficient history';
    if (msg.includes('no results') || msg.includes('No results')) return 'Too little data';
    return 'Error';
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-stretch justify-stretch overflow-hidden">
      <div className="flex flex-col w-full h-full bg-slate-900 text-white overflow-hidden">

        <div className="flex items-center justify-between px-4 py-3 bg-slate-800 border-b border-slate-700 flex-shrink-0">
          <h2 className="text-lg font-bold text-purple-300">Batch Deep Regression</h2>
          <div className="flex items-center gap-4">
            {running && (
              <span className="text-sm text-slate-400">
                {progress.done} / {progress.total} tickers complete
              </span>
            )}
            {doneCount > 0 && !running && (
              <span className={`text-sm font-mono font-bold ${totalNetPnlAll >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                Portfolio Net P&amp;L: {totalNetPnlAll >= 0 ? '+' : ''}{totalNetPnlAll.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
                {' '}({totalNetPnlAll >= 0 ? '+' : ''}{(totalNetPnlAll / (doneCount * 10_000) * 100).toFixed(1)}%)
              </span>
            )}
            <button onClick={onClose} className="p-1.5 hover:bg-slate-700 rounded-lg transition-colors">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="flex flex-1 min-h-0 overflow-hidden">

          <div className="overflow-y-auto flex-shrink-0 p-3">
            <BatchDeepRegressionConfigPanel
              portfolios={portfolios}
              selectedPortfolios={selectedPortfolios}
              onTogglePortfolio={handleTogglePortfolio}
              onRun={handleRun}
              running={running}
            />
          </div>

          <div className="flex flex-col flex-1 min-w-0 p-3 gap-2 overflow-y-auto">

            {running && (
              <div className="bg-slate-800 rounded-lg px-4 py-3 text-sm flex-shrink-0">
                <div className="flex justify-between text-slate-300 mb-1.5">
                  <span>Running deep regression… {progress.done} / {progress.total} tickers</span>
                </div>
                <div className="w-full bg-slate-700 rounded-full h-2">
                  <div
                    className="bg-purple-500 h-2 rounded-full transition-all"
                    style={{ width: progress.total > 0 ? `${(progress.done / progress.total) * 100}%` : '0%' }}
                  />
                </div>
                <div className="text-xs text-slate-500 mt-1.5">
                  Each ticker may take 10–30 seconds. Total time depends on ticker count and period range.
                </div>
              </div>
            )}

            {results.length > 0 && (
              <div className="bg-slate-800 rounded-lg overflow-hidden flex-shrink-0">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-700 bg-slate-800/80">
                      <th className="px-3 py-2 font-semibold">Ticker</th>
                      <th className="px-3 py-2 font-semibold">Signal</th>
                      <th className="px-3 py-2 font-semibold text-right">Modal Period</th>
                      <th className="px-3 py-2 font-semibold text-right">Win Count</th>
                      <th className="px-3 py-2 font-semibold text-right">Trades</th>
                      <th className="px-3 py-2 font-semibold text-right">Win Rate</th>
                      <th className="px-3 py-2 font-semibold text-right">Avg P&amp;L</th>
                      <th className="px-3 py-2 font-semibold text-right">Total P&amp;L</th>
                      <th className="px-3 py-2 font-semibold text-right">Max DD</th>
                      <th className="px-3 py-2 font-semibold text-right">Equity</th>
                      <th className="px-3 py-2 font-semibold text-right">Ticker Ret</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((r, i) => (
                      <tr
                        key={r.ticker}
                        className={`border-b border-slate-700/50 ${i % 2 === 0 ? 'bg-slate-800' : 'bg-slate-800/60'}`}
                      >
                        <td className="px-3 py-2 font-mono font-bold text-white">{r.ticker}</td>
                        <td className="px-3 py-2">
                          {r.status === 'running' && <span className="text-purple-400 animate-pulse text-xs">running…</span>}
                          {r.status === 'pending' && <span className="text-slate-500 text-xs">pending</span>}
                          {r.status === 'error' && <span className="text-red-400 text-xs italic" title={r.errorMsg}>{errorLabel(r.errorMsg)}</span>}
                          {r.status === 'done' && r.recommendation === 'buy' && <span className={`px-2 py-0.5 rounded-full text-xs font-bold bg-green-600 text-white${r.recommendationFlash ? ' animate-pulse' : ''}`}>BUY</span>}
                          {r.status === 'done' && r.recommendation === 'sell' && <span className={`px-2 py-0.5 rounded-full text-xs font-bold bg-red-600 text-white${r.recommendationFlash ? ' animate-pulse' : ''}`}>SELL</span>}
                          {r.status === 'done' && r.recommendation === 'hold' && <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-600 text-white">HOLD</span>}
                          {r.status === 'done' && r.recommendation === null && <span className="text-slate-500">—</span>}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-purple-300">
                          {r.status === 'done' ? <span className="font-bold">{r.modalPeriod}</span> : '—'}
                        </td>
                        <td className="px-3 py-2 text-right text-slate-400">
                          {r.status === 'done' ? r.modalPeriodCount : '—'}
                        </td>
                        <td className="px-3 py-2 text-right text-slate-300">
                          {r.status === 'done' ? r.tradeCount : '—'}
                        </td>
                        <td className="px-3 py-2 text-right text-slate-300">
                          {r.status === 'done' ? `${(r.winRate * 100).toFixed(0)}%` : '—'}
                        </td>
                        <td className={`px-3 py-2 text-right font-mono ${r.status === 'done' ? (r.avgPnl >= 0 ? 'text-green-400' : 'text-red-400') : 'text-slate-500'}`}>
                          {r.status === 'done'
                            ? `${r.avgPnl >= 0 ? '+' : ''}${r.avgPnl.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}`
                            : '—'}
                        </td>
                        <td className={`px-3 py-2 text-right font-mono ${r.status === 'done' ? (r.totalNetPnl >= 0 ? 'text-green-400' : 'text-red-400') : 'text-slate-500'}`}>
                          {r.status === 'done' ? (
                            <>
                              {r.totalNetPnl >= 0 ? '+' : ''}{r.totalNetPnl.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
                              <span className="text-slate-400 ml-1">
                                ({r.totalNetPnl >= 0 ? '+' : ''}{(r.totalNetPnl / 10000 * 100).toFixed(1)}%)
                              </span>
                            </>
                          ) : '—'}
                        </td>
                        <td className="px-3 py-2 text-right text-red-400 font-mono">
                          {r.status === 'done'
                            ? `−${r.maxDrawdown.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}`
                            : '—'}
                        </td>
                        <td className={`px-3 py-2 text-right font-mono ${r.status === 'done' ? (r.finalEquity >= 10000 ? 'text-green-400' : 'text-red-400') : 'text-slate-500'}`}>
                          {r.status === 'done'
                            ? r.finalEquity.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
                            : '—'}
                        </td>
                        <td className={`px-3 py-2 text-right font-mono ${r.tickerReturn !== null ? (r.tickerReturn >= 0 ? 'text-green-400' : 'text-red-400') : 'text-slate-500'}`}>
                          {r.tickerReturn !== null
                            ? `${r.tickerReturn >= 0 ? '+' : ''}${r.tickerReturn.toFixed(1)}%`
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {results.length === 0 && !running && (
              <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">
                Select portfolios and click Run Batch Deep Regression to begin.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
