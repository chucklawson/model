import { useState, useEffect, useCallback, useMemo } from 'react';
import { X, Download, ChevronUp, ChevronDown } from 'lucide-react';
import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../../amplify/data/resource';
import type { EmaLongTradeSimulatorParams } from '../../Lib/Simulators/EmaSimulatorTypes';
import { applyAdjustment } from '../../Lib/Simulators/SimulatorIndicators';
import { computeEmaIndicators } from '../../Lib/Simulators/EmaSimulatorIndicators';
import { runEmaLongTradeSimulation } from '../../Lib/Simulators/EmaLongTradeSimulatorEngine';
import { runEmaLongTradeOptimizer } from '../../Lib/Simulators/EmaLongTradeOptimizer';
import { computeSummary } from '../../Lib/Simulators/SimulatorMetrics';
import { callFmpApi } from '../../utils/fmpApiClient';
import type HistoricalPriceFull_V3 from '../../Lib/HistoricalPriceFull_V3';
import type { Portfolio, TickerLot } from '../../types';
import BatchEmaLongTradeConfigPanel from './BatchEmaLongTradeConfigPanel';
import logger from '../../utils/logger';
import { useSnapshot } from '../../contexts/SnapshotContext';

interface DividendRecord { date: string; dividend: number; }

interface TickerResult {
  ticker: string;
  status: 'pending' | 'running' | 'done' | 'error';
  recommendation: 'buy' | 'sell' | 'hold' | null;
  recommendationFlash: boolean;
  bestPeriod: number | null;
  bestTradePct: number | null;
  tradeCount: number;
  winRate: number;
  avgPnl: number;
  totalNetPnl: number;
  maxDrawdown: number;
  finalEquity: number;
  tickerReturn: number | null;
  shares: number;
  netInvested: number;
  bhDollar: number | null;
  bhBase: number;
  errorMsg?: string;
}

type SortCol =
  | 'ticker' | 'shares' | 'netInvested' | 'signal'
  | 'bestPeriod' | 'bestTradePct' | 'tradeCount' | 'winRate'
  | 'avgPnl' | 'totalNetPnl' | 'maxDrawdown' | 'finalEquity' | 'tickerReturn';

function SortIcon({ active, dir }: { active: boolean; dir: 'asc' | 'desc' }) {
  if (!active) return <span className="inline-block w-3" />;
  return dir === 'desc'
    ? <ChevronDown size={12} className="inline-block text-cyan-400" />
    : <ChevronUp size={12} className="inline-block text-cyan-400" />;
}

function warmupStartDate(startDate: string): string {
  const d = new Date(startDate);
  d.setDate(d.getDate() - 210);
  return d.toISOString().slice(0, 10);
}

interface Props {
  onClose: () => void;
}

const client = generateClient<Schema>();

