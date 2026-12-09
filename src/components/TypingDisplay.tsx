import { forwardRef, useCallback, useRef, useState } from "react";
import { DictionaryTooltip } from "@/components/DictionaryTooltip";

type CharState = "correct" | "incorrect" | "pending";

interface TypingDisplayProps {
  chars: string[];
  charStates: CharState[];
  input: string;
  onChange: (value: string) => void;
}

function findWordAt(container: HTMLElement, clientX: number, clientY: number): string | null {
  const textNodes: Text[] = [];
  const walk = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  let n = walk.nextNode();
  while (n) {
    textNodes.push(n as Text);
    n = walk.nextNode();
  }
  for (const node of textNodes) {
    const rect = node.parentElement?.getBoundingClientRect();
    if (!rect) continue;
    if (clientY < rect.top || clientY > rect.bottom) continue;
    const text = node.textContent ?? "";
    let idx = -1;
    for (let i = 0; i < text.length; i++) {
      const r = document.createRange();
      r.setStart(node, i);
      r.setEnd(node, i + 1);
      const cr = r.getBoundingClientRect();
      if (clientX >= cr.left && clientX <= cr.right) {
        idx = i;
        break;
      }
    }
    if (idx === -1) continue;
    if (!/[A-Za-z]/.test(text[idx])) {
      if (idx > 0 && /[A-Za-z]/.test(text[idx - 1])) idx -= 1;
      else continue;
    }
    let s = idx;
    while (s > 0 && /[A-Za-z']/.test(text[s - 1])) s--;
    let e = idx;
    while (e < text.length - 1 && /[A-Za-z']/.test(text[e + 1])) e++;
    let word = text.slice(s, e + 1);
    word = word.replace(/'+$/, "").replace(/^'+/, "");
    return /^[A-Za-z]{2,}$/.test(word) ? word.toLowerCase() : null;
  }
  return null;
}

export const TypingDisplay = forwardRef<HTMLTextAreaElement, TypingDisplayProps>(
  function TypingDisplay({ chars, charStates, input, onChange }, ref) {
    const [tooltip, setTooltip] = useState<{ word: string; x: number; y: number } | null>(null);
    const lastTouchAt = useRef(0);

    const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
      const word = findWordAt(e.currentTarget, e.clientX, e.clientY);
      if (word) {
        setTooltip({ word, x: e.clientX, y: e.clientY });
      } else {
        setTooltip(null);
      }
    }, []);

    const handleMouseLeave = useCallback(() => setTooltip(null), []);

    const handleTouchEnd = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
      lastTouchAt.current = Date.now();
      const touch = e.changedTouches[0];
      if (!touch) return;
      const word = findWordAt(e.currentTarget, touch.clientX, touch.clientY);
      if (word && tooltip?.word === word) {
        setTooltip(null);
      } else if (word) {
        setTooltip({ word, x: touch.clientX, y: touch.clientY });
      } else {
        setTooltip(null);
      }
    }, [tooltip?.word]);

    return (
      <div
        className="relative select-none"
        onClick={(e) => (e.currentTarget.querySelector("textarea") as HTMLTextAreaElement)?.focus()}
        onClickCapture={(e) => {
          if (Date.now() - lastTouchAt.current < 700) return;
          const word = findWordAt(e.currentTarget, e.clientX, e.clientY);
          if (word) setTooltip({ word, x: e.clientX, y: e.clientY });
        }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onTouchEnd={handleTouchEnd}
      >
        <div
          aria-hidden
          className="pointer-events-none whitespace-pre-wrap break-words rounded-2xl bg-slate-50 border border-slate-200 p-6 font-mono text-lg leading-relaxed tracking-wide min-h-[220px]"
        >
          {chars.map((ch, i) => {
            const state = charStates[i];
            let cls = "text-slate-800";
            if (state === "correct") cls = "text-emerald-600";
            else if (state === "incorrect") cls = "text-rose-500 bg-rose-100 rounded";
            const isCursor = i === input.length;
            return (
              <span key={i} className={cls + (isCursor ? " border-b-2 border-amber-500" : "")}>
                {ch}
              </span>
            );
          })}
        </div>
        <textarea
          ref={ref}
          className="absolute inset-0 w-full h-full opacity-0 resize-none cursor-text"
          value={input}
          onChange={(e) => onChange(e.target.value)}
          autoFocus
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
        />
        {tooltip && <DictionaryTooltip word={tooltip.word} x={tooltip.x} y={tooltip.y} />}
      </div>
    );
  }
);
