# Compliance Portfolio

A small portfolio site for entry-level compliance analyst roles. A resume can list frameworks and certifications, but it can't show how someone thinks about compliance. This site shows that through three projects that follow one compliance lifecycle, each with a decision and the reasoning behind it.

Compliance is the headline. AI appears only as a tool used to do the work faster, and each project carries a short note on what it was used for, what it got wrong, and what was corrected.

## The three projects

| Stage | Project | Status |
|-------|---------|--------|
| Assess | Gap analysis spreadsheet: a fictional company's controls assessed against NIST 800-53 Moderate, each finding backed by evidence | In progress |
| Manage | [NIST 800-53 browser](https://taliamehaignerie.github.io/NIST-800-53-browser/) ([source](https://github.com/TaliaMehaignerie/NIST-800-53-browser)): a web tool that records a decision and rationale for each organization-defined parameter and won't mark a control compliant until those decisions are made | Live |
| Enforce | Azure policy-enforced deployment: NIST controls turned into Azure Policy guardrails that block noncompliant resources, with a recorded denial as proof | In progress |

The site only claims what is finished. Projects still in progress appear as scope cards with their goal and planned deliverables, not mockups.

## The site

Three pages (there is no `/about/`):

- **Compliance (`/compliance/`):** summary header, a lifecycle diagram, and the three projects told as one story, with plain-language definitions for compliance jargon.
- **About (`/`, the home page):** who I am, my background and technical skills, and the way to each track's projects.
- **SOC Analyst (`/soc-analyst/`):** defensive-security projects, starting with a Nessus vulnerability management lab (its card is placeholder copy until written).

It is a static [Astro](https://astro.build) site with TypeScript and no UI framework. It sets no cookies, runs no analytics and has no forms. It aims for WCAG 2.2 AA: text contrast of at least 4.5:1, keyboard access, and a full static presentation with JavaScript off or reduced motion on.

`npm run verify` is the launch-bar check. It builds the site, serves it locally, checks links, secrets (gitleaks), image metadata, contrast and JS on/off parity, and writes review screenshots.

## Status

Private build in progress. The static About, Compliance and SOC Analyst pages are built and pass `verify`. Some copy, including the AI notes and the About page, is still to be written and is marked with `[TAL: …]` placeholders. The site stays private until the gap analysis and Azure projects are complete or nearly so.

Planned next: a scroll-driven demo of the NIST tool built from the real tool, then optional visual extras (a night-to-dawn background and a small cat companion, each removable with one build switch), then the public launch.

## Hosting

The site is served at [talia.e3jm.com](https://talia.e3jm.com) from the `talia/` folder of the `evansauget33/com.e3jm` repo. **Edit it here, not there**: `talia/` is a copy of this repo, and the next sync overwrites changes made to it directly.

1. Push to `main` here. `.github/workflows/sync-to-e3jm.yml` type-checks and builds the site, copies it into `talia/` (everything but `.github/`), and opens a pull request in com.e3jm from the `sync/compliance-portfolio` branch. If that pull request is already open, the push updates it.
2. Merge the pull request. com.e3jm's `deploy-talia.yml` builds `talia/` and deploys it to Cloudflare Pages within a few minutes.

The sync needs a repository secret named `E3JM_TOKEN`: a classic personal access token with the `repo` scope, from an account that can push to com.e3jm. When the token expires, the sync fails with a message saying so; replace the secret, then re-run the workflow from the Actions tab.
