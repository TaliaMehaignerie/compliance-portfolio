import { test, expect } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { demoBeatIds, frameFileName, staleFrames, validateManifest, type DemoManifest } from '../../src/config/demo-beats.ts';
import { checkDashboardRose, checkHardBlock, checkOverview, checkSecondOdpDecided, overviewParts, checkStatusAdvanced, parseCompliantCount } from '../../scripts/lib/beat-checks.ts';
import { assertDeploymentLive, assertSameDeployment, fetchDeployedSha, parseNewestDeployment } from '../../scripts/lib/deployed-sha.ts';
import { findSensitive } from '../../scripts/lib/sensitive-text.ts';
import { recoverInterruptedSwap, swapFolder } from '../../scripts/lib/swap-folder.ts';

const sha = 'a'.repeat(40);
const goodManifest = (): DemoManifest => ({
  runId: '20261022T201530Z',
  frames: demoBeatIds.map((beat, i) => ({ beat, file: frameFileName(i, beat), runId: '20261022T201530Z', toolSha: sha, captured: '2026-10-22' })),
});
const folderOf = (manifest: DemoManifest) => [...manifest.frames.map((f) => f.file), 'manifest.json'];

test.describe('validateManifest', () => {
  test('accepts a complete manifest that matches the folder', () => {
    const manifest = goodManifest();
    expect(validateManifest(manifest, folderOf(manifest))).toEqual([]);
  });

  test('rejects something that is not a manifest', () => {
    expect(validateManifest(undefined, [])).toHaveLength(1);
    expect(validateManifest({ runId: 'x' }, [])).toHaveLength(1);
  });

  test('names a beat with no frame', () => {
    const manifest = goodManifest();
    manifest.frames = manifest.frames.filter((f) => f.beat !== 'hard-block');
    expect(validateManifest(manifest, folderOf(manifest)).join('\n')).toContain('beat "hard-block" has no frame');
  });

  test('names mixed run ids', () => {
    const manifest = goodManifest();
    manifest.frames[2]!.runId = '20260101T000000Z';
    expect(validateManifest(manifest, folderOf(manifest)).join('\n')).toContain('mixed runs');
  });

  test('names mixed tool SHAs', () => {
    const manifest = goodManifest();
    manifest.frames[0]!.toolSha = 'b'.repeat(40);
    expect(validateManifest(manifest, folderOf(manifest)).join('\n')).toContain('more than one tool commit SHA');
  });

  test('names a frame file that is not in the folder', () => {
    const manifest = goodManifest();
    const folder = folderOf(manifest).filter((f) => !f.includes('evidence-recorded'));
    expect(validateManifest(manifest, folder).join('\n')).toContain('07-evidence-recorded.png, which is not in src/assets/demo/');
  });

  test('names a swapped or duplicated frame', () => {
    const manifest = goodManifest();
    const folder = folderOf(manifest); // the folder as capture wrote it
    manifest.frames[3]!.file = manifest.frames[0]!.file;
    const text = validateManifest(manifest, folder).join('\n');
    expect(text).toContain('expected 04-hard-block.png (swapped or duplicated frame)');
    expect(text).toContain('04-hard-block.png is not in the manifest');
  });

  test('rejects a date that is not a real calendar day', () => {
    const manifest = goodManifest();
    manifest.frames[0]!.captured = '2026-13-45';
    manifest.frames[1]!.captured = '2026-02-30';
    expect(validateManifest(manifest, folderOf(manifest)).filter((f) => f.includes('real date'))).toHaveLength(2);
  });

  test('names a stale frame the manifest does not list', () => {
    const manifest = goodManifest();
    expect(validateManifest(manifest, [...folderOf(manifest), '99-old.png']).join('\n')).toContain('99-old.png is not in the manifest');
  });

  test('rejects a bad SHA, date and run id', () => {
    const manifest = goodManifest();
    manifest.runId = 'today';
    manifest.frames.forEach((f) => (f.runId = 'today'));
    manifest.frames[1]!.toolSha = 'abc123';
    manifest.frames[3]!.captured = '22/10/2026';
    const text = validateManifest(manifest, folderOf(manifest)).join('\n');
    expect(text).toContain('not a UTC timestamp');
    expect(text).toContain('no valid 40-character toolSha');
    expect(text).toContain('capture date must be a real date as YYYY-MM-DD');
  });

  test('names the frames captured from another tool commit than the deployed one', () => {
    const manifest = goodManifest();
    expect(staleFrames(manifest.frames, sha)).toEqual([]);
    manifest.frames[5]!.toolSha = 'c'.repeat(40);
    expect(staleFrames(manifest.frames, sha)).toEqual(['status-advances']);
    expect(staleFrames(manifest.frames, 'c'.repeat(40))).toHaveLength(7);
  });

  test('keeps the beat order the demo plays in', () => {
    expect(demoBeatIds).toHaveLength(8);
    expect(demoBeatIds[0]).toBe('overview');
    expect(demoBeatIds[3]).toBe('hard-block');
    expect(frameFileName(3, 'hard-block')).toBe('04-hard-block.png');
  });
});

