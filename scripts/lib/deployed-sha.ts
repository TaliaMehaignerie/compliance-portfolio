// The commit the live NIST tool is serving, read from the public GitHub deployments API (no
// login; set GITHUB_TOKEN to raise the rate limit). Shared by the capture script and `verify`.
export const toolRepo = 'TaliaMehaignerie/NIST-800-53-browser';
export const toolUrl = 'https://taliamehaignerie.github.io/NIST-800-53-browser/';

const api = `https://api.github.com/repos/${toolRepo}`;

type Deployment = { sha?: unknown; statuses_url?: unknown };
type DeploymentStatus = { state?: unknown };

// `deployments` is the API's list, newest first. Returns the newest one's commit and statuses URL.
export function parseNewestDeployment(deployments: unknown): { sha: string; statusesUrl: string } {
  const newest = Array.isArray(deployments) ? (deployments[0] as Deployment | undefined) : undefined;
  if (!newest || typeof newest.sha !== 'string' || !/^[0-9a-f]{40}$/.test(newest.sha) || typeof newest.statuses_url !== 'string') {
    throw new Error(`no github-pages deployment found for ${toolRepo}`);
  }
  return { sha: newest.sha, statusesUrl: newest.statuses_url };
}

// A deployment is live only once its newest status is "success"; statuses come newest first.
export function assertDeploymentLive(statuses: unknown): void {
  const state = Array.isArray(statuses) ? (statuses[0] as DeploymentStatus | undefined)?.state : undefined;
  if (state === 'success') return;
  if (state === 'failure' || state === 'error') {
    throw new Error(`the newest ${toolRepo} deployment failed (state: ${state}), so the commit it names may not be what the site serves; fix that deploy first`);
  }
  throw new Error(`the newest ${toolRepo} deployment is not live yet (state: ${typeof state === 'string' ? state : 'unknown'}); try again once it finishes`);
}

// A deploy during a capture would mix two tool versions into one set of frames.
export function assertSameDeployment(before: string, after: string): void {
  if (before !== after) throw new Error(`the tool was redeployed during the run (${before.slice(0, 7)} to ${after.slice(0, 7)}); run it again`);
}

async function getJson(url: string, fetchImpl: typeof fetch): Promise<unknown> {
  // The token only ever goes to the GitHub API, even if a response names another host.
  if (!url.startsWith('https://api.github.com/')) throw new Error(`refusing to call ${url}: not on api.github.com`);
  const token = process.env.GITHUB_TOKEN;
  let response: Response;
  try {
    response = await fetchImpl(url, {
      signal: AbortSignal.timeout(15_000),
      headers: { accept: 'application/vnd.github+json', 'user-agent': 'portfolio-site-capture', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    });
  } catch (error) {
    throw new Error(`could not reach the GitHub API (${error instanceof Error ? error.message : String(error)})`);
  }
  if (!response.ok) {
    const limited = response.status === 403 || response.status === 429 ? ' (rate limited; set GITHUB_TOKEN to raise the limit)' : '';
    throw new Error(`GitHub API answered ${response.status} for ${url}${limited}`);
  }
  try {
    return await response.json();
  } catch {
    throw new Error(`the GitHub API answered ${url} with something that is not JSON`);
  }
}

// Throws a readable Error when the SHA cannot be read or the newest deployment is not live.
export async function fetchDeployedSha(fetchImpl: typeof fetch = fetch): Promise<string> {
  const deployments = await getJson(`${api}/deployments?environment=github-pages&per_page=1`, fetchImpl);
  const { sha, statusesUrl } = parseNewestDeployment(deployments);
  assertDeploymentLive(await getJson(`${statusesUrl}?per_page=1`, fetchImpl));
  return sha;
}