export default function BatchEmaLongTradeOptimizerModal({ onClose }: Props) {
  const { isSnapshotMode, snapshotLots, snapshotPortfolios } = useSnapshot();
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [lots, setLots] = useState<TickerLot[]>([]);
  const [selectedPortfolios, setSelectedPortfolios] = useState<string[]>(['General', 'Rollover', 'Reserve', 'Roth-JPM']);
  const [results, setResults] = useState<TickerResult[]>([]);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [isFixedMode, setIsFixedMode] = useState(false);
  const [optimizePctActive, setOptimizePctActive] = useState(false);
  const [lastRunParams, setLastRunParams] = useState<{ startDate: string; endDate: string; portfolios: string[] } | null>(null);
  const [sortCol, setSortCol] = useState<SortCol | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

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
      error: (err: Error) => logger.error({ error: err }, 'BatchEmaLongTradeOptimizer: Portfolio subscription error'),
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
      error: (err: Error) => logger.error({ error: err }, 'BatchEmaLongTradeOptimizer: TickerLot subscription error'),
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

  const handleRun = useCallback(async (baseParams: Omit<EmaLongTradeSimulatorParams, 'ticker'>, periodLow: number, periodHigh: number, periodStep: number, fixedValuePerTicker: number | null, dropBoxed: boolean, optimizePct: boolean, tradePctHigh: number) => {
    const tickerSharesMap = new Map<string, number>();
    const netInvestedMap = new Map<string, number>();

    if (fixedValuePerTicker === null) {
      if (dropBoxed) {
        const longSharesMap = new Map<string, number>();
        const shortSharesMap = new Map<string, number>();
        const longCostMap = new Map<string, number>();
        for (const lot of lots) {
          if (lot.portfolios.some(p => selectedPortfolios.includes(p))) {
            const t = lot.ticker.toUpperCase();
            if (lot.isShort) {
              shortSharesMap.set(t, (shortSharesMap.get(t) ?? 0) + lot.shares);
            } else {
              longSharesMap.set(t, (longSharesMap.get(t) ?? 0) + lot.shares);
              longCostMap.set(t, (longCostMap.get(t) ?? 0) + lot.totalCost);
            }
          }
        }
        for (const [t, longShares] of longSharesMap) {
          const net = longShares - (shortSharesMap.get(t) ?? 0);
          if (net > 0) {
            tickerSharesMap.set(t, net);
            const longAvgCost = longShares > 0 ? (longCostMap.get(t) ?? 0) / longShares : 0;
            netInvestedMap.set(t, longAvgCost * net);
          }
        }
      } else {
        for (const lot of lots) {
          if (lot.portfolios.some(p => selectedPortfolios.includes(p))) {
            const t = lot.ticker.toUpperCase();
            tickerSharesMap.set(t, (tickerSharesMap.get(t) ?? 0) + lot.shares);
            if (!lot.isShort) {
              netInvestedMap.set(t, (netInvestedMap.get(t) ?? 0) + lot.totalCost);
            }
          }
        }
      }
    } else {
      for (const lot of lots) {
        if (lot.portfolios.some(p => selectedPortfolios.includes(p))) {
          tickerSharesMap.set(lot.ticker.toUpperCase(), 0);
        }
      }
    }

    const tickers = Array.from(tickerSharesMap.keys()).sort();
    if (tickers.length === 0) return;

    setIsFixedMode(fixedValuePerTicker !== null);
    setOptimizePctActive(optimizePct);
    setLastRunParams({ startDate: baseParams.startDate, endDate: baseParams.endDate, portfolios: [...selectedPortfolios] });
    setRunning(true);
    setProgress({ done: 0, total: tickers.length });
    setResults(tickers.map(ticker => ({
      ticker,
      status: 'pending',
      recommendation: null,
      recommendationFlash: false,
      bestPeriod: null,
      bestTradePct: null,
      tradeCount: 0,
      winRate: 0,
      avgPnl: 0,
      totalNetPnl: 0,
      maxDrawdown: 0,
      finalEquity: 10_000,
      tickerReturn: null,
      shares: fixedValuePerTicker === null ? (tickerSharesMap.get(ticker) ?? 0) : 0,
      netInvested: fixedValuePerTicker !== null ? fixedValuePerTicker : (netInvestedMap.get(ticker) ?? 0),
      bhDollar: null,
      bhBase: fixedValuePerTicker !== null ? fixedValuePerTicker : 0,
    })));

    for (let i = 0; i < tickers.length; i++) {
      const ticker = tickers[i];

      setResults(prev => prev.map(r =>
        r.ticker === ticker ? { ...r, status: 'running' } : r
      ));

      try {
        const warmup = warmupStartDate(baseParams.startDate);

        const [priceResp, divResp] = await Promise.all([
          callFmpApi<{ historical: HistoricalPriceFull_V3[] }>({
            endpoint: `/api/v3/historical-price-full/${ticker}`,
            queryParams: { from: warmup, to: baseParams.endDate },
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
        const displayRange = adjusted.filter(b => b.date >= baseParams.startDate);

        if (displayRange.length === 0) {
          throw new Error('No bars in date range');
        }

        const divMap = new Map<string, number>();
        if (divResp.historical) {
          for (const d of divResp.historical) {
            if (d.dividend > 0) divMap.set(d.date, d.dividend);
          }
        }

        const isHoldingsMode = fixedValuePerTicker === null;
        const tInitialShares = isHoldingsMode ? (tickerSharesMap.get(ticker) ?? 0) : 0;
        const tInitialPrice = isHoldingsMode && displayRange.length > 0 ? displayRange[0].open : 0;

        const paramsForTicker: EmaLongTradeSimulatorParams = {
          ...baseParams,
          ticker,
          holdingsMode: isHoldingsMode,
          initialShares: tInitialShares,
          initialPrice: tInitialPrice,
          fixedValue: fixedValuePerTicker ?? 0,
        };

        const optimizerResults = await runEmaLongTradeOptimizer(
          adjusted,
          divMap,
          paramsForTicker,
          periodLow,
          periodHigh,
          periodStep,
          () => {},
          optimizePct,
          tradePctHigh,
        );

        if (optimizerResults.length === 0) {
          throw new Error('Optimizer returned no results');
        }

        const best = optimizerResults[0];
        const bestParams: EmaLongTradeSimulatorParams = { ...best.params, ticker };

        const indicators = computeEmaIndicators(adjusted, displayRange, bestParams);

        if (indicators.size === 0) {
          throw new Error('Not enough warm-up data for indicators');
        }

        const adjBars = displayRange.map(b => ({
          date: b.date,
          open: b.open,
          high: b.high,
          low: b.low,
          close: b.close,
          volume: b.volume,
        }));

        const simResult = runEmaLongTradeSimulation(adjBars, indicators, divMap, bestParams);
        const summary = computeSummary(simResult.trades, simResult.equityCurve, simResult.startingEquity);

        const firstOpen = displayRange[0].open;
        const lastClose = displayRange[displayRange.length - 1].close;
        const tickerReturn = displayRange.length >= 2
          ? (lastClose - firstOpen) / firstOpen * 100
          : null;

        const tShares = fixedValuePerTicker === null ? (tickerSharesMap.get(ticker) ?? 0) : 0;
        const tNetInvested = fixedValuePerTicker !== null ? fixedValuePerTicker : (netInvestedMap.get(ticker) ?? 0);
        const tBhBase = fixedValuePerTicker !== null ? fixedValuePerTicker : tShares * firstOpen;
        const tBhDollar = tickerReturn !== null
          ? fixedValuePerTicker !== null
            ? tickerReturn / 100 * fixedValuePerTicker
            : tShares * (lastClose - firstOpen)
          : null;

        const lastBar = displayRange[displayRange.length - 1];
        const lastSlope = indicators.get(lastBar.date)?.emaSlope ?? null;
        let recommendation: TickerResult['recommendation'] = null;
        if (lastSlope !== null) {
          if (lastSlope >= bestParams.buySlope) recommendation = 'buy';
          else if (lastSlope <= bestParams.sellSlope) recommendation = 'sell';
          else recommendation = 'hold';
        }

        let recommendationFlash = false;
        if (recommendation === 'buy' || recommendation === 'sell') {
          let count = 0;
          for (let j = displayRange.length - 1; j >= 0; j--) {
            const s = indicators.get(displayRange[j].date)?.emaSlope ?? null;
            if (s === null) break;
            const sig = s >= bestParams.buySlope ? 'buy' : s <= bestParams.sellSlope ? 'sell' : 'hold';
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
            bestPeriod: bestParams.emaPeriod,
            bestTradePct: bestParams.tradePct,
            tradeCount: summary.tradeCount,
            winRate: summary.winRate,
            avgPnl: summary.avgNetPnl,
            totalNetPnl: simResult.finalEquity - simResult.startingEquity,
            maxDrawdown: summary.maxDrawdown,
            finalEquity: simResult.finalEquity,
            tickerReturn,
            shares: tShares,
            netInvested: tNetInvested,
            bhDollar: tBhDollar,
            bhBase: tBhBase,
          } : r
        ));
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Error';
        logger.error({ error: err, ticker }, 'BatchEmaLongTradeOptimizer: ticker failed');
        setResults(prev => prev.map(r =>
          r.ticker === ticker ? { ...r, status: 'error', errorMsg: msg } : r
        ));
      }

      setProgress({ done: i + 1, total: tickers.length });
    }

    setRunning(false);
  }, [lots, selectedPortfolios]);

  function handleSort(col: SortCol) {
    const textCols: SortCol[] = ['ticker', 'signal'];
    if (sortCol === col) {
      setSortDir(d => d === 'desc' ? 'asc' : 'desc');
    } else {
      setSortCol(col);
      setSortDir(textCols.includes(col) ? 'asc' : 'desc');
    }
  }

  const sortedResults = useMemo(() => {
    if (!sortCol) return results;
    return [...results].sort((a, b) => {
      const aDone = a.status === 'done';
      const bDone = b.status === 'done';
      if (aDone !== bDone) return aDone ? -1 : 1;
      if (!aDone) return 0;
      let cmp = 0;
      switch (sortCol) {
        case 'ticker': cmp = a.ticker < b.ticker ? -1 : a.ticker > b.ticker ? 1 : 0; break;
        case 'shares': cmp = a.shares - b.shares; break;
        case 'netInvested': cmp = a.netInvested - b.netInvested; break;
        case 'signal': {
          const badgeRank = (r: TickerResult): number => {
            if (r.bestTradePct === 0) return 3;
            const rank: Record<string, number> = { buy: 4, hold: 2, sell: 1 };
            return rank[r.recommendation ?? ''] ?? 0;
          };
          cmp = badgeRank(a) - badgeRank(b);
          break;
        }
        case 'bestPeriod': cmp = (a.bestPeriod ?? 0) - (b.bestPeriod ?? 0); break;
        case 'bestTradePct': cmp = (a.bestTradePct ?? 0) - (b.bestTradePct ?? 0); break;
        case 'tradeCount': cmp = a.tradeCount - b.tradeCount; break;
        case 'winRate': cmp = a.winRate - b.winRate; break;
        case 'avgPnl': cmp = a.avgPnl - b.avgPnl; break;
        case 'totalNetPnl': cmp = a.totalNetPnl - b.totalNetPnl; break;
        case 'maxDrawdown': cmp = a.maxDrawdown - b.maxDrawdown; break;
        case 'finalEquity': cmp = a.finalEquity - b.finalEquity; break;
        case 'tickerReturn': cmp = (a.tickerReturn ?? -Infinity) - (b.tickerReturn ?? -Infinity); break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [results, sortCol, sortDir]);

  const doneResults = results.filter(r => r.status === 'done');
  const doneCount = doneResults.length;
  const totalNetPnlAll = doneResults.reduce((s, r) => s + r.totalNetPnl, 0);
  const totalNetInvested = doneResults.reduce((s, r) => s + r.netInvested, 0);
  const totalStartingEquity = doneResults.reduce((s, r) => s + r.bhBase, 0);
  const bhResults = doneResults.filter(r => r.bhDollar !== null);
  const totalBuyHold = bhResults.reduce((s, r) => s + (r.bhDollar ?? 0), 0);
  const totalBhBase = bhResults.reduce((s, r) => s + r.bhBase, 0);

  function handleExportCsv() {
    if (doneResults.length === 0) return;

    const q = (v: string | number) => {
      const s = String(v);
      return s.includes(',') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csvRow = (...cells: (string | number)[]) => cells.map(q).join(',');

    const pnlPct = totalStartingEquity > 0 ? totalNetPnlAll / totalStartingEquity * 100 : 0;
    const bhPct = totalBhBase > 0 ? totalBuyHold / totalBhBase * 100 : 0;

    const lines: string[] = [
      csvRow('Batch EMA Long/Trade Optimizer'),
      ...(lastRunParams ? [
        csvRow('Run Date:', `${lastRunParams.startDate} to ${lastRunParams.endDate}`),
        csvRow('Portfolios:', lastRunParams.portfolios.join(' / ')),
      ] : []),
      csvRow(
        'Portfolio Net P&L:',
        `${totalNetPnlAll >= 0 ? '+' : ''}${totalNetPnlAll.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}`,
        `${pnlPct >= 0 ? '+' : ''}${pnlPct.toFixed(1)}%`,
      ),
      ...(bhResults.length > 0 ? [
        csvRow(
          'Buy & Hold:',
          `${totalBuyHold >= 0 ? '+' : ''}${totalBuyHold.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}`,
          `${bhPct >= 0 ? '+' : ''}${bhPct.toFixed(1)}%`,
        ),
      ] : []),
      csvRow('Net Invested:', totalNetInvested.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })),
      '',
      csvRow(
        'Ticker',
        ...(!isFixedMode ? ['Shares'] : []),
        'Net Invested', 'Net Invested %',
        'Signal', 'Best EMA',
        ...(optimizePctActive ? ['Trade %'] : []),
        'Trades', 'Win Rate',
        'Avg P&L', 'Total P&L', 'Total P&L %',
        'Max Drawdown', 'Final Equity', 'Ticker Return %',
      ),
      ...doneResults.map(r => {
        const signal = r.bestTradePct === 0 ? 'B&H'
          : r.recommendation === 'buy' ? 'BUY'
          : r.recommendation === 'sell' ? 'SELL'
          : r.recommendation === 'hold' ? 'HOLD' : '';
        const niPct = totalNetInvested > 0 ? (r.netInvested / totalNetInvested * 100).toFixed(1) + '%' : '';
        return csvRow(
          r.ticker,
          ...(!isFixedMode ? [Number.isInteger(r.shares) ? r.shares : r.shares.toFixed(3)] : []),
          r.netInvested.toFixed(2),
          niPct,
          signal,
          r.bestPeriod ?? '',
          ...(optimizePctActive ? [r.bestTradePct !== null ? `${r.bestTradePct}%` : ''] : []),
          r.tradeCount,
          (r.winRate * 100).toFixed(1) + '%',
          r.avgPnl.toFixed(2),
          r.totalNetPnl.toFixed(2),
          (r.bhBase > 0 ? r.totalNetPnl / r.bhBase * 100 : 0).toFixed(1) + '%',
          (-r.maxDrawdown).toFixed(2),
          r.finalEquity.toFixed(2),
          r.tickerReturn !== null ? r.tickerReturn.toFixed(1) + '%' : '',
        );
      }),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `batch-ema-long-trade-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function errorLabel(msg?: string): string {
    if (!msg) return 'Error';
    if (msg.includes('warm-up') || msg.includes('indicators')) return 'Insufficient data';
    if (msg.includes('No price data')) return 'No price data';
    if (msg.includes('No bars')) return 'No data in range';
    if (msg.includes('no results') || msg.includes('No results')) return 'Too little data';
    return 'Error';
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-stretch justify-stretch overflow-hidden">
      <div className="flex flex-col w-full h-full bg-slate-900 text-white overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-800 border-b border-slate-700 flex-shrink-0">
          <h2 className="text-lg font-bold text-cyan-300">Batch EMA Long/Trade Optimizer</h2>
          <div className="flex items-center gap-4">
            {running && (
              <span className="text-sm text-slate-400">
                {progress.done} / {progress.total} tickers complete
              </span>
            )}
            {doneCount > 0 && !running && (
              <span className="text-sm font-mono font-bold flex items-center gap-4">
                <span className={totalNetPnlAll >= 0 ? 'text-green-400' : 'text-red-400'}>
                  Portfolio Net P&amp;L: {totalNetPnlAll >= 0 ? '+' : ''}{totalNetPnlAll.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
                  {' '}({totalNetPnlAll >= 0 ? '+' : ''}{(totalStartingEquity > 0 ? totalNetPnlAll / totalStartingEquity * 100 : 0).toFixed(1)}%)
                </span>
                {bhResults.length > 0 && (
                  <span className={totalBuyHold >= 0 ? 'text-green-400' : 'text-red-400'}>
                    Buy &amp; Hold: {totalBuyHold >= 0 ? '+' : ''}{totalBuyHold.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
                    {' '}({totalBuyHold >= 0 ? '+' : ''}{(totalBhBase > 0 ? totalBuyHold / totalBhBase * 100 : 0).toFixed(1)}%)
                  </span>
                )}
              </span>
            )}
            {doneCount > 0 && !running && (
              <button
                onClick={handleExportCsv}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-lg transition-colors"
              >
                <Download size={13} />
                Export CSV
              </button>
            )}
            <button onClick={onClose} className="p-1.5 hover:bg-slate-700 rounded-lg transition-colors">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex flex-1 min-h-0 overflow-hidden">

          {/* Left: config panel */}
          <div className="overflow-y-auto flex-shrink-0 p-3">
            <BatchEmaLongTradeConfigPanel
              portfolios={portfolios}
              selectedPortfolios={selectedPortfolios}
              onTogglePortfolio={handleTogglePortfolio}
              onRun={handleRun}
              running={running}
            />
          </div>

          {/* Right: results table */}
          <div className="flex flex-col flex-1 min-w-0 p-3 gap-2 overflow-y-auto">

            {running && (
              <div className="bg-slate-800 rounded-lg px-4 py-3 text-sm flex-shrink-0">
                <div className="flex justify-between text-slate-300 mb-1.5">
                  <span>Optimizing… {progress.done} / {progress.total} tickers</span>
                </div>
                <div className="w-full bg-slate-700 rounded-full h-2">
                  <div
                    className="bg-cyan-400 h-2 rounded-full transition-all"
                    style={{ width: progress.total > 0 ? `${(progress.done / progress.total) * 100}%` : '0%' }}
                  />
                </div>
              </div>
            )}

            {results.length > 0 && (
              <div className="bg-slate-800 rounded-lg overflow-x-auto flex-shrink-0">
                <table className="text-xs text-left">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-700 bg-slate-800/80">
                      {(['ticker', 'shares', 'netInvested', 'signal', 'bestPeriod', ...(optimizePctActive ? ['bestTradePct'] : []), 'tradeCount', 'winRate', 'avgPnl', 'totalNetPnl', 'maxDrawdown', 'finalEquity', 'tickerReturn'] as SortCol[]).filter(c => c !== 'shares' || !isFixedMode).map(col => {
                        const labels: Record<SortCol, string> = {
                          ticker: 'Ticker', shares: 'Shares', netInvested: 'Net Invested',
                          signal: 'Signal', bestPeriod: 'Best EMA', bestTradePct: 'Trade %',
                          tradeCount: 'Trades', winRate: 'Win Rate', avgPnl: 'Avg P&L',
                          totalNetPnl: 'Total P&L', maxDrawdown: 'Max DD',
                          finalEquity: 'Equity', tickerReturn: 'Ticker Ret',
                        };
                        const leftAlign = col === 'ticker' || col === 'signal';
                        return (
                          <th
                            key={col}
                            onClick={() => handleSort(col)}
                            className={`px-3 py-2 font-semibold cursor-pointer select-none hover:text-slate-200 transition-colors whitespace-nowrap ${leftAlign ? '' : 'text-right'}`}
                          >
                            <span className={`inline-flex items-center gap-0.5 ${leftAlign ? '' : 'justify-end w-full'}`}>
                              {labels[col]}
                              <SortIcon active={sortCol === col} dir={sortDir} />
                            </span>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {sortedResults.map((r, i) => (
                      <tr
                        key={r.ticker}
                        className={`border-b border-slate-700/50 ${i % 2 === 0 ? 'bg-slate-800' : 'bg-slate-800/60'}`}
                      >
                        <td className="px-3 py-2 font-mono font-bold text-white">{r.ticker}</td>
                        {!isFixedMode && (
                          <td className="px-3 py-2 text-right font-mono text-slate-300">
                            {r.status === 'done' ? (Number.isInteger(r.shares) ? r.shares : r.shares.toFixed(3)) : '—'}
                          </td>
                        )}
                        <td className="px-3 py-2 text-right font-mono text-slate-300">
                          {r.status === 'done' ? (
                            <>
                              {r.netInvested.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
                              {totalNetInvested > 0 && (
                                <span className="text-slate-500 ml-1">{(r.netInvested / totalNetInvested * 100).toFixed(1)}%</span>
                              )}
                            </>
                          ) : '—'}
                        </td>
                        <td className="px-3 py-2">
                          {r.status === 'running' && <span className="text-cyan-400 animate-pulse text-xs">running…</span>}
                          {r.status === 'pending' && <span className="text-slate-500 text-xs">pending</span>}
                          {r.status === 'error' && <span className="text-red-400 text-xs italic" title={r.errorMsg}>{errorLabel(r.errorMsg)}</span>}
                          {r.status === 'done' && r.bestTradePct === 0 && <span className={`px-2 py-0.5 rounded-full text-xs font-bold${r.recommendation === 'buy' && r.recommendationFlash ? ' animate-pulse' : ''}`} style={{ backgroundColor: '#ADEDC2', color: '#1e293b' }}>B&amp;H</span>}
                          {r.status === 'done' && r.bestTradePct !== 0 && r.recommendation === 'buy' && <span className={`px-2 py-0.5 rounded-full text-xs font-bold bg-green-600 text-white${r.recommendationFlash ? ' animate-pulse' : ''}`}>BUY</span>}
                          {r.status === 'done' && r.bestTradePct !== 0 && r.recommendation === 'sell' && <span className={`px-2 py-0.5 rounded-full text-xs font-bold bg-amber-600 text-white${r.recommendationFlash ? ' animate-pulse' : ''}`}>SELL</span>}
                          {r.status === 'done' && r.bestTradePct !== 0 && r.recommendation === 'hold' && <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-600 text-white">HOLD</span>}
                          {r.status === 'done' && r.bestTradePct !== 0 && r.recommendation === null && <span className="text-slate-500">—</span>}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-cyan-300">
                          {r.status === 'done' ? <span className="font-bold">{r.bestPeriod}</span> : '—'}
                        </td>
                        {optimizePctActive && (
                          <td className="px-3 py-2 text-right font-mono text-cyan-300">
                            {r.status === 'done' ? <span className="font-bold">{r.bestTradePct}%</span> : '—'}
                          </td>
                        )}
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
                                ({r.totalNetPnl >= 0 ? '+' : ''}{(r.bhBase > 0 ? r.totalNetPnl / r.bhBase * 100 : 0).toFixed(1)}%)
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
                Select portfolios and click Run Batch Optimizer to begin.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
