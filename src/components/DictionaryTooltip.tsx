import { useEffect, useState } from "react";
import { BookOpen, Bookmark, Check } from "lucide-react";
import { isNotebookSaved, saveNotebookEntry } from "@/components/NotebookPanel";

interface Meaning {
  partOfSpeech: string;
  definitions: { definition: string; example?: string }[];
}

interface Entry {
  word: string;
  phonetic?: string;
  meanings: Meaning[];
}

const cache = new Map<string, { state: "ok" | "missing"; entry: Entry | null }>();

interface DictionaryTooltipProps {
  word: string;
  x: number;
  y: number;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

export function DictionaryTooltip({ word, x, y, onMouseEnter, onMouseLeave }: DictionaryTooltipProps) {
  const [entry, setEntry] = useState<Entry | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "missing">("loading");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSaved(isNotebookSaved(word));
  }, [word]);

  useEffect(() => {
    let cancelled = false;
    setEntry(null);
    if (!word) {
      setState("missing");
      return;
    }
    const cached = cache.get(word);
    if (cached) {
      setState(cached.state);
      setEntry(cached.entry);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          "https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(word)
        );
        if (cancelled) return;
        if (!res.ok) {
          cache.set(word, { state: "missing", entry: null });
          setState("missing");
          return;
        }
        const data = await res.json();
        if (cancelled) return;
        if (!Array.isArray(data) || !data[0]) {
          cache.set(word, { state: "missing", entry: null });
          setState("missing");
          return;
        }
        const raw = data[0];
        const parsed: Entry = {
          word: raw.word,
          phonetic: raw.phonetic || raw.phonetics?.find((p: { text?: string }) => p.text)?.text,
          meanings: (raw.meanings ?? []).map((m: { partOfSpeech: string; definitions: { definition: string; example?: string }[] }) => ({
            partOfSpeech: m.partOfSpeech,
            definitions: m.definitions ?? [],
          })),
        };
        cache.set(word, { state: "ok", entry: parsed });
        setEntry(parsed);
        setState("ok");
      } catch {
        if (!cancelled) setState("missing");
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [word]);

  if (!word) return null;

  const maxHeight = Math.min(window.innerHeight * 0.6, 384);
  const left = Math.min(Math.max(8, x + 14), Math.max(8, window.innerWidth - 300));
  const top = Math.min(y + 18, Math.max(8, window.innerHeight - maxHeight - 8));

  return (
    <div
      data-dictionary-tooltip
      className="fixed z-50 w-72 max-h-[60vh] overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white shadow-lg p-4 text-sm pointer-events-auto"
      style={{ left, top, maxHeight }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      role="tooltip"
    >
      <div className="flex items-center gap-2">
        <BookOpen size={14} className="text-amber-500 flex-none" />
        <span className="font-bold text-slate-900">{word}</span>
        {entry?.phonetic && <span className="text-slate-400 text-xs">{entry.phonetic}</span>}
      </div>
      {state === "loading" && <p className="mt-2 text-slate-400">Looking up…</p>}
      {state === "missing" && <p className="mt-2 text-slate-400">No definition found.</p>}
      {state === "ok" && entry && (
        <div className="mt-2 space-y-2">
          {entry.meanings.slice(0, 2).map((m, i) => (
            <div key={i}>
              <div className="text-xs italic text-amber-600">{m.partOfSpeech}</div>
              <ul className="mt-0.5 space-y-1">
                {m.definitions.slice(0, 2).map((d, j) => (
                  <li key={j} className="text-slate-700 leading-snug">
                    {d.definition}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
      <button
        type="button"
        onClick={() => {
          const meaning = entry?.meanings.flatMap((m) => m.definitions).slice(0, 3).map((d) => d.definition).join("\n") ?? "";
          if (saveNotebookEntry({ text: word, meaning, kind: "word" })) setSaved(true);
        }}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-100"
      >
        {saved ? <Check size={14} /> : <Bookmark size={14} />}
        {saved ? "Saved to notebook" : "Save word to notebook"}
      </button>
    </div>
  );
}
