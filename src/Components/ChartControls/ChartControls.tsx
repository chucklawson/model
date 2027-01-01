import { memo } from 'react';

interface ChartControlsProps {
  bollingerChecked: boolean;
  rsiChecked: boolean;
  stochasticChecked: boolean;
  atrAdxChecked: boolean;
  obvChecked: boolean;
  priceEquityChecked: boolean;
  buysChecked: boolean;
  dailyRangeChecked: boolean;
  athLoChecked: boolean;
  last12MoChecked: boolean;
  onBollingerChange: () => void;
  onRsiChange: () => void;
  onStochasticChange: () => void;
  onAtrAdxChange: () => void;
  onObvChange: () => void;
  onPriceEquityChange: () => void;
  onBuysChange: () => void;
  onDailyRangeChange: () => void;
  onAthLoChange: () => void;
  onLast12MoChange: () => void;
  emaPeriod: number;
  onEmaPeriodChange: (value: number) => void;
  emaOptYears: number | 'ytd';
  onEmaOptYearsChange: (years: number | 'ytd') => void;
  onOptimizeEma: () => void;
  isOptimizingEma: boolean;
  emaRecommendation: 'buy' | 'sell' | 'hold' | null;
  emaRecommendationFlash?: boolean;
}

const ChartControls = (props: ChartControlsProps) => {
  return (
    <div>
      <div className='text-1xl text-gray-600 font-bold underline h-5 justify-start mt-3'>
        <label className='pl-2 pr-2'>
          <input
            type="checkbox"
            checked={props.bollingerChecked}
            onChange={props.onBollingerChange}
          />
          Bollinger Bands
        </label>

        <label className='pl-2 pr-2'>
          <input
            type="checkbox"
            checked={props.rsiChecked}
            onChange={props.onRsiChange}
          />
          RSI Oscillator
        </label>

        <label className='pl-2 pr-2'>
          <input
            type="checkbox"
            checked={props.stochasticChecked}
            onChange={props.onStochasticChange}
          />
          Stochastic Oscillator
        </label>

        <label className='pl-2 pr-2'>
          <input
            type="checkbox"
            checked={props.atrAdxChecked}
            onChange={props.onAtrAdxChange}
          />
          ADX / ATR
        </label>

        <label className='pl-2 pr-2'>
          <input
            type="checkbox"
            checked={props.obvChecked}
            onChange={props.onObvChange}
          />
          OBV
        </label>

        <label className='pl-2 pr-2'>
          <input
            type="checkbox"
            checked={props.priceEquityChecked}
            onChange={props.onPriceEquityChange}
          />
          Price to Earnings
        </label>

      </div>

      <div className='text-1xl text-gray-600 font-bold underline h-5 justify-start mt-6'>
        <label className='pl-2 pr-2'>
          <input
            type="checkbox"
            checked={props.dailyRangeChecked}
            onChange={props.onDailyRangeChange}
          />
          Daily Range
        </label>

        <label className='pl-2 pr-2'>
          <input
            type="checkbox"
            checked={props.athLoChecked}
            onChange={props.onAthLoChange}
          />
          All-Time H/L
        </label>

        <label className='pl-2 pr-2'>
          <input
            type="checkbox"
            checked={props.last12MoChecked}
            onChange={props.onLast12MoChange}
          />
          Last 12 Months H/L
        </label>

        <label className='pl-2 pr-2'>
          <input
            type="checkbox"
            checked={props.buysChecked}
            onChange={props.onBuysChange}
          />
          Purchase Indicators
        </label>
      </div>

      <div className='text-1xl text-gray-600 font-bold underline h-5 justify-start mt-6'>
        <label className='pl-2 pr-2'>
          EMA Period:
          <input
            type="number"
            min={1}
            max={225}
            value={props.emaPeriod}
            onChange={e => props.onEmaPeriodChange(Number(e.target.value))}
            className='ml-1 w-14 border border-gray-400 rounded px-1 text-center'
          />
        </label>

        <select
          value={props.emaOptYears}
          onChange={e => props.onEmaOptYearsChange(e.target.value === 'ytd' ? 'ytd' : Number(e.target.value))}
          disabled={props.isOptimizingEma}
          className='ml-2 border border-gray-400 rounded px-1 text-xs text-gray-600 disabled:opacity-50'
          title="Lookback window for Auto-Fit"
        >
          <option value='ytd'>YTD</option>
          <option value={1}>1 yr</option>
          <option value={2}>2 yr</option>
          <option value={3}>3 yr</option>
          <option value={5}>5 yr</option>
        </select>

        <button
          onClick={props.onOptimizeEma}
          disabled={props.isOptimizingEma}
          title="Find best EMA period (2–225) using EMA Long Trend optimizer"
          className='ml-1 px-2 py-0.5 text-xs font-semibold rounded border border-gray-400 text-gray-600 hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed'
        >
          {props.isOptimizingEma ? 'Fitting…' : 'Auto-Fit'}
        </button>

        {props.emaRecommendation === 'buy' && (
          <span className={`ml-2 px-2 py-0.5 text-xs font-bold rounded-full bg-green-500 text-white${props.emaRecommendationFlash ? ' animate-pulse' : ''}`}>BUY</span>
        )}
        {props.emaRecommendation === 'sell' && (
          <span className={`ml-2 px-2 py-0.5 text-xs font-bold rounded-full bg-red-500 text-white${props.emaRecommendationFlash ? ' animate-pulse' : ''}`}>SELL</span>
        )}
        {props.emaRecommendation === 'hold' && (
          <span className='ml-2 px-2 py-0.5 text-xs font-bold rounded-full text-white' style={{ backgroundColor: '#b0a898' }}>HOLD</span>
        )}
      </div>
    </div>
  );
};

export default memo(ChartControls);
