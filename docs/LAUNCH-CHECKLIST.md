# Launch checklist

The record of the launch pass (Story 6.3). Fill in the date as `YYYY-MM-DD` and the devices or notes for every row. `npm run verify -- --launch` fails while any row is blank, so a launch cannot go green with this half done. See [DEVELOPMENT.md](DEVELOPMENT.md#launch-pass) for how to run it.

| Launch-bar item | How it is checked | Date | Devices / notes |
|-----------------|-------------------|------|-----------------|
| Projects confirmed complete or nearly complete | Tal confirms; any project not done stays an honest scope card | | |
| NIST repo ready | The external repo has a README with screenshots, setup and the `_bmad-output/` explanation, and a LICENSE, since the site links to it | | |
| Verify passes | `npm run launch` (type check, tests and `npm run verify -- --launch`) | | |
| Text contrast | Verify samples contrast at 1280px and 390px; also look at About with the egg window open | | |
| Real phones | One real iPhone and one real Android via `astro preview --host`, throttled network, keyboard-only where it applies, and a screen-reader spot check of the demo, the toggletips and the cat button | | |
| Reduced motion | Verify's no-animation checks, and by eye on a real phone with reduced motion on | | |
| No dead links | Verify's link check (needs network), including the live-tool link and the spreadsheet download | | |
| No exposed IDs | Verify's gitleaks and EXIF checks; look through any Azure screenshot for subscription or tenant IDs | | |
| Demo matches the live tool | The frames are captured from the live tool's current deployed commit (the manifest SHA matches) and match its behavior | | |
