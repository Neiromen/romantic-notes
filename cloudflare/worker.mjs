const siteOrigin = "https://neiromen.github.io";
const maxBytes = 256 * 1024;
const uuid = /^[a-f0-9-]{36}$/i;
const encoder = new TextEncoder();

function boundedText(value, length) {
  return typeof value === "string" && value.length <= length;
}

function validPages(pages) {
  if (!Array.isArray(pages) || pages.length > 2000) return false;
  const ids = new Set();
  return pages.every((page) => {
    if (page === null) return true;
    if (!page || typeof page.id !== "string" || !uuid.test(page.id) || ids.has(page.id)) return false;
    ids.add(page.id);
    if (!boundedText(page.title, 60) || !boundedText(page.note, 400) || !Array.isArray(page.tasks)) return false;
    return page.tasks.every((task) => {
      if (!task || typeof task.id !== "string" || !uuid.test(task.id) || ids.has(task.id)) return false;
      ids.add(task.id);
      return boundedText(task.title, 120) && typeof task.done === "boolean";
    });
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const headers = {
      "Cache-Control": "no-store",
      "Vary": "Origin",
      "Access-Control-Allow-Origin": siteOrigin,
      "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
    };
    const json = (body, status = 200) => Response.json(body, { status, headers });
    if (new URL(request.url).pathname !== "/notebook") return json({ error: "Not found" }, 404);
    if (origin && origin !== siteOrigin) return json({ error: "Origin not allowed" }, 403);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    const credentials = encoder.encode(request.headers.get("Authorization") ?? "");
    const expected = encoder.encode(`Bearer ${env.NOTEBOOK_KEY}`);
    if (!env.NOTEBOOK_KEY || credentials.length !== expected.length ||
        !crypto.subtle.timingSafeEqual(credentials, expected)) {
      return json({ error: "Invalid notebook key" }, 401);
    }

    if (request.method === "GET") {
      const state = await env.DB.prepare("SELECT version, pages FROM notebook WHERE id = 1").first();
      return json({ version: state.version, pages: JSON.parse(state.pages) });
    }
    if (request.method !== "PUT") return json({ error: "Method not allowed" }, 405);

    // Bound the streamed request before parsing it.
    const reader = request.body?.getReader();
    if (!reader) return json({ error: "Missing body" }, 400);
    const decoder = new TextDecoder();
    let bytes = 0;
    let body = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        return json({ error: "Notebook is too large" }, 413);
      }
      body += decoder.decode(value, { stream: true });
    }
    let state;
    try {
      state = JSON.parse(body + decoder.decode());
    } catch {
      return json({ error: "Invalid JSON" }, 400);
    }
    if (!Number.isSafeInteger(state?.version) || state.version < 0 || !validPages(state.pages)) {
      return json({ error: "Invalid notebook" }, 400);
    }
    const result = await env.DB.prepare(
      "UPDATE notebook SET pages = ?, version = version + 1 WHERE id = 1 AND version = ?",
    ).bind(JSON.stringify(state.pages), state.version).run();
    if (result.meta.changes === 0) return json({ error: "Notebook has changed" }, 409);
    return json({ version: state.version + 1 });
  },
};
