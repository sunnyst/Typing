import { useEffect, useRef, useState } from "react";
import { Play, Pause } from "lucide-react";

const AUDIO_URL = "https://esl-bits.eu/Novellas.for.ESL.Students/Tuesdays/02/z.mp3";

function formatTime(s: number): string {
  if (!isFinite(s)) return "0:00";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return m + ":" + sec.toString().padStart(2, "0");
}

export function AudioPlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(1);
  const [volume, setVolume] = useState(1);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => setCurrent(audio.currentTime);
    const onMeta = () => setDuration(audio.duration);
    const onEnd = () => setPlaying(false);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("ended", onEnd);
    return () => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("ended", onEnd);
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.playbackRate = rate;
  }, [rate]);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.volume = volume;
  }, [volume]);

  function toggle() {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      audio.play()
        .then(() => setPlaying(true))
        .catch(() => setFailed(true));
    }
  }

  function seek(frac: number) {
    const audio = audioRef.current;
    if (audio && isFinite(audio.duration)) {
      audio.currentTime = frac * audio.duration;
      setCurrent(audio.currentTime);
    }
  }

  const progress = duration > 0 ? (current / duration) * 100 : 0;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 flex items-center gap-3">
      <audio ref={audioRef} src={AUDIO_URL} preload="metadata" onError={() => setFailed(true)} />
      <button
        onClick={toggle}
        disabled={failed}
        aria-label={playing ? "Pause audio" : "Play audio"}
        className="flex-none w-10 h-10 rounded-full bg-amber-500 hover:bg-amber-600 disabled:bg-slate-300 text-white flex items-center justify-center transition-colors"
      >
        {playing ? <Pause size={18} /> : <Play size={18} className="ml-0.5" />}
      </button>
      {failed ? (
        <span className="text-sm text-slate-400">Audio unavailable right now.</span>
      ) : (
        <>
          <div className="flex-1 min-w-0 flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={1000}
              value={Math.round((current / (duration || 1)) * 1000)}
              onChange={(e) => seek(Number(e.target.value) / 1000)}
              aria-label="Seek"
              className="w-full h-2 cursor-pointer"
              style={{
                appearance: "none",
                borderRadius: 999,
                background: "linear-gradient(to right, #f59e0b " + progress + "%, #e2e8f0 " + progress + "%)",
              }}
            />
          </div>
          <span className="flex-none text-xs font-semibold text-slate-500 tabular-nums">
            {formatTime(current)} / {formatTime(duration)}
          </span>
          <select
            value={rate}
            onChange={(e) => setRate(Number(e.target.value))}
            aria-label="Playback speed"
            className="flex-none text-xs font-semibold rounded-lg border border-slate-300 bg-white px-2 py-1 text-slate-600"
          >
            <option value={0.5}>0.5x</option>
            <option value={0.75}>0.75x</option>
            <option value={1}>1x</option>
            <option value={1.25}>1.25x</option>
            <option value={1.5}>1.5x</option>
          </select>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(volume * 100)}
            onChange={(e) => setVolume(Number(e.target.value) / 100)}
            aria-label="Volume"
            className="hidden sm:block w-20 h-2 cursor-pointer"
            style={{
              appearance: "none",
              borderRadius: 999,
              background: "linear-gradient(to right, #f59e0b " + volume * 100 + "%, #e2e8f0 " + volume * 100 + "%)",
            }}
          />
        </>
      )}
    </div>
  );
}
