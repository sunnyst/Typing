import { useEffect, useState } from "react";
import { BookOpen, Bookmark, Check, Volume2 } from "lucide-react";
import { isNotebookSaved, saveNotebookEntry } from "@/components/NotebookPanel";

interface Meaning {
  partOfSpeech: string;
  definitions: { definition: string; example?: string }[];
}

interface Entry {
  word: string;
  phonetic?: string;
  audio?: string;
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
  const [koreanMeaning, setKoreanMeaning] = useState("");
  const [audioError, setAudioError] = useState(false);

  useEffect(() => {
    setSaved(isNotebookSaved(word));
    setKoreanMeaning("");
    setAudioError(false);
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
        const phonetics = raw.phonetics ?? [];
        const parsed: Entry = {
          word: raw.word,
          phonetic: raw.phonetic || phonetics.find((p: { text?: string }) => p.text)?.text,
          audio: phonetics.find((p: { audio?: string }) => p.audio && p.audio.trim())?.audio,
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

  // Keep the popup below the selected word instead of moving it over the word
  // when there is limited space at the bottom of the viewport.
  const top = Math.max(8, y + 8);
  const availableHeight = window.innerHeight - top - 8;
  const maxHeight = Math.max(48, Math.min(window.innerHeight * 0.6, 384, availableHeight));
  const left = Math.min(Math.max(8, x), Math.max(8, window.innerWidth - 296));

  const playPronunciation = async () => {
    if (!entry) return;
    setAudioError(false);

    // Try the dictionary's recorded pronunciation first.
    if (entry.audio) {
      try {
        const audioUrl = new URL(entry.audio, "https://api.dictionaryapi.dev").href;
        const audio = new Audio(audioUrl);
        await audio.play();
        return;
      } catch {
        // Some dictionary audio files are unavailable; fall back to browser speech.
      }
    }

    // Fallback: use the browser's built-in English text-to-speech.
    if ("speechSynthesis" in window && "SpeechSynthesisUtterance" in window) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(entry.word);
        utterance.lang = "en-US";
        utterance.onerror = () => setAudioError(true);
        window.speechSynthesis.speak(utterance);
        return;
      } catch {
        setAudioError(true);
        return;
      }
    }
    setAudioError(true);
  };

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
        {entry?.audio && (
          <button
            type="button"
            aria-label={`Play pronunciation of ${word}`}
            title="Listen to pronunciation"
            onClick={playPronunciation}
            className="ml-auto inline-flex h-7 w-7 flex-none items-center justify-center rounded-full text-amber-700 hover:bg-amber-50"
          >
            <Volume2 size={16} />
          </button>
        )}
      </div>
      {audioError && <p className="mt-1 text-xs text-rose-500">Audio could not be played. Please try again.</p>}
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
