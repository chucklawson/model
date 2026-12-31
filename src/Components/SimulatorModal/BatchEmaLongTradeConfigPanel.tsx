import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { EmaLongTradeSimulatorParams } from '../../Lib/Simulators/EmaSimulatorTypes';
import { EMA_LONG_TRADE_DEFAULT_PARAMS } from '../../Lib/Simulators/EmaSimulatorTypes';
import type { Portfolio } from '../../types';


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
  portfolios: Portfolio[];
  selectedPortfolios: string[];
  onTogglePortfolio: (name: string) => void;
  onRun: (params: Omit<EmaLongTradeSimulatorParams, 'ticker'>, periodLow: number, periodHigh: number, periodStep: number, fixedValuePerTicker: number | null, dropBoxed: boolean, optimizePct: boolean, tradePctHigh: number) => void;
  running: boolean;
}

export default function BatchEmaLongTradeConfigPanel({
  portfolios,
  selectedPortfolios,
  onTogglePortfolio,
  onRun,
  running,
}: Props) {
  const [startDate, setStartDate] = useState(DATES.start);
  const [endDate, setEndDate] = useState(DATES.end);
  const [riskPerTrade, setRiskPerTrade] = useState(EMA_LONG_TRADE_DEFAULT_PARAMS.riskPerTrade);
  const [slippage, setSlippage] = useState(EMA_LONG_TRADE_DEFAULT_PARAMS.slippage);
  const [commission, setCommission] = useState(EMA_LONG_TRADE_DEFAULT_PARAMS.commission);
  const [buySlope, setBuySlope] = useState(EMA_LONG_TRADE_DEFAULT_PARAMS.buySlope);
  const [sellSlope, setSellSlope] = useState(EMA_LONG_TRADE_DEFAULT_PARAMS.sellSlope);
  const [periodLow, setPeriodLow] = useState(10);
  const [periodHigh, setPeriodHigh] = useState(225);
  const [periodStep, setPeriodStep] = useState(1);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [useFixed, setUseFixed] = useState(false);
  const [fixedValue, setFixedValue] = useState('5000');
  const [dropBoxed, setDropBoxed] = useState(true);

  const [tradePct, setTradePct] = useState(EMA_LONG_TRADE_DEFAULT_PARAMS.tradePct);
  const [optimizePct, setOptimizePct] = useState(true);
  const [tradePctHigh, setTradePctHigh] = useState(100);

  // Advanced
  const [atrPeriod, setAtrPeriod] = useState(EMA_LONG_TRADE_DEFAULT_PARAMS.atrPeriod);
  const [stopAtrMult, setStopAtrMult] = useState(EMA_LONG_TRADE_DEFAULT_PARAMS.stopAtrMult);
  const [timeStopBars, setTimeStopBars] = useState(EMA_LONG_TRADE_DEFAULT_PARAMS.timeStopBars);

  const handleRun = () => {
    if (!startDate || !endDate || selectedPortfolios.length === 0) return;
    const fixedValuePerTicker = useFixed ? (parseFloat(fixedValue) || 10_000) : null;
    onRun(
      {
        startDate,
        endDate,
        riskPerTrade,
        slippage,
        commission,
        emaPeriod: EMA_LONG_TRADE_DEFAULT_PARAMS.emaPeriod,
        buySlope,
        sellSlope,
        atrPeriod,
        stopAtrMult,
        timeStopBars,
        tradePct,
        initialShares: 0,
        initialPrice: 0,
        holdingsMode: false,
      },
      periodLow,
      periodHigh,
      periodStep,
      fixedValuePerTicker,
      dropBoxed,
      optimizePct,
      tradePctHigh,
    );
  };

  const inputCls = 'w-full border border-slate-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400';
  const labelCls = 'text-xs text-slate-500 mb-0.5 block';
  const canRun = startDate && endDate && selectedPortfolios.length > 0 && !running;
  const sortedPortfolios = [...portfolios].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="bg-slate-800 text-white p-4 rounded-lg flex flex-col gap-3 w-72 flex-shrink-0">
      <h3 className="text-sm font-bold text-indigo-300 uppercase tracking-wide">Batch Configuration</h3>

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
                  className="accent-indigo-400 w-3.5 h-3.5"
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
        <div className="text-xs text-slate-400 mb-1">EMA Slope Thresholds</div>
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
        <p className="text-xs text-slate-500 mt-1">Slope = % change/day (price-normalized).</p>
      </div>

      <div>
        <div className="text-xs text-slate-400 mb-1">Trade %</div>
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
        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none mt-1.5">
          <input
            type="checkbox"
            checked={optimizePct}
            onChange={e => setOptimizePct(e.target.checked)}
            className="accent-indigo-400 w-3.5 h-3.5"
          />
          Optimize Trade %
        </label>
        {optimizePct && (
          <>
            <div className="mt-1.5">
              <label className={labelCls}>Upper Sweep Limit (%)</label>
              <input
                type="number"
                className={inputCls}
                value={tradePctHigh}
                min={5}
                max={100}
                step={5}
                onChange={e => {
                  const raw = Number(e.target.value);
                  setTradePctHigh(Math.min(100, Math.round(raw / 5) * 5) || 5);
                }}
                onBlur={e => {
                  const raw = Number(e.target.value);
                  setTradePctHigh(Math.min(100, Math.max(5, Math.round(raw / 5) * 5)));
                }}
              />
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Sweeps 0–{tradePctHigh}% (step 5) for each period — {(tradePctHigh / 5 + 1)}× more tests
            </div>
          </>
        )}
      </div>

      <div className="border-t border-slate-600 pt-2">
        <div className="text-xs text-slate-400 mb-1">Period Sweep</div>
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
      </div>

      <div className="border-t border-slate-600 pt-2 flex flex-col gap-2">
        <div className="text-xs text-slate-400">Position Basis</div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setUseFixed(false)}
            className={`flex-1 py-1 rounded text-xs font-semibold transition-colors ${
              !useFixed
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
            }`}
          >
            Current Holdings
          </button>
          <button
            type="button"
            onClick={() => setUseFixed(true)}
            className={`flex-1 py-1 rounded text-xs font-semibold transition-colors ${
              useFixed
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
            }`}
          >
            Fixed $ / Ticker
          </button>
        </div>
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
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dropBoxed}
              onChange={e => setDropBoxed(e.target.checked)}
              className="accent-indigo-400 w-3.5 h-3.5"
            />
            Exclude Boxed Positions
          </label>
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

      <button
        onClick={handleRun}
        disabled={!canRun}
        className="mt-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-600
                   disabled:cursor-not-allowed text-white font-bold rounded-lg transition-colors text-sm"
      >
        {running ? 'Running…' : selectedPortfolios.length === 0 ? 'Select a Portfolio' : 'Run Batch Optimizer'}
      </button>
    </div>
  );
}
