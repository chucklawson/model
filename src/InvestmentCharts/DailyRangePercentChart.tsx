import { memo, useMemo } from 'react';
import {
    LineChart,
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

interface DailyRangePercentChartProps {
  width: number;
  height: number;
  data: StandardCharData[];
  margin: Margin;
  lineWidth: number;
}

interface PercentEntry {
  dateOfClose: string;
  rangePercent: number | null;
}

const RangePercentTooltip = ({ active, payload, label }: TooltipProps<ValueType, NameType>) => {
  if (!active || !payload || payload.length === 0) return null;
  const pct = payload[0]?.value;
  return (
    <div style={{ background: '#fff', border: '1px solid #ccc', borderRadius: 4, padding: '6px 10px', fontSize: 12 }}>
      <div style={{ fontWeight: 'bold', marginBottom: 4 }}>{label}</div>
      {typeof pct === 'number' && (
        <div style={{ color: '#a855f7' }}>Range / Close: {pct.toFixed(2)}%</div>
      )}
    </div>
  );
};

const DailyRangePercentChart = (props: DailyRangePercentChartProps) => {
  const percentData = useMemo<PercentEntry[]>(() => {
    return props.data.map(d => {
      const h = d.dailyHighPrice;
      const l = d.dailyLowPrice;
      const c = d.dailyClosingPrice;
      const rangePercent = (h != null && l != null && c != null && c > 0)
        ? ((h - l) / c) * 100
        : null;
      return { dateOfClose: d.dateOfClose, rangePercent };
    });
  }, [props.data]);

  return (
    <LineChart
      width={props.width}
      height={props.height}
      data={percentData}
      margin={props.margin}
    >
      <CartesianGrid strokeDasharray="3 3" />
      <XAxis dataKey="dateOfClose" interval={4} angle={20} dx={0} scale="band" />
      <YAxis type="number" domain={['auto', 'auto']} tickFormatter={v => `${(v as number).toFixed(1)}%`} />
      <Tooltip content={<RangePercentTooltip />} />
      <Legend />
      <Line
        type="monotone"
        dataKey="rangePercent"
        name="Range / Close %"
        strokeWidth={props.lineWidth}
        stroke="#a855f7"
        dot={{ r: 4, fill: '#a855f7', strokeWidth: 0 }}
        activeDot={{ r: 6, fill: '#a855f7', stroke: '#fff', strokeWidth: 1 }}
        connectNulls={false}
      />
    </LineChart>
  );
};

export default memo(DailyRangePercentChart);
