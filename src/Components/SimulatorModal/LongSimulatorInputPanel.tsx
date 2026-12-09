import { useState, useEffect } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { SimulatorParams } from '../../Lib/Simulators/SimulatorTypes';
import { DEFAULT_PARAMS } from '../../Lib/Simulators/SimulatorTypes';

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
  onRun: (params: SimulatorParams) => void;
  onMaximizeProfit: (params: SimulatorParams) => void;
  loading: boolean;
  optimizing?: boolean;
  optimizerToggles?: SimulatorParams | null;
}

export default function LongSimulatorInputPanel({ onRun, onMaximizeProfit, loading, optimizing, optimizerToggles }: Props) {
  const [ticker, setTicker] = useState('');
  const [startDate, setStartDate] = useState(DATES.start);
  const [endDate, setEndDate] = useState(DATES.end);
  const [riskPerTrade, setRiskPerTrade] = useState(DEFAULT_PARAMS.riskPerTrade);
  const [slippage, setSlippage] = useState(DEFAULT_PARAMS.slippage);
  const [commission, setCommission] = useState(DEFAULT_PARAMS.commission);
  const [initialShares, setInitialShares] = useState(0);
  const [initialPrice, setInitialPrice] = useState(0);
  const [useMaTrend, setUseMaTrend] = useState(DEFAULT_PARAMS.useMaTrend);
  const [useBb, setUseBb] = useState(DEFAULT_PARAMS.useBb);
  const [useRsi, setUseRsi] = useState(DEFAULT_PARAMS.useRsi);
  const [useStoch, setUseStoch] = useState(DEFAULT_PARAMS.useStoch);
  const [useAdxVeto, setUseAdxVeto] = useState(DEFAULT_PARAMS.useAdxVeto);
  const [useEma, setUseEma] = useState(DEFAULT_PARAMS.useEma);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Advanced params
  const [emaPeriod, setEmaPeriod] = useState(DEFAULT_PARAMS.emaPeriod);
  const [emaSlopeThreshold, setEmaSlopeThreshold] = useState(DEFAULT_PARAMS.emaSlopeThreshold);
  const [bbPeriod, setBbPeriod] = useState(DEFAULT_PARAMS.bbPeriod);
  const [rsiPeriod, setRsiPeriod] = useState(DEFAULT_PARAMS.rsiPeriod);
  const [rsiOversold, setRsiOversold] = useState(DEFAULT_PARAMS.rsiOversold);
  const [stochFastPeriod, setStochFastPeriod] = useState(DEFAULT_PARAMS.stochFastPeriod);
  const [stochOversold, setStochOversold] = useState(DEFAULT_PARAMS.stochOversold);
  const [triggerWindow, setTriggerWindow] = useState(DEFAULT_PARAMS.triggerWindow);
  const [adxThreshold, setAdxThreshold] = useState(DEFAULT_PARAMS.adxThreshold);
  const [atrPeriod, setAtrPeriod] = useState(DEFAULT_PARAMS.atrPeriod);
  const [stopAtrMult, setStopAtrMult] = useState(DEFAULT_PARAMS.stopAtrMult);
  const [timeStopBars, setTimeStopBars] = useState(DEFAULT_PARAMS.timeStopBars);
  const [maPeriod, setMaPeriod] = useState(DEFAULT_PARAMS.maPeriod);
  const [maSlopeLookback, setMaSlopeLookback] = useState(DEFAULT_PARAMS.maSlopeLookback);
  const [maSlopeThreshold, setMaSlopeThreshold] = useState(DEFAULT_PARAMS.maSlopeThreshold);

  useEffect(() => {
    if (!optimizerToggles) return;
    setUseBb(optimizerToggles.useBb);
    setUseRsi(optimizerToggles.useRsi);
    setUseStoch(optimizerToggles.useStoch);
    setUseAdxVeto(optimizerToggles.useAdxVeto);
    setUseMaTrend(optimizerToggles.useMaTrend);
    setUseEma(optimizerToggles.useEma);
  }, [optimizerToggles]);

  const buildParams = (): SimulatorParams | null => {
    if (!ticker.trim() || !startDate || !endDate) return null;
    return {
      ticker: ticker.trim().toUpperCase(),
      startDate,
      endDate,
      riskPerTrade,
      slippage,
      commission,
      borrowRateAnnual: 0,
      bbPeriod,
      bbStdDev: DEFAULT_PARAMS.bbStdDev,
      rsiPeriod,
      rsiOverbought: DEFAULT_PARAMS.rsiOverbought,
      rsiOversold,
      stochFastPeriod,
      stochSlowPeriod: DEFAULT_PARAMS.stochSlowPeriod,
      stochOverbought: DEFAULT_PARAMS.stochOverbought,
      stochOversold,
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
      initialShares,
      initialPrice,
      useMaTrend,
      maPeriod,
      maSlopeLookback,
      maSlopeThreshold,
      useEma,
      emaPeriod,
      emaSlopeThreshold,
      emaSlopeExitThreshold: DEFAULT_PARAMS.emaSlopeExitThreshold,
    };
  };

  const handleRun = () => {
    const params = buildParams();
    if (!params) return;
    onRun(params);
  };

  const handleMaximizeProfit = () => {
    const params = buildParams();
    if (!params) return;
    onMaximizeProfit(params);
  };

  const inputCls = 'w-full border border-slate-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-400';
  const labelCls = 'text-xs text-slate-500 mb-0.5 block';

  return (
    <div className="bg-slate-800 text-white p-4 rounded-lg flex flex-col gap-3 w-72 flex-shrink-0">
      <h3 className="text-sm font-bold text-cyan-300 uppercase tracking-wide">Parameters</h3>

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

      <div>
        <div className="text-xs text-slate-400 mb-1">Setup Filters</div>
        <div className="flex flex-col gap-1.5">
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input type="checkbox" checked={useBb} onChange={e => setUseBb(e.target.checked)}
              className="accent-cyan-400 w-3.5 h-3.5" />
            BB (close &lt; lower band)
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input type="checkbox" checked={useRsi} onChange={e => setUseRsi(e.target.checked)}
              className="accent-cyan-400 w-3.5 h-3.5" />
            RSI &lt; {rsiOversold}
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input type="checkbox" checked={useStoch} onChange={e => setUseStoch(e.target.checked)}
              className="accent-cyan-400 w-3.5 h-3.5" />
            Stoch %K &lt; {stochOversold}
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input type="checkbox" checked={useAdxVeto} onChange={e => setUseAdxVeto(e.target.checked)}
              className="accent-cyan-400 w-3.5 h-3.5" />
            ADX Veto (&gt; {adxThreshold})
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input type="checkbox" checked={useMaTrend} onChange={e => setUseMaTrend(e.target.checked)}
              className="accent-cyan-400 w-3.5 h-3.5" />
            MA Trend Filter (slope &lt; {maSlopeThreshold}%)
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input type="checkbox" checked={useEma} onChange={e => setUseEma(e.target.checked)}
              className="accent-cyan-400 w-3.5 h-3.5" />
            EMA slope ≥ {emaSlopeThreshold}
          </label>
        </div>
      </div>

      <button
        onClick={() => setShowAdvanced(v => !v)}
        className="flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-200 transition-colors"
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
              <label className={labelCls}>RSI Oversold</label>
              <input type="number" className={inputCls} value={rsiOversold} min={1} max={50}
                onChange={e => setRsiOversold(Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>Stoch %K Period</label>
              <input type="number" className={inputCls} value={stochFastPeriod} min={5}
                onChange={e => setStochFastPeriod(Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>Stoch Oversold</label>
              <input type="number" className={inputCls} value={stochOversold} min={1} max={50}
                onChange={e => setStochOversold(Number(e.target.value))} />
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
            <div>
              <label className={labelCls}>MA Period</label>
              <input type="number" className={inputCls} value={maPeriod} min={10}
                onChange={e => setMaPeriod(Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>MA Slope Window</label>
              <input type="number" className={inputCls} value={maSlopeLookback} min={5}
                onChange={e => setMaSlopeLookback(Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>MA Slope % Max</label>
              <input type="number" className={inputCls} value={maSlopeThreshold} min={0.1} step="0.1"
                onChange={e => setMaSlopeThreshold(Number(e.target.value))} />
            </div>
          </div>
        </div>
      )}

      <button
        onClick={handleRun}
        disabled={loading || optimizing || !ticker.trim()}
        className="mt-1 px-4 py-2 bg-cyan-600 hover:bg-cyan-700 disabled:bg-slate-600
                   disabled:cursor-not-allowed text-white font-bold rounded-lg transition-colors text-sm"
      >
        {loading ? 'Loading data…' : 'Run Simulation'}
      </button>

      <button
        onClick={handleMaximizeProfit}
        disabled={loading || optimizing || !ticker.trim()}
        className="px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:bg-slate-600
                   disabled:cursor-not-allowed text-white font-bold rounded-lg transition-colors text-sm"
      >
        {optimizing ? 'Optimizing…' : 'Maximize Profit'}
      </button>
    </div>
  );
}
