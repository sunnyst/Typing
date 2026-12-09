import { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DictionaryTooltip } from "@/components/DictionaryTooltip";

type CharState = "correct" | "incorrect" | "pending";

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
    const word = letters.join("").replace(/['.]+$/, "");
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
    const [hover, setHover] = useState<{ word: string; x: number; y: number } | null>(null);
    const [pinned, setPinned] = useState<{ word: string; x: number; y: number } | null>(null);
    const closeTimer = useRef<number | null>(null);
    const tooltip = pinned ?? hover;

    const spans = useMemo(() => buildWordSpans(chars, charStates, input), [chars, charStates, input]);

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
        onClick={(e) => (e.currentTarget.querySelector("textarea") as HTMLTextAreaElement)?.focus()}
      >
        <div
          aria-hidden
          className="whitespace-pre-wrap break-words rounded-2xl bg-slate-50 border border-slate-200 p-6 font-mono text-lg leading-relaxed tracking-wide min-h-[220px]"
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
            return (
              <span
                key={i}
                data-dictionary-word
                className={
                  "cursor-pointer rounded transition-colors " +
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
                  <CharSpan key={j} ch={c.ch} state={c.state} isCursor={c.isCursor} />
                ))}
              </span>
            );
          })}
        </div>
        <textarea
          ref={ref}
          className="absolute inset-0 w-full h-full opacity-0 resize-none pointer-events-none"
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

function CharSpan({ ch, state, isCursor }: { ch: string; state: CharState; isCursor: boolean }) {
  let cls = "text-slate-800";
  if (state === "correct") cls = "text-emerald-600";
  else if (state === "incorrect") cls = "text-rose-500 bg-rose-100 rounded";
  return (
    <span className={cls + (isCursor ? " border-b-2 border-amber-500" : "")}>{ch}</span>
  );
}
