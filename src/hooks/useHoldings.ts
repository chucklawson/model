import { useState, useEffect } from 'react';
import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../amplify/data/resource';
import type { TickerLot, Ticker, Portfolio, CashPosition } from '../types';
import { useSnapshot } from '../contexts/SnapshotContext';
import logger from '../utils/logger';

export interface HoldingsResult {
  lots: TickerLot[];
  portfolios: Portfolio[];
  tickers: Ticker[];
  cashPositions: CashPosition[];
  loading: boolean;
  error: string | null;
  isSnapshotMode: boolean;
}

const client = generateClient<Schema>();

export function useHoldings(): HoldingsResult {
  const { isSnapshotMode, snapshotLots, snapshotCashPositions, snapshotPortfolios } = useSnapshot();

  const [liveLots, setLiveLots] = useState<TickerLot[]>([]);
  const [livePortfolios, setLivePortfolios] = useState<Portfolio[]>([]);
  const [liveCashPositions, setLiveCashPositions] = useState<CashPosition[]>([]);
  const [tickers, setTickers] = useState<Ticker[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Always subscribe to live Ticker metadata (used for price/yield lookups regardless of mode)
  useEffect(() => {
    const sub = client.models.Ticker.observeQuery().subscribe({
      next: ({ items }) => {
        setTickers(
          items
            .filter(item => item !== null)
            .map(item => ({
              id: item.id,
              symbol: item.symbol,
              companyName: item.companyName ?? '',
              baseYield: item.baseYield ?? 0,
              expectedFiveYearGrowth: item.expectedFiveYearGrowth ?? 0,
              createdAt: item.createdAt ?? undefined,
              updatedAt: item.updatedAt ?? undefined,
              owner: item.owner ?? undefined,
            }))
        );
      },
      error: (err: Error) => logger.error({ error: err }, 'Ticker subscription error in useHoldings'),
    });
    return () => sub.unsubscribe();
  }, []);

  // Subscribe to live lots/portfolios/cash only when NOT in snapshot mode
  useEffect(() => {
    if (isSnapshotMode) {
      setLoading(false);
      return;
    }

    setLoading(true);

    const lotSub = client.models.TickerLot.observeQuery().subscribe({
      next: ({ items }) => {
        setLiveLots(
          items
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
        setLoading(false);
      },
      error: (err: Error) => {
        logger.error({ error: err }, 'TickerLot subscription error in useHoldings');
        setError('Failed to sync holdings data');
        setLoading(false);
      },
    });

    const portfolioSub = client.models.Portfolio.observeQuery().subscribe({
      next: ({ items }) => {
        setLivePortfolios(
          items.map(item => ({
            id: item.id,
            name: item.name,
            description: item.description ?? '',
            createdAt: item.createdAt ?? undefined,
            updatedAt: item.updatedAt ?? undefined,
            owner: item.owner ?? undefined,
          }))
        );
      },
      error: (err: Error) => logger.error({ error: err }, 'Portfolio subscription error in useHoldings'),
    });

    const cashSub = client.models.CashPosition.observeQuery().subscribe({
      next: ({ items }) => {
        setLiveCashPositions(
          items
            .filter(item => item !== null)
            .map(item => ({
              id: item.id,
              type: item.type as 'TREASURY' | 'MONEY_MARKET',
              label: item.label,
              principal: item.principal,
              annualYieldPct: item.annualYieldPct,
              endDate: item.endDate ?? undefined,
              portfolios: (item.portfolios ?? []).filter((p: string | null): p is string => p !== null),
              createdAt: item.createdAt ?? undefined,
              updatedAt: item.updatedAt ?? undefined,
              owner: item.owner ?? undefined,
            }))
        );
      },
      error: (err: Error) => logger.error({ error: err }, 'CashPosition subscription error in useHoldings'),
    });

    return () => {
      lotSub.unsubscribe();
      portfolioSub.unsubscribe();
      cashSub.unsubscribe();
    };
  }, [isSnapshotMode]);

  if (isSnapshotMode) {
    return {
      lots: snapshotLots,
      portfolios: snapshotPortfolios,
      cashPositions: snapshotCashPositions,
      tickers,
      loading: false,
      error: null,
      isSnapshotMode: true,
    };
  }

  return {
    lots: liveLots,
    portfolios: livePortfolios,
    cashPositions: liveCashPositions,
    tickers,
    loading,
    error,
    isSnapshotMode: false,
  };
}
