import { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DictionaryTooltip } from "@/components/DictionaryTooltip";

type CharState = "correct" | "incorrect" | "pending";
type ViewMode = "original" | "chunks" | "structure";
type SentenceRole = "subject" | "verb" | "object" | "other";
type MarkType = "highlight" | "underline";

interface TypingDisplayProps {
  chars: string[];
  charStates: CharState[];
  input: string;
  onChange: (value: string) => void;
}

interface WordSpanInfo {
  chars: { ch: string; state: CharState; isCursor: boolean }[];
  word: string;
}

function buildWordSpans(chars: string[], charStates: CharState[], input: string): WordSpanInfo[] {
  const spans: WordSpanInfo[] = [];
  let current: { ch: string; state: CharState; isCursor: boolean }[] = [];
  let letters: string[] = [];
  const flush = () => {
    if (!current.length) return;
    const word = letters.join("").replace(/'s$/i, "").replace(/['.]+$/, "");
    spans.push({ chars: current, word: /^[A-Za-z]{2,}$/.test(word) ? word.toLowerCase() : "" });
    current = [];
    letters = [];
  };
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const item = { ch, state: charStates[i], isCursor: i === input.length };
    if (ch === " " || ch === "\n") {
      flush();
      spans.push({ chars: [item], word: "" });
    } else {
      current.push(item);
      if (/[A-Za-z']/.test(ch)) letters.push(ch);
    }
  }
  flush();
  return spans;
}

