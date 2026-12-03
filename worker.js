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

/* ---------- shared camp data (D1) — only reachable through Cloudflare Access ---------- */
async function who(req, ctx) {
  let email = req.headers.get('Cf-Access-Authenticated-User-Email');
  if (!email && ctx && ctx.access) { try { email = (await ctx.access.getIdentity())?.email; } catch {} }
  const viaAccess = !!(ctx && ctx.access) || !!req.headers.get('Cf-Access-Jwt-Assertion');
  return viaAccess && email ? String(email).toLowerCase() : null;
}
const J = (o, status = 200) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store' } });
const clip = (v, n) => v == null ? null : String(v).slice(0, n);
const LABELS = new Set(['Buck','Doe','Deer','Fawn','Hog','Turkey','Coyote','Raccoon','Bobcat','Fox','Bear','People','Other','Nothing']);

async function tagsApi(req, env, ctx) {
  if (!env.DB) return J({ error: 'Shared database is not connected.' }, 501);
  const me = await who(req, ctx);
  if (!me) return J({ error: 'Sign in through Cloudflare Access to share tags.' }, 401);
  if (req.method === 'GET') {
    const [t, d, b] = await env.DB.batch([
      env.DB.prepare('SELECT photo_id,labels,points,buck_name,unsure,note,ai_s,cam,night,by,at FROM tags'),
      env.DB.prepare('SELECT photo_id,bucks,does,deer,points,conf FROM ai_deer WHERE err IS NULL'),
      env.DB.prepare('SELECT name,notes,by,at FROM bucks ORDER BY name'),
    ]);
    return J({ me, tags: t.results.map(r => ({ ...r, labels: JSON.parse(r.labels || '[]') })), deer: d.results, bucks: b.results });
  }
  if (req.method !== 'POST') return J({ error: 'Method not allowed' }, 405);
  let x; try { x = await req.json(); } catch { return J({ error: 'Bad request' }, 400); }
  const at = new Date().toISOString();
  if (x.buck) { // add / update a named buck
    const name = clip(String(x.buck.name || '').trim(), 40); if (!name) return J({ error: 'Name required' }, 400);
    await env.DB.prepare('INSERT INTO bucks(name,notes,by,at) VALUES(?,?,?,?) ON CONFLICT(name) DO UPDATE SET notes=excluded.notes,at=excluded.at')
      .bind(name, clip(x.buck.notes, 400), me, at).run();
    return J({ ok: true });
  }
  const id = clip(x.photo_id, 120); if (!id) return J({ error: 'photo_id required' }, 400);
  const labels = (Array.isArray(x.labels) ? x.labels : []).filter(l => LABELS.has(l)).slice(0, 6);
  if (!labels.length && !x.unsure) { await env.DB.prepare('DELETE FROM tags WHERE photo_id=?').bind(id).run(); return J({ ok: true, deleted: true }); }
  const pts = Number.isInteger(x.points) && x.points >= 0 && x.points <= 30 ? x.points : null;
  await env.DB.prepare(`INSERT INTO tags(photo_id,labels,points,buck_name,unsure,note,ai_s,cam,night,by,at) VALUES(?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(photo_id) DO UPDATE SET labels=excluded.labels,points=excluded.points,buck_name=excluded.buck_name,unsure=excluded.unsure,note=excluded.note,ai_s=COALESCE(tags.ai_s,excluded.ai_s),cam=excluded.cam,night=excluded.night,by=excluded.by,at=excluded.at`)
    .bind(id, JSON.stringify(labels), pts, clip(x.buck_name, 40), x.unsure ? 1 : 0, clip(x.note, 300), clip(x.ai_s, 20), clip(x.cam, 40), x.night ? 1 : 0, me, at).run();
  if (x.buck_name) await env.DB.prepare('INSERT OR IGNORE INTO bucks(name,notes,by,at) VALUES(?,?,?,?)').bind(clip(x.buck_name, 40), null, me, at).run();
  return J({ ok: true });
}

/* ---------- hourly: buck or doe? (Workers AI free daily allowance, deer photos only) ---------- */
const DEER_PROMPT = `This is a trail camera photo (often black-and-white infrared at night). Count the white-tailed deer.
A buck has antlers. A doe has none. If you cannot see the head clearly enough to tell, count it as unknown.
Answer with JSON only: {"bucks":0,"does":0,"unknown":0,"max_points":null,"confidence":0.0}
"max_points" = your best count of antler points on the biggest buck, or null if you can't tell. "confidence" from 0 to 1.`;
function b64(buf) { let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
async function deerPass(env, limit = 15) {
  if (!env.DB || !env.AI || !env.ASSETS) return;
  const get = p => env.ASSETS.fetch(new Request('https://assets.local/' + p));
  const [ai, sync] = await Promise.all([get('data/tactacam/ai.json').then(r => r.ok ? r.json() : null), get('data/tactacam/sync.json').then(r => r.ok ? r.json() : null)]);
  if (!ai || !sync) return;
  const done = new Set((await env.DB.prepare("SELECT photo_id FROM ai_deer WHERE err IS NULL OR at > strftime('%Y-%m-%dT%H:%M:%fZ','now','-1 day')").all()).results.map(r => r.photo_id));
  const todo = sync.photos.filter(p => p.thumb && !done.has(p.id) && ai.photos[p.id] && ai.photos[p.id].s === 'Deer')
    .sort((a, b) => String(b.taken).localeCompare(String(a.taken))).slice(0, limit);
  for (const p of todo) {
    const at = new Date().toISOString();
    try {
      const img = await get('data/tactacam/' + p.thumb); if (!img.ok) continue;
      const out = await env.AI.run('@cf/meta/llama-4-scout-17b-16e-instruct', {
        messages: [{ role: 'user', content: [{ type: 'text', text: DEER_PROMPT }, { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + b64(await img.arrayBuffer()) } }] }],
        max_tokens: 120, temperature: 0 });
      const t = typeof out.response === 'object' ? out.response : JSON.parse(String(out.response).slice(String(out.response).indexOf('{'), String(out.response).lastIndexOf('}') + 1));
      const n = k => Math.max(0, Math.min(30, parseInt(t[k]) || 0));
      await env.DB.prepare('INSERT OR REPLACE INTO ai_deer(photo_id,bucks,does,deer,points,conf,model,at,err) VALUES(?,?,?,?,?,?,?,?,NULL)')
        .bind(p.id, n('bucks'), n('does'), n('unknown'), t.max_points == null ? null : n('max_points'), Math.max(0, Math.min(1, +t.confidence || 0)), 'llama-4-scout', at).run();
    } catch (e) {
      const msg = String(e && e.message || e);
      if (/4006|neurons|allocation|quota|limit/i.test(msg)) { console.log('Daily free AI allowance used up; resuming next run'); return; }
      await env.DB.prepare('INSERT OR REPLACE INTO ai_deer(photo_id,at,err) VALUES(?,?,?)').bind(p.id, at, msg.slice(0, 200)).run();
    }
  }
}

export default {
  async scheduled(event, env, ctx) { ctx.waitUntil(deerPass(env)); },
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname === '/api/tags') return tagsApi(req, env, ctx);
    if (url.pathname === '/api/read-stands') {
      if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
      return readStands(req, env);
    }
    if (url.pathname === '/api/health') return Response.json({ ok: true, ai: !!env.AI });
    return env.ASSETS.fetch(req);
  }
};
