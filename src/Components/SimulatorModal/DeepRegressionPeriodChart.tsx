import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import type { DeepRegressionDayResult } from '../../Lib/Simulators/DeepRegressionTypes';

interface Props {
  dailyOptimal: DeepRegressionDayResult[];
  currentIndex: number;
}

export default function DeepRegressionPeriodChart({ dailyOptimal, currentIndex }: Props) {
  const visible = dailyOptimal.slice(0, currentIndex + 1);

  return (
    <div>
      <div className="text-xs text-slate-400 pl-1 mb-0.5">Daily Optimal EMA Period</div>
      <ResponsiveContainer width="100%" height={100}>
        <LineChart data={visible} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
          <XAxis dataKey="date" tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false}
            interval="preserveStartEnd" />
          <YAxis tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} width={30} />
          <Tooltip
            formatter={(v: number) => [v, 'Period']}
            contentStyle={{ background: '#1e293b', border: 'none', fontSize: 10 }}
            labelStyle={{ color: '#94a3b8' }} itemStyle={{ color: '#e2e8f0' }}
          />
          <Line type="stepAfter" dataKey="period" stroke="#a855f7"
            strokeWidth={1.5} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
