import { useState, useEffect, useCallback, useMemo } from 'react';
import { X } from 'lucide-react';
import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../../amplify/data/resource';
import { applyAdjustment } from '../../Lib/Simulators/SimulatorIndicators';
import { callFmpApi } from '../../utils/fmpApiClient';
import { downloadCSV } from '../../utils/tickerExporter';
import type HistoricalPriceFull_V3 from '../../Lib/HistoricalPriceFull_V3';
import type { Portfolio, TickerLot, CashPosition } from '../../types';
import BuyAndHoldConfigPanel from './BuyAndHoldConfigPanel';
import SimulatorEquityCurve from './SimulatorEquityCurve';
import logger from '../../utils/logger';
import { useSnapshot } from '../../contexts/SnapshotContext';

interface TickerResult {
  ticker: string;
  status: 'pending' | 'running' | 'done' | 'error';
  shares: number;
  netInvested: number;
  startPrice: number;
  endPrice: number;
  tickerReturn: number;
  dollarPnl: number;
  startingEquity: number;
  finalEquity: number;
  curve: { date: string; equity: number }[];
  dividendIncome?: number;
  errorMsg?: string;
}

interface Props {
  onClose: () => void;
}

const client = generateClient<Schema>();

export default function BuyAndHoldModal({ onClose }: Props) {
  const { isSnapshotMode, snapshotLots, snapshotPortfolios, snapshotCashPositions } = useSnapshot();
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [lots, setLots] = useState<TickerLot[]>([]);
  const [selectedPortfolios, setSelectedPortfolios] = useState<string[]>(['General', 'Reserve', 'Rollover', 'Roth-JPM']);
  const [results, setResults] = useState<TickerResult[]>([]);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [cashPositions, setCashPositions] = useState<CashPosition[]>([]);
  const [selectedCashIds, setSelectedCashIds] = useState<string[]>([]);
  const [includeDividends, setIncludeDividends] = useState(true);
  const [simStartDate, setSimStartDate] = useState('');
  const [simEndDate, setSimEndDate] = useState('');
  const [dropBoxed, setDropBoxed] = useState(true);

  useEffect(() => {
    if (isSnapshotMode) {
      setLots(snapshotLots);
      setPortfolios(snapshotPortfolios);
      setCashPositions(snapshotCashPositions);
      setSelectedCashIds(snapshotCashPositions.map(cp => cp.id!).filter(Boolean));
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
      error: (err: Error) => logger.error({ error: err }, 'BuyAndHold: Portfolio subscription error'),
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
      error: (err: Error) => logger.error({ error: err }, 'BuyAndHold: TickerLot subscription error'),
    });

    const cashSub = client.models.CashPosition.observeQuery().subscribe({
      next: ({ items }) => {
        const mapped = items
          .filter(item => item !== null)
          .map(item => ({
            id: item.id,
            type: (item.type as 'TREASURY' | 'MONEY_MARKET'),
            label: item.label,
            principal: item.principal,
            annualYieldPct: item.annualYieldPct,
            endDate: item.endDate ?? undefined,
            portfolios: (item.portfolios ?? []).filter((p: string | null): p is string => p !== null),
            createdAt: item.createdAt ?? undefined,
            updatedAt: item.updatedAt ?? undefined,
            owner: item.owner ?? undefined,
          }));
        setCashPositions(mapped);
        setSelectedCashIds(prev => {
          const newIds = mapped.filter(cp => cp.id && !prev.includes(cp.id)).map(cp => cp.id!);
          return newIds.length > 0 ? [...prev, ...newIds] : prev;
        });
      },
      error: (err: Error) => logger.error({ error: err }, 'BuyAndHold: CashPosition subscription error'),
    });

    return () => {
      portfolioSub.unsubscribe();
      lotSub.unsubscribe();
      cashSub.unsubscribe();
    };
  }, [isSnapshotMode, snapshotLots, snapshotPortfolios, snapshotCashPositions]);

  const handleTogglePortfolio = useCallback((name: string) => {
    setSelectedPortfolios(prev =>
      prev.includes(name) ? prev.filter(p => p !== name) : [...prev, name]
    );
  }, []);

  const handleToggleCash = useCallback((id: string) => {
    setSelectedCashIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  }, []);

  const handleCreateCash = useCallback(async (pos: Omit<CashPosition, 'id' | 'createdAt' | 'updatedAt' | 'owner'>) => {
    if (isSnapshotMode) return;
    await client.models.CashPosition.create(pos);
  }, [isSnapshotMode]);

  const handleDeleteCash = useCallback(async (id: string) => {
    if (isSnapshotMode) return;
    await client.models.CashPosition.delete({ id });
  }, [isSnapshotMode]);

  const handleUpdateCash = useCallback(async (id: string, updates: Partial<Omit<CashPosition, 'id' | 'createdAt' | 'updatedAt' | 'owner'>>) => {
    await client.models.CashPosition.update({ id, ...updates });
  }, []);

  const handleRun = useCallback(async (startDate: string, endDate: string, fixedValuePerTicker: number | null) => {
    // Build ticker → net shares map and ticker → net invested map
    const tickerSharesMap = new Map<string, number>();
    const tickerNetInvestedMap = new Map<string, number>();
    if (dropBoxed && fixedValuePerTicker === null) {
      const longSharesMap = new Map<string, number>();
      const shortSharesMap = new Map<string, number>();
      const longCostMap = new Map<string, number>();
      const shortCostMap = new Map<string, number>();
      for (const lot of lots) {
        if (lot.portfolios.some(p => selectedPortfolios.includes(p))) {
          const t = lot.ticker.toUpperCase();
          if (lot.isShort) {
            shortSharesMap.set(t, (shortSharesMap.get(t) ?? 0) + lot.shares);
            shortCostMap.set(t, (shortCostMap.get(t) ?? 0) + lot.totalCost);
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
          tickerNetInvestedMap.set(t, longAvgCost * net);
        }
      }
    } else {
      for (const lot of lots) {
        if (lot.portfolios.some(p => selectedPortfolios.includes(p))) {
          const t = lot.ticker.toUpperCase();
          tickerSharesMap.set(t, (tickerSharesMap.get(t) ?? 0) + lot.shares);
          if (!lot.isShort) {
            tickerNetInvestedMap.set(t, (tickerNetInvestedMap.get(t) ?? 0) + lot.totalCost);
          }
        }
      }
    }
    const tickers = Array.from(tickerSharesMap.keys()).sort();
    if (tickers.length === 0 && selectedCashIds.length === 0) return;

    setSimStartDate(startDate);
    setSimEndDate(endDate);
    setRunning(true);
    setProgress({ done: 0, total: tickers.length });
    setResults(tickers.map(ticker => ({
      ticker,
      status: 'pending',
      shares: 0,
      netInvested: 0,
      startPrice: 0,
      endPrice: 0,
      tickerReturn: 0,
      dollarPnl: 0,
      startingEquity: 0,
      finalEquity: 0,
      curve: [],
    })));

    for (let i = 0; i < tickers.length; i++) {
      const ticker = tickers[i];

      setResults(prev => prev.map(r =>
        r.ticker === ticker ? { ...r, status: 'running' } : r
      ));

      try {
        const priceResp = await callFmpApi<{ historical: HistoricalPriceFull_V3[] }>({
          endpoint: `/api/v3/historical-price-full/${ticker}`,
          queryParams: { from: startDate, to: endDate },
        });

        if (!priceResp.historical || priceResp.historical.length === 0) {
          throw new Error(`No price data for ${ticker}`);
        }

        const chronological = [...priceResp.historical].reverse();
        const adjusted = applyAdjustment(chronological);
        const displayRange = adjusted.filter(b => b.date >= startDate);

        if (displayRange.length < 2) {
          throw new Error('Insufficient data in date range');
        }

        const firstOpen = displayRange[0].open;
        const lastClose = displayRange[displayRange.length - 1].close;

        const shares = fixedValuePerTicker !== null
          ? fixedValuePerTicker / firstOpen
          : (tickerSharesMap.get(ticker) ?? 0);

        if (shares <= 0) {
          throw new Error('No shares found for ticker');
        }

        const netInvested = fixedValuePerTicker !== null
          ? fixedValuePerTicker
          : (tickerNetInvestedMap.get(ticker) ?? 0);

        const startingEquity = shares * firstOpen;
        const finalEquity = shares * lastClose;
        const dollarPnl = finalEquity - startingEquity;
        const tickerReturn = (lastClose - firstOpen) / firstOpen * 100;

        const curve = displayRange.map(b => ({
          date: b.date,
          equity: shares * b.close,
        }));

        setResults(prev => prev.map(r =>
          r.ticker === ticker ? {
            ticker,
            status: 'done',
            shares,
            netInvested,
            startPrice: firstOpen,
            endPrice: lastClose,
            tickerReturn,
            dollarPnl,
            startingEquity,
            finalEquity,
            curve,
          } : r
        ));
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Error';
        logger.error({ error: err, ticker }, 'BuyAndHold: ticker failed');
        setResults(prev => prev.map(r =>
          r.ticker === ticker ? { ...r, status: 'error', errorMsg: msg } : r
        ));
      }

      setProgress({ done: i + 1, total: tickers.length });
    }

    if (includeDividends) {
      for (const ticker of tickers) {
        try {
          const divResp = await callFmpApi<{ historical: { date: string; adjDividend: number }[] }>({
            endpoint: `/api/v3/historical-price-full/stock_dividend/${ticker}`,
            queryParams: { from: startDate, to: endDate },
          });
          const shares = fixedValuePerTicker !== null
            ? null  // shares were computed per-ticker; read from results state via functional update
            : (tickerSharesMap.get(ticker) ?? 0);
          const income = (divResp.historical ?? []).reduce((s, d) => s + d.adjDividend, 0);
          setResults(prev => prev.map(r => {
            if (r.ticker !== ticker || r.status !== 'done') return r;
            const effectiveShares = shares !== null ? shares : r.shares;
            return { ...r, dividendIncome: income * effectiveShares };
          }));
        } catch (err) {
          logger.error({ error: err, ticker }, 'BuyAndHold: dividend fetch failed');
        }
      }
    }

    setRunning(false);
  }, [lots, selectedPortfolios, selectedCashIds, includeDividends, dropBoxed]);

  const combinedCurve = useMemo(() => {
    const doneResults = results.filter(r => r.status === 'done' && r.curve.length > 0);
    if (doneResults.length === 0) return [];

    const allDates = Array.from(new Set(doneResults.flatMap(r => r.curve.map(p => p.date)))).sort();
    const selectedCash = cashPositions.filter(cp => cp.id && selectedCashIds.includes(cp.id));
    const startMs = simStartDate ? new Date(simStartDate).getTime() : 0;

    return allDates.map(date => {
      let total = 0;
      for (const r of doneResults) {
        let eq = r.startingEquity;
        for (const pt of r.curve) {
          if (pt.date <= date) eq = pt.equity;
          else break;
        }
        total += eq;
      }
      if (simStartDate && selectedCash.length > 0) {
        for (const cp of selectedCash) {
          const effectiveDate = cp.endDate && date > cp.endDate ? cp.endDate : date;
          const daysElapsed = (new Date(effectiveDate).getTime() - startMs) / (1000 * 60 * 60 * 24);
          total += cp.principal + cp.principal * (cp.annualYieldPct / 100) * (daysElapsed / 365);
        }
      }
      return { date, equity: total };
    });
  }, [results, cashPositions, selectedCashIds, simStartDate]);

  const doneResults = results.filter(r => r.status === 'done');
  const totalNetInvested = doneResults.reduce((s, r) => s + r.netInvested, 0);
  const totalProRated = doneResults.reduce((s, r) => s + r.startingEquity, 0);
  const dividendRows = includeDividends ? doneResults.filter(r => (r.dividendIncome ?? 0) > 0) : [];
  const totalDividendIncome = dividendRows.reduce((s, r) => s + (r.dividendIncome ?? 0), 0);
  const selectedCash = cashPositions.filter(cp => cp.id && selectedCashIds.includes(cp.id));
  const simDays = simStartDate && simEndDate
    ? (new Date(simEndDate).getTime() - new Date(simStartDate).getTime()) / (1000 * 60 * 60 * 24)
    : 0;
  const cashPrincipal = selectedCash.reduce((s, cp) => s + cp.principal, 0);
  const cashInterest = selectedCash.reduce((s, cp) => {
    const effectiveEnd = cp.endDate && simEndDate && cp.endDate < simEndDate ? cp.endDate : simEndDate;
    const days = simStartDate && effectiveEnd
      ? (new Date(effectiveEnd).getTime() - new Date(simStartDate).getTime()) / (1000 * 60 * 60 * 24)
      : simDays;
    return s + cp.principal * (cp.annualYieldPct / 100) * (days / 365);
  }, 0);
  const totalDollarPnl = doneResults.reduce((s, r) => s + r.dollarPnl, 0) + cashInterest + (includeDividends ? totalDividendIncome : 0);
  const totalStartingEquity = doneResults.reduce((s, r) => s + r.startingEquity, 0) + cashPrincipal;
  const totalReturnPct = totalStartingEquity > 0 ? totalDollarPnl / totalStartingEquity * 100 : 0;
  const combinedStartingEquity = totalStartingEquity;
  const totalFinalValue = doneResults.reduce((s, r) => s + r.finalEquity, 0) + cashPrincipal + cashInterest;
  const hasRun = simStartDate !== '';
  const capitalInvested = (doneResults.length > 0 || (selectedCash.length > 0 && hasRun))
    ? totalNetInvested + cashPrincipal
    : null;
  const showSummary = (doneResults.length > 0 || (selectedCash.length > 0 && hasRun)) && !running;

  const handleExportCSV = useCallback(() => {
    const csvTotalNetInvested = doneResults.reduce((s, r) => s + r.netInvested, 0);
    const csvTotalProRated = doneResults.reduce((s, r) => s + r.startingEquity, 0);

    const cashRows = cashPositions
      .filter(cp => cp.id && selectedCashIds.includes(cp.id))
      .map(cp => {
        const effectiveEnd = cp.endDate && simEndDate && cp.endDate < simEndDate ? cp.endDate : simEndDate;
        const days = simStartDate && effectiveEnd
          ? (new Date(effectiveEnd).getTime() - new Date(simStartDate).getTime()) / (1000 * 60 * 60 * 24)
          : 0;
        const interest = cp.principal * (cp.annualYieldPct / 100) * (days / 365);
        const periodReturnPct = days > 0 ? (cp.annualYieldPct / 100) * (days / 365) * 100 : 0;
        const finalValue = cp.principal + interest;
        return { cp, interest, periodReturnPct, finalValue };
      });

    const csvTotalFinalValue =
      doneResults.reduce((s, r) => s + r.finalEquity, 0) +
      cashRows.reduce((s, { finalValue }) => s + finalValue, 0);

    const csvCashPrincipal = cashRows.reduce((s, { cp }) => s + cp.principal, 0);
    const csvCashInterest = cashRows.reduce((s, { interest }) => s + interest, 0);
    const csvDividends = includeDividends ? doneResults.reduce((s, r) => s + (r.dividendIncome ?? 0), 0) : 0;
    const csvTotalDollarPnl = doneResults.reduce((s, r) => s + r.dollarPnl, 0) + csvCashInterest + csvDividends;
    const csvTotalStartingEquity = doneResults.reduce((s, r) => s + r.startingEquity, 0) + csvCashPrincipal;
    const csvTotalReturnPct = csvTotalStartingEquity > 0 ? csvTotalDollarPnl / csvTotalStartingEquity * 100 : 0;
    const csvCapitalInvested = csvTotalNetInvested + csvCashPrincipal;

    const escape = (v: string) => v.includes(',') ? `"${v}"` : v;
    const fmt = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

    const rows: string[] = [];
    rows.push(`Portfolio Return:,${escape(`${csvTotalDollarPnl >= 0 ? '+' : ''}${fmt(csvTotalDollarPnl)} (${csvTotalReturnPct >= 0 ? '+' : ''}${csvTotalReturnPct.toFixed(1)}%)`)}`);
    rows.push(`Capital Invested:,${escape(fmt(csvCapitalInvested))}`);
    rows.push('');

    const headers = ['Ticker', 'Shares', 'Net Invested', 'Net Invested %',
      'Pro Rated', 'Pro Rated %', 'Start Price', 'End Price', 'Return %'];
    if (includeDividends) headers.push('Dividends');
    headers.push('P&L', 'Final Value', 'Final Value %');
    rows.push(headers.join(','));

    for (const r of doneResults) {
      const niPct = csvTotalNetInvested > 0 ? (r.netInvested / csvTotalNetInvested * 100).toFixed(1) : '0.0';
      const prPct = csvTotalProRated > 0 ? (r.startingEquity / csvTotalProRated * 100).toFixed(1) : '0.0';
      const fvPct = csvTotalFinalValue > 0 ? (r.finalEquity / csvTotalFinalValue * 100).toFixed(1) : '0.0';
      const cols = [
        escape(r.ticker),
        Number.isInteger(r.shares) ? String(r.shares) : r.shares.toFixed(3),
        r.netInvested.toFixed(2),
        niPct,
        r.startingEquity.toFixed(2),
        prPct,
        r.startPrice.toFixed(2),
        r.endPrice.toFixed(2),
        `${r.tickerReturn >= 0 ? '+' : ''}${r.tickerReturn.toFixed(2)}%`,
      ];
      if (includeDividends) cols.push((r.dividendIncome ?? 0).toFixed(2));
      cols.push(
        `${r.dollarPnl >= 0 ? '+' : ''}${r.dollarPnl.toFixed(2)}`,
        r.finalEquity.toFixed(2),
        fvPct,
      );
      rows.push(cols.join(','));
    }

    if (cashRows.length > 0) {
      rows.push('');
      const csvFixedDivTotal = csvCashInterest + csvDividends;
      const csvFixedDivPct = csvTotalDollarPnl > 0 ? (csvFixedDivTotal / csvTotalDollarPnl * 100).toFixed(1) : '0.0';
      rows.push(`The following two sections break out Fixed and Dividend income (${csvFixedDivTotal.toFixed(2)} which represents ${csvFixedDivPct}% of the profits generated)`);
      rows.push('');
      rows.push(`Fixed Income,Fixed Income Return: +${csvCashInterest.toFixed(2)}`);
      rows.push(['Label', 'Type', 'Principal', 'Annual Yield %', 'Period Return %', 'Interest Earned', 'Final Value', 'Final Value %'].join(','));
      for (const { cp, interest, periodReturnPct, finalValue } of cashRows) {
        const fvPct = csvTotalFinalValue > 0 ? (finalValue / csvTotalFinalValue * 100).toFixed(1) : '0.0';
        rows.push([
          escape(cp.label),
          cp.type === 'TREASURY' ? 'Treasury' : 'Money Market',
          cp.principal.toFixed(2),
          String(cp.annualYieldPct),
          periodReturnPct.toFixed(2),
          interest.toFixed(2),
          finalValue.toFixed(2),
          fvPct,
        ].join(','));
      }
    }

    if (includeDividends) {
      const csvDividendRows = doneResults.filter(r => (r.dividendIncome ?? 0) > 0);
      if (csvDividendRows.length > 0) {
        const csvTotalDividends = csvDividendRows.reduce((s, r) => s + (r.dividendIncome ?? 0), 0);
        rows.push('');
        rows.push(`Dividends,Dividends Return: +${csvTotalDividends.toFixed(2)}`);
        rows.push('Ticker,Dividend Income');
        for (const r of csvDividendRows) {
          rows.push(`${escape(r.ticker)},${(r.dividendIncome ?? 0).toFixed(2)}`);
        }
      }
    }

    downloadCSV('buy-and-hold-results.csv', rows.join('\n'));
  }, [doneResults, cashPositions, selectedCashIds, simStartDate, simEndDate, includeDividends]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-stretch justify-stretch overflow-hidden">
      <div className="flex flex-col w-full h-full bg-slate-900 text-white overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-800 border-b border-slate-700 flex-shrink-0">
          <h2 className="text-lg font-bold text-sky-300">Buy &amp; Hold</h2>
          <div className="flex items-center gap-4">
            {running && (
              <span className="text-sm text-slate-400">
                {progress.done} / {progress.total} tickers complete
              </span>
            )}
            {showSummary && (
              <span className={`text-sm font-mono font-bold ${totalDollarPnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                Portfolio Return: {totalDollarPnl >= 0 ? '+' : ''}{totalDollarPnl.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
                {' '}({totalReturnPct >= 0 ? '+' : ''}{totalReturnPct.toFixed(1)}%)
              </span>
            )}
            {capitalInvested !== null && showSummary && (
              <span className="text-sm font-mono text-slate-300">
                Capital Invested: {capitalInvested.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
              </span>
            )}
            {showSummary && (
              <button
                onClick={handleExportCSV}
                className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold rounded-lg transition-colors"
              >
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
            <BuyAndHoldConfigPanel
              portfolios={portfolios}
              selectedPortfolios={selectedPortfolios}
              onTogglePortfolio={handleTogglePortfolio}
              onRun={handleRun}
              running={running}
              cashPositions={cashPositions}
              selectedCashIds={selectedCashIds}
              onToggleCash={handleToggleCash}
              onCreateCash={handleCreateCash}
              onDeleteCash={handleDeleteCash}
              onUpdateCash={handleUpdateCash}
              includeDividends={includeDividends}
              onToggleDividends={() => setIncludeDividends(v => !v)}
              dropBoxed={dropBoxed}
              onToggleDropBoxed={() => setDropBoxed(v => !v)}
            />
          </div>

          {/* Right: results */}
          <div className="flex flex-col flex-1 min-w-0 p-3 gap-2 overflow-y-auto">

            {running && (
              <div className="bg-slate-800 rounded-lg px-4 py-3 text-sm flex-shrink-0">
                <div className="flex justify-between text-slate-300 mb-1.5">
                  <span>Fetching… {progress.done} / {progress.total} tickers</span>
                </div>
                <div className="w-full bg-slate-700 rounded-full h-2">
                  <div
                    className="bg-sky-400 h-2 rounded-full transition-all"
                    style={{ width: progress.total > 0 ? `${(progress.done / progress.total) * 100}%` : '0%' }}
                  />
                </div>
              </div>
            )}

            {combinedCurve.length > 0 && (
              <div className="bg-slate-800 rounded-lg p-3 flex-shrink-0">
                <SimulatorEquityCurve
                  equityCurve={combinedCurve}
                  startingEquity={combinedStartingEquity}
                  currentIndex={combinedCurve.length - 1}
                />
              </div>
            )}

            {(results.length > 0 || (selectedCash.length > 0 && hasRun)) && (
              <div className="bg-slate-800 rounded-lg overflow-hidden flex-shrink-0">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-700 bg-slate-800/80">
                      <th className="px-3 py-2 font-semibold">Ticker</th>
                      <th className="px-3 py-2 font-semibold text-right">Shares</th>
                      <th className="px-3 py-2 font-semibold text-right">Net Invested</th>
                      <th className="px-3 py-2 font-semibold text-right">Pro Rated</th>
                      <th className="px-3 py-2 font-semibold text-right">Start Price</th>
                      <th className="px-3 py-2 font-semibold text-right">End Price</th>
                      <th className="px-3 py-2 font-semibold text-right">Return</th>
                      {includeDividends && <th className="px-3 py-2 font-semibold text-right">Dividends</th>}
                      <th className="px-3 py-2 font-semibold text-right">P&amp;L</th>
                      <th className="px-3 py-2 font-semibold text-right">Final Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((r, i) => (
                      <tr
                        key={r.ticker}
                        className={`border-b border-slate-700/50 ${i % 2 === 0 ? 'bg-slate-800' : 'bg-slate-800/60'}`}
                      >
                        <td className="px-3 py-2 font-mono font-bold text-white">{r.ticker}</td>
                        <td className="px-3 py-2 text-right font-mono text-slate-300">
                          {r.status === 'running' && <span className="text-sky-400 animate-pulse">running…</span>}
                          {r.status === 'pending' && <span className="text-slate-500">pending</span>}
                          {r.status === 'error' && <span className="text-red-400 italic" title={r.errorMsg}>Error</span>}
                          {r.status === 'done' && (Number.isInteger(r.shares) ? r.shares.toLocaleString() : r.shares.toFixed(3))}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-300">
                          {r.status === 'done' ? (
                            <>
                              {r.netInvested.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
                              {totalNetInvested > 0 && (
                                <span className="text-slate-500 ml-1">
                                  {(r.netInvested / totalNetInvested * 100).toFixed(1)}%
                                </span>
                              )}
                            </>
                          ) : '—'}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-300">
                          {r.status === 'done' ? (
                            <>
                              {r.startingEquity.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
                              {totalProRated > 0 && (
                                <span className="text-slate-500 ml-1">
                                  {(r.startingEquity / totalProRated * 100).toFixed(1)}%
                                </span>
                              )}
                            </>
                          ) : '—'}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-300">
                          {r.status === 'done' ? `$${r.startPrice.toFixed(2)}` : '—'}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-300">
                          {r.status === 'done' ? `$${r.endPrice.toFixed(2)}` : '—'}
                        </td>
                        <td className={`px-3 py-2 text-right font-mono ${r.status === 'done' ? (r.tickerReturn >= 0 ? 'text-green-400' : 'text-red-400') : 'text-slate-500'}`}>
                          {r.status === 'done' ? `${r.tickerReturn >= 0 ? '+' : ''}${r.tickerReturn.toFixed(2)}%` : '—'}
                        </td>
                        {includeDividends && (
                          <td className="px-3 py-2 text-right font-mono text-green-400">
                            {r.status === 'done' && (r.dividendIncome ?? 0) > 0
                              ? `+${(r.dividendIncome!).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}`
                              : <span className="text-slate-500">—</span>}
                          </td>
                        )}
                        <td className={`px-3 py-2 text-right font-mono ${r.status === 'done' ? (r.dollarPnl >= 0 ? 'text-green-400' : 'text-red-400') : 'text-slate-500'}`}>
                          {r.status === 'done'
                            ? `${r.dollarPnl >= 0 ? '+' : ''}${r.dollarPnl.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}`
                            : '—'}
                        </td>
                        <td className={`px-3 py-2 text-right font-mono ${r.status === 'done' ? (r.finalEquity >= r.startingEquity ? 'text-green-400' : 'text-red-400') : 'text-slate-500'}`}>
                          {r.status === 'done' ? (
                            <>
                              {r.finalEquity.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
                              {totalFinalValue > 0 && (
                                <span className="text-slate-500 ml-1">
                                  {(r.finalEquity / totalFinalValue * 100).toFixed(1)}%
                                </span>
                              )}
                            </>
                          ) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {(selectedCash.length > 0 && hasRun) || dividendRows.length > 0 ? (
              <div className="py-4 text-center text-sm text-slate-400 italic flex-shrink-0">
                {`The following two charts break out Fixed and Dividend income (${(cashInterest + totalDividendIncome).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })} which represents ${totalDollarPnl > 0 ? ((cashInterest + totalDividendIncome) / totalDollarPnl * 100).toFixed(1) : '0.0'}% of the profits generated)`}
              </div>
            ) : null}

            {selectedCash.length > 0 && hasRun && (
              <div className="bg-slate-800 rounded-lg overflow-hidden flex-shrink-0">
                <div className="px-3 py-2 border-b border-slate-700 flex items-center justify-between">
                  <span className="text-xs font-semibold text-sky-300 uppercase tracking-wide">Fixed Income</span>
                  <span className="text-xs font-mono font-bold text-green-400">
                    Fixed Income Return: +{cashInterest.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
                  </span>
                </div>
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-700 bg-slate-800/80">
                      <th className="px-3 py-2 font-semibold">Label</th>
                      <th className="px-3 py-2 font-semibold">Type</th>
                      <th className="px-3 py-2 font-semibold text-right">Principal</th>
                      <th className="px-3 py-2 font-semibold text-right">Annual Yield</th>
                      <th className="px-3 py-2 font-semibold text-right">Period Return</th>
                      <th className="px-3 py-2 font-semibold text-right">Interest Earned</th>
                      <th className="px-3 py-2 font-semibold text-right">Final Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedCash.map((cp, i) => {
                      const effectiveEnd = cp.endDate && simEndDate && cp.endDate < simEndDate ? cp.endDate : simEndDate;
                      const effectiveDays = simStartDate && effectiveEnd
                        ? (new Date(effectiveEnd).getTime() - new Date(simStartDate).getTime()) / (1000 * 60 * 60 * 24)
                        : simDays;
                      const interest = cp.principal * (cp.annualYieldPct / 100) * (effectiveDays / 365);
                      const periodReturnPct = effectiveDays > 0 ? (cp.annualYieldPct / 100) * (effectiveDays / 365) * 100 : 0;
                      const finalValue = cp.principal + interest;
                      const rowClass = i % 2 === 0 ? 'bg-slate-800' : 'bg-slate-800/60';
                      return (
                        <tr key={cp.id} className={`border-b border-slate-700/50 ${rowClass}`}>
                          <td className="px-3 py-2 font-semibold text-sky-300">{cp.label}</td>
                          <td className="px-3 py-2 text-slate-400">{cp.type === 'TREASURY' ? 'Treasury' : 'Money Market'}</td>
                          <td className="px-3 py-2 text-right font-mono text-slate-300">
                            {cp.principal.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-slate-300">{cp.annualYieldPct}%</td>
                          <td className="px-3 py-2 text-right font-mono text-green-400">+{periodReturnPct.toFixed(2)}%</td>
                          <td className="px-3 py-2 text-right font-mono text-green-400">
                            +{interest.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-green-400">
                            {finalValue.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
                            {totalFinalValue > 0 && (
                              <span className="text-slate-500 ml-1">
                                {(finalValue / totalFinalValue * 100).toFixed(1)}%
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {dividendRows.length > 0 && (
              <div className="bg-slate-800 rounded-lg overflow-hidden flex-shrink-0">
                <div className="px-3 py-2 border-b border-slate-700 flex items-center justify-between">
                  <span className="text-xs font-semibold text-sky-300 uppercase tracking-wide">Dividends</span>
                  <span className="text-xs font-mono font-bold text-green-400">
                    Dividends Return: +{totalDividendIncome.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
                  </span>
                </div>
                <table className="w-auto text-xs text-left">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-700 bg-slate-800/80">
                      <th className="px-3 py-2 font-semibold">Ticker</th>
                      <th className="px-3 py-2 font-semibold pl-6">Dividend Income</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dividendRows.map((r, i) => (
                      <tr key={r.ticker} className={`border-b border-slate-700/50 ${i % 2 === 0 ? 'bg-slate-800' : 'bg-slate-800/60'}`}>
                        <td className="px-3 py-2 font-mono font-bold text-white">{r.ticker}</td>
                        <td className="px-3 py-2 pl-6 font-mono text-green-400">
                          +{(r.dividendIncome!).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {results.length === 0 && !(selectedCash.length > 0 && hasRun) && !running && (
              <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">
                Select portfolios or cash positions and click Run Buy &amp; Hold to begin.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
