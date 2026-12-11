import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, BookOpen, RotateCcw, Timer, Keyboard, Activity } from "lucide-react";
import { allParagraphs, passageSections } from "@/data/passage";
import { useTypingSession } from "@/hooks/useTypingSession";
import { TypingDisplay } from "@/components/TypingDisplay";
import { ResultPanel } from "@/components/ResultPanel";
import { ParagraphPicker } from "@/components/ParagraphPicker";
import { RecordsPanel } from "@/components/RecordsPanel";
import { AudioPlayer } from "@/components/AudioPlayer";
import { NotebookPanel, NotebookPage } from "@/components/NotebookPanel";
import { FallingWordsGame } from "@/components/FallingWordsGame";
import { saveRecord } from "@/lib/records";

interface CompletedRecord { wpm: number; accuracy: number; }

export default function App() {
  const [activePage, setActivePage] = useState<"practice" | "notebook" | "game">("practice");
  const frequentWords = useMemo(() => {
    const counts = new Map<string, number>();
    allParagraphs.forEach((paragraph) => {
      const tokens = paragraph.text.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [];
      tokens.forEach((word) => counts.set(word, (counts.get(word) ?? 0) + 1));
    });
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([word]) => word);
  }, []);
  const [paragraphIndex, setParagraphIndex] = useState(0);
  const target = useMemo(() => allParagraphs[paragraphIndex].text, [paragraphIndex]);
  const [completed, setCompleted] = useState<Map<number, CompletedRecord>>(new Map());
  const [saveError, setSaveError] = useState(false);
  const session = useTypingSession(target);
  const { stats, finished, inputRef } = session;
  const section = passageSections[allParagraphs[paragraphIndex]?.section ?? 0];
  const audioUrl = section?.title === "Page 7"
    ? "https://esl-bits.eu/Novellas.for.ESL.Students/Tuesdays/07/z.mp3"
    : section?.title === "Page 6"
      ? "https://esl-bits.eu/Novellas.for.ESL.Students/Tuesdays/06/z.mp3"
      : section?.title === "Page 5"
      ? "https://esl-bits.eu/Novellas.for.ESL.Students/Tuesdays/05/z.mp3"
      : section?.title === "Page 4"
        ? "https://esl-bits.eu/Novellas.for.ESL.Students/Tuesdays/04/z.mp3"
        : section?.title === "Page 3"
          ? "https://esl-bits.eu/Novellas.for.ESL.Students/Tuesdays/03/z.mp3"
          : section?.title === "Page 2"
            ? "https://esl-bits.eu/Novellas.for.ESL.Students/Tuesdays/02/z.mp3"
            : "https://esl-bits.eu/Novellas.for.ESL.Students/Tuesdays/01/z.mp3";
  const goTo = useCallback((index: number) => setParagraphIndex(Math.max(0, Math.min(allParagraphs.length - 1, index))), []);
  const retry = useCallback(() => {
    session.reset();
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [inputRef, session]);

  useEffect(() => {
    if (!finished || !stats) return;
    let cancelled = false;
    (async () => {
      const ok = await saveRecord({ paragraph_index: paragraphIndex, wpm: stats.wpm, accuracy: stats.accuracy, errors: stats.errors, duration_seconds: stats.durationSeconds });
      if (cancelled) return;
      setSaveError(!ok);
      if (ok) {
        setCompleted((prev) => { const next = new Map(prev); next.set(paragraphIndex, { wpm: stats.wpm, accuracy: stats.accuracy }); return next; });
        window.dispatchEvent(new Event("typing-result-saved"));
      }
    })();
    return () => { cancelled = true; };
  }, [finished, stats, paragraphIndex]);

  useEffect(() => { inputRef.current?.focus(); }, [paragraphIndex, inputRef]);
  const minutes = Math.floor(session.elapsed / 60);
  const seconds = Math.floor(session.elapsed % 60);
  const errors = session.stats ? session.stats.errors : session.charStates.filter((s) => s === "incorrect").length;

  return (
    <div className="editorial-app min-h-screen">
      <header className="editorial-topbar">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <button onClick={() => setActivePage("practice")} className="flex items-center gap-3 text-left" aria-label="Go to typing practice">
            <span className="flex h-9 w-9 items-center justify-center border border-[#111]"><Keyboard size={17} strokeWidth={1.7} /></span>
            <span><span className="block text-[11px] font-bold uppercase tracking-[0.2em]">Daily practice</span><span className="mt-0.5 block text-xs text-[#68665f]">Tuesdays with Morrie</span></span>
          </button>
          <div className="flex flex-wrap items-center justify-end gap-3 sm:gap-6">
            <button onClick={() => setActivePage("practice")} className="editorial-nav-link">
              <Keyboard size={14} /> <span>Typing practice</span>
            </button>
            <button onClick={() => setActivePage("game")} className="editorial-nav-link">
              <span aria-hidden>▣</span> <span>Word arcade</span>
            </button>
            <button onClick={() => setActivePage("notebook")} className="editorial-nav-link">
              <BookOpen size={14} /> <span>Vocabulary notebook</span>
            </button>
            {activePage === "practice" && <div className="hidden items-center gap-2 border-l border-[#d1cec6] pl-4 text-xs tabular-nums text-[#68665f] sm:flex"><Timer size={14} />{minutes}:{seconds.toString().padStart(2, "0")}</div>}
          </div>
        </div>
      </header>

      {activePage === "notebook" ? <NotebookPage onBack={() => setActivePage("practice")} /> : activePage === "game" ? <FallingWordsGame words={frequentWords} onBack={() => setActivePage("practice")} /> : (
        <main className="mx-auto max-w-[1440px] px-4 pb-10 pt-5 sm:px-8 sm:pt-8">
          <div className="editorial-frame">
            <div className="editorial-card">
              <div className="editorial-card-top">
                <div className="editorial-vertical editorial-vertical-left">{section?.title?.toUpperCase() ?? "READING"}</div>
                <div className="editorial-index-block">
                  <div className="editorial-hairline" />
                  <div className="editorial-kicker">ENGLISH · TYPING STUDY</div>
                  <div className="editorial-focal-number">{String(paragraphIndex + 1).padStart(2, "0")}</div>
                  <div className="editorial-subtitle">PARAGRAPH / {allParagraphs.length}</div>
                </div>
                <div className="editorial-vertical editorial-vertical-right">{stats ? `${stats.wpm} WPM · ${stats.accuracy}%` : `${errors} ERRORS · ${Math.round(session.progress)}% DONE`}</div>
              </div>

              <div className="editorial-progress-track" aria-label="Paragraph progress"><div style={{ width: session.progress + "%" }} /></div>
              <section className="editorial-writing-area">
                <nav aria-label="Jump to page" className="mb-5 flex flex-wrap items-center gap-2">
                  <span className="mr-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#68665f]">PAGE</span>
                  {Array.from({ length: 7 }, (_, i) => {
                    const pageNumber = i + 1;
                    const pageIndex = pageNumber === 1
                      ? 0
                      : allParagraphs.findIndex((p) => passageSections[p.section]?.title === `Page ${pageNumber}`);
                    const isCurrentPage = pageNumber === 1
                      ? !/^Page [2-7]$/.test(section?.title ?? "")
                      : section?.title === `Page ${pageNumber}`;
                    return (
                      <button
                        key={pageNumber}
                        type="button"
                        onClick={() => goTo(pageIndex >= 0 ? pageIndex : 0)}
                        aria-current={isCurrentPage ? "page" : undefined}
                        className={`flex h-9 min-w-9 items-center justify-center border px-3 text-xs font-semibold transition-colors ${isCurrentPage ? "border-[#111] bg-[#111] text-white" : "border-[#d1cec6] bg-transparent text-[#333] hover:border-[#111]"}`}
                      >
                        {pageNumber}
                      </button>
                    );
                  })}
                </nav>
                <div className="editorial-section-label"><span>01 / TRANSCRIBE</span><span>CLICK A WORD FOR ITS DEFINITION</span></div>
                <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_300px]">
                  <div className="min-w-0">
                    <TypingDisplay ref={session.inputRef} chars={session.chars} charStates={session.charStates} input={session.input} onChange={session.handleChange} />
                    {!finished && !session.isError && session.input.length === 0 && <p className="editorial-hint">Begin typing to start the clock. Take your time; accuracy comes first.</p>}
                  </div>
                  <aside className="min-w-0 pt-5 xl:pt-0" aria-label="Saved English expressions">
                    <NotebookPanel />
                  </aside>
                </div>
                {finished && stats && <ResultPanel stats={stats} onRetry={retry} onNext={() => goTo(paragraphIndex + 1)} isLast={paragraphIndex === allParagraphs.length - 1} />}
                {saveError && <p className="mt-3 text-xs text-[#8c5148]">Your result could not be saved right now, but you can keep practicing.</p>}
              </section>

              <footer className="editorial-footer">
                <button onClick={() => goTo(paragraphIndex + 1)} disabled={paragraphIndex === allParagraphs.length - 1} className="editorial-footer-next">
                  <span className="editorial-footer-label">NEXT PASSAGE</span><span className="editorial-footer-title">Continue reading <ArrowRight size={14} /></span>
                </button>
                <div className="editorial-footer-credit"><span>COLLECTION</span><strong>TUESDAYS WITH MORRIE</strong></div>
                <button onClick={retry} className="editorial-reset" title="Reset paragraph" aria-label="Reset paragraph"><RotateCcw size={14} /><span>RESET</span></button>
              </footer>
            </div>
          </div>

          <div className="editorial-support-grid">
            <section className="editorial-audio"><div className="editorial-mini-heading"><Activity size={13} /> LISTEN & FOLLOW</div><AudioPlayer key={audioUrl} src={audioUrl} /></section>
            <aside className="editorial-sidebar">
              <ParagraphPicker current={paragraphIndex} onSelect={goTo} completed={completed} />
              <RecordsPanel />
            </aside>
          </div>
          <div className="editorial-bottom-note"><span>READ CLOSELY. TYPE MINDFULLY.</span><span>BUILT FOR DAILY PRACTICE</span></div>
        </main>
      )}
    </div>
  );
}
