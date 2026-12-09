import { supabase, hasSupabase } from "@/lib/supabase";

export interface StoredRecord {
  id: string;
  paragraph_index: number;
  wpm: number;
  accuracy: number;
  created_at: string;
}

const CACHE_KEY = "typing_results_cache";

function readCache(): StoredRecord[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as StoredRecord[]) : [];
  } catch {
    return [];
  }
}

function writeCache(rows: StoredRecord[]) {
  localStorage.setItem(CACHE_KEY, JSON.stringify(rows.slice(0, 100)));
}

export async function saveRecord(
  rec: Omit<StoredRecord, "id" | "created_at"> & { errors: number; duration_seconds: number }
): Promise<boolean> {
  const local: StoredRecord = {
    ...rec,
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
  };
  const rows = readCache();
  rows.unshift(local);
  writeCache(rows);

  if (!hasSupabase || !supabase) return true;
  const { error } = await supabase.from("typing_results").insert({
    paragraph_index: rec.paragraph_index,
    wpm: rec.wpm,
    accuracy: rec.accuracy,
    errors: rec.errors,
    duration_seconds: rec.duration_seconds,
  });
  return !error;
}

export async function loadRecords(): Promise<{ best: StoredRecord | null; recent: StoredRecord[] }> {
  if (hasSupabase && supabase) {
    const [bestRes, recentRes] = await Promise.all([
      supabase.from("typing_results").select("*").order("wpm", { ascending: false }).limit(1),
      supabase.from("typing_results").select("*").order("created_at", { ascending: false }).limit(8),
    ]);
    if (!bestRes.error && !recentRes.error) {
      const best = (bestRes.data as StoredRecord[])[0] ?? null;
      const recent = (recentRes.data as StoredRecord[]) ?? [];
      if (best || recent.length) return { best, recent };
    }
  }
  const rows = readCache();
  const best = rows.reduce<StoredRecord | null>(
    (acc, r) => (!acc || r.wpm > acc.wpm ? r : acc),
    null
  );
  return { best, recent: rows.slice(0, 8) };
}
