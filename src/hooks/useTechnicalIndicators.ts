import { useState, useEffect } from 'react';
import type HistoricalPriceFull_V3 from '../Lib/HistoricalPriceFull_V3';
import type AnalysisKeyMetricsItem_V3 from '../Lib/AnalysisKeyMetricsItem_V3';
import type StandardCharData from '../Lib/ChartData/StandardChartData';
import type RSIChartData from '../Lib/ChartData/RSIChartData';
import type StochasticChartData from '../Lib/ChartData/StochasticChartData';
import type StatementAnalysisKeyMetricsData from '../Lib/ChartData/StatementAnalysisKeyMetricsData';
import type ATRAndADXChartData from '../Lib/ChartData/ATRAndADXChartData';
import type OBVChartData from '../Lib/ChartData/OBVChartData';
import { CalculateAverages } from '../Lib/CalculateAverages/CalculateAverages';

interface UseTechnicalIndicatorsParams {
  timeSeries: HistoricalPriceFull_V3[];
  adjustedTimeSeries: HistoricalPriceFull_V3[];
  statementAnalysisKeyMetrics: AnalysisKeyMetricsItem_V3[];
  bollingerChecked: boolean;
  rsiChecked: boolean;
  stochasticChecked: boolean;
  priceEquityChecked: boolean;
  atrAdxChecked: boolean;
  obvChecked: boolean;
  emaPeriod?: number;
}

interface UseTechnicalIndicatorsResult {
  graphData: StandardCharData[];
  rsiData: RSIChartData[];
  stochasticData: StochasticChartData[];
  priceEarningsData: StatementAnalysisKeyMetricsData[];
  atrAdxData: ATRAndADXChartData[];
  obvData: OBVChartData[];
  slope: number;
}

export function useTechnicalIndicators({
  timeSeries,
  adjustedTimeSeries,
  statementAnalysisKeyMetrics,
  bollingerChecked,
  rsiChecked,
  stochasticChecked,
  priceEquityChecked,
  atrAdxChecked,
  obvChecked,
  emaPeriod = 10,
}: UseTechnicalIndicatorsParams): UseTechnicalIndicatorsResult {
  const [graphData, setGraphData] = useState<StandardCharData[]>([]);
  const [rsiData, setRsiData] = useState<RSIChartData[]>([]);
  const [stochasticData, setStochasticData] = useState<StochasticChartData[]>([]);
  const [priceEarningsData, setPriceEarningsData] = useState<StatementAnalysisKeyMetricsData[]>([]);
  const [atrAdxData, setAtrAdxData] = useState<ATRAndADXChartData[]>([]);
  const [obvData, setObvData] = useState<OBVChartData[]>([]);
  const [slope, setSlope] = useState(0.0);

  useEffect(() => {
    // Check if timeSeries is in the default/cleared state (empty date string)
    const isEmptyOrCleared = timeSeries[0]?.date === "" || timeSeries.length === 0;

    if (!isEmptyOrCleared && timeSeries[0] !== undefined && timeSeries.length > 1) {
      const calculateAverages: CalculateAverages = new CalculateAverages();
      let newData = null;

      // Check if timeSeries needs to be reversed
      if (new Date(timeSeries[timeSeries.length - 1].date) < new Date(timeSeries[timeSeries.length - 2].date)) {
        newData = calculateAverages.dailyValues(timeSeries.reverse(), adjustedTimeSeries.reverse(), emaPeriod);
      } else {
        newData = calculateAverages.dailyValues(timeSeries, adjustedTimeSeries, emaPeriod);
      }

      // Add Bollinger Bands if checked
      if (bollingerChecked) {
        newData = calculateAverages.bollingerBands(timeSeries, adjustedTimeSeries, newData!);
      }

      // Calculate RSI if checked
      if (rsiChecked) {
        const rsiResult = calculateAverages.getRsiChartData(timeSeries, adjustedTimeSeries);
        if (rsiResult !== null) {
          setRsiData(rsiResult);
        } else {
          setRsiData([]);
        }
      }

      // Calculate Stochastic if checked
      if (stochasticChecked) {
        const stochasticResult = calculateAverages.getStochasticChartData(timeSeries, adjustedTimeSeries);
        if (stochasticResult !== null && stochasticResult !== undefined) {
          setStochasticData(stochasticResult);
        } else {
          setStochasticData([]);
        }
      }

      // Calculate Price to Earnings if checked
      if (priceEquityChecked) {
        setPriceEarningsData(calculateAverages.getPriceToEarningsChartData(statementAnalysisKeyMetrics)!);
      }

      // Calculate ATR/ADX if checked
      if (atrAdxChecked) {
        const atrAdxResult = calculateAverages.getATRAndADXChartData(timeSeries, adjustedTimeSeries);
        if (atrAdxResult !== null) {
          setAtrAdxData(atrAdxResult);
        } else {
          setAtrAdxData([]);
        }
      }

      // Calculate OBV if checked
      if (obvChecked) {
        const obvResult = calculateAverages.getOBVChartData(timeSeries, adjustedTimeSeries);
        if (obvResult !== null) {
          setObvData(obvResult);
        } else {
          setObvData([]);
        }
      }

      setGraphData(newData!);
    } else {
      // Clear all chart data when there's no valid time series data or when explicitly cleared
      setGraphData([]);
      setRsiData([]);
      setStochasticData([]);
      setPriceEarningsData([]);
      setAtrAdxData([]);
      setObvData([]);
      setSlope(0.0);
    }
  }, [timeSeries, adjustedTimeSeries, statementAnalysisKeyMetrics, bollingerChecked, rsiChecked, stochasticChecked, priceEquityChecked, atrAdxChecked, obvChecked, emaPeriod]);

  // Calculate slope from graph data
  useEffect(() => {
    if (graphData.length !== undefined && graphData.length > 1) {
      const Y1forSlope: number | null = graphData[graphData.length - 1].expMovingAverage;
      const Y2forSlope: number | null = graphData[graphData.length - 2].expMovingAverage;
      // Only calculate slope if we have valid exponential moving average data
      if (Y1forSlope !== null && Y2forSlope !== null) {
        const tempSlope = Y1forSlope - Y2forSlope;
        setSlope(Number(tempSlope.toFixed(2)));
      } else {
        setSlope(0.0);
      }
    }
  }, [graphData]);

  return {
    graphData,
    rsiData,
    stochasticData,
    priceEarningsData,
    atrAdxData,
    obvData,
    slope
  };
}
