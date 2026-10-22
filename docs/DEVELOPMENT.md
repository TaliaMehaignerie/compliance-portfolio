# Portfolio site: development

Static Astro site. Private repo until launch.

## Requirements

- Node >=24.22.0 <25 (see `.nvmrc` and `engines`).
- Network access for the first build once fonts are added (Story 1.2).

## Setup

```sh
npm ci
git config core.hooksPath .githooks
```

On the first `git add` of the hook (Windows records it as non-executable, and Unix git silently skips non-executable hooks), run `git update-index --chmod=+x .githooks/pre-commit`.

Then install the secret scanner (gitleaks 8.30.1) into the gitignored `.tools/` folder:

1. Download `gitleaks_8.30.1_<your-platform>` from the [gitleaks v8.30.1 release](https://github.com/gitleaks/gitleaks/releases/tag/v8.30.1) and check it against the release's `checksums.txt`.
2. Extract the `gitleaks` binary (`gitleaks.exe` on Windows) to `.tools/`.

## Commands

| Command | Does |
|---------|------|
| `npm run dev` | Dev server |
| `npm run build` | Static build to `dist/` |
| `npm run preview` | Serve the build |
| `npm run check` | `astro check` (types) |
| `npm run verify` | The launch-bar checks (see below) |
| `npm test` | Builds, serves `astro preview` on port 4322 and runs the Playwright shell tests (one-time: `npx playwright install chromium`) |

Build under a subpath with `BASE=/portfolio/ npm run build`. In Git Bash on Windows, prefix `MSYS_NO_PATHCONV=1` so the shell does not rewrite the path. In PowerShell: `$env:BASE='/portfolio/'; npm run build; Remove-Item Env:BASE`.

## Verify

`npm run verify` is the one command that checks the launch bar. It builds three outputs (`dist/`, `dist-flagsoff/` with every flourish flag forced off, and `dist-base/` under `BASE=/portfolio/`), serves them with `scripts/serve-static.ts`, runs the Playwright checks in `tests/verify/`, scans with gitleaks, prints a per-step summary and exits non-zero on any failure. It checks:

- internal and external links, hash targets, root-relative links in source, and links under a non-root base (the external check needs network);
- gitleaks on `src`, `public`, `scripts`, `tests` and every build folder, and EXIF or XMP metadata in any image;
- raw colors, raw z-index and `@media` widths outside `breakpoints.ts`;
- the same visible text with JS on and off, and in the default and all-flags-off builds, and no `data-scenery-*`, `data-cat-*` or `data-egg*` hooks while a flag is off;
- text contrast of at least 4.5:1, sampled from screenshots at five scroll positions at 1280px and 390px.

It writes 390px-phone, reduced-motion and JS-off screenshots of every page to `verify-screenshots/` (gitignored) for you to look at.

**A passing `npm run verify` plus manual testing on a real phone is required before any deploy.** Verify cannot judge layout, feel or copy.

Flags live in `src/config/flags.ts` and stay `false` until their epic lands. The build fails if `easterEgg` is true while `cat` is false.

## Repo rules

- **gitleaks guards every commit.** `.githooks/pre-commit` runs gitleaks on the staged changes and blocks the commit on any finding. If `.tools/gitleaks` is missing the commit is blocked too. Do not bypass the hook.
- **Commits use the GitHub noreply address only:** `131398577+TaliaMehaignerie@users.noreply.github.com`. Set it in this repo's local config (`git config user.email ...`), never the global config. The one exception to "no personal identifiers" is the public contact address on the site, which lives only in `src/config/contact.ts`. No other personal email, tenant or subscription IDs, or secrets in the repo.
- **Exact dependency versions.** No `^` or `~`; `package-lock.json` is committed; no UI framework.
- **Every internal URL goes through the helper** in `src/config/url.ts`, built over `base` from `src/config/site.ts`. No hard-coded root-relative links.
