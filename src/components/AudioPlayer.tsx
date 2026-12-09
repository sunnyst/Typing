export function AudioPlayer() {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="min-w-0 flex-1 overflow-hidden rounded-xl">
        <iframe
          title="ESL-Bits Tuesdays with Morrie — Page 2 audio"
          src="https://esl-bits.eu/Novellas.for.ESL.Students/Tuesdays/02/top.html"
          className="block h-[64px] w-full border-0"
          loading="lazy"
          allow="autoplay"
        />
      </div>
    </div>
  );
}
