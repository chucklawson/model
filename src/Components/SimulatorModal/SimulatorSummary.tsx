import type { SimResult } from '../../Lib/Simulators/SimulatorTypes';
import type { SimSummary } from '../../Lib/Simulators/SimulatorMetrics';
import { computeSummary } from '../../Lib/Simulators/SimulatorMetrics';

interface Props {
  result: SimResult;
  currentIndex: number;
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="text-center">
      <div className="text-xs text-slate-400">{label}</div>
      <div className={`text-sm font-bold ${color ?? 'text-white'}`}>{value}</div>
    </div>
  );
}

export default function SimulatorSummary({ result, currentIndex }: Props) {
  const visibleTrades = result.trades.filter(t => t.exitIndex <= currentIndex);
  const visibleEquity = result.equityCurve.slice(0, currentIndex + 1);
  const summary: SimSummary = computeSummary(visibleTrades, visibleEquity, result.startingEquity);

  const pnlColor = summary.totalNetPnl >= 0 ? 'text-green-400' : 'text-red-400';
  const equityNow = visibleEquity.at(-1)?.equity ?? result.startingEquity;

  const startClose = result.bars[0]?.close ?? 0;
  const currentClose = result.bars[currentIndex]?.close ?? startClose;
  const tickerReturn = startClose > 0 ? (currentClose - startClose) / startClose * 100 : 0;

  return (
    <div className="bg-slate-800 rounded-lg px-4 py-2 flex gap-6 flex-wrap justify-center">
      <Stat label="Trades" value={String(summary.tradeCount)} />
      <Stat label="Win Rate" value={summary.tradeCount > 0 ? `${(summary.winRate * 100).toFixed(1)}%` : '—'} />
      <Stat label="Avg P&L"
        value={summary.tradeCount > 0 ? `$${summary.avgNetPnl.toFixed(0)}` : '—'}
        color={summary.avgNetPnl >= 0 ? 'text-green-400' : 'text-red-400'} />
      <Stat label="Total P&L"
        value={`${summary.totalNetPnl >= 0 ? '+' : ''}$${summary.totalNetPnl.toFixed(0)} (${summary.totalNetPnl >= 0 ? '+' : ''}${(summary.totalNetPnl / result.startingEquity * 100).toFixed(1)}%)`}
        color={pnlColor} />
      <Stat label="Max Drawdown"
        value={summary.maxDrawdown > 0
          ? `-$${summary.maxDrawdown.toFixed(0)} (${(summary.maxDrawdownPct * 100).toFixed(1)}%)`
          : '—'}
        color="text-red-400" />
      <Stat label="Equity"
        value={`$${equityNow.toFixed(0)}`}
        color={equityNow >= result.startingEquity ? 'text-green-400' : 'text-red-400'} />
      <Stat label="Ticker Return"
        value={`${tickerReturn >= 0 ? '+' : ''}${tickerReturn.toFixed(1)}%`}
        color={tickerReturn >= 0 ? 'text-green-400' : 'text-red-400'} />
    </div>
  );
}
