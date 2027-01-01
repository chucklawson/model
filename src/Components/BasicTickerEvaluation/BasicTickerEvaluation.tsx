
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type {TickersToEvaluate} from "../../Lib/TickersToEvaluate/TickersToEvaluate"
import type Quote_V3 from "../../Lib/Quote_V3"
import type AnalysisKeyMetricsItem_V3 from "../../Lib/AnalysisKeyMetricsItem_V3";
import type HistoricalPriceFull_V3 from '../../Lib/HistoricalPriceFull_V3';
import type { TickerLot } from '../../types';
import { getLotsForTicker } from '../../utils/tickerCalculations';
import TickerInput from '../TickerInput/TickerInput.jsx';
import SimpleButton from '../SimpleButton/SimpleButton'
import {GetValuesBasedOnDate} from '../../Lib/GetValuesBasedOnDate'
import StockQuote from '../StockQuote/StockQuote.tsx';
import {calculateOverallProfitAndLoss} from '../../Lib/ProfitLoss/CalculateOverallProfitLoss'
import {GetBuyPoints}  from '../../Lib/ProfitLoss/GetBuyPoints'
import type {BuyPoints} from '../../Lib/ProfitLoss/GetBuyPoints'
import TickerChipBar from '../TickerChipBar/TickerChipBar';
import ChartControls from '../ChartControls/ChartControls';
import StockChartDisplay from '../StockChartDisplay/StockChartDisplay';
import TradingRangeSidebar from '../TradingRangeSidebar/TradingRangeSidebar';
import { useTechnicalIndicators } from '../../hooks/useTechnicalIndicators';
import { useAllTimeHighLow } from '../../hooks/useAllTimeHighLow';
import { useLast12MonthsHighLow } from '../../hooks/useLast12MonthsHighLow';
import { useSimulatorData } from '../../hooks/useSimulatorData';
import { runEmaOptimizer } from '../../Lib/Simulators/EmaOptimizer';
import { computeEmaIndicators } from '../../Lib/Simulators/EmaSimulatorIndicators';
import { EMA_DEFAULT_PARAMS } from '../../Lib/Simulators/EmaSimulatorTypes';
import logger from '../../utils/logger';


/*
use this to define an interface for props in
<BasicTickerEvaluation onSelectTickerButtonHandler = {onSelectTickerButtonHandler} onSetHeader = {onSetHeader} baseHeader='Current'
                       onSetTodaysPercentageChange={onSetTodaysPercentageChange}
                       onSetSlope = {onSetSlope} tickerEntries={currentHoldings} backgroundLeft='bg-indigo-100'
                       buttonBackgroundColor='bg-indigo-400'/>
*/


interface  BasicTickerEvaluationProps{
  onSelectTickerButtonHandler(tickerToEvaluate:string):void;
  onSetHeader(headerValueIn:string):void;
  baseHeader:string;
  onSetTodaysPercentageChange(percentageChange:number, isChangePositive:boolean):void
  onSetSlope(slopeIn:number):void
  tickerEntries:TickersToEvaluate[];
  backgroundLeft:string;
  buttonBackgroundColor:string;
  lots?: TickerLot[];
}


