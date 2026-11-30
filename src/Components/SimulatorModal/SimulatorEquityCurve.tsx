import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';

interface Props {
  equityCurve: { date: string; equity: number }[];
  startingEquity: number;
  currentIndex: number;
}

export default function SimulatorEquityCurve({ equityCurve, startingEquity, currentIndex }: Props) {
  const visible = equityCurve.slice(0, currentIndex + 1);
  const values = visible.map(p => p.equity);
  const yMin = values.length ? Math.min(...values, startingEquity) * 0.98 : 'auto';
  const yMax = values.length ? Math.max(...values, startingEquity) * 1.02 : 'auto';

  const lastEquity = visible.at(-1)?.equity ?? startingEquity;
  const isUp = lastEquity >= startingEquity;

  return (
    <div>
      <div className="text-xs text-slate-400 pl-1 mb-0.5">Equity Curve</div>
      <ResponsiveContainer width="100%" height={120}>
        <LineChart data={visible} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
          <XAxis dataKey="date" tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false}
            interval="preserveStartEnd" />
          <YAxis domain={[yMin, yMax]} tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false}
            tickFormatter={v => `$${v.toFixed(0)}`} width={60} />
          <Tooltip
            formatter={(v: number) => [`$${v.toFixed(2)}`, 'Equity']}
            contentStyle={{ background: '#1e293b', border: 'none', fontSize: 10 }}
            labelStyle={{ color: '#94a3b8' }} itemStyle={{ color: '#e2e8f0' }}
          />
          <ReferenceLine y={startingEquity} stroke="#64748b" strokeDasharray="4 2" />
          <Line type="monotone" dataKey="equity" stroke={isUp ? '#4ade80' : '#f87171'}
            strokeWidth={1.5} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
