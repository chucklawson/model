import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine,
} from 'recharts';
import type { AdjBar, BarIndicators } from '../../Lib/Simulators/SimulatorTypes';

interface SetupLine {
  date: string;
  color: string;
}

interface Props {
  bars: AdjBar[];
  indicators: Map<string, BarIndicators>;
  currentIndex: number;
  setupLines: SetupLine[];
}

function PanelWrapper({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs text-slate-400 pl-1 mb-0.5">{title}</div>
      {children}
    </div>
  );
}

const TICK_STYLE = { fontSize: 9, fill: '#94a3b8' };
const TOOLTIP_STYLE = { background: '#1e293b', border: 'none', fontSize: 10 };
const LABEL_STYLE = { color: '#94a3b8' };
const ITEM_STYLE = { color: '#e2e8f0' };

export default function SimulatorIndicatorPanels({ bars, indicators, currentIndex, setupLines }: Props) {
  const visible = bars.slice(0, currentIndex + 1);

  const data = visible.map(b => {
    const ind = indicators.get(b.date);
    const bandWidth = ind ? ind.upperBand - ind.lowerBand : 0;
    return {
      date: b.date,
      percentB: ind && bandWidth > 0
        ? (b.close - ind.lowerBand) / bandWidth
        : null,
      rsi: ind?.rsi ?? null,
      stochK: ind?.stochK ?? null,
      adx: ind?.adx ?? null,
      plusDI: ind?.plusDI ?? null,
      minusDI: ind?.minusDI ?? null,
      atr: ind?.atr ?? null,
    };
  });

  return (
    <div className="flex flex-col gap-1">
      <PanelWrapper title="%B (BB Position)">
        <ResponsiveContainer width="100%" height={90}>
          <LineChart data={data} margin={{ top: 2, right: 8, left: 0, bottom: 2 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="date" hide />
            <YAxis domain={[-0.1, 1.5]} tick={TICK_STYLE} tickLine={false} width={30}
              tickFormatter={(v: number) => v.toFixed(1)} />
            <Tooltip formatter={(v: number) => [v?.toFixed(3), '%B']} contentStyle={TOOLTIP_STYLE}
              labelStyle={LABEL_STYLE} itemStyle={ITEM_STYLE} />
            {/* 1.0 = upper band (setup fires when price crosses above) */}
            <ReferenceLine y={1.0} stroke="#99ADFF" strokeDasharray="4 2" strokeWidth={1} />
            {/* 0.5 = middle band (target exit) */}
            <ReferenceLine y={0.5} stroke="#f007d1" strokeDasharray="4 2" strokeWidth={1} />
            {/* 0.0 = lower band */}
            <ReferenceLine y={0.0} stroke="#64748b" strokeDasharray="4 2" strokeWidth={1} />
            {setupLines.map(({ date, color }) => (
              <ReferenceLine key={`setup-${date}`} x={date} stroke={color} strokeDasharray="4 2" strokeWidth={1} />
            ))}
            <Line type="monotone" dataKey="percentB" stroke="#06b6d4" strokeWidth={1.5} dot={false}
              isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </PanelWrapper>

      <PanelWrapper title="RSI (14)">
        <ResponsiveContainer width="100%" height={90}>
          <LineChart data={data} margin={{ top: 2, right: 8, left: 0, bottom: 2 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="date" hide />
            <YAxis domain={[0, 100]} tick={TICK_STYLE} tickLine={false} width={30} />
            <Tooltip formatter={(v: number) => [v?.toFixed(1), 'RSI']} contentStyle={TOOLTIP_STYLE}
              labelStyle={LABEL_STYLE} itemStyle={ITEM_STYLE} />
            <ReferenceLine y={70} stroke="#f97316" strokeDasharray="4 2" strokeWidth={1} />
            <ReferenceLine y={30} stroke="#22c55e" strokeDasharray="4 2" strokeWidth={1} />
            {setupLines.map(({ date, color }) => (
              <ReferenceLine key={`setup-${date}`} x={date} stroke={color} strokeDasharray="4 2" strokeWidth={1} />
            ))}
            <Line type="monotone" dataKey="rsi" stroke="#818cf8" strokeWidth={1.5} dot={false}
              isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </PanelWrapper>

      <PanelWrapper title="Stochastic %K (14)">
        <ResponsiveContainer width="100%" height={90}>
          <LineChart data={data} margin={{ top: 2, right: 8, left: 0, bottom: 2 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="date" hide />
            <YAxis domain={[0, 100]} tick={TICK_STYLE} tickLine={false} width={30} />
            <Tooltip formatter={(v: number) => [v?.toFixed(1), '%K']} contentStyle={TOOLTIP_STYLE}
              labelStyle={LABEL_STYLE} itemStyle={ITEM_STYLE} />
            <ReferenceLine y={80} stroke="#f97316" strokeDasharray="4 2" strokeWidth={1} />
            <ReferenceLine y={20} stroke="#22c55e" strokeDasharray="4 2" strokeWidth={1} />
            {setupLines.map(({ date, color }) => (
              <ReferenceLine key={`setup-${date}`} x={date} stroke={color} strokeDasharray="4 2" strokeWidth={1} />
            ))}
            <Line type="monotone" dataKey="stochK" stroke="#f59e0b" strokeWidth={1.5} dot={false}
              isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </PanelWrapper>

      <PanelWrapper title="ADX / DI (14)">
        <ResponsiveContainer width="100%" height={90}>
          <LineChart data={data} margin={{ top: 2, right: 8, left: 0, bottom: 2 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="date" hide />
            <YAxis tick={TICK_STYLE} tickLine={false} width={30} />
            <Tooltip formatter={(v: number, n: string) => [v?.toFixed(1), n]} contentStyle={TOOLTIP_STYLE}
              labelStyle={LABEL_STYLE} itemStyle={ITEM_STYLE} />
            <ReferenceLine y={25} stroke="#94a3b8" strokeDasharray="4 2" strokeWidth={1} />
            {setupLines.map(({ date, color }) => (
              <ReferenceLine key={`setup-${date}`} x={date} stroke={color} strokeDasharray="4 2" strokeWidth={1} />
            ))}
            <Line type="monotone" dataKey="adx" name="ADX" stroke="#60a5fa" strokeWidth={1.5} dot={false}
              isAnimationActive={false} />
            <Line type="monotone" dataKey="plusDI" name="+DI" stroke="#4ade80" strokeWidth={1} dot={false}
              isAnimationActive={false} />
            <Line type="monotone" dataKey="minusDI" name="-DI" stroke="#f87171" strokeWidth={1} dot={false}
              isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </PanelWrapper>

      <PanelWrapper title="ATR (14)">
        <ResponsiveContainer width="100%" height={70}>
          <LineChart data={data} margin={{ top: 2, right: 8, left: 0, bottom: 2 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="date" tick={TICK_STYLE} tickLine={false} interval="preserveStartEnd" />
            <YAxis tick={TICK_STYLE} tickLine={false} width={40}
              tickFormatter={(v: number) => v.toFixed(2)} />
            <Tooltip formatter={(v: number) => [v?.toFixed(3), 'ATR']} contentStyle={TOOLTIP_STYLE}
              labelStyle={LABEL_STYLE} itemStyle={ITEM_STYLE} />
            {setupLines.map(({ date, color }) => (
              <ReferenceLine key={`setup-${date}`} x={date} stroke={color} strokeDasharray="4 2" strokeWidth={1} />
            ))}
            <Line type="monotone" dataKey="atr" stroke="#c084fc" strokeWidth={1.5} dot={false}
              isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </PanelWrapper>
    </div>
  );
}
