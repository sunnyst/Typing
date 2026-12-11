import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, RotateCcw, Volume2 } from "lucide-react";

type FallingWord = { id: number; word: string; left: number; duration: number; top: number };

const WORD_POINTS = 10;

// Broader everyday vocabulary, so the game isn't dominated by pronouns and tiny grammar words.
const EXTRA_WORDS = `
about above accept across act action actually add advice afraid after afternoon again age agree air almost alone along already although always amazing amount ancient anger animal answer anyone anything appear apple area arm arrive art ask attention autumn available avoid awake baby back bad bag balance ball bank beautiful become bed begin believe below best better between big bird birthday black blood blue body book both bottle bottom box boy bread break bring brother build busy business cake call calm camera camp can care careful carry case cat catch cause center certain chair chance change character check child choice choose city class clean clear climb close clothes cloud cold color come comfort common community company compare complete computer concern consider continue control cook cool copy corner cost country couple courage course create cry culture cup curious cut dance danger dark date daughter day dead deal dear decide deep degree depend describe design desire detail develop different difficult dinner direction discover discuss disease doctor dog door down dream dress drink drive drop during each early earth east easy eat education effect effort egg either else empty end energy enjoy enough enter environment equal escape especially evening event ever every everyone everything example excellent exercise exist expect experience explain eye face fact fair fall family famous far fast father fear feel feeling few field fight figure fill film final find fine finish fire first fish five fix floor flower fly focus follow food foot forest forget form free fresh friend friendly front fruit full fun future game garden general gentle get gift girl give glass go goal good government grade grass great green ground group grow guess guide habit half hand happen happy hard hate have head health hear heart help here high history hit hold home hope horse hospital hot hotel hour house how huge human hungry idea identify if important improve include increase indeed individual industry information inside instead interest international interview introduce invent invite island issue item job join joke journey joy judge jump just keep key kid kind king kitchen knee know knowledge land language large last late laugh law lead learn leave left leg lesson let letter level life light like limit line list listen little live local long look lose lot love low luck lunch machine main make manage man many map market matter maybe meal mean measure meat meet member memory mention message middle mind minute miss mistake moment money month moon morning most mother mountain mouth move movie much music must name nature near necessary need never new news next nice night no noise normal north note nothing notice now number object ocean offer office often old once one online only open opinion opportunity orange order ordinary organize other outside over own page pain paint paper parent part particular party pass past path pay peace people perfect person phone photo picture piece place plan plant play please point police popular possible power practice prepare present press pretty price problem process produce product program protect prove provide public pull push put quality question quick quiet quite race rain raise range reach read ready real reason receive record red reduce remember repeat reply report rest result return rich ride right ring rise road rock role room rule run sad safe same save say school science sea season seat second see seem self sell send sense sentence serious serve service set seven several shadow shape share she shine ship shirt shoe shop short should show side sign simple since sing single sister sit situation size skill sky sleep slow small smile snow so soft solution some someone something sometimes song soon sorry sound south space speak special spend sport spring stand start state stay still stop story street strong student study stuff subject succeed success sudden suffer suggest summer sun support sure surprise sweet swim system table take talk tall teach teacher team technology tell ten test than thank that the their them then there these they thing think third this those though thought thousand three through time tired today together tomorrow tonight too top touch town track train travel tree trip trouble true try turn type understand unit until up use useful usually value various visit voice wait wake walk wall want war warm wash watch water way we wear weather week weight well west what when where which while white who whole why wide wife wild win window winter wish with woman wonder word work world worry write wrong year yellow yes yet young`;
const FUNCTION_WORDS = new Set(`
a an the and or but if so as at by for from in into of on onto to up upon with without about above after against along among around before behind below beneath beside between beyond down during except inside near off out outside over past through toward under until upon via within across is am are was were be been being do does did have has had can could may might must shall should will would it its this that these those i me my mine we us our ours you your yours he him his she her hers they them their theirs who whom what which where when why how not no nor very more most less least some any each every either neither all both few many much several such same own other another here there then than too also only even just really very
`.trim().split(/\s+/));

const shuffle = (items: string[]) => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

