import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { DeepRegressionParams, EmaRegenPeriod } from '../../Lib/Simulators/DeepRegressionTypes';
import { DEEP_REGRESSION_DEFAULT_PARAMS } from '../../Lib/Simulators/DeepRegressionTypes';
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
  onRun: (params: Omit<DeepRegressionParams, 'ticker'>) => void;
  running: boolean;
}

export default function BatchDeepRegressionConfigPanel({
  portfolios,
  selectedPortfolios,
  onTogglePortfolio,
  onRun,
  running,
}: Props) {
  const [startDate, setStartDate] = useState(DATES.start);
  const [endDate, setEndDate] = useState(DATES.end);
  const [riskPerTrade, setRiskPerTrade] = useState(DEEP_REGRESSION_DEFAULT_PARAMS.riskPerTrade);
  const [slippage, setSlippage] = useState(DEEP_REGRESSION_DEFAULT_PARAMS.slippage);
  const [commission, setCommission] = useState(DEEP_REGRESSION_DEFAULT_PARAMS.commission);
  const [buySlope, setBuySlope] = useState(DEEP_REGRESSION_DEFAULT_PARAMS.buySlope);
  const [sellSlope, setSellSlope] = useState(DEEP_REGRESSION_DEFAULT_PARAMS.sellSlope);
  const [periodLow, setPeriodLow] = useState(DEEP_REGRESSION_DEFAULT_PARAMS.periodLow);
  const [periodHigh, setPeriodHigh] = useState(DEEP_REGRESSION_DEFAULT_PARAMS.periodHigh);
  const [periodStep, setPeriodStep] = useState(DEEP_REGRESSION_DEFAULT_PARAMS.periodStep);
  const [emaRegenPeriod, setEmaRegenPeriod] = useState<EmaRegenPeriod>(DEEP_REGRESSION_DEFAULT_PARAMS.emaRegenPeriod);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [atrPeriod, setAtrPeriod] = useState(DEEP_REGRESSION_DEFAULT_PARAMS.atrPeriod);
  const [stopAtrMult, setStopAtrMult] = useState(DEEP_REGRESSION_DEFAULT_PARAMS.stopAtrMult);
  const [timeStopBars, setTimeStopBars] = useState(DEEP_REGRESSION_DEFAULT_PARAMS.timeStopBars);

  const handleRun = () => {
    if (!startDate || !endDate || selectedPortfolios.length === 0) return;
    onRun({
      startDate,
      endDate,
      riskPerTrade,
      slippage,
      commission,
      buySlope,
      sellSlope,
      atrPeriod,
      stopAtrMult,
      timeStopBars,
      initialShares: 0,
      initialPrice: 0,
      periodLow,
      periodHigh,
      periodStep,
      emaRegenPeriod,
    });
  };

  const inputCls = 'w-full border border-slate-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400';
  const labelCls = 'text-xs text-slate-500 mb-0.5 block';
  const canRun = startDate && endDate && selectedPortfolios.length > 0 && !running;
  const sortedPortfolios = [...portfolios].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="bg-slate-800 text-white p-4 rounded-lg flex flex-col gap-3 w-72 flex-shrink-0">
      <h3 className="text-sm font-bold text-purple-300 uppercase tracking-wide">Batch Configuration</h3>

      <div>
        <div className="text-xs text-slate-400 mb-1">Portfolios</div>
        {sortedPortfolios.length === 0 ? (
          <div className="text-xs text-slate-500 italic">No portfolios found</div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {sortedPortfolios.map(p => (
              <label key={p.id} className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={selectedPortfolios.includes(p.name)}
                  onChange={() => onTogglePortfolio(p.name)}
                  className="accent-purple-400 w-3.5 h-3.5"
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

      <div>
        <label className={labelCls}>$ Risk Per Trade</label>
        <input type="number" className={inputCls} value={riskPerTrade}
          onChange={e => setRiskPerTrade(Number(e.target.value))} min={0} />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={labelCls}>Slippage ($)</label>
          <input type="number" className={inputCls} value={slippage} step="0.01"
            onChange={e => setSlippage(Number(e.target.value))} min={0} />
        </div>
        <div>
          <label className={labelCls}>Commission ($)</label>
          <input type="number" className={inputCls} value={commission} step="0.5"
            onChange={e => setCommission(Number(e.target.value))} min={0} />
        </div>
      </div>

      <div>
        <div className="text-xs text-slate-400 mb-1">EMA Signal Thresholds</div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelCls}>Buy ≥</label>
            <input type="number" className={inputCls} value={buySlope} step="0.01"
              onChange={e => setBuySlope(Number(e.target.value))} />
          </div>
          <div>
            <label className={labelCls}>Sell ≤</label>
            <input type="number" className={inputCls} value={sellSlope} step="0.01"
              onChange={e => setSellSlope(Number(e.target.value))} />
          </div>
        </div>
        <div className="text-xs text-slate-500 mt-1">Slope = % change/day (price-normalized)</div>
      </div>

      <div className="border-t border-slate-600 pt-2">
        <div className="text-xs text-purple-300 font-semibold mb-1.5">Period Sweep</div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className={labelCls}>Low</label>
            <input type="number" className={inputCls} value={periodLow} min={2}
              onChange={e => setPeriodLow(Number(e.target.value))} />
          </div>
          <div>
            <label className={labelCls}>High</label>
            <input type="number" className={inputCls} value={periodHigh} min={2}
              onChange={e => setPeriodHigh(Number(e.target.value))} />
          </div>
          <div>
            <label className={labelCls}>Step</label>
            <input type="number" className={inputCls} value={periodStep} min={1}
              onChange={e => setPeriodStep(Number(e.target.value))} />
          </div>
        </div>
        <div className="mt-2">
          <label className={labelCls}>EMA Regen Period</label>
          <select
            className={`${inputCls} bg-white`}
            value={emaRegenPeriod}
            onChange={e => setEmaRegenPeriod(e.target.value as EmaRegenPeriod)}
          >
            <option value="Daily">Daily</option>
            <option value="Weekly">Weekly</option>
            <option value="BiWeekly">Bi-Weekly</option>
            <option value="Monthly">Monthly</option>
            <option value="Quarterly">Quarterly</option>
          </select>
        </div>
        <div className="text-xs text-slate-500 mt-1">
          {Math.floor((periodHigh - periodLow) / periodStep) + 1} periods tested per regen
        </div>
      </div>

      <button
        onClick={() => setShowAdvanced(v => !v)}
        className="flex items-center gap-1 text-xs text-purple-400 hover:text-purple-200 transition-colors"
      >
        {showAdvanced ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        Advanced settings
      </button>

      {showAdvanced && (
        <div className="flex flex-col gap-2 border-t border-slate-600 pt-2">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>ATR Period</label>
              <input type="number" className={inputCls} value={atrPeriod} min={5}
                onChange={e => setAtrPeriod(Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>Stop ATR Mult</label>
              <input type="number" className={inputCls} value={stopAtrMult} min={1} step="0.5"
                onChange={e => setStopAtrMult(Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>Time Stop (bars)</label>
              <input type="number" className={inputCls} value={timeStopBars} min={1}
                onChange={e => setTimeStopBars(Number(e.target.value))} />
            </div>
          </div>
        </div>
      )}

      <button
        onClick={handleRun}
        disabled={!canRun}
        className="mt-1 px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-slate-600
                   disabled:cursor-not-allowed text-white font-bold rounded-lg transition-colors text-sm"
      >
        {running ? 'Running…' : selectedPortfolios.length === 0 ? 'Select a Portfolio' : 'Run Batch Deep Regression'}
      </button>
    </div>
  );
}
