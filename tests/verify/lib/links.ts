// Link checks over built HTML. Internal links resolve against the build folder; external links
// are fetched. All failures are readable strings naming the page and the URL.

export type LinkRef = { tag: string; attr: string; value: string };

export type SiteFiles = {
  exists(path: string): boolean; // path relative to the build folder, e.g. 'compliance/index.html'
  read(path: string): string | undefined;
};

function decodeEntities(value: string): string {
  return value.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}

export function extractLinks(html: string): LinkRef[] {
  const links: LinkRef[] = [];
  for (const tagMatch of html.matchAll(/<(a|link|img|script|source|video|audio|iframe|form|area)\b([^>]*)>/gi)) {
    const tag = tagMatch[1]!.toLowerCase();
    for (const attrMatch of tagMatch[2]!.matchAll(/\s(href|src|action|poster|srcset)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
      const attr = attrMatch[1]!.toLowerCase();
      const raw = decodeEntities(attrMatch[2] ?? attrMatch[3] ?? '');
      const values = attr === 'srcset' ? raw.split(',').map((s) => s.trim().split(/\s+/)[0]!) : [raw];
      for (const value of values) if (value) links.push({ tag, attr, value });
    }
  }
  return links;
}

export function externalLinks(html: string): string[] {
  return [...new Set(extractLinks(html).filter((l) => l.tag === 'a' && /^https?:\/\//i.test(l.value)).map((l) => l.value))];
}

function hasId(html: string, id: string): boolean {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\s(?:id|name)\\s*=\\s*(?:"${escaped}"|'${escaped}')`).test(html);
}

const fakeOrigin = 'http://site.invalid';

// `route` is the page's path below `base` ('' or 'compliance/'). Returns one string per broken link.
export function checkInternalLinks(options: { route: string; html: string; base: string; files: SiteFiles }): string[] {
  const { route, html, base, files } = options;
  const pagePath = `${base}${route}`;
  const pageUrl = new URL(pagePath, fakeOrigin);
  const failures: string[] = [];
  const fail = (value: string, why: string) => failures.push(`page ${pagePath}: link "${value}" ${why}`);

  for (const { value } of extractLinks(html)) {
    let target: URL;
    try {
      target = new URL(value, pageUrl);
    } catch {
      fail(value, 'is not a valid URL');
      continue;
    }
    if (target.origin !== fakeOrigin) continue; // external, mailto:, data: ...
    if (!target.pathname.startsWith(base)) {
      fail(value, `does not carry the base "${base}"`);
      continue;
    }
    let relative: string;
    let id: string;
    try {
      relative = decodeURIComponent(target.pathname.slice(base.length));
      id = decodeURIComponent(target.hash.slice(1));
    } catch {
      fail(value, 'has a malformed percent-escape');
      continue;
    }
    const candidates = relative === '' || relative.endsWith('/') ? [`${relative}index.html`] : [relative, `${relative}/index.html`];
    const file = candidates.find((c) => files.exists(c));
    if (!file) {
      fail(value, `points to a file that does not exist (${candidates[0]})`);
      continue;
    }
    if (id && id.toLowerCase() !== 'top' && file.endsWith('.html')) {
      const targetHtml = file === `${route}index.html` ? html : files.read(file);
      if (targetHtml === undefined || !hasId(targetHtml, id)) fail(value, `points to #${id}, which does not exist in ${file}`);
    }
  }
  return failures;
}

// LinkedIn answers automated requests with 999 (or 403) whatever the profile, so for linkedin.com
// alone those two statuses count as reachable. Every other host and status still fails.
function isLinkedIn(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === 'linkedin.com' || host.endsWith('.linkedin.com');
  } catch {
    return false;
  }
}

// HEAD first, then GET; a non-2xx answer or a timeout (10s) fails the link.
export async function checkExternalLink(
  url: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 10_000,
): Promise<string | null> {
  let status = 0;
  let error = '';
  for (const method of ['HEAD', 'GET'] as const) {
    try {
      const res = await fetchImpl(url, { method, redirect: 'follow', signal: AbortSignal.timeout(timeoutMs) });
      await res.body?.cancel().catch(() => {});
      if (res.ok) return null;
      status = res.status;
      error = '';
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }
  if (isLinkedIn(url) && !error && (status === 999 || status === 403)) return null;
  return `external link ${url} failed: ${error || `HTTP ${status}`}`;
}
