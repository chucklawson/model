import React, { memo, useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  ReferenceDot,
} from 'recharts';
import ATRAndADXChartData from '../Lib/ChartData/ATRAndADXChartData.ts';
import type { GroupedPurchase } from '../utils/purchaseIndicators';
import { matchPurchasesWithChartData } from '../utils/purchaseIndicators';
import type { AllTimeIndicator } from '../utils/allTimeHighLow';

interface Margin {
  top: number;
  right: number;
  left: number;
  bottom: number;
}

interface ADXChartProps {
  width: number;
  height: number;
  data: ATRAndADXChartData[];
  margin: Margin;
  lineWidth: number;
  overBought?: number;
  purchaseData?: GroupedPurchase[];
  showPurchases?: boolean;
  athLoData?: AllTimeIndicator[];
  showAthLo?: boolean;
  last12MoData?: AllTimeIndicator[];
  showLast12Mo?: boolean;
}

const ADXChart = (props: ADXChartProps) => {
  const trendThreshold = props.overBought ?? 25;

  const purchaseIndicators = useMemo(() => {
    if (!props.purchaseData || !props.showPurchases) return [];
    return matchPurchasesWithChartData(props.purchaseData, props.data, 'adxValue');
  }, [props.purchaseData, props.data, props.showPurchases]);

  return (
    <div>
      <LineChart
        width={props.width}
        height={props.height}
        data={props.data}
        margin={props.margin}
      >
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="dateOfClose" interval={4} angle={20} dx={0} scale="band" />
        <YAxis type="number" domain={[0, 100]} />
        <Tooltip />
        <Legend />

        <ReferenceLine y={trendThreshold} label="Trending" stroke="#888" strokeDasharray="4 4" />
        <Line type="monotone" dataKey="adxValue" name="ADX" strokeWidth={props.lineWidth} stroke="#4f86c6" dot={false} connectNulls={false} />
        <Line type="monotone" dataKey="plusDI" name="+DI" strokeWidth={props.lineWidth} stroke="#22c55e" dot={false} connectNulls={false} />
        <Line type="monotone" dataKey="minusDI" name="-DI" strokeWidth={props.lineWidth} stroke="#ef4444" dot={false} connectNulls={false} />

        {/* All-time high/low indicators */}
        {props.showAthLo && props.athLoData?.map((indicator, index) => (
          <ReferenceLine
            key={`athl-adx-${indicator.type}-${indicator.date}-${index}`}
            x={indicator.date}
            stroke={indicator.type === 'high' ? '#22c55e' : '#ef4444'}
            strokeWidth={2}
            strokeDasharray="5 5"
          />
        ))}

        {/* Last 12 months high/low indicators */}
        {props.showLast12Mo && props.last12MoData?.map((indicator, index) => (
          <ReferenceLine
            key={`l12-adx-${indicator.type}-${indicator.date}-${index}`}
            x={indicator.date}
            stroke={indicator.type === 'high' ? '#a855f7' : '#f97316'}
            strokeWidth={2}
            strokeDasharray="5 5"
          />
        ))}

        {/* Purchase indicators */}
        {props.showPurchases && purchaseIndicators.map((indicator, index) => (
          <React.Fragment key={`purchase-adx-${indicator.date}-${index}`}>
            <ReferenceLine
              x={indicator.date}
              stroke="#3b82f6"
              strokeWidth={2}
              strokeDasharray="3 3"
              label={{ value: '↓', position: 'top', fill: '#3b82f6', fontSize: 16 }}
            />
            <ReferenceDot
              x={indicator.date}
              y={indicator.yValue}
              r={6}
              fill="#3b82f6"
              stroke="#fff"
              strokeWidth={2}
              label={{ value: '$', position: 'center', fill: '#fff', fontSize: 10, fontWeight: 'bold' }}
            />
          </React.Fragment>
        ))}
      </LineChart>
    </div>
  );
};

export default memo(ADXChart);
