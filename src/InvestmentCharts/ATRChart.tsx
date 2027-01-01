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
import type { TooltipProps } from 'recharts';
import type { NameType, ValueType } from 'recharts/types/component/DefaultTooltipContent';
import ATRAndADXChartData from '../Lib/ChartData/ATRAndADXChartData.ts';
import type { GroupedPurchase } from '../utils/purchaseIndicators';
import { matchPurchasesWithChartData } from '../utils/purchaseIndicators';
import type { AllTimeIndicator } from '../utils/allTimeHighLow';

const ATRTooltip = ({ active, payload, label }: TooltipProps<ValueType, NameType>) => {
  if (!active || !payload || payload.length === 0) return null;
  const entry = payload[0]?.payload as ATRAndADXChartData | undefined;
  const atr = entry?.atrValue;
  const close = entry?.closingPrice;
  const pct = (atr != null && close != null && close > 0) ? (atr / close) * 100 : null;
  return (
    <div style={{ background: '#fff', border: '1px solid #ccc', borderRadius: 4, padding: '6px 10px', fontSize: 12 }}>
      <div style={{ fontWeight: 'bold', marginBottom: 4 }}>{label}</div>
      {atr  != null && <div style={{ color: '#f97316' }}>ATR: {atr.toFixed(4)}</div>}
      {pct  != null && <div style={{ color: '#64748b' }}>ATR/Close: {pct.toFixed(2)}%</div>}
    </div>
  );
};

interface Margin {
  top: number;
  right: number;
  left: number;
  bottom: number;
}

interface ATRChartProps {
  width: number;
  height: number;
  data: ATRAndADXChartData[];
  margin: Margin;
  lineWidth: number;
  purchaseData?: GroupedPurchase[];
  showPurchases?: boolean;
  athLoData?: AllTimeIndicator[];
  showAthLo?: boolean;
  last12MoData?: AllTimeIndicator[];
  showLast12Mo?: boolean;
}

const ATRChart = (props: ATRChartProps) => {
  const purchaseIndicators = useMemo(() => {
    if (!props.purchaseData || !props.showPurchases) return [];
    return matchPurchasesWithChartData(props.purchaseData, props.data, 'atrValue');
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
        <YAxis type="number" domain={['auto', 'auto']} />
        <Tooltip content={<ATRTooltip />} />
        <Legend />

        <Line type="monotone" dataKey="atrValue" name="ATR" strokeWidth={props.lineWidth} stroke="#f97316" dot={true} connectNulls={false} />

        {/* All-time high/low indicators */}
        {props.showAthLo && props.athLoData?.map((indicator, index) => (
          <ReferenceLine
            key={`athl-atr-${indicator.type}-${indicator.date}-${index}`}
            x={indicator.date}
            stroke={indicator.type === 'high' ? '#22c55e' : '#ef4444'}
            strokeWidth={2}
            strokeDasharray="5 5"
          />
        ))}

        {/* Last 12 months high/low indicators */}
        {props.showLast12Mo && props.last12MoData?.map((indicator, index) => (
          <ReferenceLine
            key={`l12-atr-${indicator.type}-${indicator.date}-${index}`}
            x={indicator.date}
            stroke={indicator.type === 'high' ? '#a855f7' : '#f97316'}
            strokeWidth={2}
            strokeDasharray="5 5"
          />
        ))}

        {/* Purchase indicators */}
        {props.showPurchases && purchaseIndicators.map((indicator, index) => (
          <React.Fragment key={`purchase-atr-${indicator.date}-${index}`}>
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

export default memo(ATRChart);
