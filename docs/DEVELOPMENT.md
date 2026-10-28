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
| `npm run capture-demo` | Recapture the NIST demo frames from the live tool (see below; needs network) |
| `npm test` | Builds, serves `astro preview` on port 4322 and runs the Playwright shell tests (one-time: `npx playwright install chromium`) |

Build under a subpath with `BASE=/portfolio/ npm run build`. In Git Bash on Windows, prefix `MSYS_NO_PATHCONV=1` so the shell does not rewrite the path. In PowerShell: `$env:BASE='/portfolio/'; npm run build; Remove-Item Env:BASE`.

## Verify

`npm run verify` is the one command that checks the launch bar. It builds three outputs (`dist/`, `dist-flagsoff/` with every flourish flag forced off, and `dist-base/` under `BASE=/portfolio/`), serves them with `scripts/serve-static.ts`, runs the Playwright checks in `tests/verify/`, scans with gitleaks, prints a per-step summary and exits non-zero on any failure. It checks:

- internal and external links, hash targets, root-relative links in source, and links under a non-root base (the external check needs network);
- gitleaks on `src`, `public`, `scripts`, `tests` and every build folder, and EXIF or XMP metadata in any image;
- raw colors, raw z-index and `@media` widths outside `breakpoints.ts`;
- the same visible text with JS on and off, and in the default and all-flags-off builds, and no `data-scenery-*`, `data-cat-*` or `data-egg*` hooks while a flag is off;
- text contrast of at least 4.5:1, sampled from screenshots at five scroll positions at 1280px and 390px;
- the sticky demo: the stage stays at its sticky line at 1280px while the page scrolls, no ancestor of it has `transform`, `filter`, `will-change`, `contain` or `overflow` other than `visible`/`clip`, and no animation runs under reduced motion on any page;
- the demo manifest: all seven beats have a frame, every frame is from one run and one tool commit, no stale frames, and that commit is the one the live tool is serving now (needs network).

It writes 390px-phone, reduced-motion and JS-off screenshots of every page to `verify-screenshots/` (gitignored) for you to look at.

**A passing `npm run verify` plus manual testing on a real phone is required before any deploy.** Verify cannot judge layout, feel or copy.

Flags live in `src/config/flags.ts`; each is set to `true` in the story that builds its first piece (the scenery in 3.1, the cat in 4.1) and the all-flags-off build in `npm run verify` keeps removal honest. The build fails if `easterEgg` is true while `cat` is false.

## NIST demo frames

`npm run capture-demo` drives the live NIST tool through the seven AC-2(3) demo beats in a fresh browser session, checks the tool's state at each beat, scans every page for IDs and secrets, and replaces `src/assets/demo/` with seven cropped PNGs plus `manifest.json`. It takes about 15 seconds and needs network (the live tool and the public GitHub API, which gives the deployed commit; set `GITHUB_TOKEN` if you hit the rate limit).

- **Never edit a frame or the manifest by hand, and never recapture one frame.** A refresh always replaces all seven, from one run and one tool commit.
- **Re-run it whenever the NIST tool is redeployed.** `npm run verify` fails with "frames captured from another tool commit" until you do.
- **After a recapture, reread the captions and alt text in `src/content/demo-beats.json` against the new frames.** They are hand-written and describe only what each frame shows; nothing checks them against the pixels.
- The values typed into the tool (two ODP decisions with rationales, one evidence note) are in `scripts/demo-values.json`. They are generic and interim; replace them with values from the gap analysis once it exists. Keep each to 60 characters or fewer (the capture script stops above that), because the tool's text boxes are two lines tall and clip anything longer in the frame.
- A failed or aborted run (a failed check, sensitive text on a page, the tool redeployed mid-run, no network) leaves the previous frames and manifest untouched. A run killed mid-swap (Ctrl-C) is repaired at the start of the next one, which restores the old frames and clears the hidden `.demo-next-*` and `.demo-prev-*` folders.
- Beat ids live in `src/config/demo-beats.ts`. The browser steps are in `scripts/capture-demo.ts`; the tool-state checks are in `scripts/lib/beat-checks.ts`. If the tool's wording or layout changes, the run aborts at the beat that no longer holds, which means the script needs updating, not that the check should be loosened.

## The sticky demo

