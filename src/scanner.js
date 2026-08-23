import dns from 'node:dns/promises';
import net from 'node:net';
import { performance } from 'node:perf_hooks';

const USER_AGENT = 'Link-Sentinel/0.1 (+https://github.com/tamachimoon-cmd/Link-Sentinel)';
const DEFAULT_TIMEOUT_MS = 8_000;
const MAX_REDIRECTS = 5;
const MAX_PAGES = 20;
const MAX_LINKS = 120;

export function normalizeHttpUrl(rawUrl, baseUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) throw new TypeError('Informe uma URL.');
  let target;
  try { target = baseUrl ? new URL(rawUrl.trim(), baseUrl) : new URL(rawUrl.trim()); }
  catch { throw new TypeError('URL inválida.'); }
  if (!['http:', 'https:'].includes(target.protocol)) throw new TypeError('Apenas HTTP e HTTPS são aceitos.');
  target.username = ''; target.password = ''; target.hash = '';
  return target;
}

export function isPrivateIp(address) {
  if (!net.isIP(address)) return false;
  if (address === '::' || address === '::1') return true;
  const lower = address.toLowerCase();
  if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80:')) return true;
  const normalized = lower.replace(/^::ffff:/, '');
  const parts = normalized.split('.').map(Number);
  if (parts.length !== 4 || parts.some(Number.isNaN)) return false;
  const [a, b] = parts;
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

export async function assertPublicTarget(target, { allowPrivateTargets = false, lookup = dns.lookup } = {}) {
  if (allowPrivateTargets) return;
  const hostname = target.hostname.toLowerCase();
  if (hostname === 'localhost' || hostname.endsWith('.localhost')) throw new Error('Destinos locais estão bloqueados por segurança.');
  const addresses = await lookup(hostname, { all: true, verbatim: true });
  if (!addresses.length) throw new Error('Não foi possível resolver o host.');
  if (addresses.some(({ address }) => isPrivateIp(address))) throw new Error('Endereços privados ou reservados estão bloqueados por segurança.');
}

export function extractLinks(html, baseUrl) {
  if (typeof html !== 'string') return [];
  const links = [];
  const regex = /<a\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    const href = match[1] ?? match[2] ?? match[3] ?? '';
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('javascript:')) continue;
    try { links.push(normalizeHttpUrl(href, baseUrl).toString()); } catch {}
  }
  return [...new Set(links)];
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await (options.fetchImpl ?? fetch)(url, { method: 'GET', redirect: 'manual', signal: controller.signal, headers: { 'user-agent': USER_AGENT, accept: 'text/html,*/*;q=0.8' } });
  } finally { clearTimeout(timer); }
}

export async function inspectUrl(rawUrl, options = {}) {
  let target = normalizeHttpUrl(rawUrl);
  const allowPrivateTargets = options.allowPrivateTargets ?? process.env.ALLOW_PRIVATE_TARGETS === 'true';
  const visited = new Set();
  const started = performance.now();
  let redirects = 0;
  try {
    while (true) {
      if (visited.has(target.toString())) throw new Error('Loop de redirecionamento detectado.');
      visited.add(target.toString());
      await assertPublicTarget(target, { allowPrivateTargets, lookup: options.lookup });
      const response = await fetchWithTimeout(target, options);
      const location = response.headers?.get?.('location');
      if (response.status >= 300 && response.status < 400 && location) {
        redirects += 1; await response.body?.cancel?.();
        if (redirects > (options.maxRedirects ?? MAX_REDIRECTS)) throw new Error('Limite de redirecionamentos excedido.');
        target = normalizeHttpUrl(location, target); continue;
      }
      const contentType = response.headers?.get?.('content-type') ?? '';
      const html = contentType.includes('text/html') && typeof response.text === 'function' ? await response.text() : '';
      if (!html) await response.body?.cancel?.();
      return { inputUrl: normalizeHttpUrl(rawUrl).toString(), finalUrl: target.toString(), status: response.status, statusText: response.statusText ?? '', available: response.status < 400, broken: response.status >= 400, redirects, latencyMs: Math.round(performance.now() - started), contentType, html, error: null };
    }
  } catch (error) {
    return { inputUrl: normalizeHttpUrl(rawUrl).toString(), finalUrl: target.toString(), status: null, statusText: '', available: false, broken: true, redirects, latencyMs: Math.round(performance.now() - started), contentType: '', html: '', error: error?.name === 'AbortError' ? 'Tempo limite excedido.' : error.message };
  }
}

export async function scanSite(rawUrl, options = {}) {
  const root = normalizeHttpUrl(rawUrl);
  const maxPages = Math.min(Math.max(Number(options.maxPages) || 8, 1), MAX_PAGES);
  const maxLinks = Math.min(Math.max(Number(options.maxLinks) || 60, 1), MAX_LINKS);
  const queue = [root.toString()]; const queued = new Set(queue); const inspected = new Map(); const pages = [];
  while (queue.length && pages.length < maxPages && inspected.size < maxLinks) {
    const current = queue.shift();
    const result = await inspectUrl(current, options); inspected.set(current, result); pages.push({ url: current, status: result.status, linksFound: 0 });
    if (!result.html || result.broken) continue;
    const links = extractLinks(result.html, result.finalUrl).slice(0, maxLinks); pages[pages.length - 1].linksFound = links.length;
    for (const link of links) {
      if (inspected.size >= maxLinks) break;
      if (!inspected.has(link)) inspected.set(link, await inspectUrl(link, options));
      const linkUrl = new URL(link);
      if (linkUrl.origin === root.origin && !queued.has(link) && pages.length + queue.length < maxPages) {
        const candidate = inspected.get(link);
        if (candidate?.html && !candidate.broken) { queue.push(link); queued.add(link); }
      }
    }
  }
  const results = [...inspected.values()].map(({ html, ...item }) => item);
  const summary = { checked: results.length, ok: results.filter(item => item.status && item.status < 300).length, redirected: results.filter(item => item.redirects > 0).length, broken: results.filter(item => item.broken).length, external: results.filter(item => new URL(item.finalUrl).origin !== root.origin).length, internal: results.filter(item => new URL(item.finalUrl).origin === root.origin).length, averageLatencyMs: results.length ? Math.round(results.reduce((sum, item) => sum + item.latencyMs, 0) / results.length) : 0 };
  return { rootUrl: root.toString(), scannedAt: new Date().toISOString(), summary, pages, results };
}