test.describe('findSensitive', () => {
  // Built from parts so this file is not itself a secret finding.
  const awsKey = ['AK', 'IA', 'ABCDEFGHIJKLMNOP'].join('');
  const hexKey = ['a3f9c2d1', 'e8b74a6f', '90d2c4e1', 'b5a7f3d8', 'c6e2a1b9'].join('');
  const cases: [string, string, string][] = [
    ['a tenant or subscription GUID', 'Subscription 3f2504e0-4f89-41d3-9a0c-0305e82c3301 is selected', '3f2504e0'],
    ['an email address', 'Contact someone@example.com for access', 'someone@'],
    ['a phone number', 'Call (303) 555-0142 today', '555-0142'],
    ['an IPv4 address', 'Allowed from 203.0.113.42 only', '203.0.113'],
    ['a private key block', '-----BEGIN RSA PRIVATE KEY-----', 'RSA PRIVATE'],
    ['a token with a known prefix', `key ${awsKey}`, 'ABCDEFGH'],
    ['a long key-like string', `hash ${hexKey}`, 'a3f9c2d1'],
  ];
  for (const [name, text, secret] of cases) {
    test(`flags ${name} and reports the kind, not the value`, () => {
      const found = findSensitive(text);
      expect(found.length).toBeGreaterThan(0);
      expect(found.join(' ')).not.toContain(secret);
    });
  }

  test('passes the text the tool really shows', () => {
    const real = [
      'AC-2(3) Disable Accounts',
      'Disable accounts within 1 business day when the accounts: (d) Have been inactive for 90 days.',
      'Electronic (OSCAL) Version of NIST SP 800-53 Rev 5.2.0 Controls and SP 800-53A Rev 5.2.0 Assessment Procedures — Catalog v5.2.0.',
      'ISO/IEC 27001:2022 crosswalk transcribed 2026-09-17. Last updated 10/22/2026, 1:07:23 PM',
      '1 of 300 items compliant in the Moderate baseline. 300 controls and enhancements · 643 parameters',
      'FedRAMP Moderate value before Notice 0013 (captured 2025-04-21 to 2025-06-18)',
    ].join('\n');
    expect(findSensitive(real)).toEqual([]);
  });

  test('the values typed into the tool carry nothing sensitive', () => {
    const values = JSON.parse(readFileSync('scripts/demo-values.json', 'utf8')) as { odps: { value: string; rationale: string }[]; evidenceNote: string };
    for (const text of [...values.odps.flatMap((o) => [o.value, o.rationale]), values.evidenceNote]) expect(findSensitive(text)).toEqual([]);
    expect(values.odps).toHaveLength(2);
  });
});

