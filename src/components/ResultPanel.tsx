import { RotateCcw, SkipForward } from "lucide-react";
import type { SessionStats } from "@/hooks/useTypingSession";

interface ResultPanelProps {
  stats: SessionStats;
  onRetry: () => void;
  onNext: () => void;
  isLast: boolean;
}

export function ResultPanel({ stats, onRetry, onNext, isLast }: ResultPanelProps) {
  const items = [
    { label: "WPM", value: stats.wpm.toString(), accent: "text-amber-600" },
    { label: "Accuracy", value: stats.accuracy + "%", accent: "text-emerald-600" },
    { label: "Errors", value: stats.errors.toString(), accent: "text-rose-500" },
    { label: "Time", value: stats.durationSeconds + "s", accent: "text-slate-700" },
  ];
  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6 mt-4 animate-[fadeIn_0.3s_ease-out]">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {items.map((it) => (
          <div key={it.label} className="text-center rounded-xl bg-slate-50 py-4">
            <div className={"text-3xl font-bold " + it.accent}>{it.value}</div>
            <div className="text-xs uppercase tracking-widest text-slate-400 mt-1">{it.label}</div>
          </div>
        ))}
      </div>
      <div className="flex gap-3 mt-5">
        <button
          onClick={onRetry}
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
        >
          <RotateCcw size={16} />
          Retry
        </button>
        {!isLast && (
          <button
            onClick={onNext}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 transition-colors"
          >
            Next paragraph
            <SkipForward size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
