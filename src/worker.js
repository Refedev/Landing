// Cloudflare Worker: kısayollar (/gh, /ig, /needit, /go/*), /api/* uç noktaları + statik dosyalar (env.ASSETS)
const ALLOWED_ROOTS = ['refe33d.space'];
const TIMEOUT_MS = 5000;
const MAX_NOTES = 24;

const SHORT_LINKS = {
  '/gh': 'https://github.com/Refedev',
  '/go/gh': 'https://github.com/Refedev',
  '/go/github': 'https://github.com/Refedev',
  '/ig': 'https://instagram.com/refe33d',
  '/go/ig': 'https://instagram.com/refe33d',
  '/go/instagram': 'https://instagram.com/refe33d',
  '/needit': 'https://needit.refe33d.space/',
  '/go/needit': 'https://needit.refe33d.space/'
};

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

// SITE_KV bağlı değilse izolat belleğinde geçici yedek depolama + hız sınırlama
const mem = {
  visits: 1,
  claps: 0,
  notes: null
};
const rateMap = new Map();

function getSeedNotes() {
  return [{
    id: 'seed-1',
    name: 'refe33d',
    msg: 'Hoş geldin! Duvara kısa bir iz bırakabilirsin.',
    ts: Date.UTC(2026, 11, 15, 10, 0, 0)
  }];
}

function isAllowedHost(host) {
  const h = host.toLowerCase();
  return ALLOWED_ROOTS.some(root => h === root || h.endsWith('.' + root));
}

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS,
      ...extraHeaders
    }
  });
}

function clientIp(request) {
  return (request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'local').split(',')[0].trim();
}

function checkRate(key, maxHits, windowMs) {
  const now = Date.now();
  const prev = rateMap.get(key);
  if (!prev || now > prev.resetAt) {
    rateMap.set(key, { count: 1, resetAt: now + windowMs });
    if (rateMap.size > 500) {
      for (const [k, v] of rateMap) if (now > v.resetAt) rateMap.delete(k);
    }
    return true;
  }
  if (prev.count >= maxHits) return false;
  prev.count++;
  return true;
}

function cleanText(s, maxLen) {
  return String(s || '').replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

async function readBodyJson(request) {
  try {
    const raw = await request.text();
    if (!raw || raw.length > 8192) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function pingTarget(url) {
  const ctrl = new AbortController();
  const tm = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    let res = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: ctrl.signal,
      headers: { 'User-Agent': 'refe33d-status-check/1.0' }
    });
    if (res.status === 405 || res.status === 501) {
      try { await res.body?.cancel(); } catch (_) { }
      res = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        signal: ctrl.signal,
        headers: { 'User-Agent': 'refe33d-status-check/1.0' }
      });
    }
    try { await res.body?.cancel(); } catch (_) { }
    clearTimeout(tm);
    const online = (res.status >= 200 && res.status < 400) || res.status === 401 || res.status === 403;
    return { online, status: res.status };
  } catch (_) {
    clearTimeout(tm);
    return { online: false, status: 0 };
  }
}

