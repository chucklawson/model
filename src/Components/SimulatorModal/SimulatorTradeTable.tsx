import type { TradeRecord } from '../../Lib/Simulators/SimulatorTypes';

interface Props {
  trades: TradeRecord[];
  currentIndex: number;
}

const REASON_LABEL: Record<TradeRecord['exitReason'], string> = {
  stop: 'Stop',
  target: 'Target',
  time_stop: 'Time',
  end_of_test: 'EOT',
  partial_sell: 'Partial',
};

export default function SimulatorTradeTable({ trades, currentIndex }: Props) {
  const visible = trades.filter(t => t.exitIndex <= currentIndex);

  return (
    <div>
      <div className="text-xs text-slate-400 pl-1 mb-0.5">Trades ({visible.length})</div>
      <div className="overflow-auto max-h-40 rounded border border-slate-700">
        <table className="w-full text-xs">
          <thead className="bg-slate-800 sticky top-0">
            <tr>
              {['#', 'Entry', 'Exit', 'Entry $', 'Exit $', 'Shares', 'Reason', 'Net P&L'].map(h => (
                <th key={h} className="px-2 py-1 text-left text-slate-400 font-medium whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr><td colSpan={8} className="text-center text-slate-500 py-3">No trades yet</td></tr>
            )}
            {visible.map(t => (
              <tr key={t.id} className="border-t border-slate-700 hover:bg-slate-800 transition-colors">
                <td className="px-2 py-1 text-slate-400">{t.id + 1}</td>
                <td className="px-2 py-1 text-slate-300 whitespace-nowrap">{t.entryDate}</td>
                <td className="px-2 py-1 text-slate-300 whitespace-nowrap">{t.exitDate}</td>
                <td className="px-2 py-1 text-slate-300">{t.entryPrice.toFixed(2)}</td>
                <td className="px-2 py-1 text-slate-300">{t.exitPrice.toFixed(2)}</td>
                <td className="px-2 py-1 text-slate-300">{t.shares}</td>
                <td className="px-2 py-1 text-slate-300">{REASON_LABEL[t.exitReason]}</td>
                <td className={`px-2 py-1 font-medium ${t.netPnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {t.netPnl >= 0 ? '+' : ''}{t.netPnl.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
