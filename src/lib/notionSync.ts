export interface NotionSyncEntry {
  text: string;
  meaning?: string;
  kind?: "word" | "phrase" | "sentence";
}

const ENDPOINT_KEY = "typing-notion-sync-endpoint";
export const NOTION_SYNC_EVENT = "typing-notion-sync-status";

export function getNotionSyncEndpoint(): string {
  try {
    return localStorage.getItem(ENDPOINT_KEY)?.trim() ?? "";
  } catch {
    return "";
  }
}

export function setNotionSyncEndpoint(value: string): void {
  localStorage.setItem(ENDPOINT_KEY, value.trim().replace(/\/$/, ""));
}

export async function syncEntryToNotion(entry: NotionSyncEntry): Promise<boolean> {
  const endpoint = getNotionSyncEndpoint();
  if (!endpoint) return false;
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: entry.text.trim(),
        meaning: entry.meaning?.trim() ?? "",
        kind: entry.kind ?? (entry.text.includes(" ") ? "phrase" : "word"),
      }),
    });
    const data = await response.json().catch(() => ({}));
    const ok = response.ok && data?.ok === true;
    window.dispatchEvent(new CustomEvent(NOTION_SYNC_EVENT, {
      detail: {
        ok,
        text: entry.text,
        message: ok ? (data.duplicate ? "Already in Notion" : "Saved to Notion") : (data.error ?? "Could not sync to Notion"),
      },
    }));
    return ok;
  } catch {
    window.dispatchEvent(new CustomEvent(NOTION_SYNC_EVENT, {
      detail: { ok: false, text: entry.text, message: "Could not reach Notion sync service" },
    }));
    return false;
  }
}
