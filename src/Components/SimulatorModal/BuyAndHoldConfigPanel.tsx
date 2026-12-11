import { useState } from 'react';
import type { Portfolio } from '../../types';

function defaultDates() {
  const end = new Date();
  const start = new Date();
  start.setFullYear(end.getFullYear() - 2);
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

const DATES = defaultDates();

interface Props {
  portfolios: Portfolio[];
  selectedPortfolios: string[];
  onTogglePortfolio: (name: string) => void;
  onRun: (startDate: string, endDate: string, fixedValuePerTicker: number | null) => void;
  running: boolean;
}

export default function BuyAndHoldConfigPanel({
  portfolios,
  selectedPortfolios,
  onTogglePortfolio,
  onRun,
  running,
}: Props) {
  const [startDate, setStartDate] = useState(DATES.start);
  const [endDate, setEndDate] = useState(DATES.end);
  const [useFixed, setUseFixed] = useState(false);
  const [fixedValue, setFixedValue] = useState('10000');

  const inputCls = 'w-full border border-slate-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400';
  const labelCls = 'text-xs text-slate-500 mb-0.5 block';
  const canRun = startDate && endDate && selectedPortfolios.length > 0 && !running;
  const sortedPortfolios = [...portfolios].sort((a, b) => a.name.localeCompare(b.name));

  function handleRun() {
    const fixedNum = useFixed ? (parseFloat(fixedValue) || 10_000) : null;
    onRun(startDate, endDate, fixedNum);
  }

  return (
    <div className="bg-slate-800 text-white p-4 rounded-lg flex flex-col gap-3 w-72 flex-shrink-0">
      <h3 className="text-sm font-bold text-sky-300 uppercase tracking-wide">Configuration</h3>

      <div>
        <div className="text-xs text-slate-400 mb-1">Portfolios</div>
        {portfolios.length === 0 ? (
          <div className="text-xs text-slate-500 italic">No portfolios found</div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {sortedPortfolios.map(p => (
              <label key={p.id} className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={selectedPortfolios.includes(p.name)}
                  onChange={() => onTogglePortfolio(p.name)}
                  className="accent-sky-400 w-3.5 h-3.5"
                />
                {p.name}
              </label>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-slate-600 pt-2 flex flex-col gap-1.5">
        <div>
          <label className={labelCls}>Start Date</label>
          <input type="date" className={inputCls} value={startDate} onChange={e => setStartDate(e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>End Date</label>
          <input type="date" className={inputCls} value={endDate} onChange={e => setEndDate(e.target.value)} />
        </div>
      </div>

      <div className="border-t border-slate-600 pt-2 flex flex-col gap-2">
        <div className="text-xs text-slate-400">Position Basis</div>
        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={useFixed}
            onChange={e => setUseFixed(e.target.checked)}
            className="accent-sky-400 w-3.5 h-3.5"
          />
          Fixed $ per ticker
        </label>
        {useFixed ? (
          <div>
            <label className={labelCls}>Value per ticker ($)</label>
            <input
              type="number"
              min="1"
              className={inputCls}
              value={fixedValue}
              onChange={e => setFixedValue(e.target.value)}
            />
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Uses actual share counts from your lots. Cost basis = period start price.
          </p>
        )}
      </div>

      <button
        onClick={handleRun}
        disabled={!canRun}
        className="mt-1 px-4 py-2 bg-sky-600 hover:bg-sky-700 disabled:bg-slate-600
                   disabled:cursor-not-allowed text-white font-bold rounded-lg transition-colors text-sm"
      >
        {running ? 'Running…' : selectedPortfolios.length === 0 ? 'Select a Portfolio' : 'Run Buy & Hold'}
      </button>
    </div>
  );
}
