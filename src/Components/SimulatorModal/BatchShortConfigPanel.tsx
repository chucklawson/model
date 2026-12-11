import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { SimulatorParams } from '../../Lib/Simulators/SimulatorTypes';
import { DEFAULT_PARAMS } from '../../Lib/Simulators/SimulatorTypes';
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
  onRun: (params: Omit<SimulatorParams, 'ticker'>) => void;
  running: boolean;
}

export default function BatchShortConfigPanel({
  portfolios,
  selectedPortfolios,
  onTogglePortfolio,
  onRun,
  running,
}: Props) {
  const [startDate, setStartDate] = useState(DATES.start);
  const [endDate, setEndDate] = useState(DATES.end);
  const [riskPerTrade, setRiskPerTrade] = useState(DEFAULT_PARAMS.riskPerTrade);
  const [slippage, setSlippage] = useState(DEFAULT_PARAMS.slippage);
  const [commission, setCommission] = useState(DEFAULT_PARAMS.commission);
  const [borrowRate, setBorrowRate] = useState(DEFAULT_PARAMS.borrowRateAnnual * 100);
  const [useBb, setUseBb] = useState(DEFAULT_PARAMS.useBb);
  const [useRsi, setUseRsi] = useState(DEFAULT_PARAMS.useRsi);
  const [useStoch, setUseStoch] = useState(DEFAULT_PARAMS.useStoch);
  const [useAdxVeto, setUseAdxVeto] = useState(DEFAULT_PARAMS.useAdxVeto);
  const [useEma, setUseEma] = useState(DEFAULT_PARAMS.useEma);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [emaPeriod, setEmaPeriod] = useState(DEFAULT_PARAMS.emaPeriod);
  const [emaSlopeThreshold, setEmaSlopeThreshold] = useState(DEFAULT_PARAMS.emaSlopeThreshold);
  const [emaSlopeExitThreshold, setEmaSlopeExitThreshold] = useState(DEFAULT_PARAMS.emaSlopeExitThreshold);
  const [bbPeriod, setBbPeriod] = useState(DEFAULT_PARAMS.bbPeriod);
  const [rsiPeriod, setRsiPeriod] = useState(DEFAULT_PARAMS.rsiPeriod);
  const [rsiOverbought, setRsiOverbought] = useState(DEFAULT_PARAMS.rsiOverbought);
  const [stochFastPeriod, setStochFastPeriod] = useState(DEFAULT_PARAMS.stochFastPeriod);
  const [stochOverbought, setStochOverbought] = useState(DEFAULT_PARAMS.stochOverbought);
  const [triggerWindow, setTriggerWindow] = useState(DEFAULT_PARAMS.triggerWindow);
  const [adxThreshold, setAdxThreshold] = useState(DEFAULT_PARAMS.adxThreshold);
  const [atrPeriod, setAtrPeriod] = useState(DEFAULT_PARAMS.atrPeriod);
  const [stopAtrMult, setStopAtrMult] = useState(DEFAULT_PARAMS.stopAtrMult);
  const [timeStopBars, setTimeStopBars] = useState(DEFAULT_PARAMS.timeStopBars);

  const handleRun = () => {
    if (!startDate || !endDate || selectedPortfolios.length === 0) return;
    onRun({
      startDate,
      endDate,
      riskPerTrade,
      slippage,
      commission,
      borrowRateAnnual: borrowRate / 100,
      bbPeriod,
      bbStdDev: DEFAULT_PARAMS.bbStdDev,
      rsiPeriod,
      rsiOverbought,
      rsiOversold: DEFAULT_PARAMS.rsiOversold,
      stochFastPeriod,
      stochSlowPeriod: DEFAULT_PARAMS.stochSlowPeriod,
      stochOverbought,
      stochOversold: DEFAULT_PARAMS.stochOversold,
      useBb,
      useRsi,
      useStoch,
      useAdxVeto,
      triggerWindow,
      adxPeriod: DEFAULT_PARAMS.adxPeriod,
      adxThreshold,
      atrPeriod,
      stopAtrMult,
      timeStopBars,
      initialShares: 0,
      initialPrice: 0,
      useMaTrend: false,
      maPeriod: DEFAULT_PARAMS.maPeriod,
      maSlopeLookback: DEFAULT_PARAMS.maSlopeLookback,
      maSlopeThreshold: DEFAULT_PARAMS.maSlopeThreshold,
      useEma,
      emaPeriod,
      emaSlopeThreshold,
      emaSlopeExitThreshold,
    });
  };

  const inputCls = 'w-full border border-slate-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400';
  const labelCls = 'text-xs text-slate-500 mb-0.5 block';
  const canRun = startDate && endDate && selectedPortfolios.length > 0 && !running;
  const sortedPortfolios = [...portfolios].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="bg-slate-800 text-white p-4 rounded-lg flex flex-col gap-3 w-72 flex-shrink-0">
      <h3 className="text-sm font-bold text-amber-300 uppercase tracking-wide">Batch Configuration</h3>

      {/* Portfolio selection */}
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
                  className="accent-amber-400 w-3.5 h-3.5"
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
        <label className={labelCls}>Borrow Rate (% / yr)</label>
        <input type="number" className={inputCls} value={borrowRate} step="0.5"
          onChange={e => setBorrowRate(Number(e.target.value))} min={0} />
      </div>

      <div>
        <div className="text-xs text-slate-400 mb-1">Setup Filters (starting defaults)</div>
        <div className="flex flex-col gap-1.5">
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input type="checkbox" checked={useBb} onChange={e => setUseBb(e.target.checked)}
              className="accent-amber-400 w-3.5 h-3.5" />
            BB (close &gt; upper band)
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input type="checkbox" checked={useRsi} onChange={e => setUseRsi(e.target.checked)}
              className="accent-amber-400 w-3.5 h-3.5" />
            RSI &gt; {rsiOverbought}
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input type="checkbox" checked={useStoch} onChange={e => setUseStoch(e.target.checked)}
              className="accent-amber-400 w-3.5 h-3.5" />
            Stoch %K &gt; {stochOverbought}
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input type="checkbox" checked={useAdxVeto} onChange={e => setUseAdxVeto(e.target.checked)}
              className="accent-amber-400 w-3.5 h-3.5" />
            ADX Veto (&gt; {adxThreshold})
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input type="checkbox" checked={useEma} onChange={e => setUseEma(e.target.checked)}
              className="accent-amber-400 w-3.5 h-3.5" />
            EMA slope ≤ −{emaSlopeThreshold}
          </label>
        </div>
        <p className="text-xs text-slate-500 mt-1 italic">Optimizer tests all combinations; best wins per ticker.</p>
      </div>

      <button
        onClick={() => setShowAdvanced(v => !v)}
        className="flex items-center gap-1 text-xs text-amber-400 hover:text-amber-200 transition-colors"
      >
        {showAdvanced ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        Advanced settings
      </button>

      {showAdvanced && (
        <div className="flex flex-col gap-2 border-t border-slate-600 pt-2">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>EMA Period</label>
              <input type="number" className={inputCls} value={emaPeriod} min={2}
                onChange={e => setEmaPeriod(Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>EMA Slope Thresh</label>
              <input type="number" className={inputCls} value={emaSlopeThreshold} step="0.1" min={0}
                onChange={e => setEmaSlopeThreshold(Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>EMA Exit Slope</label>
              <input type="number" className={inputCls} value={emaSlopeExitThreshold} step="0.1"
                onChange={e => setEmaSlopeExitThreshold(Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>BB Period</label>
              <input type="number" className={inputCls} value={bbPeriod} min={5}
                onChange={e => setBbPeriod(Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>RSI Period</label>
              <input type="number" className={inputCls} value={rsiPeriod} min={5}
                onChange={e => setRsiPeriod(Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>RSI Overbought</label>
              <input type="number" className={inputCls} value={rsiOverbought} min={50} max={100}
                onChange={e => setRsiOverbought(Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>Stoch %K Period</label>
              <input type="number" className={inputCls} value={stochFastPeriod} min={5}
                onChange={e => setStochFastPeriod(Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>Stoch Overbought</label>
              <input type="number" className={inputCls} value={stochOverbought} min={50} max={100}
                onChange={e => setStochOverbought(Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>Trigger Window</label>
              <input type="number" className={inputCls} value={triggerWindow} min={1}
                onChange={e => setTriggerWindow(Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>ADX Threshold</label>
              <input type="number" className={inputCls} value={adxThreshold} min={10}
                onChange={e => setAdxThreshold(Number(e.target.value))} />
            </div>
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
        className="mt-1 px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:bg-slate-600
                   disabled:cursor-not-allowed text-white font-bold rounded-lg transition-colors text-sm"
      >
        {running ? 'Running…' : selectedPortfolios.length === 0 ? 'Select a Portfolio' : 'Run Batch Optimizer'}
      </button>
    </div>
  );
}
