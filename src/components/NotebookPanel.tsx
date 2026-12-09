import { useEffect, useState, type FormEvent } from "react";
import { Bookmark, Plus, Trash2, NotebookPen, Search, ArrowLeft, BookOpen } from "lucide-react";
import { syncEntryToNotion } from "@/lib/notionSync";
import { NotionSyncSettings } from "@/components/NotionSyncSettings";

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
    void syncEntryToNotion(existing);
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
    void syncEntryToNotion(entry);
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


export function NotebookPage({ onBack }: { onBack: () => void }) {
  const [entries, setEntries] = useState<NotebookEntry[]>([]);
  const [text, setText] = useState("");
  const [meaning, setMeaning] = useState("");
  const [kind, setKind] = useState<NotebookKind>("word");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | NotebookKind>("all");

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

  const visibleEntries = entries.filter((entry) => {
    const matchesKind = filter === "all" || entry.kind === filter;
    const searchText = query.trim().toLocaleLowerCase();
    const matchesQuery = !searchText || entry.text.toLocaleLowerCase().includes(searchText) || entry.meaning.toLocaleLowerCase().includes(searchText);
    return matchesKind && matchesQuery;
  });

  return (
    <main className="min-h-[calc(100vh-90px)] bg-slate-100 px-5 py-8 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <button onClick={onBack} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-900">
          <ArrowLeft size={16} /> Back to typing practice
        </button>
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-amber-600"><NotebookPen size={20} /><span className="text-xs font-bold uppercase tracking-[0.18em]">My study notes</span></div>
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">Vocabulary notebook</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-500">Keep useful words, expressions, and sentences together. Save words from the dictionary popup or add your own notes.</p>
          </div>
          <div className="rounded-2xl border border-amber-100 bg-white px-5 py-3 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Saved entries</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{entries.length}</div>
          </div>
        </div>

        <NotionSyncSettings />

        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <section className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-4 flex items-center gap-2 font-semibold text-slate-800"><Plus size={17} className="text-amber-500" /> Add a note</h3>
            <form onSubmit={addEntry} className="space-y-3">
              <label className="block text-xs font-semibold text-slate-500">Type
                <select value={kind} onChange={(event) => setKind(event.target.value as NotebookKind)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700">
                  <option value="word">Word</option><option value="phrase">Phrase</option><option value="sentence">Sentence</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-slate-500">Word or expression
                <input value={text} onChange={(event) => setText(event.target.value)} placeholder="e.g. depend on" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-amber-400" required />
              </label>
              <label className="block text-xs font-semibold text-slate-500">Meaning or personal note
                <textarea value={meaning} onChange={(event) => setMeaning(event.target.value)} placeholder="Add a definition, translation, or example…" rows={4} className="mt-1 w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-amber-400" />
              </label>
              <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-600"><Plus size={16} /> Save to notebook</button>
            </form>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">Saved in this browser on this device only.</p>
          </section>

          <section className="min-w-0">
            <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search words, sentences, or meanings…" className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-amber-400" />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {(["all", "word", "phrase", "sentence"] as const).map((value) => (
                  <button key={value} onClick={() => setFilter(value)} className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition ${filter === value ? "bg-amber-500 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>{value === "all" ? "All entries" : value}</button>
                ))}
              </div>
            </div>

            {visibleEntries.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
                <BookOpen size={28} className="mx-auto text-slate-300" />
                <h3 className="mt-3 font-semibold text-slate-700">{entries.length === 0 ? "Your notebook is empty" : "No matching entries"}</h3>
                <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-slate-400">{entries.length === 0 ? "Click a word in your typing passage and save it from the dictionary popup, or add your first note here." : "Try another search term or choose a different category."}</p>
              </div>
            ) : (
              <ul className="space-y-3">
                {visibleEntries.map((entry) => (
                  <li key={entry.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 rounded-xl bg-amber-50 p-2 text-amber-600"><Bookmark size={16} /></div>
                      <div className="min-w-0 flex-1">
                        <div className="break-words font-semibold text-slate-900">{entry.text}</div>
                        <span className="mt-1 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">{entry.kind}</span>
                        {entry.meaning && <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-600">{entry.meaning}</p>}
                        <p className="mt-3 text-[11px] text-slate-400">Saved {new Date(entry.createdAt).toLocaleDateString()}</p>
                      </div>
                      <button type="button" onClick={() => removeEntry(entry.id)} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-500" aria-label={`Delete ${entry.text}`} title="Delete entry"><Trash2 size={16} /></button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
