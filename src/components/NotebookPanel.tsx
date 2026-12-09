import { useEffect, useState, type FormEvent } from "react";
import { Bookmark, Plus, Trash2, NotebookPen } from "lucide-react";

export type NotebookKind = "word" | "phrase" | "sentence";

export interface NotebookEntry {
  id: string;
  text: string;
  meaning: string;
  kind: NotebookKind;
  createdAt: number;
}

const STORAGE_KEY = "typing-vocabulary-notebook";
export const NOTEBOOK_EVENT = "typing-notebook-updated";

export function loadNotebook(): NotebookEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed as NotebookEntry[] : [];
  } catch {
    return [];
  }
}

export function saveNotebookEntry(input: {
  text: string;
  meaning?: string;
  kind?: NotebookKind;
}): boolean {
  const text = input.text.trim();
  if (!text) return false;
  const entries = loadNotebook();
  const existing = entries.find((entry) => entry.text.toLocaleLowerCase() === text.toLocaleLowerCase());
  if (existing) {
    if (input.meaning?.trim() && !existing.meaning.trim()) {
      existing.meaning = input.meaning.trim();
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
        window.dispatchEvent(new Event(NOTEBOOK_EVENT));
      } catch {
        return false;
      }
    }
    return true;
  }
  const entry: NotebookEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    text,
    meaning: input.meaning?.trim() ?? "",
    kind: input.kind ?? (text.includes(" ") ? "phrase" : "word"),
    createdAt: Date.now(),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry, ...entries]));
    window.dispatchEvent(new Event(NOTEBOOK_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function isNotebookSaved(text: string): boolean {
  return loadNotebook().some((entry) => entry.text.toLocaleLowerCase() === text.trim().toLocaleLowerCase());
}

export function NotebookPanel() {
  const [entries, setEntries] = useState<NotebookEntry[]>([]);
  const [text, setText] = useState("");
  const [meaning, setMeaning] = useState("");
  const [kind, setKind] = useState<NotebookKind>("sentence");

  const refresh = () => setEntries(loadNotebook());

  useEffect(() => {
    refresh();
    window.addEventListener(NOTEBOOK_EVENT, refresh);
    return () => window.removeEventListener(NOTEBOOK_EVENT, refresh);
  }, []);

  const addEntry = (event: FormEvent) => {
    event.preventDefault();
    if (saveNotebookEntry({ text, meaning, kind })) {
      setText("");
      setMeaning("");
      refresh();
    }
  };

  const removeEntry = (id: string) => {
    const next = entries.filter((entry) => entry.id !== id);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setEntries(next);
      window.dispatchEvent(new Event(NOTEBOOK_EVENT));
    } catch {
      // Keep the current list visible if browser storage is unavailable.
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5">
      <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-3 flex items-center gap-2">
        <NotebookPen size={14} className="text-amber-500" />
        Vocabulary notebook
        <span className="ml-auto rounded-full bg-amber-50 px-2 py-0.5 text-amber-700">{entries.length}</span>
      </h2>

      <form onSubmit={addEntry} className="space-y-2 mb-4">
        <select
          value={kind}
          onChange={(event) => setKind(event.target.value as NotebookKind)}
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          aria-label="Entry type"
        >
          <option value="word">Word</option>
          <option value="phrase">Phrase</option>
          <option value="sentence">Sentence</option>
        </select>
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Word or sentence to save"
          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-amber-400"
          required
        />
        <textarea
          value={meaning}
          onChange={(event) => setMeaning(event.target.value)}
          placeholder="Meaning or your notes (optional)"
          rows={2}
          className="w-full resize-y rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-amber-400"
        />
        <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-3 py-2 text-sm font-semibold text-white transition hover:bg-amber-600">
          <Plus size={15} /> Save to notebook
        </button>
      </form>

      {entries.length === 0 ? (
        <p className="text-sm leading-relaxed text-slate-400">Save useful words from the dictionary popup, or add a phrase or sentence above.</p>
      ) : (
        <ul className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
          {entries.map((entry) => (
            <li key={entry.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <div className="flex items-start gap-2">
                <Bookmark size={14} className="mt-1 flex-none text-amber-500" />
                <div className="min-w-0 flex-1">
                  <div className="break-words text-sm font-semibold text-slate-800">{entry.text}</div>
                  <div className="mt-1 text-[10px] uppercase tracking-wider text-slate-400">{entry.kind}</div>
                  {entry.meaning && <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-600">{entry.meaning}</p>}
                </div>
                <button type="button" onClick={() => removeEntry(entry.id)} className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-500" aria-label={`Delete ${entry.text}`} title="Delete entry">
                  <Trash2 size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[11px] leading-relaxed text-slate-400">Saved in this browser on this device only.</p>
    </section>
  );
}
