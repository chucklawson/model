import type { SimResult, TradeRecord } from './SimulatorTypes';

export interface SimSummary {
  tradeCount: number;
  winCount: number;
  winRate: number;
  avgNetPnl: number;
  totalNetPnl: number;
  maxDrawdown: number;
  maxDrawdownPct: number;
}

export function computeSummary(
  trades: TradeRecord[],
  equityCurve: SimResult['equityCurve'],
  startingEquity: number
): SimSummary {
  const tradeCount = trades.length;
  const winCount = trades.filter(t => t.netPnl > 0).length;
  const winRate = tradeCount > 0 ? winCount / tradeCount : 0;
  const totalNetPnl = trades.reduce((sum, t) => sum + t.netPnl, 0);
  const avgNetPnl = tradeCount > 0 ? totalNetPnl / tradeCount : 0;

  let maxDrawdown = 0;
  let maxDrawdownPct = 0;
  let peak = startingEquity;

  for (const point of equityCurve) {
    if (point.equity > peak) {
      peak = point.equity;
    }
    const dd = peak - point.equity;
    if (dd > maxDrawdown) {
      maxDrawdown = dd;
      maxDrawdownPct = peak > 0 ? dd / peak : 0;
    }
  }

  return { tradeCount, winCount, winRate, avgNetPnl, totalNetPnl, maxDrawdown, maxDrawdownPct };
}