test.describe('an aborted capture run', () => {
  const demoDir = join('src', 'assets', 'demo');
  const snapshot = () => readdirSync(demoDir).sort().map((name) => `${name}:${createHash('sha256').update(readFileSync(join(demoDir, name))).digest('hex')}`);

  test('names the kind of sensitive value, exits non-zero and leaves the previous frames and manifest untouched', () => {
    const dir = mkdtempSync(join(tmpdir(), 'demo-values-'));
    const file = join(dir, 'values.json');
    writeFileSync(file, JSON.stringify({ baseline: 'moderate', odps: [{ value: '1 day', rationale: 'ask someone@example.com' }, { value: '90 days', rationale: 'ok' }], evidenceNote: 'ok' }));
    const before = snapshot();
    const run = spawnSync(process.execPath, ['scripts/capture-demo.ts'], { encoding: 'utf8', env: { ...process.env, DEMO_VALUES_FILE: file } });
    rmSync(dir, { recursive: true, force: true });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('email address');
    expect(run.stderr).not.toContain('someone@example.com');
    expect(run.stderr).toContain('left untouched');
    expect(snapshot()).toEqual(before);
    expect(readdirSync('src/assets').filter((name) => name.startsWith('.demo-'))).toEqual([]);
  });
});

test.describe('an aborted capture run, values file', () => {
  const run = (values: unknown) => {
    const dir = mkdtempSync(join(tmpdir(), 'demo-values-'));
    const file = join(dir, 'values.json');
    writeFileSync(file, JSON.stringify(values));
    const result = spawnSync(process.execPath, ['scripts/capture-demo.ts'], { encoding: 'utf8', env: { ...process.env, DEMO_VALUES_FILE: file } });
    rmSync(dir, { recursive: true, force: true });
    return result;
  };
  const ok = { baseline: 'moderate', odps: [{ value: '1 day', rationale: 'ok' }, { value: '90 days', rationale: 'ok' }], evidenceNote: 'ok' };

  test('rejects an ODP with no rationale instead of crashing', () => {
    const result = run({ ...ok, odps: [{ value: '1 day' }, ok.odps[1]] });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('each have a value and a rationale');
  });

  test('rejects text too long for the tool\'s two-line boxes', () => {
    const result = run({ ...ok, evidenceNote: 'x'.repeat(90) });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('keep each to 60 or fewer');
  });
});

