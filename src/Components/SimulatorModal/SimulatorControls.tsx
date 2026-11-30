import { Play, Pause, SkipForward, SkipBack, RotateCcw } from 'lucide-react';

function fmtDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  const totalSec = ms / 1000;
  if (totalSec < 60) return `${totalSec.toFixed(1)}s`;
  const m = Math.floor(totalSec / 60);
  const s = Math.round(totalSec % 60);
  return `${m}m ${s}s`;
}

interface Props {
  isPlaying: boolean;
  currentIndex: number;
  totalBars: number;
  speedMs: number;
  showSetupLines: boolean;
  simDurationMs: number | null;
  playDurationMs: number | null;
  onPlay: () => void;
  onPause: () => void;
  onStepForward: () => void;
  onStepBack: () => void;
  onReset: () => void;
  onSpeedChange: (ms: number) => void;
  onToggleSetupLines: () => void;
}

const SPEEDS = [
  { label: '0.5/s', ms: 2000 },
  { label: '1/s', ms: 1000 },
  { label: '2/s', ms: 500 },
  { label: '5/s', ms: 200 },
  { label: '10/s', ms: 100 },
  { label: 'All', ms: 0 },
];

export default function SimulatorControls({
  isPlaying, currentIndex, totalBars, speedMs, showSetupLines, simDurationMs, playDurationMs,
  onPlay, onPause, onStepForward, onStepBack, onReset, onSpeedChange, onToggleSetupLines,
}: Props) {
  const btnCls = (disabled: boolean) =>
    `p-2 rounded-lg transition-colors ${
      disabled
        ? 'text-slate-500 cursor-not-allowed'
        : 'text-white hover:bg-slate-600'
    }`;

  const atStart = currentIndex <= 0;
  const atEnd = currentIndex >= totalBars - 1;

  return (
    <div className="flex items-center gap-2 bg-slate-800 rounded-lg px-4 py-2 flex-wrap">
      <button onClick={onReset} className={btnCls(false)} title="Reset">
        <RotateCcw size={18} />
      </button>
      <button onClick={onStepBack} disabled={atStart} className={btnCls(atStart)} title="Step back">
        <SkipBack size={18} />
      </button>

      {isPlaying ? (
        <button onClick={onPause} className={btnCls(false)} title="Pause">
          <Pause size={20} />
        </button>
      ) : (
        <button onClick={onPlay} disabled={atEnd} className={btnCls(atEnd)} title="Play">
          <Play size={20} />
        </button>
      )}

      <button onClick={onStepForward} disabled={atEnd} className={btnCls(atEnd)} title="Step forward">
        <SkipForward size={18} />
      </button>

      <div className="ml-4 flex items-center gap-1">
        {SPEEDS.map(s => (
          <button
            key={s.ms}
            onClick={() => onSpeedChange(s.ms)}
            className={`px-2 py-1 text-xs rounded transition-colors ${
              speedMs === s.ms
                ? 'bg-cyan-600 text-white'
                : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <label className="ml-4 flex items-center gap-1.5 cursor-pointer select-none text-xs text-slate-300">
        <input
          type="checkbox"
          checked={showSetupLines}
          onChange={onToggleSetupLines}
          className="accent-white w-3.5 h-3.5"
        />
        Show setups
      </label>

      <div className="ml-auto flex items-center gap-3 text-xs text-slate-400">
        {simDurationMs !== null && (
          <span title="Fetch + compute time">Load: {fmtDuration(simDurationMs)}</span>
        )}
        {playDurationMs !== null && (
          <span title="Time to play through all bars">Play: {fmtDuration(playDurationMs)}</span>
        )}
        <span>Bar {Math.min(currentIndex + 1, totalBars)} / {totalBars}</span>
      </div>
    </div>
  );
}