async function handleGithub(reqUrl, env, ctx) {
  const user = (reqUrl.searchParams.get('user') || 'Refedev').trim();
  if (!/^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(user)) {
    return json({ error: 'invalid_user' }, 400);
  }
  const limRaw = Number(reqUrl.searchParams.get('limit') || 4);
  const limit = Math.max(1, Math.min(12, Number.isFinite(limRaw) ? Math.floor(limRaw) : 4));

  const cache = (typeof caches !== 'undefined' && caches.default) ? caches.default : null;
  const cacheKey = new Request(`https://cache.internal/github/${user.toLowerCase()}?limit=${limit}`);
  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
  }

  const headers = {
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'refe33d-space-worker/1.0'
  };
  if (env?.GITHUB_TOKEN) headers['Authorization'] = `Bearer ${env.GITHUB_TOKEN}`;

  try {
    const r = await fetch(`https://api.github.com/users/${encodeURIComponent(user)}/repos?per_page=100&sort=pushed`, { headers });
    if (!r.ok) {
      try { await r.body?.cancel(); } catch (_) { }
      return json({ error: 'github_upstream', status: r.status }, 502);
    }
    const all = await r.json();
    if (!Array.isArray(all)) return json({ error: 'invalid_payload' }, 502);

    const own = all.filter(x => !x.fork && !x.archived && String(x.html_url || '').startsWith('https://github.com/'));
    const langCount = {};
    let totalStars = 0;
    let lastPush = '';

    for (const x of own) {
      totalStars += (x.stargazers_count || 0);
      if (x.language) langCount[x.language] = (langCount[x.language] || 0) + 1;
      if (x.pushed_at && (!lastPush || x.pushed_at > lastPush)) lastPush = x.pushed_at;
    }

    const langs = Object.entries(langCount).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]).join(' · ');
    const repos = own
      .filter(x => x.name.toLowerCase() !== user.toLowerCase())
      .sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0) || new Date(b.pushed_at) - new Date(a.pushed_at))
      .slice(0, limit)
      .map(x => {
        const hp = String(x.homepage || '').trim();
        return {
          tag: String(x.language || 'repo').toLowerCase(),
          title: x.name,
          desc: String(x.description || '').slice(0, 120),
          stars: x.stargazers_count || 0,
          stack: Array.isArray(x.topics) ? x.topics.slice(0, 3) : [],
          url: x.html_url,
          demo: /^https?:\/\//i.test(hp) ? hp : ''
        };
      });

    const res = json({
      repos,
      stats: { count: own.length, stars: totalStars, langs, lastPush }
    }, 200, { 'Cache-Control': 'public, max-age=3600' });

    if (cache) {
      const copy = res.clone();
      if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(cache.put(cacheKey, copy));
      else await cache.put(cacheKey, copy);
    }
    return res;
  } catch (err) {
    console.error(JSON.stringify({ event: 'github_error', error: err instanceof Error ? err.message : String(err) }));
    return json({ error: 'github_fetch_failed' }, 502);
  }
}

async function readPulse(env) {
  if (env?.SITE_KV) {
    const [vRaw, cRaw] = await Promise.all([
      env.SITE_KV.get('pulse:visits'),
      env.SITE_KV.get('pulse:claps')
    ]);
    return { visits: Math.max(0, Number(vRaw) || 0), claps: Math.max(0, Number(cRaw) || 0), persistent: true };
  }
  return { visits: mem.visits, claps: mem.claps, persistent: false };
}

async function handlePulse(request, reqUrl, env) {
  if (request.method === 'GET') {
    const state = await readPulse(env);
    if (reqUrl.searchParams.get('hit') === '1') {
      state.visits += 1;
      if (env?.SITE_KV) await env.SITE_KV.put('pulse:visits', String(state.visits));
      else mem.visits = state.visits;
    }
    return json(state, 200);
  }
  if (request.method === 'POST') {
    if (!checkRate('clap:' + clientIp(request), 15, 60_000)) {
      return json({ error: 'rate_limited' }, 429);
    }
    const state = await readPulse(env);
    state.claps += 1;
    if (env?.SITE_KV) await env.SITE_KV.put('pulse:claps', String(state.claps));
    else mem.claps = state.claps;
    return json(state, 200);
  }
  return json({ error: 'method_not_allowed' }, 405);
}

async function readNotes(env) {
  if (env?.SITE_KV) {
    const raw = await env.SITE_KV.get('guestbook:v1', 'json');
    if (Array.isArray(raw) && raw.length) return raw;
    return getSeedNotes();
  }
  if (!mem.notes) mem.notes = getSeedNotes();
  return mem.notes;
}

async function handleGuestbook(request, env) {
  const persistent = Boolean(env?.SITE_KV);
  if (request.method === 'GET') {
    const notes = await readNotes(env);
    return json({ notes, persistent }, 200);
  }
  if (request.method === 'POST') {
    const body = await readBodyJson(request);
    if (!body) return json({ error: 'invalid_json' }, 400);
    if (cleanText(body.hp, 40)) {
      const notes = await readNotes(env);
      return json({ ok: true, notes, persistent }, 200);
    }
    const name = cleanText(body.name, 24);
    const msg = cleanText(body.msg, 140);
    if (name.length < 2 || msg.length < 2) {
      return json({ error: 'validation_failed' }, 400);
    }
    if (!checkRate('gb:' + clientIp(request), 1, 25_000)) {
      return json({ error: 'rate_limited' }, 429);
    }
    const note = {
      id: typeof crypto?.randomUUID === 'function' ? crypto.randomUUID() : String(Date.now()),
      name,
      msg,
      ts: Date.now()
    };
    const prev = await readNotes(env);
    const notes = [note, ...prev].slice(0, MAX_NOTES);
    if (env?.SITE_KV) await env.SITE_KV.put('guestbook:v1', JSON.stringify(notes));
    else mem.notes = notes;
    console.log(JSON.stringify({ event: 'guestbook', name, ts: note.ts }));
    return json({ ok: true, note, notes, persistent }, 201);
  }
  return json({ error: 'method_not_allowed' }, 405);
}

