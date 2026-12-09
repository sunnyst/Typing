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
    <main className="vocab-page min-h-[calc(100vh-90px)] px-4 py-6 sm:px-8 sm:py-9">
      <div className="mx-auto max-w-[1240px]">
        <button onClick={onBack} className="vocab-back mb-6 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[.12em]">
          <ArrowLeft size={14} /> Back to typing practice
        </button>

        <header className="vocab-masthead mb-8">
          <div className="vocab-heading">
            <div className="vocab-kicker"><NotebookPen size={14} /> PERSONAL LANGUAGE ARCHIVE / 01</div>
            <h1>Vocabulary<br className="sm:hidden" /> notebook<span>.</span></h1>
            <p>Words worth keeping. Expressions worth remembering.</p>
          </div>
          <div className="vocab-total"><span>COLLECTED ENTRIES</span><strong>{String(entries.length).padStart(2, "0")}</strong><i>IN YOUR NOTEBOOK</i></div>
        </header>

        <div className="vocab-rule" />
        <div className="mb-7"><NotionSyncSettings /></div>

        <div className="grid gap-7 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-10">
          <section className="vocab-form-panel h-fit">
            <div className="vocab-panel-heading"><span>01</span><h2>Add to your collection</h2></div>
            <p className="vocab-panel-intro">Capture a useful word, a phrase, or a sentence you want to make your own.</p>
            <form onSubmit={addEntry} className="space-y-4">
              <label className="vocab-field-label">ENTRY TYPE
                <select value={kind} onChange={(event) => setKind(event.target.value as NotebookKind)} className="vocab-input mt-2 w-full">
                  <option value="word">Word</option><option value="phrase">Phrase</option><option value="sentence">Sentence</option>
                </select>
              </label>
              <label className="vocab-field-label">WORD OR EXPRESSION
                <input value={text} onChange={(event) => setText(event.target.value)} placeholder="e.g. depend on" className="vocab-input mt-2 w-full" required />
              </label>
              <label className="vocab-field-label">MEANING / PERSONAL NOTE
                <textarea value={meaning} onChange={(event) => setMeaning(event.target.value)} placeholder="Definition, translation, or an example…" rows={4} className="vocab-input mt-2 w-full resize-y" />
              </label>
              <button type="submit" className="vocab-save flex w-full items-center justify-center gap-2"><Plus size={15} /> Save entry <ArrowLeft size={13} className="rotate-180" /></button>
            </form>
            <p className="vocab-storage-note">Saved in this browser on this device. Dictionary saves are added here automatically.</p>
          </section>

          <section className="min-w-0">
            <div className="vocab-list-top">
              <div><div className="vocab-kicker">02 / YOUR COLLECTION</div><h2>Saved entries</h2></div>
              <div className="vocab-count-small">{visibleEntries.length} <span>SHOWING</span></div>
            </div>
            <div className="vocab-search-panel">
              <div className="vocab-search-wrap">
                <Search size={15} />
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search words, expressions, meanings…" className="vocab-search-input" />
              </div>
              <div className="vocab-filters">
                {(["all", "word", "phrase", "sentence"] as const).map((value) => (
                  <button key={value} onClick={() => setFilter(value)} className={`vocab-filter ${filter === value ? "is-active" : ""}`}>{value === "all" ? "All entries" : value}</button>
                ))}
              </div>
            </div>

            {visibleEntries.length === 0 ? (
              <div className="vocab-empty">
                <BookOpen size={25} />
                <h3>{entries.length === 0 ? "A collection begins with one word." : "Nothing found this time."}</h3>
                <p>{entries.length === 0 ? "Click a word in your typing passage to save it from the dictionary popup, or add your first entry here." : "Try a different search or category."}</p>
              </div>
            ) : (
              <ul className="vocab-entry-list">
                {visibleEntries.map((entry, index) => (
                  <li key={entry.id} className="vocab-entry">
                    <div className="vocab-entry-index">{String(index + 1).padStart(2, "0")}</div>
                    <div className="min-w-0 flex-1">
                      <div className="vocab-entry-word">{entry.text}</div>
                      <div className="vocab-entry-meta"><span>{entry.kind}</span><span>·</span><span>{new Date(entry.createdAt).toLocaleDateString()}</span></div>
                      {entry.meaning && <p className="vocab-entry-meaning">{entry.meaning}</p>}
                    </div>
                    <button type="button" onClick={() => removeEntry(entry.id)} className="vocab-delete" aria-label={`Delete ${entry.text}`} title="Delete entry"><Trash2 size={15} /></button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <footer className="vocab-footer"><span>KEEP WHAT YOU LEARN.</span><span>DAILY PRACTICE / VOCABULARY ARCHIVE</span></footer>
      </div>
    </main>
  );
}
}
