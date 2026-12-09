import { useState, useEffect } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { EmaSimulatorParams } from '../../Lib/Simulators/EmaSimulatorTypes';
import { EMA_DEFAULT_PARAMS } from '../../Lib/Simulators/EmaSimulatorTypes';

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
  onRun: (params: EmaSimulatorParams) => void;
  onOptimizePeriod: (params: EmaSimulatorParams, periodLow: number, periodHigh: number, periodStep: number) => void;
  loading: boolean;
  optimizing?: boolean;
  optimizerPeriod?: number | null;
}

export default function EmaLongSimulatorInputPanel({ onRun, onOptimizePeriod, loading, optimizing, optimizerPeriod }: Props) {
  const [ticker, setTicker] = useState('');
  const [startDate, setStartDate] = useState(DATES.start);
  const [endDate, setEndDate] = useState(DATES.end);
  const [riskPerTrade, setRiskPerTrade] = useState(EMA_DEFAULT_PARAMS.riskPerTrade);
  const [slippage, setSlippage] = useState(EMA_DEFAULT_PARAMS.slippage);
  const [commission, setCommission] = useState(EMA_DEFAULT_PARAMS.commission);
  const [emaPeriod, setEmaPeriod] = useState(EMA_DEFAULT_PARAMS.emaPeriod);
  const [buySlope, setBuySlope] = useState(EMA_DEFAULT_PARAMS.buySlope);
  const [sellSlope, setSellSlope] = useState(EMA_DEFAULT_PARAMS.sellSlope);
  const [initialShares, setInitialShares] = useState(0);
  const [initialPrice, setInitialPrice] = useState(0);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [periodLow, setPeriodLow] = useState(2);
  const [periodHigh, setPeriodHigh] = useState(225);
  const [periodStep, setPeriodStep] = useState(1);

  useEffect(() => {
    if (optimizerPeriod != null) setEmaPeriod(optimizerPeriod);
  }, [optimizerPeriod]);

  // Advanced params
  const [atrPeriod, setAtrPeriod] = useState(EMA_DEFAULT_PARAMS.atrPeriod);
  const [stopAtrMult, setStopAtrMult] = useState(EMA_DEFAULT_PARAMS.stopAtrMult);
  const [timeStopBars, setTimeStopBars] = useState(EMA_DEFAULT_PARAMS.timeStopBars);

  const handleRun = () => {
    if (!ticker.trim() || !startDate || !endDate) return;
    onRun({
      ticker: ticker.trim().toUpperCase(),
      startDate,
      endDate,
      riskPerTrade,
      slippage,
      commission,
      emaPeriod,
      buySlope,
      sellSlope,
      atrPeriod,
      stopAtrMult,
      timeStopBars,
      initialShares,
      initialPrice,
    });
  };

  const handleOptimizePeriod = () => {
    if (!ticker.trim() || !startDate || !endDate) return;
    const params: EmaSimulatorParams = {
      ticker: ticker.trim().toUpperCase(),
      startDate,
      endDate,
      riskPerTrade,
      slippage,
      commission,
      emaPeriod,
      buySlope,
      sellSlope,
      atrPeriod,
      stopAtrMult,
      timeStopBars,
      initialShares,
      initialPrice,
    };
    onOptimizePeriod(params, periodLow, periodHigh, periodStep);
  };

  const inputCls = 'w-full border border-slate-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400';
  const labelCls = 'text-xs text-slate-500 mb-0.5 block';

  return (
    <div className="bg-slate-800 text-white p-4 rounded-lg flex flex-col gap-3 w-72 flex-shrink-0">
      <h3 className="text-sm font-bold text-indigo-300 uppercase tracking-wide">Parameters</h3>

      <div>
        <label className={labelCls}>Ticker</label>
        <input
          className={`${inputCls} uppercase`}
          value={ticker}
          onChange={e => setTicker(e.target.value.toUpperCase())}
          placeholder="e.g. AAPL"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="min-w-0">
          <label className={labelCls}>Start Date</label>
          <input type="date" className={inputCls} value={startDate} onChange={e => setStartDate(e.target.value)} />
        </div>
        <div className="min-w-0">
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
        <div className="text-xs text-slate-400 mb-1">EMA Signal</div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className={labelCls}>Period</label>
            <input type="number" className={inputCls} value={emaPeriod} min={2}
              onChange={e => setEmaPeriod(Number(e.target.value))} />
          </div>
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

      <div>
        <div className="text-xs text-slate-400 mb-1">Starting Position (optional)</div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelCls}>Shares</label>
            <input type="number" className={inputCls} value={initialShares || ''}
              placeholder="0" min={0}
              onChange={e => setInitialShares(Number(e.target.value))} />
          </div>
          <div>
            <label className={labelCls}>@ Price ($)</label>
            <input type="number" className={inputCls} value={initialPrice || ''}
              placeholder="0.00" min={0} step="0.01"
              onChange={e => setInitialPrice(Number(e.target.value))} />
          </div>
        </div>
      </div>

      <button
        onClick={() => setShowAdvanced(v => !v)}
        className="flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-200 transition-colors"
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
        disabled={loading || optimizing || !ticker.trim()}
        className="mt-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-600
                   disabled:cursor-not-allowed text-white font-bold rounded-lg transition-colors text-sm"
      >
        {loading ? 'Loading data…' : 'Run Simulation'}
      </button>

      <div className="border-t border-slate-600 pt-2">
        <div className="text-xs text-slate-400 mb-1.5">Period Sweep</div>
        <div className="grid grid-cols-3 gap-2 mb-2">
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
        <button
          onClick={handleOptimizePeriod}
          disabled={loading || optimizing || !ticker.trim()}
          className="w-full px-4 py-2 bg-violet-600 hover:bg-violet-700 disabled:bg-slate-600
                     disabled:cursor-not-allowed text-white font-bold rounded-lg transition-colors text-sm"
        >
          {optimizing ? 'Optimizing…' : 'Optimize Period'}
        </button>
      </div>
    </div>
  );
}
