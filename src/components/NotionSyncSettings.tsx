import { useEffect, useState, type FormEvent } from "react";
import { Cloud, CheckCircle2, AlertCircle, Save, RefreshCw } from "lucide-react";
import { getNotionSyncEndpoint, setNotionSyncEndpoint, NOTION_SYNC_EVENT, syncEntryToNotion } from "@/lib/notionSync";

export function NotionSyncSettings() {
  const [endpoint, setEndpoint] = useState(getNotionSyncEndpoint());
  const [saved, setSaved] = useState(Boolean(getNotionSyncEndpoint()));
  const [status, setStatus] = useState("");
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    const onStatus = (event: Event) => {
      const detail = (event as CustomEvent<{ ok: boolean; message: string }>).detail;
      setStatus(detail.message);
    };
    window.addEventListener(NOTION_SYNC_EVENT, onStatus);
    return () => window.removeEventListener(NOTION_SYNC_EVENT, onStatus);
  }, []);

  const syncExisting = async () => {
    if (!getNotionSyncEndpoint()) {
      setStatus("Save your Worker URL first.");
      return;
    }
    let entries: { text: string; meaning?: string; kind?: "word" | "phrase" | "sentence" }[] = [];
    try {
      const raw = localStorage.getItem("typing-vocabulary-notebook");
      entries = raw ? JSON.parse(raw) : [];
    } catch {
      setStatus("Could not read the local notebook.");
      return;
    }
    if (!Array.isArray(entries) || entries.length === 0) {
      setStatus("There are no local entries to import.");
      return;
    }
    setSyncing(true);
    setStatus("Sending saved entries to Notion…");
    let success = 0;
    for (const entry of entries) {
      if (entry?.text && await syncEntryToNotion(entry)) success += 1;
    }
    setSyncing(false);
    setStatus(`Finished: ${success} of ${entries.length} entries synced or already in Notion.`);
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    const value = endpoint.trim();
    if (value && !/^https:\/\//i.test(value)) {
      setStatus("Please enter a secure HTTPS Worker URL.");
      return;
    }
    setNotionSyncEndpoint(value);
    setEndpoint(value);
    setSaved(Boolean(value));
    setStatus(value ? "Sync endpoint saved in this browser." : "Notion sync is turned off.");
  };

  return (
    <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-emerald-50 p-2 text-emerald-700"><Cloud size={18} /></div>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-slate-800">Notion sync</h3>
          <p className="mt-1 text-sm leading-relaxed text-slate-500">
            Add your private sync-service URL once. New saves will go to Notion automatically; the Notion secret stays on the server, not in this app.
          </p>
          <form onSubmit={save} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input type="url" value={endpoint} onChange={(event) => setEndpoint(event.target.value)}
              placeholder="https://your-worker.your-subdomain.workers.dev"
              className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-400"
              aria-label="Notion sync service URL" />
            <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700">
              <Save size={14} /> Save settings
            </button>
          </form>
          <button type="button" onClick={syncExisting} disabled={syncing || !saved}
            className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">
            <RefreshCw size={13} className={syncing ? "animate-spin" : ""} /> {syncing ? "Syncing saved entries…" : "Import existing local entries"}
          </button>
          <div className="mt-2 flex items-center gap-2 text-xs">
            {saved ? <CheckCircle2 size={14} className="text-emerald-600" /> : <AlertCircle size={14} className="text-amber-600" />}
            <span className="text-slate-500">{status || (saved ? "Endpoint configured for this browser." : "Not connected yet. Set up the Worker first.")}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
