import { useCallback, useEffect, useMemo, useState } from "react";
import { Keyboard, Timer, AlertCircle } from "lucide-react";
import { allParagraphs } from "@/data/passage";
import { useTypingSession } from "@/hooks/useTypingSession";
import { TypingDisplay } from "@/components/TypingDisplay";
import { ResultPanel } from "@/components/ResultPanel";
import { ParagraphPicker } from "@/components/ParagraphPicker";
import { RecordsPanel } from "@/components/RecordsPanel";
import { AudioPlayer } from "@/components/AudioPlayer";
import { NotebookPanel, NotebookPage } from "@/components/NotebookPanel";
import { saveRecord } from "@/lib/records";

interface CompletedRecord {
  wpm: number;
  accuracy: number;
}

export default function App() {
  const [activePage, setActivePage] = useState<"practice" | "notebook">("practice");
  const [paragraphIndex, setParagraphIndex] = useState(0);
  const target = useMemo(() => allParagraphs[paragraphIndex].text, [paragraphIndex]);
  const [completed, setCompleted] = useState<Map<number, CompletedRecord>>(new Map());
  const [saveError, setSaveError] = useState(false);

  const session = useTypingSession(target);
  const { stats, finished, inputRef } = session;

  const goTo = useCallback((index: number) => {
    setParagraphIndex(Math.max(0, Math.min(allParagraphs.length - 1, index)));
  }, []);

  const retry = useCallback(() => {
    session.reset();
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [inputRef, session]);

  useEffect(() => {
    if (!finished || !stats) return;
    let cancelled = false;
    (async () => {
      const ok = await saveRecord({
        paragraph_index: paragraphIndex,
        wpm: stats.wpm,
        accuracy: stats.accuracy,
        errors: stats.errors,
        duration_seconds: stats.durationSeconds,
      });
      if (cancelled) return;
      setSaveError(!ok);
      if (ok) {
        setCompleted((prev) => {
          const next = new Map(prev);
          next.set(paragraphIndex, { wpm: stats.wpm, accuracy: stats.accuracy });
          return next;
        });
        window.dispatchEvent(new Event("typing-result-saved"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [finished, stats, paragraphIndex]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [paragraphIndex, inputRef]);

  const minutes = Math.floor(session.elapsed / 60);
  const seconds = Math.floor(session.elapsed % 60);

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 flex items-center justify-center">
              <Keyboard className="text-white" size={22} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 leading-tight">Tuesdays with Morrie</h1>
              <p className="text-xs text-slate-400">English typing practice - ESL Bits</p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-sm font-semibold text-slate-600">
            <button onClick={() => setActivePage("practice")} className={`rounded-lg px-3 py-2 transition ${activePage === "practice" ? "bg-amber-50 text-amber-700" : "text-slate-500 hover:bg-slate-100"}`}>Typing practice</button>
            <button onClick={() => setActivePage("notebook")} className={`rounded-lg px-3 py-2 transition ${activePage === "notebook" ? "bg-amber-50 text-amber-700" : "text-slate-500 hover:bg-slate-100"}`}>Vocabulary notebook</button>
            <span className="flex items-center gap-1.5">
              <Timer size={16} className="text-amber-500" />
              {minutes}:{seconds.toString().padStart(2, "0")}
            </span>
            <span className="hidden sm:flex items-center gap-1.5">
              <AlertCircle size={16} className="text-rose-400" />
              {session.stats ? session.stats.errors : countErrorsSoFar(session)}
            </span>
          </div>
        </div>
      </header>

      {activePage === "notebook" ? (
        <NotebookPage onBack={() => setActivePage("practice")} />
      ) : (
        <>
          <div className="max-w-6xl mx-auto px-6 pt-6">
            <AudioPlayer />
          </div>
          <main className="max-w-6xl mx-auto px-6 py-8 grid lg:grid-cols-[1fr_300px] gap-6 items-start">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-semibold text-slate-500">Paragraph {paragraphIndex + 1} / {allParagraphs.length}</span>
                <div className="w-40 h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div className="h-full bg-amber-500 transition-all duration-150" style={{ width: session.progress + "%" }} />
                </div>
              </div>
              <TypingDisplay ref={session.inputRef} chars={session.chars} charStates={session.charStates} input={session.input} onChange={session.handleChange} />
              {!finished && !session.isError && session.input.length === 0 && (
                <p className="mt-3 text-sm text-slate-400">Start typing the highlighted text above. Your timer starts on the first keystroke.</p>
              )}
              {finished && stats && (
                <ResultPanel stats={stats} onRetry={retry} onNext={() => goTo(paragraphIndex + 1)} isLast={paragraphIndex === allParagraphs.length - 1} />
              )}
              {saveError && <p className="mt-3 text-sm text-rose-500">Your result could not be saved right now, but you can keep practicing.</p>}
            </div>
            <aside className="space-y-6 lg:sticky lg:top-8">
              <ParagraphPicker current={paragraphIndex} onSelect={goTo} completed={completed} />
              <RecordsPanel />
              <NotebookPanel />
            </aside>
          </main>
        </>
      )}
    </div>
  );
}

function countErrorsSoFar(session: {
  charStates: ("correct" | "incorrect" | "pending")[];
}): number {
  return session.charStates.filter((s) => s === "incorrect").length;
}
