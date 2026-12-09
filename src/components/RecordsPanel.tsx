import { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { loadRecords, type StoredRecord } from "@/lib/records";

export function RecordsPanel() {
  const [best, setBest] = useState<StoredRecord | null>(null);
  const [recent, setRecent] = useState<StoredRecord[]>([]);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    loadRecords()
      .then((r) => {
        setBest(r.best);
        setRecent(r.recent);
        setLoadError(false);
      })
      .catch(() => setLoadError(true));
    const handler = () => {
      loadRecords()
        .then((r) => {
          setBest(r.best);
          setRecent(r.recent);
        })
        .catch(() => setLoadError(true));
    };
    window.addEventListener("typing-result-saved", handler);
    return () => window.removeEventListener("typing-result-saved", handler);
  }, []);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5">
      <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-3 flex items-center gap-2">
        <Trophy size={14} className="text-amber-500" />
        Your records
      </h2>
      {loadError ? (
        <p className="text-sm text-slate-400">Could not load records.</p>
      ) : !best ? (
        <p className="text-sm text-slate-400">Finish a paragraph to see your records here.</p>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4">
            <div className="text-2xl font-bold text-amber-600">{best.wpm} WPM</div>
            <div className="text-xs text-amber-700 mt-0.5">
              Personal best - {best.accuracy}% accuracy
            </div>
          </div>
          <ul className="space-y-1.5">
            {recent.map((r) => (
              <li key={r.id} className="flex justify-between text-sm">
                <span className="text-slate-400">#{r.paragraph_index + 1}</span>
                <span className="font-semibold text-slate-700">{r.wpm} WPM</span>
                <span className="text-emerald-600">{r.accuracy}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
