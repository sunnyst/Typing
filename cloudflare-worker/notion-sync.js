const ALLOWED_ORIGIN = "https://sunnyst.github.io";

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const headers = {
      "Access-Control-Allow-Origin": origin === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : "null",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Content-Type": "application/json; charset=utf-8",
      "Vary": "Origin",
    };
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (origin && origin !== ALLOWED_ORIGIN) return json({ ok: false, error: "Origin not allowed" }, 403, headers);
    if (request.method !== "POST") return json({ ok: false, error: "Use POST" }, 405, headers);
    if (!env.NOTION_TOKEN || !env.NOTION_DATA_SOURCE_ID) return json({ ok: false, error: "Worker secrets are not configured" }, 500, headers);

    let body;
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400, headers); }
    const text = String(body.text || "").trim();
    const meaning = String(body.meaning || "").trim();
    const kind = String(body.kind || (text.includes(" ") ? "phrase" : "word")).toLowerCase();
    if (!text || text.length > 500) return json({ ok: false, error: "Expression must be 1–500 characters" }, 400, headers);

    const notionHeaders = {
      "Authorization": "Bearer " + env.NOTION_TOKEN,
      "Notion-Version": "2025-09-03",
      "Content-Type": "application/json",
    };
    try {
      const query = await fetch("https://api.notion.com/v1/data_sources/" + env.NOTION_DATA_SOURCE_ID + "/query", {
        method: "POST", headers: notionHeaders,
        body: JSON.stringify({ page_size: 1, filter: { property: "표현", title: { equals: text } } }),
      });
      const queryData = await query.json();
      if (!query.ok) return json({ ok: false, error: queryData.message || "Notion duplicate check failed" }, 502, headers);
      if (queryData.results?.length) return json({ ok: true, duplicate: true }, 200, headers);

      const notionKind = kind === "sentence" ? "Sentence" : kind === "phrase" ? "Phrase" : "Word";
      const properties = {
        "표현": { title: [{ text: { content: text } }] },
        "종류": { select: { name: notionKind } },
        "출처": { select: { name: "Typing app" } },
        "학습 상태": { select: { name: "To learn" } },
        "저장일": { date: { start: new Date().toISOString().slice(0, 10) } },
      };
      if (meaning) properties["뜻"] = { rich_text: [{ text: { content: meaning.slice(0, 2000) } }] };
      const created = await fetch("https://api.notion.com/v1/pages", {
        method: "POST", headers: notionHeaders,
        body: JSON.stringify({ parent: { type: "data_source_id", data_source_id: env.NOTION_DATA_SOURCE_ID }, properties }),
      });
      const createdData = await created.json();
      if (!created.ok) return json({ ok: false, error: createdData.message || "Notion save failed" }, 502, headers);
      return json({ ok: true, duplicate: false, url: createdData.url }, 200, headers);
    } catch {
      return json({ ok: false, error: "Could not connect to Notion API" }, 502, headers);
    }
  },
};
function json(data, status, headers) {
  return new Response(JSON.stringify(data), { status, headers });
}
