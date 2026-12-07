import { memo } from 'react';

interface ChartControlsProps {
  bollingerChecked: boolean;
  rsiChecked: boolean;
  stochasticChecked: boolean;
  atrAdxChecked: boolean;
  obvChecked: boolean;
  priceEquityChecked: boolean;
  buysChecked: boolean;
  athLoChecked: boolean;
  last12MoChecked: boolean;
  onBollingerChange: () => void;
  onRsiChange: () => void;
  onStochasticChange: () => void;
  onAtrAdxChange: () => void;
  onObvChange: () => void;
  onPriceEquityChange: () => void;
  onBuysChange: () => void;
  onAthLoChange: () => void;
  onLast12MoChange: () => void;
  emaPeriod: number;
  onEmaPeriodChange: (value: number) => void;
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

        <label className='pl-4 pr-2'>
          EMA Period:
          <input
            type="number"
            min={1}
            max={200}
            value={props.emaPeriod}
            onChange={e => props.onEmaPeriodChange(Number(e.target.value))}
            className='ml-1 w-14 border border-gray-400 rounded px-1 text-center'
          />
        </label>
      </div>

      <div className='text-1xl text-gray-600 font-bold underline h-5 justify-start mt-6'>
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
    </div>
  );
};

export default memo(ChartControls);