export function FallingWordsGame({ words, onBack }: { words: string[]; onBack: () => void }) {
  const [active, setActive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [input, setInput] = useState("");
  const [falling, setFalling] = useState<FallingWord[]>([]);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(10);
  const [level, setLevel] = useState(1);
  const [typedCount, setTypedCount] = useState(0);
  const [message, setMessage] = useState("READY PLAYER ONE");
  const [soundOn, setSoundOn] = useState(false);
  const nextId = useRef(0);
  const deckRef = useRef<string[]>([]);
  const nextWordIndex = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const wordsRef = useRef(words);
  const vocabulary = useMemo(() => {
    const combined = [...EXTRA_WORDS, ...words];
    return [...new Set(combined.map((word) => word.toLowerCase()))]
      .filter((word) => /^[a-z]+(?:'[a-z]+)?$/.test(word) && !FUNCTION_WORDS.has(word) && word.length >= 3);
  }, [words]);
  wordsRef.current = vocabulary;

  const start = useCallback(() => {
    nextId.current = 0;
    nextWordIndex.current = 0;
    deckRef.current = shuffle(wordsRef.current);
    setPaused(false);
    setFalling([]);
    setInput("");
    setScore(0);
    setLives(10);
    setLevel(1);
    setTypedCount(0);
    setMessage("GAME START!");
    setActive(true);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }, []);

  useEffect(() => {
    if (!active || paused) return;
    const spawn = () => {
      const pool = wordsRef.current;
      if (!pool.length) return;
      if (nextWordIndex.current >= deckRef.current.length) {
        deckRef.current = shuffle(pool);
        nextWordIndex.current = 0;
      }
      const word = deckRef.current[nextWordIndex.current];
      nextWordIndex.current += 1;
      setFalling((current) => {
        if (current.length >= 5) return current;
        return [...current, {
          id: nextId.current++,
          word,
          left: 3 + Math.random() * 78,
          duration: 20,
          top: 0
        }];
      });
    };
    spawn();
    const spawnTimer = window.setInterval(spawn, 3000);
    return () => { window.clearInterval(spawnTimer); };
  }, [active, paused]);

  useEffect(() => {
    if (!active) return;
    const handleSpace = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat) return;
      event.preventDefault();
      setPaused((value) => !value);
    };
    window.addEventListener("keydown", handleSpace);
    return () => window.removeEventListener("keydown", handleSpace);
  }, [active]);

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
      setTypedCount((value) => value + 1);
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
    // Clear the input after every Enter press so typos never need to be deleted character by character.
    setInput("");
  }, [input, falling, level, soundOn]);

  const sortedWords = useMemo(() => vocabulary.slice(0, 10), [vocabulary]);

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
              <p className="retro-eyebrow">TYPE AT YOUR OWN PACE.</p>
              <h1 className="retro-title">FALLING WORDS</h1>
              <p className="retro-subtitle">Everyday English vocabulary, mixed with your reading words.</p>
            </div>
            <div className="retro-highscore"><span>HIGH SCORE</span><strong>{score.toString().padStart(5, "0")}</strong></div>
          </div>
          <div className="retro-stats">
            <div><span>SCORE</span><strong>{String(score).padStart(5, "0")}</strong></div>
            <div><span>WORDS TYPED</span><strong>{String(typedCount).padStart(3, "0")}</strong></div>
            <div><span>LIVES</span><strong className="retro-lives">{"♥".repeat(lives)}{"♡".repeat(10 - lives)}</strong></div>
            <button type="button" className="retro-sound" onClick={() => setSoundOn((value) => !value)}><Volume2 size={14} /> SOUND {soundOn ? "ON" : "OFF"}</button>
          </div>
          <div className={`retro-arena${paused ? " is-paused" : ""}`} onClick={() => inputRef.current?.focus()}>
            <div className="retro-scanlines" />
            <div className="retro-arena-label">WORD INCOMING <span>● LIVE</span></div>
            {falling.map((item) => (
              <div
                key={item.id}
                className="retro-falling-word"
                style={{ left: item.left + "%", animationDuration: item.duration + "s" }}
                onAnimationEnd={() => {
                  setFalling((current) => current.filter((word) => word.id !== item.id));
                  setLives((life) => Math.max(0, life - 1));
                  setMessage("WORD LOST!");
                }}
              >{item.word}</div>
            ))}
            {paused && active && <div className="retro-pause-overlay"><div>Ⅱ PAUSED</div><p>PRESS SPACE TO RESUME</p></div>}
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
            <div className="retro-message">{paused ? "PAUSED — PRESS SPACE TO RESUME" : message} · SPACEBAR TO PAUSE</div>
          </form>
        </section>
        <div className="retro-lower-grid">
          <section className="retro-info">
            <p className="retro-eyebrow">HOW TO PLAY</p>
            <h2>Catch the word. Keep your lives.</h2>
            <p>Type a word exactly as it falls, then press Enter. Each correct word earns points. The speed stays constant so you can focus on typing as many words as possible. You have ten lives.</p>
          </section>
          <section className="retro-info retro-word-bank">
            <p className="retro-eyebrow">WORD BANK / TOP 10</p>
            <h2>Everyday English</h2>
            <div>{sortedWords.map((word, i) => <span key={word}><b>{String(i + 1).padStart(2, "0")}</b>{word}</span>)}</div>
            <p className="retro-footnote">A wider mix of useful everyday words and vocabulary from your reading. Words are shuffled so the same few words do not keep repeating.</p>
          </section>
        </div>
      </div>
    </main>
  );
}
