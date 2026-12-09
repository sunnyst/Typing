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
    <div className="border border-[#d5d1c8] bg-transparent p-5">
      <h2 className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-[0.15em] text-[#77736b]">
        Passage - {totalParagraphs} paragraphs
      </h2>
      <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
        {groups.map((g) => (
          <div key={g.title}>
            <div className="mb-1.5 text-xs font-bold uppercase tracking-wide text-[#111]">{g.title}</div>
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: g.count }, (_, i) => {
                const idx = g.start + i;
                const done = completed.get(idx);
                const active = idx === current;
                const paragraphText = allParagraphs[idx]?.text ?? "";
                const isSubheading =
                  /^(The (?:First|Second|Third|Fourth|Fifth|Sixth|Seventh|Eighth|Ninth|Tenth|Eleventh|Twelfth|Thirteenth|Fourteenth) Tuesday\b|The Audiovisual\b|Graduation$|Conclusion$)/.test(paragraphText);
                return (
                  <div key={idx} className="contents">
                  {isSubheading && (
                    <div key={idx + "-heading"} className="w-full basis-full border-t border-[#d5d1c8] pt-3 pb-1 text-[10px] font-bold uppercase tracking-wide text-[#68665f]">
                      {paragraphText}
                    </div>
                  )}
                  <button
                    key={idx}
                    onClick={() => onSelect(idx)}
                    title={done ? done.wpm + " WPM / " + done.accuracy + "%" : undefined}
                    className={
                      "h-8 min-w-8 border px-2 text-[11px] font-mono transition-colors " +
                      (active
                        ? "border-[#111] bg-[#111] text-[#F3F1EC]"
                        : done
                          ? "border-[#8c9a89] bg-[#e2e8df] text-[#405340] hover:bg-[#d3dfd0]"
                          : "border-[#d5d1c8] bg-transparent text-[#68665f] hover:border-[#111] hover:text-[#111]")
                    }
                  >
                    {idx + 1}
                  </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
