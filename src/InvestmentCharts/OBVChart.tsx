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
import OBVChartData from '../Lib/ChartData/OBVChartData';
import type { GroupedPurchase } from '../utils/purchaseIndicators';
import { matchPurchasesWithChartData } from '../utils/purchaseIndicators';
import type { AllTimeIndicator } from '../utils/allTimeHighLow';

interface Margin {
  top: number;
  right: number;
  left: number;
  bottom: number;
}

interface OBVChartProps {
  width: number;
  height: number;
  data: OBVChartData[];
  margin: Margin;
  lineWidth: number;
  purchaseData?: GroupedPurchase[];
  showPurchases?: boolean;
  athLoData?: AllTimeIndicator[];
  showAthLo?: boolean;
  last12MoData?: AllTimeIndicator[];
  showLast12Mo?: boolean;
}

const OBVChart = (props: OBVChartProps) => {
  const purchaseIndicators = useMemo(() => {
    if (!props.purchaseData || !props.showPurchases) return [];
    return matchPurchasesWithChartData(props.purchaseData, props.data, 'obvValue');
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
        <Tooltip />
        <Legend />

        <Line type="monotone" dataKey="obvValue" name="OBV" strokeWidth={props.lineWidth} stroke="#06b6d4" dot={false} connectNulls={false} />

        {props.showAthLo && props.athLoData?.map((indicator, index) => (
          <ReferenceLine
            key={`athl-obv-${indicator.type}-${indicator.date}-${index}`}
            x={indicator.date}
            stroke={indicator.type === 'high' ? '#22c55e' : '#ef4444'}
            strokeWidth={2}
            strokeDasharray="5 5"
          />
        ))}

        {props.showLast12Mo && props.last12MoData?.map((indicator, index) => (
          <ReferenceLine
            key={`l12-obv-${indicator.type}-${indicator.date}-${index}`}
            x={indicator.date}
            stroke={indicator.type === 'high' ? '#a855f7' : '#f97316'}
            strokeWidth={2}
            strokeDasharray="5 5"
          />
        ))}

        {props.showPurchases && purchaseIndicators.map((indicator, index) => (
          <React.Fragment key={`purchase-obv-${indicator.date}-${index}`}>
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

export default memo(OBVChart);