With full motion and a width above the phone band, `src/enhancements/demo/load.ts` loads `demo.ts` when the Manage section nears the viewport. `demo.ts` builds a sticky stage over the static sequence (the list stays in the page, hidden, as the scroll track) and sets `data-demo-ready`. It reads the beats from the static markup, so `DemoSequence.astro` and `demo.ts` share a set of hooks and a change to one needs the other: `data-demo-root`, `-bar`, `-title`, `-skip`, `-steps`, `-beat`, `-label` and `-caption`, plus the first `<img>` in each step. The stage's copy of the bar keeps `-skip` and `-title`. The behavior is specified by `tests/foundation/demo-enhanced.spec.ts` (`npx playwright test tests/foundation/demo-enhanced.spec.ts`).

- **Skip demo** is a plain anchor to the AI note. In the stage it also shows the final beat at once and holds it, without sending the event and with the caption's live region off, until scrolling has been quiet (`skipHoldMs` in `demo.ts`). A modified or middle click does not start the hold.
- **Mode changes:** on `pf:motion:change` to reduced motion or phone width the demo reverts to the static sequence, scrolling the static step for the current beat into place if the reader was mid-demo, and it builds again when full motion returns.
- **`pf:demo:final-beat`** is a moment event on `document`, sent each time scrolling moves from an earlier beat to the last. It is not sent on skip, on build, on re-enhance or when a resize changes the beat. Nothing has to listen to it (the cat will, in Story 4.3).
- If building fails at any point, everything it added is removed and the static sequence stays.

## The Ridgeline scenery

`src/enhancements/scenery/Scenery.astro` draws the scene (sky, stars, clouds, sun, ridges) as a fixed, aria-hidden layer behind the page. It is hidden until `scenery.ts` sets `data-scenery-ready` on `<html>`, which happens under full motion at any width but phone. Phones, reduced motion and JS off keep the static dawn gradient on `body`. The artwork in `shapes.ts` comes from the approved landing mockup; colours come from the tokens through `--scenery-*` custom properties on the layer.

