import { useState, useEffect } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { EmaLongTradeSimulatorParams } from '../../Lib/Simulators/EmaSimulatorTypes';
import { EMA_LONG_TRADE_DEFAULT_PARAMS } from '../../Lib/Simulators/EmaSimulatorTypes';

function defaultDates() {
  const end = new Date();
  const start = new Date();
  start.setFullYear(end.getFullYear() - 1);
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

const DATES = defaultDates();

interface Props {
  resolvedSharesDisplay?: number | null;
  onOptimizePeriod: (params: EmaLongTradeSimulatorParams, periodLow: number, periodHigh: number, periodStep: number, optimizePct: boolean) => void;
  onTickerChange?: (ticker: string) => void;
  onHoldingsModeChange?: (holdingsMode: boolean) => void;
  loading: boolean;
  optimizing?: boolean;
  optimizerPeriod?: number | null;
  optimizerTradePct?: number | null;
}

export default function EmaLongTradeSimulatorInputPanel({
  resolvedSharesDisplay = null,
  onOptimizePeriod,
  onTickerChange,
  onHoldingsModeChange,
  loading,
  optimizing,
  optimizerPeriod,
  optimizerTradePct,
}: Props) {
  const [ticker, setTicker] = useState('');
  const [startDate, setStartDate] = useState(DATES.start);
  const [endDate, setEndDate] = useState(DATES.end);
  const [riskPerTrade, setRiskPerTrade] = useState(EMA_LONG_TRADE_DEFAULT_PARAMS.riskPerTrade);
  const [slippage, setSlippage] = useState(EMA_LONG_TRADE_DEFAULT_PARAMS.slippage);
  const [commission, setCommission] = useState(EMA_LONG_TRADE_DEFAULT_PARAMS.commission);
  const [emaPeriod, setEmaPeriod] = useState(EMA_LONG_TRADE_DEFAULT_PARAMS.emaPeriod);
  const [buySlope, setBuySlope] = useState(EMA_LONG_TRADE_DEFAULT_PARAMS.buySlope);
  const [sellSlope, setSellSlope] = useState(EMA_LONG_TRADE_DEFAULT_PARAMS.sellSlope);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [holdingsMode, setHoldingsMode] = useState(true);
  const [fixedValue, setFixedValue] = useState('5000');

  const [periodLow, setPeriodLow] = useState(10);
  const [periodHigh, setPeriodHigh] = useState(225);
  const [periodStep, setPeriodStep] = useState(1);
  const [optimizePct, setOptimizePct] = useState(true);

  const [tradePct, setTradePct] = useState(EMA_LONG_TRADE_DEFAULT_PARAMS.tradePct);

  const [atrPeriod, setAtrPeriod] = useState(EMA_LONG_TRADE_DEFAULT_PARAMS.atrPeriod);
  const [stopAtrMult, setStopAtrMult] = useState(EMA_LONG_TRADE_DEFAULT_PARAMS.stopAtrMult);
  const [timeStopBars, setTimeStopBars] = useState(EMA_LONG_TRADE_DEFAULT_PARAMS.timeStopBars);

  useEffect(() => {
    if (optimizerPeriod != null) setEmaPeriod(optimizerPeriod);
  }, [optimizerPeriod]);

  useEffect(() => {
    if (optimizerTradePct != null) setTradePct(optimizerTradePct);
  }, [optimizerTradePct]);

  const handleTickerChange = (val: string) => {
    const upper = val.toUpperCase();
    setTicker(upper);
    onTickerChange?.(upper);
  };

  const handleHoldingsModeChange = (mode: boolean) => {
    setHoldingsMode(mode);
    onHoldingsModeChange?.(mode);
  };

  function buildParams(): EmaLongTradeSimulatorParams {
    return {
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
      holdingsMode,
      tradePct,
      initialShares: 0,
      initialPrice: 0,
      fixedValue: holdingsMode ? 0 : (parseFloat(fixedValue) || 5000),
    };
  }

  const handleOptimizePeriod = () => {
    if (!ticker.trim() || !startDate || !endDate) return;
    onOptimizePeriod(buildParams(), periodLow, periodHigh, periodStep, optimizePct);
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
          onChange={e => handleTickerChange(e.target.value)}
          placeholder="e.g. AAPL"
        />
      </div>

      <div className="flex flex-col gap-1.5">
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
        <label className={labelCls}>Trade %</label>
        <input
          type="number"
          className={inputCls}
          value={tradePct}
          min={0}
          max={100}
          step={5}
          onChange={e => setTradePct(Number(e.target.value))}
        />
        <div className="text-xs text-slate-500 mt-1">% of shares to sell on SELL signal (0 = never sell)</div>
      </div>

      {/* Position Basis */}
      <div className="border-t border-slate-600 pt-2 flex flex-col gap-2">
        <div className="text-xs text-slate-400">Position Basis</div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => handleHoldingsModeChange(true)}
            className={`flex-1 py-1 rounded text-xs font-semibold transition-colors ${
              holdingsMode
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
            }`}
          >
            Current Holdings
          </button>
          <button
            type="button"
            onClick={() => handleHoldingsModeChange(false)}
            className={`flex-1 py-1 rounded text-xs font-semibold transition-colors ${
              !holdingsMode
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
            }`}
          >
            Fixed Value
          </button>
        </div>

        {holdingsMode ? (
          <div className="text-xs rounded bg-slate-700 px-2 py-1.5">
            {!ticker.trim() ? (
              <span className="text-slate-400">Enter a ticker to look up holdings</span>
            ) : resolvedSharesDisplay !== null && resolvedSharesDisplay > 0 ? (
              <span className="text-emerald-300">
                {resolvedSharesDisplay.toLocaleString()} shares of {ticker.trim().toUpperCase()}
              </span>
            ) : (
              <span className="text-amber-300">Not in portfolio — $5,000 default</span>
            )}
          </div>
        ) : (
          <div>
            <label className={labelCls}>Fixed value ($)</label>
            <input
              type="number"
              min="1"
              className={inputCls}
              value={fixedValue}
              onChange={e => setFixedValue(e.target.value)}
            />
          </div>
        )}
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
        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={optimizePct}
            onChange={e => setOptimizePct(e.target.checked)}
            className="accent-violet-400 w-3.5 h-3.5"
          />
          Optimize Percentage
        </label>
        {optimizePct && (
          <div className="text-xs text-slate-500">
            Sweeps Trade % 0–100 (step 5) for each period — 21× more tests
          </div>
        )}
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
