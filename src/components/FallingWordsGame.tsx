import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, RotateCcw, Volume2 } from "lucide-react";

type FallingWord = { id: number; word: string; left: number; duration: number; top: number };

const WORD_POINTS = 10;

export function FallingWordsGame({ words, onBack }: { words: string[]; onBack: () => void }) {
  const [active, setActive] = useState(false);
  const [input, setInput] = useState("");
  const [falling, setFalling] = useState<FallingWord[]>([]);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);
  const [typedCount, setTypedCount] = useState(0);
  const [message, setMessage] = useState("READY PLAYER ONE");
  const [soundOn, setSoundOn] = useState(false);
  const nextId = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const wordsRef = useRef(words);
  wordsRef.current = words;

  const start = useCallback(() => {
    nextId.current = 0;
    setFalling([]);
    setInput("");
    setScore(0);
    setLives(3);
    setLevel(1);
    setTypedCount(0);
    setMessage("GAME START!");
    setActive(true);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }, []);

  useEffect(() => {
    if (!active) return;
    const spawn = () => {
      const pool = wordsRef.current;
      if (!pool.length) return;
      const word = pool[Math.floor(Math.random() * Math.min(pool.length, 100))];
      setFalling((current) => [...current, {
        id: nextId.current++,
        word,
        left: 3 + Math.random() * 78,
        duration: Math.max(5.2, 10.5 - level * 0.45 + Math.random() * 2.4),
        top: 0
      }]);
    };
    spawn();
    const spawnTimer = window.setInterval(spawn, Math.max(850, 2100 - level * 100));
    const missTimer = window.setInterval(() => {
      setFalling((current) => {
        const missed = current.filter((item) => item.top >= 100);
        if (missed.length) {
          setLives((life) => Math.max(0, life - missed.length));
          setMessage("WORD LOST!");
        }
        return current.filter((item) => item.top < 100);
      });
    }, 250);
    return () => { window.clearInterval(spawnTimer); window.clearInterval(missTimer); };
  }, [active, level]);

  useEffect(() => {
    if (lives <= 0 && active) {
      setActive(false);
      setMessage("GAME OVER");
    }
  }, [lives, active]);

  const submitWord = useCallback((event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const guess = input.trim().toLowerCase();
    if (!guess) return;
    const target = falling.find((item) => item.word === guess);
    if (target) {
      setFalling((current) => current.filter((item) => item.id !== target.id));
      setScore((value) => value + WORD_POINTS + (level - 1) * 2);
      setTypedCount((value) => {
        const next = value + 1;
        if (next % 8 === 0) setLevel((current) => current + 1);
        return next;
      });
      setMessage("NICE SHOT!");
      if (soundOn) {
        try {
          const AudioContextClass = window.AudioContext;
          const ctx = new AudioContextClass();
          const oscillator = ctx.createOscillator();
          const gain = ctx.createGain();
          oscillator.connect(gain); gain.connect(ctx.destination);
          oscillator.frequency.value = 660; gain.gain.value = 0.035;
          oscillator.start(); oscillator.stop(ctx.currentTime + 0.08);
          oscillator.onended = () => void ctx.close();
        } catch { /* audio is optional */ }
      }
      setInput("");
    } else {
      setMessage("KEEP TYPING...");
    }
  }, [input, falling, level, soundOn]);

  const sortedWords = useMemo(() => words.slice(0, 10), [words]);

  return (
    <main className="retro-game min-h-[calc(100vh-65px)] px-4 py-6 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <button onClick={onBack} className="retro-back"><ArrowLeft size={15} /> BACK TO TYPING</button>
          <div className="retro-tag">ENGLISH ARCADE / VOL. 01</div>
        </div>
        <section className="retro-cabinet">
          <div className="retro-header">
            <div className="retro-pixel">WORD<br/>FALL</div>
            <div className="min-w-0">
              <p className="retro-eyebrow">TYPE FAST. THINK FASTER.</p>
              <h1 className="retro-title">FALLING WORDS</h1>
              <p className="retro-subtitle">A vocabulary arcade built from your reading passages.</p>
            </div>
            <div className="retro-highscore"><span>HIGH SCORE</span><strong>{score.toString().padStart(5, "0")}</strong></div>
          </div>
          <div className="retro-stats">
            <div><span>SCORE</span><strong>{String(score).padStart(5, "0")}</strong></div>
            <div><span>LEVEL</span><strong>{String(level).padStart(2, "0")}</strong></div>
            <div><span>LIVES</span><strong className="retro-lives">{"♥".repeat(lives)}{"♡".repeat(3 - lives)}</strong></div>
            <button type="button" className="retro-sound" onClick={() => setSoundOn((value) => !value)}><Volume2 size={14} /> SOUND {soundOn ? "ON" : "OFF"}</button>
          </div>
          <div className="retro-arena" onClick={() => inputRef.current?.focus()}>
            <div className="retro-scanlines" />
            <div className="retro-arena-label">WORD INCOMING <span>● LIVE</span></div>
            {falling.map((item) => (
              <div
                key={item.id}
                className="retro-falling-word"
                style={{ left: item.left + "%", animationDuration: item.duration + "s" }}
                onAnimationEnd={() => setFalling((current) => current.filter((word) => word.id !== item.id))}
              >{item.word}</div>
            ))}
            {!active && (
              <div className="retro-overlay">
                <div className="retro-overlay-box">
                  <div className="retro-blink">▶ INSERT COIN</div>
                  <p>{message === "GAME OVER" ? "THE ARCADE IS OVER. TRY AGAIN?" : "TYPE WORDS BEFORE THEY HIT THE FLOOR."}</p>
                  <button type="button" onClick={start} className="retro-start">{message === "GAME OVER" ? "PLAY AGAIN" : "START GAME"}</button>
                </div>
              </div>
            )}
            {active && <div className="retro-floor" />}
          </div>
          <form className="retro-console" onSubmit={submitWord}>
            <label htmlFor="falling-word-input">TYPE THE FALLING WORD</label>
            <div className="retro-input-row">
              <span className="retro-prompt">&gt;</span>
              <input ref={inputRef} id="falling-word-input" value={input} onChange={(e) => setInput(e.target.value)} disabled={!active} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder={active ? "type a word, then press ENTER" : "start the game first"} />
              <button type="submit" disabled={!active}>ENTER ↵</button>
            </div>
            <div className="retro-message">{message}</div>
          </form>
        </section>
        <div className="retro-lower-grid">
          <section className="retro-info">
            <p className="retro-eyebrow">HOW TO PLAY</p>
            <h2>Catch the word. Keep your lives.</h2>
            <p>Type a word exactly as it falls, then press Enter. Each correct word earns points. Every eight words, the game speeds up. Let three words slip away and the game ends.</p>
          </section>
          <section className="retro-info retro-word-bank">
            <p className="retro-eyebrow">WORD BANK / TOP 10</p>
            <h2>From your reading</h2>
            <div>{sortedWords.map((word, i) => <span key={word}><b>{String(i + 1).padStart(2, "0")}</b>{word}</span>)}</div>
            <p className="retro-footnote">Words are ranked by frequency across all typing passages. Common grammar words are included too.</p>
          </section>
        </div>
      </div>
    </main>
  );
}