async function handleContact(request, env) {
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const body = await readBodyJson(request);
  if (!body) return json({ error: 'invalid_json' }, 400);
  if (cleanText(body.hp, 40)) return json({ ok: true, delivered: false }, 200);
  const name = cleanText(body.name, 40);
  const from = cleanText(body.from, 80);
  const msg = cleanText(body.msg, 600);
  if (name.length < 2 || msg.length < 3) {
    return json({ error: 'validation_failed' }, 400);
  }
  if (!checkRate('msg:' + clientIp(request), 1, 45_000)) {
    return json({ error: 'rate_limited' }, 429);
  }

  const ts = Date.now();
  console.log(JSON.stringify({ event: 'contact', name, from, msg, ts }));

  const tasks = [];
  if (env?.SITE_KV) {
    tasks.push(env.SITE_KV.put(`inbox:${ts}`, JSON.stringify({ name, from, msg, ts }), { expirationTtl: 2_592_000 }));
  }
  let delivered = false;
  if (env?.DISCORD_WEBHOOK) {
    delivered = true;
    tasks.push(fetch(env.DISCORD_WEBHOOK, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: `**refe33d.space mesajı**\n**Kimden:** ${name}${from ? ` (${from})` : ''}\n**Mesaj:** ${msg}`
      })
    }).then(r => { try { r.body?.cancel(); } catch (_) { } }).catch(() => { }));
  }
  if (env?.TELEGRAM_BOT_TOKEN && env?.TELEGRAM_CHAT_ID) {
    delivered = true;
    tasks.push(fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: env.TELEGRAM_CHAT_ID,
        text: `refe33d.space mesajı\nKimden: ${name}${from ? ` (${from})` : ''}\nMesaj: ${msg}`
      })
    }).then(r => { try { r.body?.cancel(); } catch (_) { } }).catch(() => { }));
  }
  if (tasks.length) await Promise.all(tasks);

  return json({ ok: true, delivered }, 200);
}

export default {
  async fetch(request, env, ctx) {
    const reqUrl = new URL(request.url);
    const cleanPath = reqUrl.pathname.length > 1 ? reqUrl.pathname.replace(/\/+$/, '').toLowerCase() : reqUrl.pathname;

    if (SHORT_LINKS[cleanPath]) {
      return Response.redirect(SHORT_LINKS[cleanPath], 302);
    }

    if (reqUrl.pathname.startsWith('/api/') && request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (reqUrl.pathname === '/api/status') {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return json({ online: false, error: 'method_not_allowed' }, 405);
      }
      const raw = (reqUrl.searchParams.get('url') || '').trim();
      let target;
      try {
        target = new URL(raw);
      } catch {
        return json({ online: false, error: 'invalid_url' }, 400);
      }
      if (target.protocol !== 'https:' && target.protocol !== 'http:') {
        return json({ online: false, error: 'invalid_protocol' }, 400);
      }
      if (!isAllowedHost(target.hostname)) {
        return json({ online: false, error: 'host_not_allowed' }, 403);
      }
      if (target.hostname === reqUrl.hostname && target.pathname.startsWith('/api/')) {
        return json({ online: false, error: 'loop_blocked' }, 400);
      }
      const result = await pingTarget(target.toString());
      return json(result, 200);
    }

    if (reqUrl.pathname === '/api/github') {
      if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);
      return handleGithub(reqUrl, env, ctx);
    }

    if (reqUrl.pathname === '/api/pulse') {
      return handlePulse(request, reqUrl, env);
    }

    if (reqUrl.pathname === '/api/guestbook') {
      return handleGuestbook(request, env);
    }

    if (reqUrl.pathname === '/api/contact') {
      return handleContact(request, env);
    }

    return env.ASSETS.fetch(request);
  }
};