- **One flag removes it.** `scenery` in `src/config/flags.ts` decides, at build time, which component the `flourish:scenery` alias in `astro.config.ts` points to: the real one, or the empty `src/enhancements/Nothing.astro`. A plain conditional import is not enough, because the bundler still emits files it can reach. Keep every scenery selector and hook a `data-scenery-*` attribute so the residue check in verify can see a leak. The token definitions (`--z-scenery`, the scenery colours) stay in `tokens.css` either way: they are shared definitions, not scenery code.
- **Adding another flourish the same way (the cat, the egg):** add a `flourish:<name>` entry to the alias list in `astro.config.ts` pointing at the real component or `Nothing.astro`, a matching `declare module` in `src/env.d.ts`, and import it in the layout with that name. Keep `Nothing.astro` free of hook attributes, and keep every selector and hook of the flourish a `data-<name>-*` attribute.
- **Night to dawn.** While the layer is shown, `scenery.ts` writes `--scenery-progress`, `--scenery-w1` and `--scenery-w2` (night to middle over the first half of the page, middle to dawn over the second; About uses its own length) and `--scenery-sun-room`. Every colour is CSS `color-mix` of a plane's Top, Middle and End tokens by those weights, so to recolour the scene change tokens, not script. The geometry is in `Scenery.astro`, not the tokens: the planes' parallax distances (stars up 3vh, clouds up 6vh, ridges down 3vh over the page), the sun's rise (a share of the ridge band per state) and how far the sky stops move toward the horizon. Nothing follows the pointer. The layer fades in over 600ms when it is first shown (an animation that exists only while it is shown, so never under reduced motion), and only shows in browsers that support `color-mix` and `translate`.
- **The luminance ceiling.** `npm run verify` fails if any scenery token (the exact set of 38: sky, cloud and ridge per state, sun rim and disk, dawn fallback), or the horizon glow or sun glow blended over a sky or cloud tone, the rim light over a ridge tone, or the underside warmth over an underside tone, at night, middle, dawn and points between, has relative luminance above 0.0399 (`tests/verify/scenery-tones.spec.ts`); a deleted, duplicated or non-hex token also fails. The glow strengths it assumes (sun 0, 10%, 14%; horizon 0, 0, 6%; rim 0, 0, 8%; underside warmth 0, 0, 5%) are in `tests/verify/lib/luminance.ts` and are pinned against the real CSS by `scenery.spec.ts`, so **changing a glow in `Scenery.astro` means changing both**. The contrast check also asserts that its five scroll samples land in the night, middle and dawn states, and fails if the scene never appears.
- **The sun** is centred at 95% of the width but kept clear of the reading column (`--content-max`) by its rim, and fades out as the gutter narrows, to nothing when there is no gutter. `sunGutterShare` in `scenery.ts` repeats the CSS numbers it depends on (40vh band, 0.267 disk, 0.62 and 0.56 offsets), so change them together.
- **Living details.** Everything that moves by itself is a CSS animation under `html[data-scenery-ready]`, so phones, reduced motion and JS off have none (absent, not paused). Six clouds each drift as one unit (body, top, underside and warmth) 60px either side of where they sit, over 120 to 200 seconds, each with its own duration and head start (`drifts` in `Scenery.astro`); `scenery.ts` writes `--scenery-cloud-scale` (screen pixels per SVG unit) so the 60px is real pixels at any window size. One flat bird in the front-ridge tone crosses only the right gutter, at one height in the clouds plane (so it rises with the clouds' parallax as the page scrolls, like them), for about 14 seconds of a 95-second loop and is invisible the rest of the time; `scenery.ts` writes `--scenery-bird-room` as 0 when the gutter is narrower than `birdGutter` (96px), which closes the lane so there is no bird. The mid-ridge trees and the front-ridge tree line sway by 1.2 degrees about their base, on screen: the ridges' SVG is stretched to its plane by different amounts across and down, so the skew is scaled by `--scenery-ridge-aspect` (written by `scenery.ts`) to keep the angle the same at a wide, short window. Nothing responds to the pointer or the scroll speed. Add no other motion: the foundation tests count the animations (six drifts, one bird, two sways). To change the clouds, edit `clouds` in `shapes.ts` and give `drifts` in `Scenery.astro` one entry each (the build fails if the counts differ); the tests' counts of 6 clouds and 9 animations, and the glow-clearance test below, follow.
- **Hidden tab.** `scenery.ts` sets `data-scenery-paused` on the layer while the document is hidden and clears it when it is shown; the CSS turns that into `animation-play-state: paused` on everything in the layer.
- **Dawn light.** Two effects, both `horizon-glow` laid over the tone they warm at an opacity that grows with the dawn weight `--scenery-w2`: a rim along the crests of the far, back and mid ridges (stroked 3px and clipped to the ridge, so 1.5px shows, never on the sky) capped at 8%, and a warmth on the cloud undersides capped at 5%. Neither shows at night or in the middle state. The caps are set so each blended tone stays under the 0.0399 ceiling; the luminance check covers them over the ridge and underside tones at the states and between them (`lightStrengths` in `tests/verify/lib/luminance.ts`), and `scenery.spec.ts` pins the real CSS to those numbers, so **changing either cap in `Scenery.astro` means changing it in `lightStrengths`**. The check does not stack the sun's glow on a warmed underside (about 0.041, just over the ceiling); a foundation test measures that the glow's disc stays clear of every underside, with each cloud's whole drift allowed, at seven window shapes from 1280 x 400 to 3000 x 700. If the artwork or the sun's place changes and that test fails, add the stacked blend to `toneProblems` instead of loosening it.
- **The review screenshots** step asserts that for phone, reduced motion and JS off the scene is in the page but not displayed and has no animation, so the three screenshots show the static dawn gradient.

## The cat

`src/enhancements/cat/Cat.astro` draws the cat as plain, aria-hidden markup: one SVG in a 120 x 100 box with the contact shadow as a separate element under it. It shows only the static sitting pose. With JS off the cat stays on its first card (the summary card on Landing, the photo on About); with JS on `cat.ts` moves it (see Following the story, below). It is not a button and takes no layout space (absolute, `--z-cat`, pointer events off). The host supplies the positioning context: `.summary` on Landing, and the `.about-intro__shelf` wrapper on About (the photo clips its own overflow, so the cat sits on the wrapper, not inside the photo).

- **Artwork.** `poses.ts` holds one SVG body for each of the nine poses (loaf, sitting, stretch, hop, pounce, curled, purring, sits-up, and `static`, which is the sitting art) and the shadow size for each. It was generated once from the approved mockup (`mockups/cat-final.html` in the UX design folder) and is maintained by hand from here on. Colours are tokens only: `--color-cat-body`, `-iris`, `-pupil`, `-catch-light`, `--color-purr-lines`, and `--color-text-muted` for the sleep marks, which is the one token outside the cat group (the mockup draws them that way). No hex, rim or glow; `cat.spec.ts` fails on any of them. The moth (Story 4.3) and the bowls (Epic 5) are not in the poses. The grain is the `cat-grain` filter in `Cat.astro`, tinted with the grain token at most 10% alpha (`0.14 x noise - 0.04`).
- **Size and place.** The sitting cat is 56px tall (44px at 560px and below); `--cat-size` sets it and `--cat-u` is one unit of the 120 x 100 box. Its feet sit on the host's top edge and its right side is 26px in from a card's edge (14px on the photo, 10px on phones). `PageHeader.astro` leaves a 64px gap (52px on phones) so the cat clears the header links above Landing's card.
- **One flag removes it,** by the same alias as the scenery: `flourish:cat` points at `Cat.astro` or at the empty `Nothing.astro` (`astro.config.ts`, typed in `env.d.ts`). Keep every selector and hook a `data-cat-*` attribute. `npm run verify` fails if the flags-off build has any `data-cat-*`, the `cat-grain` id, a file named for the cat, or an audio file. Some shared pieces stay whatever the flag says, because they are layout and tokens rather than the cat: the cat colour and shadow tokens, `position: relative` on `.summary`, the `.about-intro__shelf` wrapper, and the taller header gap on Landing. The cat is hidden under forced colours, where system colours would repaint it without its eyes.
- **Assets belong in `src/`, never in `public/`.** Anything a flourish ships (the purr sound in Story 4.4, images) must be imported by its component so the alias drops it with the flag. A file in `public/` is copied to `dist/` whatever the flag says; verify only catches audio and files named for a flag, so it would not catch every such mistake.
- **The section observer.** `src/enhancements/core/sections.ts` alone decides which `data-section` the reader is in. The current section is the last one, in page order, whose top is at or above a line 40% of the way down the viewport; over the last viewport of scrolling the line slides to the bottom edge (and it waits for the first scroll), so a short last section such as the footer is reached and the end of the page is always the last section (`section-line.ts` holds the arithmetic). It mirrors the answer to `<html data-current-section>` and sends `pf:sections:current-change` (`{ current, previous }`) once at start (`previous` is null) and on each change, so a module may read the attribute first or listen first. A hash naming a section, or an element inside one, sets that section at start and holds it until the browser's jump to the anchor (which glides under full motion) has been quiet for 150ms (or 1s if the browser never scrolls), and keeps it after that while that section is still on screen and the reader has not scrolled, so a deep link makes no extra events, even to a section near the page end that cannot reach the top. The observer is core: it runs whatever the flags say.
- **The `data-card` hook.** A neutral content hook, like `data-section` and `data-avoid`, marking the element that is a section's card: the section itself (summary, internship, contact), the project card or scope card, or About's photo wrapper. A section without a card (Background, Why compliance, Outside of work) uses the nearest earlier card. `Cat.astro` makes every `[data-card]` a positioning context.
- **Following the story.** `cat.ts` reads the gate's `data-width` and `data-current-section` (reduced motion changes nothing yet, since nothing animates), then follows `pf:motion:change` and `pf:sections:current-change`, and moves the one cat element into the current section's card (`data-cat-perch` names the section). Wide (`catPin`, 1060px, is 900 + 2 x the 70px `--cat-gutter` + room for a scrollbar; a test ties them): the cat rides the card's top edge, and once riding would put its top above `--cat-pin-top` (24px) it is pinned (`data-cat-pinned`): `position: fixed`, 30px tall, centred in the gutter strip just right of the column, with no contact shadow, and it stays pinned until another card takes over, even after its card has scrolled out. Narrow: rides each card and scrolls away with it. Phone: Story 4.1's placement (44px, 10px in) on each card. Pinning is judged from the card's rect, not the cat's, so it cannot flicker; only the wide width listens to the scroll. Nothing animates yet (hops are Story 4.3), so reduced motion needs no special path. If the cat cannot find a card it goes back to the one it was rendered on, unpinned. No ancestor of a fixed cat may have transform, filter, will-change, contain or clipping overflow; `tests/verify/cat-placement.spec.ts` checks the chain and that the painted cat covers no text, control or `data-avoid` region at 21 scroll positions on both pages at wide, narrow and phone width (helpers in `tests/verify/lib/overlap.ts` and `sticky.ts`). The pinned cat's place against the scenery's bird and sun is judged by eye.

## Repo rules

- **gitleaks guards every commit.** `.githooks/pre-commit` runs gitleaks on the staged changes and blocks the commit on any finding. If `.tools/gitleaks` is missing the commit is blocked too. Do not bypass the hook.
- **Commits use the GitHub noreply address only:** `131398577+TaliaMehaignerie@users.noreply.github.com`. Set it in this repo's local config (`git config user.email ...`), never the global config. The one exception to "no personal identifiers" is the public contact address on the site, which lives only in `src/config/contact.ts`. No other personal email, tenant or subscription IDs, or secrets in the repo.
- **Exact dependency versions.** No `^` or `~`; `package-lock.json` is committed; no UI framework.
- **Every internal URL goes through the helper** in `src/config/url.ts`, built over `base` from `src/config/site.ts`. No hard-coded root-relative links.
