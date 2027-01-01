import React, { memo, useMemo, useState, useCallback } from 'react';
import InvestmentComposedChar from '../../InvestmentCharts/InvestmentComposedChart';
import DailyRangeChart from '../../InvestmentCharts/DailyRangeChart';
import DailyRangePercentChart from '../../InvestmentCharts/DailyRangePercentChart';
import RelativeStrengthIndexChart from '../../InvestmentCharts/RelativeStrengthIndexChart';
import StochasitcOscillatorChart from '../../InvestmentCharts/StochasticOscillatorChart';
import ADXChart from '../../InvestmentCharts/ADXChart';
import ATRChart from '../../InvestmentCharts/ATRChart';
import OBVChart from '../../InvestmentCharts/OBVChart';
import TradingMetrics from '../TradingMetrics/TradingMetrics';
import type Quote_V3 from '../../Lib/Quote_V3';
import type StandardCharData from '../../Lib/ChartData/StandardChartData';
import type RSIChartData from '../../Lib/ChartData/RSIChartData';
import type StochasticChartData from '../../Lib/ChartData/StochasticChartData';
import type ATRAndADXChartData from '../../Lib/ChartData/ATRAndADXChartData';
import type OBVChartData from '../../Lib/ChartData/OBVChartData';
import type { TickerLot } from '../../types';
import { groupLotsByDate } from '../../utils/purchaseIndicators';
import type { AllTimeIndicator } from '../../utils/allTimeHighLow';

interface StockChartDisplayProps {
  currentQuote: Quote_V3;
  graphWidth: number;
  graphData: StandardCharData[];
  rsiData: RSIChartData[];
  stochasticData: StochasticChartData[];
  bollingerChecked: boolean;
  rsiChecked: boolean;
  stochasticChecked: boolean;
  widthOfStroke: number;
  chartMargin: { top: number; right: number; left: number; bottom: number };
  tickerToGet: string;
  totalCost: number;
  profitLossOneEntry: number;
  percentGainLoss: number;
  todaysGain: number;
  todaysPercentageGain: number;
  gainIsPositive: boolean;
  slope: number;
  lots?: TickerLot[];
  buysChecked: boolean;
  dailyRangeChecked: boolean;
  athLoChecked: boolean;
  athLoData: AllTimeIndicator[];
  last12MoChecked: boolean;
  last12MoData: AllTimeIndicator[];
  atrAdxChecked: boolean;
  atrAdxData: ATRAndADXChartData[];
  obvChecked: boolean;
  obvData: OBVChartData[];
  emaPeriod: number;
  showEmaSignal?: boolean;
  emaFlash?: boolean;
  emaSignal?: 'buy' | 'sell' | 'hold' | null;
}

