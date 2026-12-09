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
    <div className="flex items-center gap-3 border border-neutral-800 bg-black p-4 text-white">
      <audio ref={audioRef} src={AUDIO_URL} preload="metadata" onError={() => setFailed(true)} />
      <button
        onClick={toggle}
        disabled={failed}
        aria-label={playing ? "Pause audio" : "Play audio"}
        className="flex h-10 w-10 flex-none items-center justify-center border border-white/30 bg-white text-black transition-colors hover:bg-neutral-200 disabled:bg-neutral-700 disabled:text-neutral-400"
      >
        {playing ? <Pause size={18} /> : <Play size={18} className="ml-0.5" />}
      </button>
      {failed ? (
        <span className="text-sm text-neutral-400">Audio unavailable right now.</span>
      ) : (
        <>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <input
              type="range"
              min={0}
              max={1000}
              value={Math.round((current / (duration || 1)) * 1000)}
              onChange={(e) => seek(Number(e.target.value) / 1000)}
              aria-label="Seek"
              className="h-1 w-full cursor-pointer"
              style={{
                appearance: "none",
                borderRadius: 0,
                background: "linear-gradient(to right, #000000 " + progress + "%, #d4d4d4 " + progress + "%)",
                outline: "1px solid #737373",
              }}
            />
          </div>
          <span className="flex-none text-xs font-medium tabular-nums text-neutral-300">
            {formatTime(current)} / {formatTime(duration)}
          </span>
          <select
            value={rate}
            onChange={(e) => setRate(Number(e.target.value))}
            aria-label="Playback speed"
            className="flex-none border border-neutral-700 bg-black px-2 py-1 text-xs text-white"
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
            className="hidden h-1 w-20 cursor-pointer sm:block"
            style={{
              appearance: "none",
              borderRadius: 0,
              background: "linear-gradient(to right, #000000 " + volume * 100 + "%, #d4d4d4 " + volume * 100 + "%)",
              outline: "1px solid #737373",
            }}
          />
        </>
      )}
    </div>
  );
}
