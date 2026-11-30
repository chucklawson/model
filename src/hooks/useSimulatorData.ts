import { useState, useCallback } from 'react';
import type HistoricalPriceFull_V3 from '../Lib/HistoricalPriceFull_V3';
import { callFmpApi } from '../utils/fmpApiClient';
import { applyAdjustment } from '../Lib/Simulators/SimulatorIndicators';
import logger from '../utils/logger';

interface DividendRecord {
  date: string;
  dividend: number;
}

interface DividendResponse {
  historical: DividendRecord[];
}

interface HistoricalPriceResponse {
  historical: HistoricalPriceFull_V3[];
}

export interface UseSimulatorDataResult {
  /** Full adjusted OHLCV, oldest first (warmup + display range) */
  adjustedData: HistoricalPriceFull_V3[] | null;
  dividends: Map<string, number>;
  loading: boolean;
  error: string | null;
  fetch: (ticker: string, startDate: string, endDate: string) => Promise<void>;
}

/** Add roughly 210 calendar days (≥ 150 trading days) for warm-up */
function warmupStartDate(startDate: string): string {
  const d = new Date(startDate);
  d.setDate(d.getDate() - 210);
  return d.toISOString().slice(0, 10);
}

export function useSimulatorData(): UseSimulatorDataResult {
  const [adjustedData, setAdjustedData] = useState<HistoricalPriceFull_V3[] | null>(null);
  const [dividends, setDividends] = useState<Map<string, number>>(new Map());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async (ticker: string, startDate: string, endDate: string) => {
    if (!ticker || !startDate || !endDate) return;

    setLoading(true);
    setError(null);
    setAdjustedData(null);
    setDividends(new Map());

    try {
      const warmup = warmupStartDate(startDate);

      const [priceResponse, divResponse] = await Promise.all([
        callFmpApi<HistoricalPriceResponse>({
          endpoint: `/api/v3/historical-price-full/${ticker.toUpperCase()}`,
          queryParams: { from: warmup, to: endDate },
        }),
        callFmpApi<DividendResponse>({
          endpoint: `/api/v3/stock_dividend/${ticker.toUpperCase()}`,
          queryParams: { from: startDate, to: endDate },
        }).catch(() => ({ historical: [] as DividendRecord[] })), // dividend endpoint optional
      ]);

      if (!priceResponse.historical || priceResponse.historical.length === 0) {
        setError(`No price data found for ${ticker.toUpperCase()}`);
        return;
      }

      // FMP returns newest-first → reverse to get chronological (oldest first)
      const chronological = [...priceResponse.historical].reverse();

      // Apply split adjustment: scale O/H/L by adjClose/close ratio
      const adjusted = applyAdjustment(chronological);
      setAdjustedData(adjusted);

      // Build dividend map (date → $/share)
      const divMap = new Map<string, number>();
      if (divResponse.historical) {
        for (const div of divResponse.historical) {
          if (div.dividend > 0) {
            divMap.set(div.date, div.dividend);
          }
        }
      }
      setDividends(divMap);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch simulator data';
      setError(msg);
      logger.error({ error: err, ticker }, 'useSimulatorData: fetch failed');
    } finally {
      setLoading(false);
    }
  }, []);

  return { adjustedData, dividends, loading, error, fetch };
}