test.describe('swapFolder and recoverInterruptedSwap', () => {
  const sandbox = () => {
    const parent = mkdtempSync(join(tmpdir(), 'demo-swap-'));
    const put = (folder: string, file: string, text: string) => {
      mkdirSync(join(parent, folder), { recursive: true });
      writeFileSync(join(parent, folder, file), text);
    };
    return { parent, put, read: (folder: string, file: string) => readFileSync(join(parent, folder, file), 'utf8'), names: () => readdirSync(parent).sort() };
  };

  test('puts the new folder in place and removes the old one', () => {
    const s = sandbox();
    s.put('demo', 'manifest.json', 'old');
    s.put('.demo-next-1', 'manifest.json', 'new');
    expect(swapFolder(join(s.parent, '.demo-next-1'), join(s.parent, 'demo'), join(s.parent, '.demo-prev-1'))).toEqual({});
    expect(s.read('demo', 'manifest.json')).toBe('new');
    expect(s.names()).toEqual(['demo']);
    rmSync(s.parent, { recursive: true, force: true });
  });

  test('works when there was no previous folder', () => {
    const s = sandbox();
    s.put('.demo-next-1', 'manifest.json', 'new');
    swapFolder(join(s.parent, '.demo-next-1'), join(s.parent, 'demo'), join(s.parent, '.demo-prev-1'));
    expect(s.names()).toEqual(['demo']);
    rmSync(s.parent, { recursive: true, force: true });
  });

  test('puts the old folder back when the new one cannot be moved in', () => {
    const s = sandbox();
    s.put('demo', 'manifest.json', 'old');
    expect(() => swapFolder(join(s.parent, '.demo-next-missing'), join(s.parent, 'demo'), join(s.parent, '.demo-prev-1'))).toThrow();
    expect(s.read('demo', 'manifest.json')).toBe('old');
    expect(s.names()).toEqual(['demo']);
    rmSync(s.parent, { recursive: true, force: true });
  });

  test('restores the old frames after a run killed between the two moves, and clears leftovers', () => {
    const s = sandbox();
    s.put('.demo-prev-20261022T100000Z', 'manifest.json', 'older');
    s.put('.demo-prev-20261022T200000Z', 'manifest.json', 'newest');
    s.put('.demo-next-20261022T200000Z', 'frame.png', 'half-written');
    const notes = recoverInterruptedSwap(s.parent, 'demo');
    expect(s.read('demo', 'manifest.json')).toBe('newest');
    expect(s.names()).toEqual(['demo']);
    expect(notes.join('\n')).toContain('restored the previous frames from .demo-prev-20261022T200000Z');
    rmSync(s.parent, { recursive: true, force: true });
  });

  test('leaves a healthy folder alone and removes only the leftovers', () => {
    const s = sandbox();
    s.put('demo', 'manifest.json', 'current');
    s.put('.demo-next-1', 'frame.png', 'x');
    expect(recoverInterruptedSwap(s.parent, 'demo')).toHaveLength(1);
    expect(s.read('demo', 'manifest.json')).toBe('current');
    expect(s.names()).toEqual(['demo']);
    expect(recoverInterruptedSwap(s.parent, 'demo')).toEqual([]);
    rmSync(s.parent, { recursive: true, force: true });
  });
});

test.describe('beat checks', () => {
  const blocked = { gateVisible: true, gateText: 'Cannot mark compliant: 1 of 2 parameters still unreviewed in the Moderate baseline.', saveDisabled: true, summary: '1 of 2 parameters set · status not recorded' };

  test('the overview needs the home page title, the ODP explainer and all four steps, whatever the apostrophes', () => {
    const page = [...overviewParts, 'Browse the catalog'].join(' / ');
    expect(checkOverview(page)).toBeUndefined();
    expect(checkOverview(page.replace("What's an ODP?", 'What’s an ODP?'))).toBeUndefined();
    expect(checkOverview(page.replace('How it works', ''))).toContain('"How it works"');
    expect(checkOverview(page.replace('Track progress and export', '').replace('Choose your baseline', ''))).toContain('"Choose your baseline", "Track progress and export"');
    expect(checkOverview('404 not found')).toContain('does not show');
  });

  test('hard block holds only when the tool refuses and the status stays put', () => {
    expect(checkHardBlock(blocked)).toBeUndefined();
    expect(checkHardBlock({ ...blocked, gateVisible: false })).toContain('not showing');
    expect(checkHardBlock({ ...blocked, gateText: 'Saved' })).toContain('Cannot mark compliant');
    expect(checkHardBlock({ ...blocked, saveDisabled: false })).toContain('enabled');
    expect(checkHardBlock({ ...blocked, summary: '1 of 2 parameters set · status compliant' })).toContain('status changed');
  });

  test('second parameter decided needs 2 of 2 and no block message', () => {
    expect(checkSecondOdpDecided({ gateVisible: false, summary: '2 of 2 parameters set · status not recorded' })).toBeUndefined();
    expect(checkSecondOdpDecided({ gateVisible: false, summary: '1 of 2 parameters set · status not recorded' })).toContain('2 of 2');
    expect(checkSecondOdpDecided({ gateVisible: true, summary: '2 of 2 parameters set · status not recorded' })).toContain('still showing');
  });

  test('status advance needs "status compliant"', () => {
    expect(checkStatusAdvanced('2 of 2 parameters set · status compliant')).toBeUndefined();
    expect(checkStatusAdvanced('2 of 2 parameters set · status not recorded')).toContain('did not advance');
  });

  test('dashboard count must rise by exactly one', () => {
    const text = (n: number) => `Compliance dashboard\n0%\n(${n}/300)\n\n${n} of 300 items compliant in the Moderate baseline.`;
    expect(parseCompliantCount(text(1))).toBe(1);
    expect(parseCompliantCount('nothing here')).toBeUndefined();
    expect(checkDashboardRose(0, text(1))).toBeUndefined();
    expect(checkDashboardRose(0, text(0))).toContain('found 0');
    expect(checkDashboardRose(0, text(2))).toContain('found 2');
    expect(checkDashboardRose(undefined, text(1))).toContain('could not read');
    expect(checkDashboardRose(0, 'no count')).toContain('could not read');
  });
});

