// Cloudflare Worker: /api/status uç noktası + statik dosyalar (env.ASSETS)
const ALLOWED_ROOTS = ['refe33d.space'];
const TIMEOUT_MS = 5000;

function isAllowedHost(host) {
  const h = host.toLowerCase();
  return ALLOWED_ROOTS.some(root => h === root || h.endsWith('.' + root));
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

async function pingTarget(url) {
  const ctrl = new AbortController();
  const tm = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  const t0 = Date.now();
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
    const online = res.status >= 200 && res.status < 500;
    return {
      online,
      status: res.status,
      ms: online ? Math.max(1, Date.now() - t0) : null
    };
  } catch (_) {
    clearTimeout(tm);
    return { online: false, status: 0, ms: null };
  }
}

export default {
  async fetch(request, env) {
    const reqUrl = new URL(request.url);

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

    return env.ASSETS.fetch(request);
  }
};
