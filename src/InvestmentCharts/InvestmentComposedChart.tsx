
import { memo, useMemo } from 'react';
import {
    ComposedChart,
    Line,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ReferenceDot,
    ReferenceLine
  } from 'recharts';
import StandardChartData from "../Lib/ChartData/StandardChartData.ts";
import type { GroupedPurchase } from '../utils/purchaseIndicators';
import { computeEmaSignalData } from '../utils/emaSignalColors';
import { matchPurchasesWithChartData } from '../utils/purchaseIndicators';
import type { AllTimeIndicator } from '../utils/allTimeHighLow';


{/*

<InvestmentComposedChar
                            width={graphWidth}
                            height={275}
                            data={graphData}
                            margin={{
                                top: 5,
                                right: 5,
                                left: 5,
                                bottom: 5
                            }}
                            lineWidth={widthOfStroke}
                            showBollingerbands={bollingerChecked}
                            showMean={bollingerChecked}>

                    </InvestmentComposedChar>

*/}
interface Margin{
  top: number;
  right: number;
  left: number;
  bottom: number;
}
interface InvestmentComposedChartProps{

  width:number,
  height:number,
  data: StandardChartData[],
  margin: Margin,
  lineWidth: number,
  showBollingerbands: boolean,
  showMean: boolean,
  purchaseData?: GroupedPurchase[],
  showPurchases?: boolean,
  athLoData?: AllTimeIndicator[],
  showAthLo?: boolean,
  last12MoData?: AllTimeIndicator[],
  showLast12Mo?: boolean,
  emaPeriod?: number,
  showEmaSignal?: boolean;
  emaBuySlope?: number;
  emaSellSlope?: number;
  emaFlash?: boolean;
  emaSignal?: 'buy' | 'sell' | 'hold' | null;
}
const InvestmentComposedChar = (props:InvestmentComposedChartProps) => {
    const chartData = useMemo(() => {
        if (!props.showEmaSignal) return props.data;
        return computeEmaSignalData(props.data, {
            buyThresh:  props.emaBuySlope  ?? 0.1,
            sellThresh: props.emaSellSlope ?? -0.1,
            emaSignal:  props.emaSignal,
            emaFlash:   props.emaFlash,
        });
    }, [props.data, props.showEmaSignal, props.emaBuySlope, props.emaSellSlope, props.emaFlash, props.emaSignal]);

    // Match purchases with chart data
    const purchaseIndicators = useMemo(() => {
        if (!props.purchaseData || !props.showPurchases) return [];
        return matchPurchasesWithChartData(
            props.purchaseData,
            props.data,
            'dailyClosingPrice'
        );
    }, [props.purchaseData, props.data, props.showPurchases]);

    return (
        <div>
          <ComposedChart
            width={props.width}
            height={props.height}
            data={chartData}
            margin={props.margin}
            >

            <CartesianGrid stroke="#f5f5f5" />
                {/*<XAxis dataKey="name" scale="band" />*/}
                <defs>
                    <linearGradient id="colorPurpleFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8884d8" stopOpacity={0.8} />
                        <stop offset="95%" stopColor="#8884d8" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorGreenFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#82ca9d" stopOpacity={0.8} />
                        <stop offset="95%" stopColor="#82ca9d" stopOpacity={0} />
                    </linearGradient>
                </defs>
                <XAxis dataKey="dateOfClose" interval={4} angle={20} dx={0} scale="band" />
                <YAxis type="number" domain={['auto','auto']} />
            <Tooltip />
            <Legend />
                
                <Area type="monotone" dataKey="dailyClosingPrice" stroke="#8884d8" strokeWidth={props.lineWidth} fillOpacity={1} fill="url(#colorGreenFill)"dot={true} />
           
                <Line type="monotone" dataKey="simpleMovingAverage" strokeWidth={props.lineWidth} stroke="#095cb5" dot={false} />
                {!props.showEmaSignal && (
                    <Line type="monotone" dataKey="expMovingAverage" name={`expMovingAverage-${props.emaPeriod ?? 10}`} strokeWidth={props.lineWidth} stroke="#b50909" />
                )}
                {props.showEmaSignal && (
                    <>
                        <Line type="monotone" dataKey="emaBuy"  name={`EMA-${props.emaPeriod ?? 10} Buy`}  strokeWidth={props.lineWidth} stroke="#22c55e" connectNulls={false} />
                        <Line type="monotone" dataKey="emaHold" name={`EMA-${props.emaPeriod ?? 10} Hold`} strokeWidth={props.lineWidth} stroke="#b0a898" connectNulls={false} />
                        <Line type="monotone" dataKey="emaSell" name={`EMA-${props.emaPeriod ?? 10} Sell`} strokeWidth={props.lineWidth} stroke="#ef4444" connectNulls={false} />
                        {props.emaFlash && (
                            <Line
                                className="animate-pulse"
                                type="monotone"
                                dataKey="emaFlashValue"
                                strokeWidth={props.lineWidth + 1}
                                stroke={props.emaSignal === 'buy' ? '#22c55e' : props.emaSignal === 'sell' ? '#ef4444' : '#b0a898'}
                                dot={false}
                                connectNulls={false}
                                legendType="none"
                            />
                        )}
                    </>
                )}

                <Line type="monotone" dataKey="twoHundredDayMovingAverage" strokeWidth={props.lineWidth} stroke="#1FF7EA" dot={false} /> 
                <Line type="monotone" dataKey="fiftyDayMovingAverage" strokeWidth={props.lineWidth} stroke="#F792C8" dot={false} /> 

                {props.showBollingerbands && <Line type="monotone" dataKey="upperBollingerValue" strokeWidth={props.lineWidth} stroke="#99ADFF" dot={false} /> }
                {props.showMean && <Line type="monotone" dataKey="mean" strokeWidth={props.lineWidth} stroke="#f007d1" dot={false} /> }
                {props.showBollingerbands && <Line type="monotone"  dataKey="lowerBollingerValue" strokeWidth={props.lineWidth} stroke="#99ADFF" dot={false} />}

                {/* All-time high/low indicators */}
                {props.showAthLo && props.athLoData?.map((indicator, index) => (
                    <ReferenceLine
                        key={`athl-${indicator.type}-${indicator.date}-${index}`}
                        x={indicator.date}
                        stroke={indicator.type === 'high' ? '#22c55e' : '#ef4444'}
                        strokeWidth={2}
                        strokeDasharray="5 5"
                    />
                ))}

                {/* Last 12 months high/low indicators */}
                {props.showLast12Mo && props.last12MoData?.map((indicator, index) => (
                    <ReferenceLine
                        key={`l12-${indicator.type}-${indicator.date}-${index}`}
                        x={indicator.date}
                        stroke={indicator.type === 'high' ? '#a855f7' : '#f97316'}
                        strokeWidth={2}
                        strokeDasharray="5 5"
                    />
                ))}

                {/* Purchase indicators */}
                {props.showPurchases && purchaseIndicators.map((indicator, index) => (
                    <React.Fragment key={`purchase-${indicator.date}-${index}`}>
                        {/* Vertical line to highlight purchase date */}
                        <ReferenceLine
                            x={indicator.date}
                            stroke="#3b82f6"
                            strokeWidth={2}
                            strokeDasharray="3 3"
                            label={{
                                value: '↓',
                                position: 'top',
                                fill: '#3b82f6',
                                fontSize: 16,
                            }}
                        />

                        {/* Dot at purchase price */}
                        <ReferenceDot
                            x={indicator.date}
                            y={indicator.yValue}
                            r={6}
                            fill="#3b82f6"
                            stroke="#fff"
                            strokeWidth={2}
                            label={{
                                value: '$',
                                position: 'center',
                                fill: '#fff',
                                fontSize: 10,
                                fontWeight: 'bold',
                            }}
                        />
                    </React.Fragment>
                ))}
          </ComposedChart>
        </div>
      );
};

export default memo(InvestmentComposedChar);