import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

export function findGitleaks(root: string, exists: (path: string) => boolean = existsSync): string | null {
  for (const name of ['gitleaks', 'gitleaks.exe']) {
    const candidate = join(root, '.tools', name);
    if (exists(candidate)) return candidate;
  }
  return null;
}

export function missingGitleaksMessage(): string {
  return 'gitleaks is not installed in .tools/. See docs/DEVELOPMENT.md (Setup) to install gitleaks 8.30.1.';
}

// One failure string per scanned folder with findings (or per problem running the scanner).
export function runGitleaks(root: string, folders: string[]): string[] {
  const bin = findGitleaks(root);
  if (!bin) return [missingGitleaksMessage()];
  const failures: string[] = [];
  for (const folder of folders) {
    if (!existsSync(join(root, folder))) continue;
    const run = spawnSync(bin, ['dir', folder, '--no-banner', '--redact', '--no-color'], { cwd: root, encoding: 'utf8' });
    if (run.error) failures.push(`gitleaks could not run on ${folder}: ${run.error.message}`);
    else if (run.status === 1) failures.push(`gitleaks found secrets in ${folder}:\n${(run.stdout + run.stderr).trim()}`);
    else if (run.status !== 0) {
      failures.push(`gitleaks failed on ${folder} (${run.signal ?? `exit ${run.status}`}):\n${(run.stdout + run.stderr).trim()}`);
    }
  }
  return failures;
}
