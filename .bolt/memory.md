# Project memory

## Product intent & audience

- Typing-practice web app built from the English text of "Tuesdays with Morrie" (ESL-Bits ESL novella page).
- Source text: 157 paragraphs, 5 chapters (Introduction, The Syllabus, The Student, The Audiovisual, The Orientation); stored as a structured data file.
- Audience: Korean-speaking users practicing English typing; UI copy is in Korean.
- Doubles as a listening/shadowing aid: audiobook narration audio from the source site is embedded in the page.
- User also uses the app on iPad, so touch support matters alongside mouse/keyboard.

## Brand personality & voice

- Korean-language UI copy (e.g., "다시 연습", "다음 문단", "개인 최고 기록"); friendly, functional tone.

## Visual design & UX direction

- Two-column layout: main practice area plus right sidebar listing all 157 paragraphs for direct jump; completed paragraphs marked green.
- Per-character feedback in the current paragraph: correct chars green, incorrect red.
- Stats bar (elapsed time, live error count) at top; result card after finishing a paragraph showing WPM, accuracy, error count, elapsed time; "Retry" / "Next paragraph" actions.
- Timer starts on first keystroke.
- Audio player at top of page: play/pause, seek bar with click-to-seek, current/total time, playback speed control (0.5x–1.5x), volume control.
- Word-meaning (English dictionary) lookup on words in the practice area: hover on desktop, **tap toggles on touch/iPad**; tap again to dismiss. Click pins the meaning open (no need to keep hovering). Typing input area remains unaffected so practice can continue after lookup. Beware touch-generated synthetic click events clobbering the toggle (guarded against).

## Decisions, constraints & rationale

- Stack: Vite + React (JSX), Tailwind CSS, lucide-react icons, `@/` path alias per `.bolt/prompt` global instructions (not restated here).
- Full body text extracted from the source page into a project data file rather than hardcoding inline, since remote fetching failed at runtime.
- Practice-record persistence: resilient — records save to browser storage when the database connection env var is missing, and sync to the database when available. App must never crash on startup due to missing DB config.
- Blank white screens are a known failure mode to guard against: startup code must not throw when environment/config values are absent.
- Audio is streamed directly from the original ESL-Bits site rather than downloaded — it only works when that site is reachable.
- iPad/touch compatibility is an explicit requirement; interactions should work via tap as well as click/hover.

## Open questions & assumptions

- Assumed the full source text (157 paragraphs) is permitted for use; text was scraped from the ESL-Bits page.
- Only the first 5 chapters are included; remaining chapters may need to be added later.
- Whether user wants additional typing modes (e.g., word-by-word, strict backspace rules) is unconfirmed.
- Database connection in the preview environment may be unreliable; browser-storage fallback is currently the safety net.
- External audio hotlinking relies on the ESL-Bits site remaining available; long-term reliability unconfirmed.
- Other touch/iPad interaction points beyond word lookup (e.g., audio player controls, sidebar jumps) not yet explicitly verified for touch.