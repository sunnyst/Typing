# Notion sync for the Typing app

The GitHub Pages app is static, so it must not contain a Notion API token. This Cloudflare Worker keeps the token server-side and accepts saves from https://sunnyst.github.io.

## 1. Create the Worker

1. Sign in to Cloudflare and open Workers & Pages.
2. Create a Worker named typing-notion-sync.
3. Replace its starter code with cloudflare-worker/notion-sync.js from this repository and deploy it.

## 2. Create a Notion integration token

1. Open https://www.notion.so/profile/integrations and create an internal integration.
2. Copy its secret token. Do not put it in GitHub files or the app.
3. Open the 생활영어 단어뭉치 database in Notion, use the Connections menu, and connect the integration.

## 3. Add Worker secrets

In the Worker settings, open Settings → Variables and Secrets and add:

- NOTION_TOKEN — the integration secret token (mark as Secret).
- NOTION_DATA_SOURCE_ID — 431c9ea1-fa75-81f5-8f8a-000b367f3f2d

Redeploy the Worker after changing secrets if prompted. The Worker uses Notion API version 2025-09-03.

## 4. Connect the app

1. Open https://sunnyst.github.io/Typing/
2. Select Vocabulary notebook.
3. In Notion sync, paste the Worker URL (for example, https://typing-notion-sync.your-subdomain.workers.dev) and save.
4. Save a test word from the dictionary popup. Confirm it appears in the Notion database.

The app keeps its existing local notebook and also sends new saves to Notion when the Worker URL is configured. The Worker checks for an exact matching expression first, so repeated saves do not create duplicate rows.

## Notes

- The Worker accepts requests only from the published GitHub Pages origin.
- The API token stays in Cloudflare, never in the browser bundle.
- The Worker currently syncs new saves and definition text; examples, translations, and pattern tips can be filled in and organized in Notion.
