import { X, Download } from 'lucide-react';
import type { DeepRegressionDayResult } from '../../Lib/Simulators/DeepRegressionTypes';

interface Props {
  dailyOptimal: DeepRegressionDayResult[];
  onClose: () => void;
}

function pnlColor(v: number | null): string {
  if (v === null) return 'text-slate-400';
  return v >= 0 ? 'text-green-400' : 'text-red-400';
}

function exportCsv(rows: DeepRegressionDayResult[]) {
  const header = 'Date,EMA Period,Run P&L ($),Run Return (%),Trades,Long Gain ($),Long Gain (%)';
  const lines = rows.map(r =>
    [
      r.date,
      r.period,
      r.runPnl?.toFixed(2) ?? '',
      r.runPct?.toFixed(2) ?? '',
      r.tradeCount ?? '',
      r.longGainAmt?.toFixed(2) ?? '',
      r.longGainPct?.toFixed(2) ?? '',
    ].join(','),
  );
  const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'deep_regression_daily.csv';
  a.click();
  URL.revokeObjectURL(url);
}

export default function DeepRegressionDailyTable({ dailyOptimal, onClose }: Props) {
  return (
    <div className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4">
      <div className="bg-slate-900 rounded-xl border border-slate-700 flex flex-col w-full max-w-5xl max-h-[90vh]">

        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700 flex-shrink-0">
          <h3 className="text-sm font-bold text-purple-300">Daily Optimal EMA — Detailed Results</h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => exportCsv(dailyOptimal)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-slate-700 hover:bg-slate-600 rounded-lg transition-colors text-slate-300"
            >
              <Download size={13} />
              Export CSV
            </button>
            <button onClick={onClose} className="p-1.5 hover:bg-slate-700 rounded-lg transition-colors">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="overflow-auto flex-1 min-h-0">
          <table className="w-full text-xs border-collapse">
            <thead className="sticky top-0 bg-slate-800 z-10">
              <tr>
                {['#', 'Date', 'EMA Period', 'Run P&L ($)', 'Run Return (%)', 'Trades', 'Long Gain ($)', 'Long Gain (%)'].map(h => (
                  <th key={h} className="px-3 py-2 text-left text-slate-400 font-semibold border-b border-slate-700 whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dailyOptimal.map((row, idx) => (
                <tr key={row.date} className="border-b border-slate-800 hover:bg-slate-800/60">
                  <td className="px-3 py-1.5 text-slate-500">{idx + 1}</td>
                  <td className="px-3 py-1.5 text-slate-300 font-mono">{row.date}</td>
                  <td className="px-3 py-1.5 text-purple-300 font-semibold">{row.period}</td>
                  <td className={`px-3 py-1.5 font-mono ${pnlColor(row.runPnl)}`}>
                    {row.runPnl !== null
                      ? `${row.runPnl >= 0 ? '+$' : '-$'}${Math.abs(row.runPnl).toFixed(2)}`
                      : '—'}
                  </td>
                  <td className={`px-3 py-1.5 font-mono ${pnlColor(row.runPct)}`}>
                    {row.runPct !== null ? `${row.runPct >= 0 ? '+' : ''}${row.runPct.toFixed(2)}%` : '—'}
                  </td>
                  <td className="px-3 py-1.5 text-slate-300">
                    {row.tradeCount ?? '—'}
                  </td>
                  <td className={`px-3 py-1.5 font-mono ${pnlColor(row.longGainAmt)}`}>
                    {row.longGainAmt !== null
                      ? `${row.longGainAmt >= 0 ? '+' : ''}$${Math.abs(row.longGainAmt).toFixed(2)}`
                      : '—'}
                  </td>
                  <td className={`px-3 py-1.5 font-mono ${pnlColor(row.longGainPct)}`}>
                    {row.longGainPct !== null ? `${row.longGainPct >= 0 ? '+' : ''}${row.longGainPct.toFixed(2)}%` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-2 border-t border-slate-700 flex-shrink-0 text-xs text-slate-500">
          {dailyOptimal.length} days — Long Gain is buy-and-hold for the N-bar rolling window ending each day
        </div>
      </div>
    </div>
  );
}
