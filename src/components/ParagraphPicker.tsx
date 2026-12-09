import { passageSections } from "@/data/passage";
import { allParagraphs, totalParagraphs } from "@/data/passage";

interface ParagraphPickerProps {
  current: number;
  onSelect: (index: number) => void;
  completed: Map<number, { wpm: number; accuracy: number }>;
}

export function ParagraphPicker({ current, onSelect, completed }: ParagraphPickerProps) {
  let offset = 0;
  const groups = passageSections.map((section) => {
    const start = offset;
    offset += section.paragraphs.length;
    return { title: section.title, start, count: section.paragraphs.length };
  });

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5">
      <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-3">
        Passage - {totalParagraphs} paragraphs
      </h2>
      <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
        {groups.map((g) => (
          <div key={g.title}>
            <div className="text-sm font-semibold text-slate-700 mb-1.5">{g.title}</div>
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: g.count }, (_, i) => {
                const idx = g.start + i;
                const done = completed.get(idx);
                const active = idx === current;
                return (
                  <button
                    key={idx}
                    onClick={() => onSelect(idx)}
                    title={done ? done.wpm + " WPM / " + done.accuracy + "%" : undefined}
                    className={
                      "w-9 h-9 rounded-lg text-xs font-semibold transition-colors " +
                      (active
                        ? "bg-amber-500 text-white shadow"
                        : done
                          ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                          : "bg-slate-100 text-slate-500 hover:bg-slate-200")
                    }
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
