import { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DictionaryTooltip } from "@/components/DictionaryTooltip";

type CharState = "correct" | "incorrect" | "pending";
type MarkType = "highlight" | "underline" | "red";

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
    spans.push({ chars: current, word: /^[A-Za-z]+$/.test(word) ? word.toLowerCase() : "" });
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
    const [marks, setMarks] = useState<Record<number, MarkType>>({});
    const [separators, setSeparators] = useState<Record<number, string>>({});
    const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
    const passageKey = "typing-passage-marks:" + chars.join("");
    const [loadedMarkKey, setLoadedMarkKey] = useState("");
    const separatorKey = "typing-manual-separators:" + chars.join("");
    const [hover, setHover] = useState<{ word: string; x: number; y: number } | null>(null);
    const [pinned, setPinned] = useState<{ word: string; x: number; y: number } | null>(null);
    const closeTimer = useRef<number | null>(null);
    const tooltip = pinned ?? hover;

    const spans = useMemo(() => buildWordSpans(chars, charStates, input), [chars, charStates, input]);

    useEffect(() => {
      try { const saved = localStorage.getItem(passageKey); setMarks(saved ? JSON.parse(saved) as Record<number, MarkType> : {}); }
      catch { setMarks({}); }
      setLoadedMarkKey(passageKey);
      try { const savedSeparators = localStorage.getItem(separatorKey); setSeparators(savedSeparators ? JSON.parse(savedSeparators) as Record<number, string> : {}); }
      catch { setSeparators({}); }
      setSelectedIndices([]);
    }, [passageKey, separatorKey]);
    useEffect(() => {
      if (loadedMarkKey !== passageKey) return;
      try { localStorage.setItem(passageKey, JSON.stringify(marks)); } catch { /* storage unavailable */ }
    }, [marks, passageKey, loadedMarkKey]);
    useEffect(() => { try { localStorage.setItem(separatorKey, JSON.stringify(separators)); } catch { /* storage unavailable */ } }, [separatorKey, separators]);
    const insertSeparator = useCallback((value: string) => {
      if (!selectedIndices.length) return;
      const first = Math.min(...selectedIndices);
      const last = Math.max(...selectedIndices);
      setSeparators((previous) => {
        const next = { ...previous };
        if (value === "()") { next[first] = (next[first] || "") + "("; next[last + 1] = ")" + (next[last + 1] || ""); }
        else if (value === "clear") { delete next[first]; delete next[last + 1]; }
        else next[first] = (value === "/" ? " / " : value) + (next[first] || "");
        return next;
      });
    }, [selectedIndices]);

    const captureSelection = useCallback(() => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || !selection.toString().trim()) { setSelectedIndices([]); return; }
      const paper = document.querySelector(".paper-typing-lines");
      if (!paper || !paper.contains(selection.anchorNode) || !paper.contains(selection.focusNode)) { setSelectedIndices([]); return; }
      const range = selection.getRangeAt(0);
      const indices: number[] = [];
      paper.querySelectorAll<HTMLElement>("[data-span-index]").forEach((el) => {
        try {
          if (!range.intersectsNode(el)) return;
          // Exclude a neighboring word when the selection only touches its boundary.
          const wordRange = document.createRange();
          wordRange.selectNodeContents(el);
          const startPosition = wordRange.comparePoint(range.startContainer, range.startOffset);
          const endPosition = wordRange.comparePoint(range.endContainer, range.endOffset);
          const selectionStartsAfterWord = startPosition === 1;
          const selectionEndsBeforeWord = endPosition === -1;
          if (!selectionStartsAfterWord && !selectionEndsBeforeWord && el.dataset.spanIndex !== undefined) {
            indices.push(Number(el.dataset.spanIndex));
          }
        } catch { /* ignore */ }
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
        <div
          aria-hidden
          onMouseUp={captureSelection}
          onTouchEnd={captureSelection}
          className="paper-typing-lines min-h-[220px] whitespace-pre-wrap break-words border-y border-[#d6d2c9] px-3 py-5 font-mono text-base leading-[2.12] tracking-[0.015em] text-[#111] sm:px-5 sm:py-6 sm:text-lg"
        >
          {spans.map((span, i) => {
            if (!span.word) {
              const isUnderlinedSpace = span.chars.some((c) => c.ch === " ") &&
                marks[i - 1] === "underline" && marks[i + 1] === "underline";
              return (
                <span
                  key={i}
                  className={isUnderlinedSpace ? "underline decoration-2 underline-offset-4 decoration-[#9a5142]" : ""}
                >{separators[i] && <span className="select-none font-bold text-[#9a5142]">{separators[i]}</span>}
                  {span.chars.map((c, j) => (
                    <CharSpan key={j} ch={c.ch} state={c.state} isCursor={c.isCursor} />
                  ))}
                </span>
              );
            }
            return (
              <span key={i}>{separators[i] && <span className="select-none font-bold text-[#9a5142]">{separators[i]}</span>}
                <span
                data-dictionary-word
                data-span-index={i}
                className={
                  "cursor-pointer rounded transition-colors " +
                  (marks[i] === "highlight" ? "bg-yellow-200 shadow-[inset_0_-0.55em_0_rgba(253,224,71,0.65)] " : "") +
                  (marks[i] === "underline" ? "underline decoration-2 underline-offset-4 decoration-[#9a5142] " : "") +
                  (marks[i] === "red" ? "text-[#9a5142] " : "") +
                  (pinned?.word === span.word ? "bg-amber-100" : "hover:bg-amber-50")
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
                  <CharSpan key={j} ch={c.ch} state={c.state} isCursor={c.isCursor} red={marks[i] === "red"} />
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
            <button type="button" onClick={() => applyMark("red")} className="border border-[#9a5142] px-3 py-2 font-semibold text-[#9a5142]">Red text</button>
            <button type="button" onClick={() => applyMark("clear")} className="border border-[#d5d1c8] px-3 py-2 text-[#68665f] hover:border-[#111]">Remove mark</button>
            <span className="mx-1 h-5 border-l border-[#d5d1c8]" />
            <button type="button" onClick={() => insertSeparator("/")} className="border border-[#d5d1c8] px-3 py-2 font-semibold">Insert /</button>
            <button type="button" onClick={() => insertSeparator("()")} className="border border-[#d5d1c8] px-3 py-2 font-semibold">Wrap with ( )</button>
            <button type="button" onClick={() => insertSeparator("clear")} className="border border-[#d5d1c8] px-3 py-2 text-[#68665f]">Clear separators</button>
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

function CharSpan({ ch, state, isCursor, red = false }: { ch: string; state: CharState; isCursor: boolean; red?: boolean }) {
  let cls = "text-[#77736b]";
  if (state === "correct") cls = "text-[#111111]";
  else if (state === "incorrect") cls = "text-[#8c5148] bg-[#ead8d3] rounded-sm";
  if (red) cls = "text-[#9a5142]";
  return (
    <span className={cls + (isCursor ? " border-b-2 border-[#111111] bg-[#e7e2d8]" : "")}>{ch}</span>
  );
}
