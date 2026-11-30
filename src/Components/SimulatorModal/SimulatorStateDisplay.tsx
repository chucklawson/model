import type { LogEntry, LogEvent } from '../../Lib/Simulators/SimulatorTypes';

interface Props {
  log: LogEntry[];
  currentIndex: number;
}

const PHASE_FROM_EVENT: Partial<Record<LogEvent, { label: string; color: string }>> = {
  IDLE:       { label: 'Idle', color: 'bg-slate-700 text-slate-300' },
  SETUP:      { label: 'Awaiting Trigger', color: 'bg-yellow-800 text-yellow-200' },
  TRIGGER:    { label: 'Pending Entry', color: 'bg-orange-800 text-orange-200' },
  VETO:       { label: 'Idle (Vetoed)', color: 'bg-red-900 text-red-300' },
  ENTRY:      { label: 'In Position', color: 'bg-green-900 text-green-300' },
  TARGET:     { label: 'Target Pending', color: 'bg-cyan-900 text-cyan-300' },
  TIME_STOP:  { label: 'Time Stop Pending', color: 'bg-purple-900 text-purple-300' },
  STOP_GAP:   { label: 'Idle (Stopped)', color: 'bg-red-900 text-red-300' },
  STOP:       { label: 'Idle (Stopped)', color: 'bg-red-900 text-red-300' },
  END_OF_TEST:{ label: 'End of Test', color: 'bg-slate-700 text-slate-300' },
  SKIP_SHARES:{ label: 'Idle', color: 'bg-slate-700 text-slate-300' },
  SKIP_RR:    { label: 'Idle', color: 'bg-slate-700 text-slate-300' },
};

export default function SimulatorStateDisplay({ log, currentIndex }: Props) {
  const visible = log.filter(e => e.barIndex <= currentIndex);
  const last = visible.at(-1);
  const phase = last ? (PHASE_FROM_EVENT[last.event] ?? { label: 'Idle', color: 'bg-slate-700 text-slate-300' })
                    : { label: 'Idle', color: 'bg-slate-700 text-slate-300' };

  return (
    <div className="flex items-center gap-3">
      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${phase.color}`}>
        {phase.label}
      </span>
      {last && (
        <span className="text-xs text-slate-400 truncate">{last.date}: {last.detail}</span>
      )}
    </div>
  );
}