test.describe('deployed SHA', () => {
  const deployment = { sha, statuses_url: 'https://api.github.com/repos/o/r/deployments/1/statuses' };  const respond = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

  test('takes the newest deployment, and only when it is live', () => {
    expect(parseNewestDeployment([deployment, { ...deployment, sha: 'b'.repeat(40) }]).sha).toBe(sha);
    expect(() => parseNewestDeployment([])).toThrow('no github-pages deployment');
    expect(() => parseNewestDeployment([{ sha: 'short', statuses_url: 'x' }])).toThrow('no github-pages deployment');
    expect(() => assertDeploymentLive([{ state: 'success' }])).not.toThrow();
    expect(() => assertDeploymentLive([{ state: 'in_progress' }])).toThrow('not live yet');
    expect(() => assertDeploymentLive([])).toThrow('not live yet');
    expect(() => assertDeploymentLive([{ state: 'failure' }])).toThrow('deployment failed');
  });

  test('never sends the token to a host other than api.github.com', async () => {
    const calls: string[] = [];
    const evil = (async (url: string) => {
      calls.push(url);
      return respond(200, [{ sha, statuses_url: 'https://evil.example/statuses' }]);
    }) as unknown as typeof fetch;
    await expect(fetchDeployedSha(evil)).rejects.toThrow('not on api.github.com');
    expect(calls).toHaveLength(1);
  });

  test('reports a response that is not JSON', async () => {
    const html = (async () => new Response('<html>', { status: 200 })) as unknown as typeof fetch;
    await expect(fetchDeployedSha(html)).rejects.toThrow('not JSON');
  });

  test('a redeploy during a run aborts it, naming both commits', () => {
    expect(() => assertSameDeployment(sha, sha)).not.toThrow();
    expect(() => assertSameDeployment(sha, 'b'.repeat(40))).toThrow('redeployed during the run (aaaaaaa to bbbbbbb)');
  });

  test('returns the SHA from the API', async () => {
    const calls: string[] = [];
    const fake = (async (url: string) => {
      calls.push(url);
      return calls.length === 1 ? respond(200, [deployment]) : respond(200, [{ state: 'success' }]);
    }) as unknown as typeof fetch;
    expect(await fetchDeployedSha(fake)).toBe(sha);
    expect(calls[0]).toContain('environment=github-pages');
  });

  test('says so when the API cannot be reached, is rate limited, or the deploy is unfinished', async () => {
    const offline = (async () => {
      throw new Error('getaddrinfo ENOTFOUND');
    }) as unknown as typeof fetch;
    await expect(fetchDeployedSha(offline)).rejects.toThrow('could not reach the GitHub API');
    const limited = (async () => respond(403, {})) as unknown as typeof fetch;
    await expect(fetchDeployedSha(limited)).rejects.toThrow('rate limited');
    let n = 0;
    const unfinished = (async () => (++n === 1 ? respond(200, [deployment]) : respond(200, [{ state: 'pending' }]))) as unknown as typeof fetch;
    await expect(fetchDeployedSha(unfinished)).rejects.toThrow('not live yet');
  });
});