export const TypingDisplay = forwardRef<HTMLTextAreaElement, TypingDisplayProps>(
  function TypingDisplay({ chars, charStates, input, onChange }, ref) {
    const [viewMode, setViewMode] = useState<ViewMode>("original");
    const [marks, setMarks] = useState<Record<number, MarkType>>({});
    const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
    const passageKey = "typing-passage-marks:" + chars.join("");
    const [loadedMarkKey, setLoadedMarkKey] = useState("");
    const [hover, setHover] = useState<{ word: string; x: number; y: number } | null>(null);
    const [pinned, setPinned] = useState<{ word: string; x: number; y: number } | null>(null);
    const closeTimer = useRef<number | null>(null);
    const tooltip = pinned ?? hover;

    const spans = useMemo(() => buildWordSpans(chars, charStates, input), [chars, charStates, input]);
    const annotations = useMemo(() => annotateSpans(spans), [spans]);

    useEffect(() => {
      try { const saved = localStorage.getItem(passageKey); setMarks(saved ? JSON.parse(saved) as Record<number, MarkType> : {}); }
      catch { setMarks({}); }
      setLoadedMarkKey(passageKey);
      setSelectedIndices([]);
    }, [passageKey]);
    useEffect(() => {
      if (loadedMarkKey !== passageKey) return;
      try { localStorage.setItem(passageKey, JSON.stringify(marks)); } catch { /* storage unavailable */ }
    }, [marks, passageKey, loadedMarkKey]);
    const captureSelection = useCallback(() => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || !selection.toString().trim()) { setSelectedIndices([]); return; }
      const paper = document.querySelector(".paper-typing-lines");
      if (!paper || !paper.contains(selection.anchorNode) || !paper.contains(selection.focusNode)) { setSelectedIndices([]); return; }
      const range = selection.getRangeAt(0);
      const indices: number[] = [];
      paper.querySelectorAll<HTMLElement>("[data-span-index]").forEach((el) => {
        try { if (range.intersectsNode(el) && el.dataset.spanIndex !== undefined) indices.push(Number(el.dataset.spanIndex)); } catch { /* ignore */ }
      });
      setSelectedIndices([...new Set(indices)]);
    }, []);
    const applyMark = useCallback((type: MarkType | "clear") => {
      if (!selectedIndices.length) return;
      setMarks((previous) => {
        const next = { ...previous };
        selectedIndices.forEach((index) => { if (type === "clear") delete next[index]; else next[index] = type; });
        return next;
      });
      setSelectedIndices([]);
      window.getSelection()?.removeAllRanges();
    }, [selectedIndices]);

    const cancelHoverClose = useCallback(() => {
      if (closeTimer.current !== null) {
        window.clearTimeout(closeTimer.current);
        closeTimer.current = null;
      }
    }, []);

    const scheduleHoverClose = useCallback(() => {
      cancelHoverClose();
      closeTimer.current = window.setTimeout(() => {
        setHover(null);
        closeTimer.current = null;
      }, 180);
    }, [cancelHoverClose]);

    useEffect(() => {
      const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        if (target.closest("[data-dictionary-tooltip]") || target.closest("[data-dictionary-word]")) return;
        setPinned(null);
        setHover(null);
      };
      document.addEventListener("mousedown", handleOutsideClick);
      document.addEventListener("touchstart", handleOutsideClick);
      return () => {
        document.removeEventListener("mousedown", handleOutsideClick);
        document.removeEventListener("touchstart", handleOutsideClick);
      };
    }, []);

    const showHover = useCallback((word: string, el: HTMLElement) => {
      if (!word || pinned) return;
      cancelHoverClose();
      const r = el.getBoundingClientRect();
      setHover({ word, x: r.left, y: r.bottom });
    }, [pinned, cancelHoverClose]);

    const togglePin = useCallback((word: string, el: HTMLElement) => {
      if (!word) return;
      cancelHoverClose();
      if (pinned?.word === word) {
        setPinned(null);
        return;
      }
      const r = el.getBoundingClientRect();
      setPinned({ word, x: r.left, y: r.bottom });
    }, [pinned?.word, cancelHoverClose]);

    return (
      <div
        className="relative cursor-text"
        onClick={(e) => {
          // Keep native text selection visible after dragging across the displayed passage.
          const selection = window.getSelection();
          if (selection && !selection.isCollapsed) return;
          (e.currentTarget.querySelector("textarea") as HTMLTextAreaElement)?.focus();
        }}
      >
        <div className="mb-3 flex flex-wrap items-center gap-2 text-[#68665f]" role="group" aria-label="Reading view">
          <span className="mr-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#77736b]">Reading view</span>
          {([
            ["original", "Original"],
            ["chunks", "Meaning chunks /"],
            ["structure", "Sentence structure"],
          ] as [ViewMode, string][]).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setViewMode(mode);
              }}
              className={"border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide transition " +
                (viewMode === mode ? "border-[#111] bg-[#111] text-[#F3F1EC]" : "border-[#d5d1c8] bg-transparent text-[#68665f] hover:border-[#111] hover:text-[#111]")}
            >
              {label}
            </button>
          ))}
          {viewMode === "structure" && (
            <span className="w-full text-xs text-slate-400">Automatic estimate — colors may not be correct for every sentence.</span>
          )}
        </div>
        {viewMode === "structure" && (
          <div className="mb-3 flex flex-wrap gap-2 text-xs">
            <RoleLegend label="Subject (S)" cls="bg-blue-100 text-blue-800" />
            <RoleLegend label="Verb (V)" cls="bg-emerald-100 text-emerald-800" />
            <RoleLegend label="Object (O)" cls="bg-amber-100 text-amber-800" />
            <RoleLegend label="Other" cls="bg-violet-100 text-violet-800" />
          </div>
        )}
        <div
          aria-hidden
          onMouseUp={captureSelection}
          onTouchEnd={captureSelection}
          className="paper-typing-lines min-h-[220px] whitespace-pre-wrap break-words border-y border-[#d6d2c9] px-3 py-5 font-mono text-base leading-[2.12] tracking-[0.015em] text-[#111] sm:px-5 sm:py-6 sm:text-lg"
        >
          {spans.map((span, i) => {
            if (!span.word) {
              return (
                <span key={i}>
                  {span.chars.map((c, j) => (
                    <CharSpan key={j} ch={c.ch} state={c.state} isCursor={c.isCursor} />
                  ))}
                </span>
              );
            }
            const role = annotations.roles.get(i) ?? "other";
            const roleClass = role === "subject" ? "bg-blue-100" : role === "verb" ? "bg-emerald-100" : role === "object" ? "bg-amber-100" : "bg-violet-50";
            return (
              <span key={i}>
                {viewMode === "chunks" && annotations.slashBefore.has(i) && (
                  <span className="select-none text-amber-600 font-bold"> / </span>
                )}
                <span
                data-dictionary-word
                data-span-index={i}
                className={
                  "cursor-pointer rounded transition-colors " +
                  (marks[i] === "highlight" ? "bg-yellow-200 shadow-[inset_0_-0.55em_0_rgba(253,224,71,0.65)] " : "") +
                  (marks[i] === "underline" ? "underline decoration-2 underline-offset-4 decoration-[#9a5142] " : "") +
                  (viewMode === "structure"
                    ? roleClass + " px-0.5 " + (pinned?.word === span.word ? "ring-1 ring-amber-400" : "hover:ring-1 hover:ring-amber-300")
                    : (pinned?.word === span.word ? "bg-amber-100" : "hover:bg-amber-50"))
                }
                onMouseEnter={(e) => showHover(span.word, e.currentTarget)}
                onMouseLeave={scheduleHoverClose}
                onClick={(e) => {
                  e.stopPropagation();
                  togglePin(span.word, e.currentTarget);
                }}
                onTouchEnd={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  togglePin(span.word, e.currentTarget);
                }}
              >
                {span.chars.map((c, j) => (
                  <CharSpan key={j} ch={c.ch} state={c.state} isCursor={c.isCursor} />
                ))}
                </span>
              </span>
            );
          })}
        </div>
        {selectedIndices.length > 0 && (
          <div className="my-3 flex flex-wrap items-center gap-2 text-xs" role="toolbar" aria-label="Text marking tools">
            <span className="mr-1 text-[#77736b]">Mark selected text:</span>
            <button type="button" onClick={() => applyMark("highlight")} className="border border-[#d5d1c8] bg-yellow-200 px-3 py-2 font-semibold text-[#333] hover:bg-yellow-300">Highlighter</button>
            <button type="button" onClick={() => applyMark("underline")} className="border border-[#d5d1c8] px-3 py-2 font-semibold underline decoration-2 underline-offset-2">Underline</button>
            <button type="button" onClick={() => applyMark("clear")} className="border border-[#d5d1c8] px-3 py-2 text-[#68665f] hover:border-[#111]">Remove mark</button>
          </div>
        )}
        <textarea
          ref={ref}
          className="absolute inset-0 h-full w-full resize-none opacity-0 pointer-events-none"
          value={input}
          onChange={(e) => onChange(e.target.value)}
          autoFocus
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
        />
        {tooltip && (
          <DictionaryTooltip
            word={tooltip.word}
            x={tooltip.x}
            y={tooltip.y}
            onMouseEnter={cancelHoverClose}
            onMouseLeave={scheduleHoverClose}
          />
        )}
      </div>
    );
  }
);

