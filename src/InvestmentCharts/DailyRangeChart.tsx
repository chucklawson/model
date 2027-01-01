import { memo } from 'react';
import {
    ComposedChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
} from 'recharts';
import type { TooltipProps } from 'recharts';
import type { NameType, ValueType } from 'recharts/types/component/DefaultTooltipContent';
import type StandardCharData from '../Lib/ChartData/StandardChartData';

interface Margin {
  top: number;
  right: number;
  left: number;
  bottom: number;
}

interface DailyRangeChartProps {
  width: number;
  height: number;
  data: StandardCharData[];
  margin: Margin;
  lineWidth: number;
  showBollingerbands: boolean;
}

const DailyRangeTooltip = ({ active, payload, label }: TooltipProps<ValueType, NameType>) => {
  if (!active || !payload || payload.length === 0) return null;

  const find = (key: string) => {
    const entry = payload.find(p => p.dataKey === key);
    return typeof entry?.value === 'number' ? entry.value : null;
  };

  const high  = find('dailyHighPrice');
  const close = find('dailyClosingPrice');
  const low   = find('dailyLowPrice');

  return (
    <div style={{ background: '#fff', border: '1px solid #ccc', borderRadius: 4, padding: '6px 10px', fontSize: 12 }}>
      <div style={{ fontWeight: 'bold', marginBottom: 4 }}>{label}</div>
      {high  !== null && <div style={{ color: '#22c55e' }}>High:  ${high.toFixed(2)}</div>}
      {close !== null && <div style={{ color: '#8884d8' }}>Close: ${close.toFixed(2)}</div>}
      {low   !== null && <div style={{ color: '#ef4444' }}>Low:   ${low.toFixed(2)}</div>}
    </div>
  );
};

const DailyRangeChart = (props: DailyRangeChartProps) => {
  return (
    <ComposedChart
      width={props.width}
      height={props.height}
      data={props.data}
      margin={props.margin}
    >
      <CartesianGrid stroke="#f5f5f5" />
      <XAxis dataKey="dateOfClose" interval={4} angle={20} dx={0} scale="band" />
      <YAxis type="number" domain={['auto', 'auto']} />
      <Tooltip content={<DailyRangeTooltip />} />
      <Legend />

      <Line type="monotone" dataKey="dailyHighPrice"    name="Daily High"  strokeWidth={props.lineWidth} stroke="#22c55e" dot={false} />
      <Line type="monotone" dataKey="dailyClosingPrice" name="Daily Close" strokeWidth={props.lineWidth} stroke="#8884d8" dot={true} />
      <Line type="monotone" dataKey="dailyLowPrice"     name="Daily Low"   strokeWidth={props.lineWidth} stroke="#ef4444" dot={false} />

      {props.showBollingerbands && <Line type="monotone" dataKey="upperBollingerValue" name="Upper Bollinger" strokeWidth={props.lineWidth} stroke="#99ADFF" dot={false} />}
      {props.showBollingerbands && <Line type="monotone" dataKey="mean"                name="Bollinger Mean" strokeWidth={props.lineWidth} stroke="#f007d1" dot={false} />}
      {props.showBollingerbands && <Line type="monotone" dataKey="lowerBollingerValue" name="Lower Bollinger" strokeWidth={props.lineWidth} stroke="#99ADFF" dot={false} />}
    </ComposedChart>
  );
};

export default memo(DailyRangeChart);