const StockChartDisplay = (props: StockChartDisplayProps) => {
  const [dailyRangeEmaChecked, setDailyRangeEmaChecked] = useState(false);
  const dailyRangeEmaChangeHandler = useCallback(() => setDailyRangeEmaChecked(v => !v), []);

  const groupedPurchases = useMemo(() => {
    if (!props.lots) return [];
    return groupLotsByDate(props.lots);
  }, [props.lots]);

  // When both overlays are on, suppress 12-month lines that share a date with an all-time line
  const filteredLast12MoData = useMemo(() => {
    if (!props.athLoChecked || !props.last12MoChecked) return props.last12MoData;
    const athLoDates = new Set(props.athLoData.map(d => d.date));
    return props.last12MoData.filter(d => !athLoDates.has(d.date));
  }, [props.last12MoData, props.athLoData, props.athLoChecked, props.last12MoChecked]);

  return (
    <div className='justify-self-auto'>
      <div className="text-1xl text-green-600 font-bold underline h-5">
        OPEN ${props.currentQuote.open}, HIGH ${props.currentQuote.dayHigh}, LOW ${props.currentQuote.dayLow}, LAST ${props.currentQuote.price}
      </div>

      <div className='ml-20 mt-5'>
        <InvestmentComposedChar
          width={props.graphWidth}
          height={275}
          data={props.graphData}
          margin={props.chartMargin}
          lineWidth={props.widthOfStroke}
          showBollingerbands={props.bollingerChecked}
          showMean={props.bollingerChecked}
          purchaseData={groupedPurchases}
          showPurchases={props.buysChecked}
          athLoData={props.athLoData}
          showAthLo={props.athLoChecked}
          last12MoData={filteredLast12MoData}
          showLast12Mo={props.last12MoChecked}
          emaPeriod={props.emaPeriod}
          showEmaSignal={props.showEmaSignal}
          emaFlash={props.emaFlash}
          emaSignal={props.emaSignal}
        />
      </div>

      {props.dailyRangeChecked === true && props.graphData !== undefined && props.graphData.length > 0 ? (
        <div className='ml-20 mt-5'>
          <div className="text-1xl text-green-600 font-bold underline h-5 flex items-center gap-3">
            Daily Range - High / Open / Close / Low
            <label className='text-gray-600 no-underline font-bold text-xs flex items-center gap-1 cursor-pointer'>
              <input
                type="checkbox"
                checked={dailyRangeEmaChecked}
                onChange={dailyRangeEmaChangeHandler}
              />
              EMA
            </label>
          </div>
          <DailyRangeChart
            width={props.graphWidth}
            height={200}
            data={props.graphData}
            margin={props.chartMargin}
            lineWidth={props.widthOfStroke}
            showBollingerbands={props.bollingerChecked}
            showEma={dailyRangeEmaChecked}
          />
        </div>
      ) : <React.Fragment />}

      {props.dailyRangeChecked === true && props.graphData !== undefined && props.graphData.length > 0 ? (
        <div className='ml-20 mt-5'>
          <div className="text-1xl text-green-600 font-bold underline h-5">
            Daily Range % of Close
          </div>
          <DailyRangePercentChart
            width={props.graphWidth}
            height={150}
            data={props.graphData}
            margin={props.chartMargin}
            lineWidth={props.widthOfStroke}
          />
        </div>
      ) : <React.Fragment />}

      {props.rsiChecked === true && props.rsiData !== undefined && props.rsiData.length > 0 ? (
        <div className='ml-20 mt-5'>
          <div className="text-1xl text-green-600 font-bold underline h-5">
            RSI Measures - Speed and Magnitude of Price Change Momentum
          </div>
          <RelativeStrengthIndexChart
            width={props.graphWidth}
            height={175}
            data={props.rsiData}
            margin={props.chartMargin}
            lineWidth={props.widthOfStroke}
            overBought={70}
            overSold={30}
            purchaseData={groupedPurchases}
            showPurchases={props.buysChecked}
            athLoData={props.athLoData}
            showAthLo={props.athLoChecked}
            last12MoData={props.last12MoData}
            showLast12Mo={props.last12MoChecked && !props.athLoChecked}
          />
        </div>
      ) : <React.Fragment />}

      {props.stochasticChecked === true && props.stochasticData !== undefined && props.stochasticData.length > 0 ? (
        <div className='ml-20 mt-5'>
          <div className="text-1xl text-green-600 font-bold underline h-5">
            Stochastic Measures - Closing Price Momentum
          </div>
          <StochasitcOscillatorChart
            width={props.graphWidth}
            height={175}
            data={props.stochasticData}
            margin={props.chartMargin}
            lineWidth={props.widthOfStroke}
            overBought={80}
            overSold={20}
            purchaseData={groupedPurchases}
            showPurchases={props.buysChecked}
            athLoData={props.athLoData}
            showAthLo={props.athLoChecked}
            last12MoData={props.last12MoData}
            showLast12Mo={props.last12MoChecked && !props.athLoChecked}
          />
        </div>
      ) : <React.Fragment />}

      {props.atrAdxChecked === true && props.atrAdxData !== undefined && props.atrAdxData.length > 0 ? (
        <>
          <div className='ml-20 mt-5'>
            <div className="text-1xl text-green-600 font-bold underline h-5">
              ADX - Trend Strength / Direction
            </div>
            <ADXChart
              width={props.graphWidth}
              height={175}
              data={props.atrAdxData}
              margin={props.chartMargin}
              lineWidth={props.widthOfStroke}
              overBought={25}
              purchaseData={groupedPurchases}
              showPurchases={props.buysChecked}
              athLoData={props.athLoData}
              showAthLo={props.athLoChecked}
              last12MoData={filteredLast12MoData}
              showLast12Mo={props.last12MoChecked}
            />
          </div>
          <div className='ml-20 mt-5'>
            <div className="text-1xl text-green-600 font-bold underline h-5">
              ATR - Average True Range (Volatility)
            </div>
            <ATRChart
              width={props.graphWidth}
              height={150}
              data={props.atrAdxData}
              margin={props.chartMargin}
              lineWidth={props.widthOfStroke}
              purchaseData={groupedPurchases}
              showPurchases={props.buysChecked}
              athLoData={props.athLoData}
              showAthLo={props.athLoChecked}
              last12MoData={filteredLast12MoData}
              showLast12Mo={props.last12MoChecked}
            />
          </div>
        </>
      ) : <React.Fragment />}

      {props.obvChecked === true && props.obvData !== undefined && props.obvData.length > 0 ? (
        <div className='ml-20 mt-5'>
          <div className="text-1xl text-green-600 font-bold underline h-5">
            OBV - On Balance Volume (Buying / Selling Pressure)
          </div>
          <OBVChart
            width={props.graphWidth}
            height={150}
            data={props.obvData}
            margin={props.chartMargin}
            lineWidth={props.widthOfStroke}
            purchaseData={groupedPurchases}
            showPurchases={props.buysChecked}
            athLoData={props.athLoData}
            showAthLo={props.athLoChecked}
            last12MoData={filteredLast12MoData}
            showLast12Mo={props.last12MoChecked}
          />
        </div>
      ) : <React.Fragment />}

      <div className="text-1xl text-green-600 font-bold underline h-5">
        Selected account: {props.tickerToGet}
      </div>
      <div className="text-1xl text-green-600 font-bold underline h-5">
        Closed at: ${props.currentQuote.price}
      </div>
      <div className="text-1xl text-green-600 font-bold underline h-5">
        Total cost: ${props.totalCost}
      </div>

      <TradingMetrics
        profitLossOneEntry={props.profitLossOneEntry}
        percentGainLoss={props.percentGainLoss}
        todaysGain={props.todaysGain}
        todaysPercentageGain={props.todaysPercentageGain}
        gainIsPositive={props.gainIsPositive}
        slope={props.slope}
      />
    </div>
  );
};

export default memo(StockChartDisplay);
