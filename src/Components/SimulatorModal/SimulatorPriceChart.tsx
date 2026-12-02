import {
  ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceDot, ReferenceLine, Legend,
} from 'recharts';
import type { AdjBar, BarIndicators, TradeRecord } from '../../Lib/Simulators/SimulatorTypes';

interface ChartPoint {
  date: string;
  close: number;
  upperBand: number | null;
  middleBand: number | null;
  lowerBand: number | null;
  ma: number | null;
  ema: number | null;
}

interface SetupLine {
  date: string;
  color: string;
}

interface Props {
  bars: AdjBar[];
  indicators: Map<string, BarIndicators>;
  trades: TradeRecord[];
  currentIndex: number;
  setupLines: SetupLine[];
  emaPeriod?: number;
}

function fmt(n: number) { return n.toFixed(2); }

export default function SimulatorPriceChart({ bars, indicators, trades, currentIndex, setupLines, emaPeriod }: Props) {
  const visible = bars.slice(0, currentIndex + 1);

  const data: ChartPoint[] = visible.map(b => {
    const ind = indicators.get(b.date);
    return {
      date: b.date,
      close: b.close,
      upperBand: ind?.upperBand ?? null,
      middleBand: ind?.middleBand ?? null,
      lowerBand: ind?.lowerBand ?? null,
      ma: ind?.ma ?? null,
      ema: ind?.ema ?? null,
    };
  });

  // Build entry/exit markers for completed and open trades visible at currentIndex
  const entryDots: { date: string; price: number }[] = [];
  const exitDots: { date: string; price: number }[] = [];
  for (const trade of trades) {
    if (trade.entryIndex <= currentIndex) {
      entryDots.push({ date: trade.entryDate, price: trade.entryPrice });
    }
    if (trade.exitIndex <= currentIndex) {
      exitDots.push({ date: trade.exitDate, price: trade.exitPrice });
    }
  }

  const prices = visible.map(b => b.close);
  const allBands = visible.flatMap(b => {
    const ind = indicators.get(b.date);
    return [ind?.upperBand, ind?.lowerBand].filter((v): v is number => v != null);
  });
  const allValues = [...prices, ...allBands];
  const yMin = allValues.length ? Math.min(...allValues) * 0.98 : 'auto';
  const yMax = allValues.length ? Math.max(...allValues) * 1.02 : 'auto';

  const tooltipFormatter = (value: number, name: string) => [fmt(value), name];

  return (
    <ResponsiveContainer width="100%" height={260}>
      <ComposedChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
        <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false}
          interval="preserveStartEnd" />
        <YAxis domain={[yMin, yMax]} tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false}
          tickFormatter={v => fmt(v)} width={60} />
        <Tooltip formatter={tooltipFormatter} contentStyle={{ background: '#1e293b', border: 'none', fontSize: 11 }}
          labelStyle={{ color: '#94a3b8' }} itemStyle={{ color: '#e2e8f0' }} />
        <Legend wrapperStyle={{ fontSize: 10, color: '#94a3b8' }} />

        <Area type="monotone" dataKey="close" name="Price" fill="#164e63" stroke="#06b6d4"
          strokeWidth={1.5} dot={false} isAnimationActive={false} />
        <Line type="monotone" dataKey="upperBand" name="Upper Band" stroke="#99ADFF"
          strokeWidth={1} dot={false} isAnimationActive={false} />
        <Line type="monotone" dataKey="middleBand" name="Mid Band" stroke="#f007d1"
          strokeWidth={1} dot={false} isAnimationActive={false} />
        <Line type="monotone" dataKey="lowerBand" name="Lower Band" stroke="#99ADFF"
          strokeWidth={1} dot={false} isAnimationActive={false} />
        <Line type="monotone" dataKey="ma" name="200 MA" stroke="#f59e0b"
          strokeWidth={1.5} dot={false} isAnimationActive={false} strokeDasharray="6 3" />
        <Line type="monotone" dataKey="ema" name={emaPeriod != null ? `EMA ${emaPeriod}` : 'EMA'} stroke="#6366f1"
          strokeWidth={1.5} dot={false} isAnimationActive={false} />

        {setupLines.map(({ date, color }) => (
          <ReferenceLine key={`setup-${date}`} x={date} stroke={color} strokeDasharray="4 2" strokeWidth={1} />
        ))}

        {entryDots.map((e, idx) => (
          <ReferenceDot key={`entry-${idx}`} x={e.date} y={e.price}
            r={5} fill="#22c55e" stroke="#fff" strokeWidth={1} />
        ))}
        {exitDots.map((e, idx) => (
          <ReferenceDot key={`exit-${idx}`} x={e.date} y={e.price}
            r={5} fill="#ef4444" stroke="#fff" strokeWidth={1} />
        ))}

      </ComposedChart>
    </ResponsiveContainer>
  );
}