function RoleLegend({ label, cls }: { label: string; cls: string }) {
  return <span className={"rounded-md px-2 py-1 font-semibold " + cls}>{label}</span>;
}

function annotateSpans(spans: WordSpanInfo[]): { roles: Map<number, SentenceRole>; slashBefore: Set<number> } {
  const roles = new Map<number, SentenceRole>();
  const slashBefore = new Set<number>();
  const tokens: { index: number; word: string; raw: string }[] = [];
  spans.forEach((span, index) => {
    if (span.word) tokens.push({ index, word: span.word.toLowerCase(), raw: span.chars.map((c) => c.ch).join("") });
  });

  const verbWords = new Set([
    "am", "is", "are", "was", "were", "be", "been", "being",
    "have", "has", "had", "do", "does", "did", "can", "could", "will", "would", "shall", "should", "may", "might", "must",
    "get", "gets", "got", "make", "makes", "made", "take", "takes", "took", "give", "gives", "gave",
    "go", "goes", "went", "come", "comes", "came", "see", "sees", "saw", "know", "knows", "knew",
    "think", "thinks", "thought", "say", "says", "said", "tell", "tells", "told", "feel", "feels", "felt",
    "find", "finds", "found", "look", "looks", "looked", "seem", "seems", "become", "became",
    "begin", "begins", "began", "start", "starts", "started", "stop", "stops", "stopped",
    "live", "lives", "lived", "die", "dies", "died", "love", "loved", "likes", "liked", "like",
    "want", "wants", "need", "needs", "work", "works", "worked", "use", "uses", "used",
    "keep", "keeps", "kept", "leave", "leaves", "left", "put", "puts", "read", "write", "wrote",
    "walk", "walks", "walked", "talk", "talks", "talked", "ask", "asks", "asked",
    "answer", "answers", "answered", "learn", "learns", "learned", "teach", "teaches", "taught",
    "study", "studies", "studied", "sit", "sits", "sat", "stand", "stands", "stood",
    "listen", "listens", "watched", "watch", "watches", "hear", "hears", "heard",
    "bring", "brings", "brought", "buy", "buys", "bought", "call", "calls", "called",
    "try", "tries", "tried", "move", "moves", "moved", "turn", "turns", "turned",
    "open", "opens", "opened", "close", "closes", "closed", "help", "helps", "helped",
    "play", "plays", "played", "speak", "speaks", "spoke", "explain", "explains", "explained",
    "happen", "happens", "matter", "matters", "mean", "means", "meant", "remain", "remains", "met"
  ]);
  const prepositions = new Set(("in on at with for from by after before during through over under into onto around about against between among without within").split(" "));
  const conjunctions = new Set(("and but or because although when while if since").split(" "));
  const relativeWords = new Set(("where who which whom whose").split(" "));
  const auxiliaries = new Set(("am is are was were be been being have has had do does did can could will would shall should may might must").split(" "));
  const participleLike = (word: string) => /(?:ed|en|wn|ung|ought|aught)$/.test(word) || ["been", "gone", "done", "made", "taught", "left", "felt", "kept", "seen", "known", "given", "taken", "written", "spoken", "brought", "bought", "thought"].includes(word);

  let sentence: typeof tokens = [];
  const processSentence = () => {
    if (!sentence.length) return;

    // Find the first likely predicate verb, then separate the subject from the predicate.
    // Keep auxiliary + participle together (e.g. "was taught", "has seen").
    let verbPos = sentence.findIndex((t, i) => i > 0 && (verbWords.has(t.word) || /(?:ed|ing)$/.test(t.word)));
    if (verbPos < 0 && sentence.length > 1 && verbWords.has(sentence[0].word)) verbPos = 0;
    if (verbPos > 0 && auxiliaries.has(sentence[verbPos].word) && sentence[verbPos + 1] && participleLike(sentence[verbPos + 1].word)) {
      // The auxiliary starts the predicate chunk; keep the two words together.
    }
    if (verbPos > 0) slashBefore.add(sentence[verbPos].index);

    // Label a rough sentence structure estimate for the color view.
    if (verbPos < 0) {
      sentence.forEach((t) => roles.set(t.index, "other"));
      sentence = [];
      return;
    }
    sentence.forEach((t, i) => {
      if (i < verbPos) roles.set(t.index, "subject");
      else if (i === verbPos || (i > verbPos && i <= verbPos + 1 && ["not", "to"].includes(t.word))) roles.set(t.index, "verb");
      else if (i > verbPos && !prepositions.has(t.word) && !conjunctions.has(t.word) && !relativeWords.has(t.word)) roles.set(t.index, "object");
      else roles.set(t.index, "other");
    });
    sentence = [];
  };

  tokens.forEach((token, i) => {
    if (i > 0) {
      const previous = tokens[i - 1];
      // Start a new chunk at a complete prepositional phrase or a clause boundary,
      // not between a preposition and the noun phrase that follows it.
      if (/[;,]$/.test(previous.raw) || prepositions.has(token.word) || conjunctions.has(token.word) || relativeWords.has(token.word)) {
        slashBefore.add(token.index);
      }
    }
    sentence.push(token);
    if (/[.!?]["')\]]*$/.test(token.raw)) processSentence();
  });
  processSentence();
  return { roles, slashBefore };
}

function CharSpan({ ch, state, isCursor }: { ch: string; state: CharState; isCursor: boolean }) {
  let cls = "text-[#77736b]";
  if (state === "correct") cls = "text-[#111111]";
  else if (state === "incorrect") cls = "text-[#8c5148] bg-[#ead8d3] rounded-sm";
  return (
    <span className={cls + (isCursor ? " border-b-2 border-[#111111] bg-[#e7e2d8]" : "")}>{ch}</span>
  );
}