const BasicTickerEvaluaton = (props:BasicTickerEvaluationProps) => {

    const [tickerToGet, setTickerToGet] = useState('');
    const [totalCost, setTotalCost]=useState(0.0);
    const [currentQuantityOnHand,setCurrentQuantityOnHand]=useState(0.0);
    const [isShortPosition, setIsShortPosition] = useState(false);
    const [selectedPositionType, setSelectedPositionType] = useState<'long' | 'short'>('long');
    const [profitLossOneEntry,setProfitLossOneEntry]=useState(0.0);
    const [percentGainLoss,setPercentGainLoss]=useState(0.0);
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [adjustedStartDate,setAdjustedStartDate]= useState('');
    const [updateTickerValue, setUpdateTickerValue] = useState(false);
    const [showChart, setShowChart] = useState(false);
    const [dataFetched, setDataFetched] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [refreshTrigger, setRefreshTrigger] = useState(0);

    const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

    const widthOfStroke = 2;
    const [rangeValue, setRangeValue] = useState("50.0");
    const [lowRangeValue, setLowRangeValue] = useState("1.00");
    const [highRangeValue, setHighRangeValue] = useState("100");
    const [rangeValueOneYear, setRangeValueOneYear] = useState("50.0");
    const [lowRangeValueOneYear, setLowRangeValueOneYear] = useState("1.00");
    const [highRangeValueOneYear, setHighRangeValueOneYear] = useState("100");
    const [firstReferenceClosingPrice, setFirstReferenceClosingPrice] = useState("");
    const [todaysGain, setTodaysGain] = useState(0.0);
    const [todaysPercentageGain, setTodaysPercentageGain] = useState(0.0);
    const [percentageChangeAcrossRange, setPercentageChangeAcrossRange] = useState(0.0);
    const [percentageChangeFromTwelveMonthHigh,setPercentageChangeFromTwelveMonthHigh] = useState(0.0);
    /*
    //By using the question mark when defining the interface for BuyPoints I am able to get away with setting this up
    //as an empty object as shown below
    const [buyPoints, setBuyPoints] = useState<BuyPoints>({ downFivePercent:"",
      downTenPercent:"",
      downFifteenPercent:"",
      downTwentyPercent:"",
      downTwentyFivePercent:"",
      downThirtyPercent:"",
      downThirtyFivePercent:"",
      downFortyPercent:"",
      downFortyFivePercent:"",
      downFiftyPercent:"",
      downFiftyFivePercent:"",
      downSixtyPercent:""});
*/
  const [buyPoints, setBuyPoints] = useState<BuyPoints>({});

    const [gainIsPositive, setGainIsPositive] = useState(false);
    const [currentQuote, setCurrentQuote] = useState <Quote_V3>({           symbol: "",
                                                                            name: "",
                                                                            price: 0,
                                                                            changesPercentage: 0,
                                                                            change: 0,
                                                                            dayLow: 0,
                                                                            dayHigh: 0,
                                                                            yearHigh: 0,
                                                                            yearLow: 0,
                                                                            marketCap: 0,
                                                                            priceAvg50: 0,
                                                                            priceAvg200: 0,
                                                                            exchange: "",
                                                                            volume: 0,
                                                                              avgVolume: 0,
                                                                              open: 0,
                                                                              previousClose: 0,
                                                                              eps: 0,
                                                                              pe: 0,
                                                                              earningsAnnouncement:"",
                                                                              sharesOutstanding: 0,
                                                                              timestamp: 0});
    const [timeSeries,setTimeSeries]  = useState<HistoricalPriceFull_V3[]>([{date: "",
      open: 0,
      high: 0,
      low: 0,
      close: 0,
      adjClose: 0,
      volume: 0,
      unadjustedVolume: 0,
      change: 0,
      changePercent: 0,
      vwap: 0,
      label: "",
      changeOverTime: 0}]);

    const [adjustedTimeSeries,setAdjustedTimeSeries] = useState<HistoricalPriceFull_V3[]>([{date: "",
      open: 0,
      high: 0,
      low: 0,
      close: 0,
      adjClose: 0,
      volume: 0,
      unadjustedVolume: 0,
      change: 0,
      changePercent: 0,
      vwap: 0,
      label: "",
      changeOverTime: 0}]);

    const [statementAnalysisKeyMetrics,setStatmentAnalysisKeyMetrics] = useState<AnalysisKeyMetricsItem_V3[]>([{symbol: "",
      date:"",
      calendarYear: "",
      period: "",
      revenuePerShare:0,
      netIncomePerShare: 0,
      operatingCashFlowPerShare: 0,
      freeCashFlowPerShare: 0,
      cashPerShare:0,
      bookValuePerShare: 0,
      tangibleBookValuePerShare: 0,
      shareholdersEquityPerShare:0,
      interestDebtPerShare: 0,
      marketCap:0,
      enterpriseValue: 0,
      peRatio: 0,
      priceToSalesRatio: 0,
      pocfratio: 0,
      pfcfRatio: 0,
      pbRatio: 0,
      ptbRatio:0,
      evToSales: 0,
      enterpriseValueOverEBITDA: 0,
      evToOperatingCashFlow: 0,
      evToFreeCashFlow:0,
      earningsYield: 0,
      freeCashFlowYield: 0,
      debtToEquity:0,
      debtToAssets:0,
      netDebtToEBITDA: 0,
      currentRatio:0,
      interestCoverage: 0,
      incomeQuality: 0,
      dividendYield: 0,
      payoutRatio: 0,
      salesGeneralAndAdministrativeToRevenue: 0,
      researchAndDevelopmentToRevenue: 0,
      intangiblesToTotalAssets: 0,
      capexToOperatingCashFlow: 0,
      capexToRevenue: 0,
      capexToDepreciation:0,
      stockBasedCompensationToRevenue: 0,
      grahamNumber: 0,
      roic: 0,
      returnOnTangibleAssets: 0,
      grahamNetNet: 0,
      workingCapital: 0,
      tangibleAssetValue: 0,
      netCurrentAssetValue: 0,
      investedCapital: 0,
      averageReceivables: 0,
      averagePayables: 0,
      averageInventory: 0,
      daysSalesOutstanding: 0,
      daysPayablesOutstanding: 0,
      daysOfInventoryOnHand: 0,
      receivablesTurnover: 0,
      payablesTurnover: 0,
      inventoryTurnover: 0,
      roe:0,
      capexPerShare: 0,}]);

    const [calculatedTotalProfitLoss, setCalculatedTotalProfitLoss] = useState<string>('$ Unknown');
    const [graphWidth, setGraphWidth] = useState(850);
    const chartContainerRef = useRef<HTMLDivElement>(null);

    const getValuesBasedOnDate=new GetValuesBasedOnDate();




    useEffect(()=>{
        let tempDate=getValuesBasedOnDate.getAHistoricDateBySubtractingFromNow(60,false);
    tempDate.setHours(0)
    tempDate.setMinutes(0)
    tempDate.setSeconds(0)
    setStartDate(getValuesBasedOnDate.convertDateForDateInputPicker(tempDate));

    tempDate=new Date();
    tempDate.setHours(0)
    tempDate.setMinutes(0)
    tempDate.setSeconds(0)
    setEndDate(getValuesBasedOnDate.convertDateForDateInputPicker(tempDate));
        //setStartDate('2023-02-03');
        //setEndDate('2023-03-09');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    },[])

    // request ticker data
    useEffect(() => {

        if (updateTickerValue === true) {
            //console.log('Sending ticker to Get: ' + tickerToGet);           

            setUpdateTickerValueToFalse();
            // to get rid of warning
            setTotalCost(totalCost);
            
            setShowChart(true);
        }
        else {
            //console.log('Reset: updateTickerValue to false: ' + updateTickerValue);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tickerToGet, updateTickerValue]);

    /*
    useEffect(() => {  
        if ((typeof currentQuote.close !== 'undefined') && (updateRangeValues ===true)) {

        }
    }, [updateRangeValues]);
*/
  // Graph width is now fixed at 850px for consistent display
  // No need to resize based on viewport since we use horizontal scrolling

    useEffect(()=>{
        //console.log("currentQuote.change: " +currentQuote.change)
        //const todaysChange=Number(parseFloat(Number(currentQuote.change).toFixed(2)));

      const todaysChange=currentQuote.change;

      //console.log("todaysChange: " +todaysChange)

      //console.log("currentQuote.changePercentage: " +currentQuote.changesPercentage)

      //console.log("Setting percentage gain to): " + parseFloat(currentQuote.changesPercentage).toFixed(2))

        let tempGain = false;
        setTodaysGain(Number(todaysChange.toFixed(2)));
        setTodaysPercentageGain(Number(currentQuote.changesPercentage.toFixed(2)));

        if ( Number(todaysChange) >= 0.0) {
            setGainIsPositive(true);
            tempGain = true;
        }
        else {
            setGainIsPositive(false);
        }
        setRangeValues(currentQuote);
        props.onSetTodaysPercentageChange(currentQuote.changesPercentage, tempGain);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    },[currentQuote]);
    

    // Memoize margin object to prevent unnecessary chart re-renders
    const chartMargin = useMemo(() => ({
        top: 5,
        right: 5,
        left: 5,
        bottom: 5
    }), []);

    const setUpdateTickerValueToFalse = () => {
        setUpdateTickerValue(false);
    }
/*
    const setupdateRangeValuesToFalse = () => {
        setUpdateRangeValues(false);
    }
*/
    const onTickerChangeHandler = useCallback((tickerValue:string,startDate:string,endDate:string,adjustedStartDate:string) => {
        if ((tickerValue.trim().length > 0)&&
            (startDate.trim().length > 0) &&
            (endDate.trim().length > 0))        {
            // looks like a couple of guys that need a reducer

            setTickerToGet(tickerValue.trim());
            setStartDate(startDate.trim());
            setEndDate(endDate.trim());
            setAdjustedStartDate(adjustedStartDate.trim());
            setRefreshTrigger(prev => prev + 1);  // Increment to force refresh
            setDataFetched(false);
            setUpdateTickerValue(true);
            setEmaPeriod(EMA_DEFAULT_PARAMS.emaPeriod);
            setEmaRecommendation(null);
            setEmaRecommendationFlash(false);

            props.onSetHeader( props.baseHeader + " - " + tickerValue.trim());
            //console.log("tickerValue: " + tickerValue + ", startDate: " + startDate + ", endDate: " + endDate);


        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [props.onSetHeader, props.baseHeader])

    useEffect(() => {  
            //console.log("Reset startDate to: " +startDate)
            //console.log("Reset endDate to: " + endDate)
            //console.log("From use effect, currentQuote: symbol, " +currentQuote.symbol + ", name: " + currentQuote.name);
    }, [startDate, endDate,adjustedStartDate,currentQuote]);

    const setRangeValues = (theCurrentQuote:Quote_V3) => {
        //console.log('setRangeValues, theCurrentQuote.dayLow: ' + theCurrentQuote.dayLow)
        if(theCurrentQuote.dayLow === undefined)
        {
            return;
        }
        //if(theCurrentQuote.dayLow !== undefined)
        //{
            setLowRangeValue(parseFloat(theCurrentQuote.dayLow.toString()).toFixed(2));
            setHighRangeValue(parseFloat(theCurrentQuote.dayHigh.toString()).toFixed(2));
        //}
        const lowValue = parseFloat(theCurrentQuote.dayLow.toString());
        const highValue = parseFloat(theCurrentQuote.dayHigh.toString());
        const lastValue = parseFloat(theCurrentQuote.price.toString());
        //console.log('theCurrentQuote.price: ' + theCurrentQuote.price)
        const currentRange = highValue - lowValue;
        const currentDistanceFromLow = lastValue - lowValue;
        if (currentRange !== 0.0) {
            const percentage = ((currentDistanceFromLow / currentRange)*100.0);
            setRangeValue(percentage.toString());
        }

        const firstReferencePrice = parseFloat(firstReferenceClosingPrice);
        //let lastReferencePrice = parseFloat(lastReferenceClosingPrice);
        //let todaysChange = theCurrentQuote.change;
        //let tempGain = false;
        
        
        //props.onSetTodaysPercentageChange(todaysPercentageGain, tempGain);

        const changeAcrossRange = lastValue - firstReferencePrice;
        let percentageChangeFullRange = 0.0;

        //console.log('lastValue: ' + lastValue + ', firstReferencePrice: ' + firstReferencePrice +', changeAcrossRange: ' + changeAcrossRange + ', firstReferencePrice: ' + firstReferencePrice )

        if (firstReferencePrice !== 0.0) {
            percentageChangeFullRange = Number(((changeAcrossRange / firstReferencePrice)*100.0).toFixed(2));
        }
        setPercentageChangeAcrossRange(percentageChangeFullRange);

        // Full year starts here
        //const fullYearStartingValue = getValuesBasedOnDate.goBackSpecificNumberOfDays(adjustedTimeSeries,365)
            //console.log('fullYearStartingValue: ' + fullYearStartingValue)
        

        const lowValueOneYear = getValuesBasedOnDate.findTheLowValueBasedOnDate(getValuesBasedOnDate.getAHistoricDateBySubtractingFromNow(365,true),adjustedTimeSeries)
        const highValueOneYear = getValuesBasedOnDate.findTheHighValueBasedOnDate(getValuesBasedOnDate.getAHistoricDateBySubtractingFromNow(365,true),adjustedTimeSeries)

        setLowRangeValueOneYear(lowValueOneYear.toFixed(2))
        setHighRangeValueOneYear(highValueOneYear.toFixed(2))
        const currentRangeOneYear = highValueOneYear - lowValueOneYear;
        const currentDistanceFromLowOneYear = lastValue - lowValueOneYear;

        //console.log('currentRangeOneYear: ' + currentRangeOneYear + ', lowValueOneYear: ' + lowValueOneYear + ', highValueOneYear' + highValueOneYear)


        if (currentRangeOneYear !== 0.0) {
            const percentage = ((currentDistanceFromLowOneYear / currentRangeOneYear)*100.0);
            setRangeValueOneYear(percentage.toFixed(2).toString());
            const distanceFromHigh=theCurrentQuote.price-highValueOneYear;
            setPercentageChangeFromTwelveMonthHigh(  Number( ((distanceFromHigh/highValueOneYear)*100.0).toFixed(2).toString() ) );
            //function setTheBuyPoints(buyPointsIn:BuyPoints) {
           //   setBuyPoints(buyPointsIn);
            //}
          const getBuyPoints= new GetBuyPoints();
          getBuyPoints.CalculateBuyPoints(highValueOneYear,setBuyPoints);

            //console.log('highValueOneYear:' + highValueOneYear + ', theCurrentQuote.price: ' + theCurrentQuote.price + ', distanceFromHigh: ' + distanceFromHigh);

            //console.log('lastValue: ' + lastValue + ', lowValueOneYear: ' + lowValueOneYear +', currentRangeOneYear: ' + currentRangeOneYear + ', currentDistanceFromLowOneYear: ' + currentDistanceFromLowOneYear )

        }
    };

    const selectTickerButtonHandler = useCallback((tickerIn:string, currentQuantityOnHandIn:number, totalCostIn:number, positionType: 'long' | 'short' = 'long'):void => {
        // Clear any existing debounce timer
        if (debounceTimerRef.current) {
            clearTimeout(debounceTimerRef.current);
        }

        // Set a new debounce timer (300ms delay)
        debounceTimerRef.current = setTimeout(() => {
            setTickerToGet(tickerIn);
            setUpdateTickerValue(true);
            setCurrentQuantityOnHand(currentQuantityOnHandIn)
            setTotalCost(totalCostIn)
            setIsShortPosition(positionType === 'short')
            setSelectedPositionType(positionType)
            setRefreshTrigger(prev => prev + 1);  // Increment to force refresh
            props.onSetHeader(props.baseHeader + " - " + tickerIn);
            props.onSelectTickerButtonHandler(tickerIn)
            setDataFetched(false);
            setEmaPeriod(EMA_DEFAULT_PARAMS.emaPeriod);
            setEmaRecommendation(null);
            setEmaRecommendationFlash(false);
            //console.log("selectTickerButtonHandler tickerIn: " + tickerIn);
        }, 300);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [props.onSetHeader, props.baseHeader, props.onSelectTickerButtonHandler])

    const calculateProfitLossButtonHandler = useCallback(() =>
    {
      // need to add this back in
      // return a string and be done with it

      //setCalculatedTotalProfitLoss(calculateOverallProfitAndLoss(props.tickerEntries));
      calculateOverallProfitAndLoss(props.tickerEntries,setCalculatedTotalProfitLoss);
    }, [props.tickerEntries])

    const setProfitLoss = useCallback((currentQuoteIn:Quote_V3)=> {
      let profitLoss = 0.0;
      if (currentQuantityOnHand !== 0) {
        const coverCost = currentQuoteIn.price * currentQuantityOnHand;
        // Short: profit = proceeds - cover cost (price fell after shorting = gain)
        // Long:  profit = current value - cost paid
        profitLoss = isShortPosition
          ? (totalCost - coverCost)
          : (coverCost - totalCost);
      }
      setProfitLossOneEntry(Number(profitLoss.toFixed(2)))
      let percentGainLoss = 0.0;
      if (totalCost !== 0.0) {
        percentGainLoss = (profitLoss / totalCost) * 100.0;
      }
      if ((!isNaN(percentGainLoss)) && (percentGainLoss !== 0.0)) {
        setPercentGainLoss(Number(percentGainLoss.toFixed(2)))
      } else {
        setPercentGainLoss(0)
      }
    }, [currentQuantityOnHand, totalCost, isShortPosition])

    //const onSetCurrentQuote=(currentQuoteIn,timeSeriesIn,adjustedTimeSeriesIn,statementAnalysisKeyMetrics,larryWilliams)=>
    const onSetCurrentQuote=useCallback((currentQuoteIn:Quote_V3,timeSeriesIn:HistoricalPriceFull_V3[],adjustedTimeSeriesIn:HistoricalPriceFull_V3[],statementAnalysisKeyMetrics:AnalysisKeyMetricsItem_V3[]):void=>
    {
        // Validate that incoming data is for the ticker we're currently requesting
        // Reject stale data from previous ticker selections
        // Only validate if we're not loading (prevents rejecting data during transitions)
        if (currentQuoteIn.symbol !== tickerToGet && tickerToGet !== '' && !isLoading) {
            logger.debug({ received: currentQuoteIn.symbol, expected: tickerToGet }, 'Rejecting data for wrong ticker');
            setDataFetched(true);
            return;
        }

        // Empty data validation removed - we no longer clear data so this check is unnecessary
        // and can cause false rejections during loading transitions

        // Validate that data is for the requested date range
        // Check if any data points fall within the requested range
        if (timeSeriesIn.length > 0 && startDate && endDate) {
            const requestStart = new Date(startDate);
            const requestEnd = new Date(endDate);
            const dataStart = new Date(timeSeriesIn[timeSeriesIn.length - 1].date); // oldest date
            const dataEnd = new Date(timeSeriesIn[0].date); // newest date

            // Check if the data range doesn't overlap with the requested range
            if (dataEnd < requestStart || dataStart > requestEnd) {
                logger.debug({ requestedStart: startDate, requestedEnd: endDate, dataStart, dataEnd }, 'Rejecting data - date range mismatch');
                setDataFetched(true);
                return;
            }

            // Additional validation: Check if ticker is too new for the requested date range
            // GEV started trading in 2024, so any data before 2024 is fake/wrong
            if (currentQuoteIn.symbol === 'GEV' && requestEnd < new Date('2024-01-01')) {
                logger.debug({ ticker: 'GEV', requestedEnd: requestEnd }, 'Rejecting data - GEV did not exist before 2024');
                setDataFetched(true);
                return;
            }
        }

        setCurrentQuote(currentQuoteIn);
        setTimeSeries(timeSeriesIn);
        setAdjustedTimeSeries(adjustedTimeSeriesIn);
        setProfitLoss(currentQuoteIn)
        //console.log("statementAnalysisKeyMetrics" + statementAnalysisKeyMetrics);
        setStatmentAnalysisKeyMetrics(statementAnalysisKeyMetrics)
        //setLarryWilliams(larryWilliams)

        //console.log("currentQuote symbol: " + currentQuote.symbol + ", name: " + currentQuote.name);

        // Mark that data fetch has completed
        setDataFetched(true);



        if(timeSeriesIn.length>0)
        {
            setFirstReferenceClosingPrice(timeSeriesIn[timeSeriesIn.length-1].close.toFixed(2))

            //console.log('timeSeriesIn[0].close: ' + timeSeriesIn[0].close + ', timeSeriesIn[timeSeriesIn.length-1].close: '+timeSeriesIn[timeSeriesIn.length-1].close)
        }

    }, [setProfitLoss, tickerToGet, startDate, endDate, isLoading])

    const onLoadingChange = useCallback((loading: boolean) => {
        setIsLoading(loading);
    }, []);

    const [bollingerChecked, setBollingerChecked] = React.useState(false);

    const bollingerChangeHandler = useCallback(() => {
        setBollingerChecked(!bollingerChecked);
    }, [bollingerChecked]);

    //const lwChangeHandler = () => {
    //    setLarryWilliamsChecked(!larryWilliamsChecked);
    //};

    const [rsiChecked, setRsiChecked] = React.useState(false);

    const rsiChangeHandler = useCallback(() => {
        setRsiChecked(!rsiChecked);
    }, [rsiChecked]);

    const [stochasticChecked, setStochasticChecked] = React.useState(false);
    const stochasticChangeHandler = useCallback(() => {
        setStochasticChecked(!stochasticChecked);
    }, [stochasticChecked]);

    const [atrAdxChecked, setAtrAdxChecked] = React.useState(false);
    const atrAdxChangeHandler = useCallback(() => setAtrAdxChecked(v => !v), []);

    const [obvChecked, setObvChecked] = React.useState(false);
    const obvChangeHandler = useCallback(() => setObvChecked(v => !v), []);

    const [emaPeriod, setEmaPeriod] = React.useState(10);
    const emaPeriodChangeHandler = useCallback((value: number) => {
        if (value >= 1 && value <= 225) setEmaPeriod(value);
    }, []);

    const [isOptimizingEma, setIsOptimizingEma] = React.useState(false);
    const [emaOptYears, setEmaOptYears] = React.useState<number | 'ytd'>(1);
    const [emaRecommendation, setEmaRecommendation] = React.useState<'buy' | 'sell' | 'hold' | null>(null);
    const [emaRecommendationFlash, setEmaRecommendationFlash] = React.useState(false);
    const emaOptimizePendingRef = useRef(false);
    const emaOptDatesRef = useRef<{ startDate: string; endDate: string } | null>(null);
    const { adjustedData: emaOptData, dividends: emaOptDividends, loading: emaOptLoading, fetch: fetchEmaOptData } = useSimulatorData();

    const handleOptimizeEma = useCallback(() => {
        if (!tickerToGet) return;
        const optEnd = new Date();
        const optStart = emaOptYears === 'ytd'
            ? new Date(optEnd.getFullYear(), 0, 1)
            : new Date(optEnd.getFullYear() - emaOptYears, optEnd.getMonth(), optEnd.getDate());
        const optStartDate = optStart.toISOString().slice(0, 10);
        const optEndDate = optEnd.toISOString().slice(0, 10);
        emaOptDatesRef.current = { startDate: optStartDate, endDate: optEndDate };
        emaOptimizePendingRef.current = true;
        setIsOptimizingEma(true);
        setEmaRecommendation(null);
        fetchEmaOptData(tickerToGet, optStartDate, optEndDate);
    }, [tickerToGet, fetchEmaOptData, emaOptYears]);

    useEffect(() => {
        if (!emaOptimizePendingRef.current) return;
        if (emaOptLoading) return;
        if (!emaOptData) {
            emaOptimizePendingRef.current = false;
            setIsOptimizingEma(false);
            return;
        }
        emaOptimizePendingRef.current = false;
        const optDates = emaOptDatesRef.current!;
        const baseParams = {
            ...EMA_DEFAULT_PARAMS,
            ticker: tickerToGet,
            startDate: optDates.startDate,
            endDate: optDates.endDate,
            timeStopBars: 90,
            emaPeriod: EMA_DEFAULT_PARAMS.emaPeriod,
        };
        runEmaOptimizer(emaOptData, emaOptDividends, baseParams, 2, 225, 1, () => {})
            .then(results => {
                if (results.length > 0) {
                    const bestParams = results[0].params;
                    setEmaPeriod(bestParams.emaPeriod);

                    const displayRange = emaOptData.filter(b => b.date >= optDates.startDate);
                    if (displayRange.length > 0) {
                        const indicators = computeEmaIndicators(emaOptData, displayRange, bestParams);
                        const lastBar = displayRange[displayRange.length - 1];
                        const slope = indicators.get(lastBar.date)?.emaSlope ?? null;
                        let rec: 'buy' | 'sell' | 'hold' | null = null;
                        if (slope !== null) {
                            if (slope >= bestParams.buySlope) rec = 'buy';
                            else if (slope <= bestParams.sellSlope) rec = 'sell';
                            else rec = 'hold';
                        }
                        setEmaRecommendation(rec);
                        let flash = false;
                        if (rec === 'buy' || rec === 'sell') {
                            let count = 0;
                            for (let i = displayRange.length - 1; i >= 0; i--) {
                                const s = indicators.get(displayRange[i].date)?.emaSlope ?? null;
                                if (s === null) break;
                                const sig = s >= bestParams.buySlope ? 'buy' : s <= bestParams.sellSlope ? 'sell' : 'hold';
                                if (sig === rec) count++;
                                else break;
                            }
                            flash = count <= 2;
                        }
                        setEmaRecommendationFlash(flash);
                    }
                }
            })
            .catch(err => logger.error({ error: err }, 'EMA auto-fit failed'))
            .finally(() => setIsOptimizingEma(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [emaOptData, emaOptLoading]);

    const [priceEquityChecked, setPriceEquityChecked] = React.useState(false);
    const priceEquityChangeHandler = useCallback(() => {
        setPriceEquityChecked(!priceEquityChecked);
    }, [priceEquityChecked]);

    const [buysChecked, setBuysChecked] = React.useState(false);
    const buysChangeHandler = useCallback(() => {
        setBuysChecked(!buysChecked);
    }, [buysChecked]);

    const [dailyRangeChecked, setDailyRangeChecked] = React.useState(false);
    const dailyRangeChangeHandler = useCallback(() => setDailyRangeChecked(v => !v), []);

    const [athLoChecked, setAthLoChecked] = React.useState(false);
    const athLoChangeHandler = useCallback(() => setAthLoChecked(v => !v), []);

    const [last12MoChecked, setLast12MoChecked] = React.useState(false);
    const last12MoChangeHandler = useCallback(() => setLast12MoChecked(v => !v), []);

    // Fetch both datasets whenever either checkbox is selected
    const highLowEnabled = athLoChecked || last12MoChecked;
    const { athLoData } = useAllTimeHighLow(tickerToGet, highLowEnabled);
    const { last12MoData } = useLast12MonthsHighLow(tickerToGet, highLowEnabled, startDate, endDate);

    // Filter lots for current ticker and date range
    const filteredLots = useMemo(() => {
        if (!tickerToGet || !startDate || !endDate || !props.lots) return [];

        const tickerLots = getLotsForTicker(props.lots, tickerToGet);
        const start = new Date(startDate);
        const end = new Date(endDate);

        return tickerLots.filter(lot => {
            const purchaseDate = new Date(lot.purchaseDate);
            const isInDateRange = purchaseDate >= start && purchaseDate <= end;
            const isNotDividend = !lot.isDividend;
            const matchesPositionType = selectedPositionType === 'short'
                ? lot.isShort === true
                : lot.isShort !== true;
            return isInDateRange && isNotDividend && matchesPositionType;
        });
    }, [props.lots, tickerToGet, startDate, endDate, selectedPositionType]);

    // Use technical indicators hook
    const { graphData, rsiData, stochasticData, priceEarningsData, atrAdxData, obvData, slope } = useTechnicalIndicators({
        timeSeries,
        adjustedTimeSeries,
        statementAnalysisKeyMetrics,
        bollingerChecked,
        rsiChecked,
        stochasticChecked,
        priceEquityChecked,
        atrAdxChecked,
        obvChecked,
        emaPeriod,
    });

    // Update parent with slope when it changes
    useEffect(() => {
        props.onSetSlope(slope);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [slope, props.onSetSlope]);

    // Dynamically calculate graph width based on container size
    useEffect(() => {
        const updateGraphWidth = () => {
            if (chartContainerRef.current) {
                const containerWidth = chartContainerRef.current.offsetWidth;
                // Set graph width to container width minus padding and margins
                // Increased from 40 to 80 to account for grid gaps and internal padding
                const newWidth = Math.max(300, containerWidth - 80);
                setGraphWidth(newWidth);
            }
        };

        // Initial calculation
        updateGraphWidth();

        // Update on window resize
        window.addEventListener('resize', updateGraphWidth);
        return () => window.removeEventListener('resize', updateGraphWidth);
    }, []);

    const renderProfitLossDisplay = () => {
      if (calculatedTotalProfitLoss.includes('P/L:')) {
        const [beforePL, rest] = calculatedTotalProfitLoss.split(', P/L: ');
        const commaIdx = rest.indexOf(', ');
        const plValue = rest.substring(0, commaIdx);
        const remainder = rest.substring(commaIdx + 2);
        const [beforeToday, todayValue] = remainder.split('Today:');
        const firstLine = beforeToday.replace(/, $/, '');
        return (
          <>
            <div>
              <span className='text-black'>{beforePL}, P/L: </span>
              <span className={plValue.includes('-') ? 'text-red-600' : 'text-green-600'}>{plValue}</span>
              <span className='text-black'>, {firstLine}</span>
            </div>
            <div>
              <span className='text-black'>Today: </span>
              <span className={todayValue?.includes('-') ? 'text-red-600' : 'text-green-600'}>{todayValue}</span>
            </div>
          </>
        );
      }
      if (calculatedTotalProfitLoss.includes('Today:')) {
        return (
          <>
            <div><span className='text-black'>{calculatedTotalProfitLoss.split('Today:')[0]}</span></div>
            <div>
              <span className='text-black'>Today: </span>
              <span className={calculatedTotalProfitLoss.split('Today:')[1].includes('-') ? 'text-red-600' : 'text-green-600'}>
                {calculatedTotalProfitLoss.split('Today:')[1]}
              </span>
            </div>
          </>
        );
      }
      return (
        <span className={calculatedTotalProfitLoss.includes('-') ? 'text-red-600' : 'text-green-600'}>
          {calculatedTotalProfitLoss}
        </span>
      );
    };

    return <div className='bg-gray-100 w-full overflow-x-auto'>
      <div className='grid grid-cols-9 gap-4 min-w-[1200px]'>

        {/* Full-width TickerChipBar at top */}
        <div className='col-span-9'>
          <TickerChipBar
              tickerEntries={props.tickerEntries}
              selectedTicker={tickerToGet}
              selectedPositionType={selectedPositionType}
              onSelectTicker={selectTickerButtonHandler}
              isLoading={isLoading}
              currentPrice={currentQuote.price > 0 ? currentQuote.price : undefined}
          />
        </div>

        <div ref={chartContainerRef} className='col-start-1 col-span-7'>
        <ChartControls
            bollingerChecked={bollingerChecked}
            rsiChecked={rsiChecked}
            stochasticChecked={stochasticChecked}
            atrAdxChecked={atrAdxChecked}
            priceEquityChecked={priceEquityChecked}
            buysChecked={buysChecked}
            athLoChecked={athLoChecked}
            last12MoChecked={last12MoChecked}
            onBollingerChange={bollingerChangeHandler}
            onRsiChange={rsiChangeHandler}
            onStochasticChange={stochasticChangeHandler}
            onAtrAdxChange={atrAdxChangeHandler}
            obvChecked={obvChecked}
            onObvChange={obvChangeHandler}
            onPriceEquityChange={priceEquityChangeHandler}
            onBuysChange={buysChangeHandler}
            dailyRangeChecked={dailyRangeChecked}
            onDailyRangeChange={dailyRangeChangeHandler}
            onAthLoChange={athLoChangeHandler}
            onLast12MoChange={last12MoChangeHandler}
            emaPeriod={emaPeriod}
            onEmaPeriodChange={emaPeriodChangeHandler}
            emaOptYears={emaOptYears}
            onEmaOptYearsChange={setEmaOptYears}
            onOptimizeEma={handleOptimizeEma}
            isOptimizingEma={isOptimizingEma}
            emaRecommendation={emaRecommendation}
            emaRecommendationFlash={emaRecommendationFlash}
        />

        <div className='text-1xl text-gray-600 font-bold underline justify-start mt-3'>

        <SimpleButton calculateProfitLossButtonHandler={calculateProfitLossButtonHandler} backgroundColor={props.buttonBackgroundColor} buttonCaption='cumulative profit/loss'/>
          {renderProfitLossDisplay()}


        </div>
          {/*Temporary div
        </div>
          */}
        <TickerInput  onTickerValue={onTickerChangeHandler} currentTicker={tickerToGet} startDate={startDate} endDate={endDate}
            containerBackGround= {props.buttonBackgroundColor}></TickerInput>

        <StockQuote
            stockSymbol={tickerToGet}
            onSetCurrentQuote={onSetCurrentQuote}
            onLoadingChange={onLoadingChange}
            latestStartDate={startDate}
            latestEndDate={endDate}
            adjustedStartDate={adjustedStartDate}
            refreshTrigger={refreshTrigger}
        />


        {(showChart === true && graphData.length !== undefined && graphData.length > 0) ?
            <StockChartDisplay
                currentQuote={currentQuote}
                graphWidth={graphWidth}
                graphData={graphData}
                rsiData={rsiData}
                stochasticData={stochasticData}
                bollingerChecked={bollingerChecked}
                rsiChecked={rsiChecked}
                stochasticChecked={stochasticChecked}
                widthOfStroke={widthOfStroke}
                chartMargin={chartMargin}
                tickerToGet={tickerToGet}
                totalCost={totalCost}
                profitLossOneEntry={profitLossOneEntry}
                percentGainLoss={percentGainLoss}
                todaysGain={todaysGain}
                todaysPercentageGain={todaysPercentageGain}
                gainIsPositive={gainIsPositive}
                slope={slope}
                lots={filteredLots}
                buysChecked={buysChecked}
                dailyRangeChecked={dailyRangeChecked}
                athLoChecked={athLoChecked}
                athLoData={athLoData}
                last12MoChecked={last12MoChecked}
                last12MoData={last12MoData}
                atrAdxChecked={atrAdxChecked}
                atrAdxData={atrAdxData}
                obvChecked={obvChecked}
                obvData={obvData}
                emaPeriod={emaPeriod}
                showEmaSignal={emaRecommendation !== null}
                emaFlash={emaRecommendationFlash}
                emaSignal={emaRecommendation}
            /> :
                <div className="text-center text-gray-500 text-xl mt-10">
                    {showChart && dataFetched && graphData.length === 0 ? 'No data available for the selected date range' : ''}
                </div>}
            
        </div>


        <div className='col-start-8 col-span-2'>
        <TradingRangeSidebar
            lowRangeValueOneYear={lowRangeValueOneYear}
            rangeValueOneYear={rangeValueOneYear}
            highRangeValueOneYear={highRangeValueOneYear}
            percentageChangeFromTwelveMonthHigh={percentageChangeFromTwelveMonthHigh}
            buyPoints={buyPoints}
            lowRangeValue={lowRangeValue}
            rangeValue={rangeValue}
            highRangeValue={highRangeValue}
            currentQuote={currentQuote}
            showChart={showChart}
            priceEarningsData={priceEarningsData}
            priceEquityChecked={priceEquityChecked}
            widthOfStroke={widthOfStroke}
            todaysGain={todaysGain}
            todaysPercentageGain={todaysPercentageGain}
            gainIsPositive={gainIsPositive}
            percentageChangeAcrossRange={percentageChangeAcrossRange}
        />
        </div>

        {/* Footer TickerChipBar - full width */}
        <div className='col-span-9 mt-4 border-t-2 border-gray-300 pt-4'>
          <TickerChipBar
              tickerEntries={props.tickerEntries}
              selectedTicker={tickerToGet}
              selectedPositionType={selectedPositionType}
              onSelectTicker={selectTickerButtonHandler}
              isLoading={isLoading}
              currentPrice={currentQuote.price > 0 ? currentQuote.price : undefined}
          />
        </div>

    </div>
    </div>
};

export default BasicTickerEvaluaton;