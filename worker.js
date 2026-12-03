/* BuckBase Worker — serves the static site and one API route.
   POST /api/read-stands  { image: "data:image/jpeg;base64,..." }
   → { rows: [ { name, cells: ["3","4✓",...] } ], model }
   The image is sent to Workers AI (Cloudflare-hosted, zero data retention) and not stored. */
const MAX_BYTES = 3_500_000; // data URI length cap (~2.6 MB image)
const PROMPT = `This image is a hunting camp's stand chart: a table with one row per deer stand.
The first column is the stand name. The next columns are wind directions, usually 8 of them, each cell holding a rating number 1–5, sometimes with a check mark (✓) next to it.
Transcribe EVERY row, top to bottom, exactly as written. Do not guess or invent stands.
If the table has a header row naming the directions, return those labels in "headers"; otherwise return "headers": [].
For each cell write the number, and add "✓" right after it if that cell has a check mark (example "4✓"). Write "" for an empty cell.
Answer with JSON only, no prose, in this shape:
{"headers":["N","NE",...],"rows":[{"name":"Bear Cub","cells":["3","4✓","3","2","1","1","1","1"]}]}`;

function pickJson(text) {
  if (text && typeof text === 'object') return text;
  const s = String(text || '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('The reader did not return a table.');
  return JSON.parse(s.slice(a, b + 1));
}
function clean(j) {
  const rows = (Array.isArray(j.rows) ? j.rows : []).map(r => ({
    name: String(r.name || '').trim().slice(0, 80),
    cells: (Array.isArray(r.cells) ? r.cells : []).slice(0, 16).map(c => String(c ?? '').trim().slice(0, 6))
  })).filter(r => r.name);
  const headers = (Array.isArray(j.headers) ? j.headers : []).map(h => String(h).trim().slice(0, 12));
  return { rows, headers };
}

async function readStands(req, env) {
  if (!env.AI) return Response.json({ error: 'Photo reading is not switched on for this site (no Workers AI binding).' }, { status: 501 });
  const origin = req.headers.get('Origin');
  if (origin && new URL(origin).host !== new URL(req.url).host) return Response.json({ error: 'Not allowed.' }, { status: 403 });
  const len = +req.headers.get('Content-Length') || 0;
  if (len > MAX_BYTES + 1000) return Response.json({ error: 'That image is too large. Try a smaller photo.' }, { status: 413 });
  let body; try { body = await req.json(); } catch { return Response.json({ error: 'Bad request.' }, { status: 400 }); }
  const image = String(body.image || '');
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(image) || image.length > MAX_BYTES) return Response.json({ error: 'Send a JPEG or PNG photo.' }, { status: 400 });

  const errors = [];
  // 1) Llama 4 Scout (vision, OpenAI-style content parts)
  try {
    const out = await env.AI.run('@cf/meta/llama-4-scout-17b-16e-instruct', {
      messages: [{ role: 'user', content: [{ type: 'text', text: PROMPT }, { type: 'image_url', image_url: { url: image } }] }],
      max_tokens: 4096, temperature: 0
    });
    const r = clean(pickJson(out.response ?? out));
    if (r.rows.length) return Response.json({ ...r, model: 'llama-4-scout' });
    errors.push('no rows');
  } catch (e) { errors.push(String(e.message || e)); }
  // 2) Llama 3.2 Vision fallback (needs a one-time license acceptance on the account)
  try {
    const run = () => env.AI.run('@cf/meta/llama-3.2-11b-vision-instruct', { messages: [{ role: 'user', content: PROMPT }], image, max_tokens: 4096, temperature: 0 });
    let out;
    try { out = await run(); } catch (e) {
      if (!/agree/i.test(String(e.message || e))) throw e;
      await env.AI.run('@cf/meta/llama-3.2-11b-vision-instruct', { prompt: 'agree' });
      out = await run();
    }
    const r = clean(pickJson(out.response ?? out));
    if (r.rows.length) return Response.json({ ...r, model: 'llama-3.2-vision' });
    errors.push('no rows');
  } catch (e) { errors.push(String(e.message || e)); }
  console.log('read-stands failed', errors);
  return Response.json({ error: 'Couldn\'t read a stand table in that picture. Try a straighter, brighter photo — or type the rows in.' }, { status: 422 });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/read-stands') {
      if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
      return readStands(req, env);
    }
    if (url.pathname === '/api/health') return Response.json({ ok: true, ai: !!env.AI });
    return env.ASSETS.fetch(req);
  }
};
