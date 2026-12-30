import { useEffect, useRef } from 'react';
import type { LogEntry, LogEvent } from '../../Lib/Simulators/SimulatorTypes';

interface Props {
  log: LogEntry[];
  currentIndex: number;
}

const EVENT_COLOR: Record<LogEvent, string> = {
  SETUP: 'text-yellow-400',
  TRIGGER: 'text-orange-400',
  VETO: 'text-red-400',
  ENTRY: 'text-green-400',
  STOP_GAP: 'text-red-500',
  STOP: 'text-red-500',
  TARGET: 'text-cyan-400',
  TIME_STOP: 'text-purple-400',
  END_OF_TEST: 'text-slate-400',
  IDLE: 'text-slate-500',
  SKIP_SHARES: 'text-slate-400',
  SKIP_RR: 'text-slate-400',
  EMA_BUY: 'text-green-400',
  EMA_SELL: 'text-cyan-400',
  EMA_SHORT: 'text-orange-400',
  EMA_COVER: 'text-cyan-400',
  EMA_FLIP_SHORT: 'text-red-400',
  EMA_FLIP_LONG: 'text-green-400',
  EMA_PARTIAL_SHORT: 'text-orange-400',
  EMA_COVER_PARTIAL: 'text-cyan-400',
  EMA_SELL_PARTIAL: 'text-amber-400',
  EMA_REINVEST: 'text-green-400',
};

export default function SimulatorDecisionLog({ log, currentIndex }: Props) {
  const visible = log.filter(e => e.barIndex <= currentIndex);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [visible.length]);

  return (
    <div>
      <div className="text-xs text-slate-400 pl-1 mb-0.5">Decision Log</div>
      <div className="overflow-x-auto overflow-y-auto max-h-40 rounded border border-slate-700 bg-slate-900 p-2 font-mono">
        {visible.length === 0 && (
          <div className="text-slate-500 text-xs">Waiting for simulation…</div>
        )}
        {visible.map((entry, idx) => (
          <div key={idx} className="text-xs flex gap-2 leading-5 whitespace-nowrap">
            <span className="text-slate-500 w-10 flex-shrink-0">{entry.date.slice(5)}</span>
            <span className={`w-16 flex-shrink-0 font-semibold ${EVENT_COLOR[entry.event] ?? 'text-slate-300'}`}>
              {entry.event}
            </span>
            <span className="text-slate-300">{entry.detail}</span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
