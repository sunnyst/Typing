import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export interface SessionStats {
  wpm: number;
  accuracy: number;
  errors: number;
  durationSeconds: number;
}

type CharState = "correct" | "incorrect" | "pending";

function normalize(text: string): string[] {
  return Array.from(text);
}

export function useTypingSession(target: string) {
  const chars = useMemo(() => normalize(target), [target]);
  const [input, setInput] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [finished, setFinished] = useState(false);
  const [errorCount, setErrorCount] = useState(0);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const errorCountRef = useRef(0);

  useEffect(() => {
    setInput("");
    setStartedAt(null);
    setElapsed(0);
    setFinished(false);
    setErrorCount(0);
    errorCountRef.current = 0;
  }, [target]);

  useEffect(() => {
    if (startedAt === null || finished) return;
    const id = window.setInterval(() => {
      setElapsed((Date.now() - startedAt) / 1000);
    }, 200);
    return () => window.clearInterval(id);
  }, [startedAt, finished]);

  const charStates: CharState[] = useMemo(() => {
    return chars.map((ch, i) => {
      if (i >= input.length) return "pending";
      return input[i] === ch ? "correct" : "incorrect";
    });
  }, [chars, input]);

  const handleChange = useCallback(
    (value: string) => {
      if (finished) return;
      if (startedAt === null) setStartedAt(Date.now());
      const prev = input;
      if (value.length > prev.length) {
        const pos = value.length - 1;
        if (value[pos] !== chars[pos]) {
          errorCountRef.current += 1;
          setErrorCount(errorCountRef.current);
        }
      }
      setInput(value);
      if (value.length >= chars.length) {
        setFinished(true);
      }
    },
    [chars, finished, input, startedAt]
  );

  const stats: SessionStats | null = useMemo(() => {
    if (!finished || elapsed <= 0) return null;
    const correctChars = charStates.filter((s) => s === "correct").length;
    const totalTyped = input.length || 1;
    const minutes = elapsed / 60;
    const words = correctChars / 5;
    return {
      wpm: Math.max(0, Math.round(words / minutes)),
      accuracy: Math.max(0, Math.min(100, Math.round((correctChars / totalTyped) * 1000) / 10)),
      errors: errorCountRef.current,
      durationSeconds: Math.round(elapsed * 10) / 10,
    };
  }, [charStates, elapsed, finished, input.length]);

  const progress = Math.min(100, (input.length / chars.length) * 100);
  const isError = input.length > 0 && input[input.length - 1] !== chars[input.length - 1];

  const reset = useCallback(() => {
    setInput("");
    setStartedAt(null);
    setElapsed(0);
    setFinished(false);
    setErrorCount(0);
    errorCountRef.current = 0;
  }, []);

  return {
    chars,
    charStates,
    input,
    handleChange,
    reset,
    progress,
    isError,
    finished,
    stats,
    elapsed,
    inputRef,
  };
}
