# Useful Things kit v1: from SPEC.md to a finished tool folder

For any builder, a person or an AI agent. You get a `builds/<slug>/SPEC.md`. You hand back `builds/<slug>/` with a working page, AEO parts, a launch draft and a passing check. Most of the page is already done by the kit; your hours go into the tool itself and its sources.

Built by Lamport Labs, LLC (LamportAI), 2026-12-07. Design: a dark studio system, Archivo plus Geist Mono, crimson #851217. Node 18 or newer, no npm installs, no network. MIT license (`LICENSE`); the fonts are SIL OFL 1.1 (`LICENSES.md`).

## Local overrides (optional, never committed)

The public kit runs as is. Two optional files at the kit root, both matched by `*.local.json` in `.gitignore`, fit it to your own team:

- `kit.local.json`: `owner` (who approves posts; default "the owner"), `approvalQueue` (where drafts wait), `deployLock` (your deploy lock file), `aeoCompare` (the command that proves an AEO change), `xRule` (an extra posting rule), `voiceCheck` (path, relative to the kit, to your own voice checker module exposing `checkText(text)`). `KIT_LOCAL` points at another file.
- `private-names.local.json`: `{"names": ["..."]}`, names that must never appear on a page, in a launch draft or in a repo folder. `KIT_PRIVATE_NAMES` points at another file (the self-test uses `test/private-names.fixture.json`, made-up names). With neither, the name rule has nothing to match and says so.

Without a voice checker the kit uses its own banned-word list, `voice-rules.txt`.

## Rules you cannot skip

- Work only inside `builds/<slug>/`. Never edit `kit/` or the live site. A kit bug goes to whoever maintains the kit.
- Only true facts. Every fact, rate, table or rule on the page has a source with a URL and the date you read it. Unsourced entries do not ship; the tool says "not in our list yet".
- No medical, legal or tax advice. Tax, finance, legal and health tools must carry a `disclaimer` (the check fails without one): inform and cite.
- No em dashes, no en dashes, no double hyphens in copy. No words from `voice-rules.txt` (or your own checker, see Local overrides).
- No names. The page never carries a name from `private-names.local.json`. The only name on a tool page is the X handle in the kit footer CTA.
- No invented numbers. No user counts, no "10x", no "one tenth" (those are an aim, never a result). No Stitch mock numbers.
- Free. No prices, plans or selling words on tool pages.
- Nothing typed leaves the browser. The real guard is the page CSP (`connect-src` is `'self'` only, so a tool can load its own data from lamportai.com and nothing else, plus the counter origin once it ships; `form-action 'none'`). The check is a tripwire on top: it fails `tool.js` on any network call, dynamic code (`eval`, `window[...]`), `innerHTML` or `.src =`. Write results with `textContent`. An extra origin in `connectOrigins` needs the reviewer to list it in `builds/<slug>/REVIEWER-APPROVED-ORIGINS.txt`, and then the page may not carry a local-only `privacy` line.
- Do not send, post, buy or sign up for anything. The launch post, Show HN and directory listings are drafts; directory submits, the repo push and the email account each wait for their gate in `launch/CHECKLIST.md`.

## Fast path (about 4 hours for a simple tool)

```sh
cd <the folder that holds kit/>
node kit/bin/kit.mjs new <slug>          # 1 min: src/tool.json, tool.html, tool.js from the example
# 30 to 90 min: read SPEC.md, gather sources into src/data/*.json, each row with source and read date
# 1 to 2 h: write src/tool.html (markup) and src/tool.js (logic); fill src/tool.json
node kit/bin/kit.mjs all <slug>          # 1 s: page, AEO parts, check, launch drafts and checklist, scanned repo folder
python3 -m http.server 8787 -d builds/<slug>/out
# open http://localhost:8787/tools/<slug>/?internal=1 at 390 px and 1440 px, test it by hand
# 30 min: tests for your logic in builds/<slug>/tests/, NOTES.md of what you checked
```

Then mark it ready for review. A separate reviewer gives SHIP, a visual check reads full-page screenshots at 390 and 1440 (`test/shots.mjs`), and the maintainer composes and deploys under the deploy lock. The builder never deploys.

On ship day only, the maintainer sets `status` to `live`, `shipped` to the deploy date (from `date`) and `noindex` to false, runs `all` again, then `node kit/bin/kit.mjs ship <slug> --date <same date>` and `node kit/bin/kit.mjs index tools`. `ship` refuses a tool that is not live, a failing check, a tool with no `aeoQuestions`, a Ledger with no category column, or a category area shipped in the last 6 rows. Then work `launch/CHECKLIST.md` top to bottom.

## What you write (3 files, plus data)

`builds/<slug>/src/`:

| file | what goes in it |
|---|---|
| `tool.json` | every word on the page outside the tool itself; the check validates it |
| `tool.html` | the tool's markup only (it goes inside `<section id="tool">`) |
| `tool.js` | the tool's logic; call `window.LamportKit.countUse()` once when the main action finishes |
| `data/*.json` | source tables, JSON only (copied to `/tools/<slug>/data/` and scanned by the check); every row carries `source` and `read`. Load one with `fetch("data/codes.json")`: a single string literal, nothing appended; any other fetch fails the check |
| `assets/` | optional images, copied to `/tools/<slug>/assets/` |

### tool.json fields

| field | rule |
|---|---|
| `slug` | folder name; lowercase, digits, hyphens |
| `name`, `h1` | the tool's plain name |
| `tagline` | optional short line for the Show HN title (title stays 80 or fewer) |
| `category` | a slug from `kit/config.json` (BREADTH RULE: no repeat inside 7 ships; tax and personal finance count as one area) |
| `status` | `coming`, `live` or `experiment` |
| `shipped` | `null` until ship day, then `YYYY-MM-DD` |
| `noindex` | `true` only for test pages |
| `title` | 60 characters or less |
| `description` | 70 to 160 characters |
| `answer` | the answer-first paragraph: first sentence says what it is and who it is for. `**bold**` allowed |
| `who` | one line |
| `privacy` | e.g. `Nothing you type leaves your browser`, or `null` if that is not true |
| `disclaimer` | required for tax, finance, legal, health |
| `howTitle`, `steps` | 2 to 4 short steps |
| `faqs` | 3 or more `{q, a}`; these become FAQPage JSON-LD and the visible FAQ, word for word |
| `sources` | `{label, url, read}`; https only |
| `related` | optional `{label, url}` links (your other pages, other tools) |
| `schemaCategory` | schema.org applicationCategory, e.g. `UtilitiesApplication`, `FinanceApplication`, `TravelApplication`, `DeveloperApplication` |
| `featureList` | optional, short strings |
| `connectOrigins` | extra `connect-src` origins; leave `[]` (any entry fails until the reviewer lists it in `REVIEWER-APPROVED-ORIGINS.txt`) |
| `repoUrl` | absent until the tool's public GitHub repo exists; then the page, JSON-LD and posts link it |
| `builder` | the person's or agent's name (dropped from the public repo copy) |
| `notes` | one line for the ship log |
| `aeoQuestions` | exactly 3 questions a stranger would ask ChatGPT, Perplexity or Google that this tool answers; they drive the 7-day AEO recheck. Optional while building (the first 3 FAQs stand in), required by `ship` |
| `usesAI` | `true` only if the tool itself uses AI; AI-only directories are listed only then. Default: not listed |
| `notable` | `true` for a ship worth a Show HN; Product Hunt is then drafted for the owner (it posts from a personal account, so never an agent submit) |
| `emailCopyReviewed` | only once email capture is on: "<reviewer> YYYY-MM-DD" (see the email row below) |
| `multiFeature` | `true` only if the tool does more than one job; AlternativeTo declines one-job calculators and converters, so it is listed only then |
| `launch` | `pain {text, url}`: the real public post the pick came from (no numbers unless a sourced fact carries them); `facts [{text, source}]`: each extra claim, `source` an https URL or a file that exists; `screenshot`: path to a real 390 px shot of the live tool |

## What the kit gives you

| kit item | file | what it does |
|---|---|---|
| 1. Tool page template | `template/index.html`, `assets/kit/v1/kit.css` | Stitch v2 dark look: header, answer-first hero, tool section, how it works, FAQ, sources, related, footer. Phone first. Strict CSP (no inline script or style). |
| 2. Follow on X CTA and free notice | in the template | "Follow the build on X" to https://x.com/joeltuckerlabs in the header and above the footer; "Free tool / No account / privacy line" under the answer. No pricing. |
| 3. Use-counter client | `assets/kit/v1/counter.js` | `LamportKit.countUse()` posts `{slug, day, returning}` and nothing else. No cookies (`credentials: omit`), referrer policy `strict-origin` (only the origin is sent, never the path), no typed text. Sends only on hosts in `config.json` `counterHosts` (lamportai.com), so previews never count. `?internal=1` marks the browser internal for good (`?internal=0` clears). Sends nothing while `counterEndpoint` is empty. Stores two local values: `lk_first_<slug>` (first-use day) and `lk_internal`. |
| 4. JSON-LD and AEO generator | `kit.mjs build` and `kit.mjs aeo` | WebApplication, FAQPage and BreadcrumbList JSON-LD inlined in the page; `aeo/llms.txt.part`, `llms-full.txt.part`, `sitemap.part.xml`, `feed-event.json` (same shape as the live `feed.json`), `tools-index-card.html`, and `aeo/README.md` saying where each goes at compose. |
| 5. Launch-post generator | `kit.mjs launch` | `launch/x-post.md` and `.json`: a post plus thread built only from `tool.json` text, marked DRAFT with the posting gate. `launch/show-hn.md`: Show HN title and first comment, DRAFT for the owner (never posted by an agent). On a `notable` ship, `launch/product-hunt.md`: a Product Hunt draft for the owner to post from a personal account. Launch standard (b): `launch/directories.md`, the directories that are free and fit this tool (from `directories.json`, each verified on its own submit page with a date; paid, paused and unverified ones, AI-only and developer-only ones that do not fit, AlternativeTo unless `multiFeature`, and Product Hunt (owner only) listed apart with the reason) plus copy-ready listing text; `launch/CHECKLIST.md`, the per-ship list from check to day 14; `launch/aeo-recheck.md`, the 3 questions and the day-7 steps. Fails, and writes nothing, on over 280 characters, an HN title over 80, dashes, double hyphens, hype words, a name, a fact without a real source, or any number not already in checked text or a sourced fact. |
| Launch standard (a): repo | `kit.mjs repo`, `kit.mjs scan` | `repo/`: README (what, who, run locally, sources with dates, link back, Follow the build on X), MIT LICENSE (Lamport Labs, LLC; fonts stay OFL), `.gitignore`, `site/` and `src/`. Then the scan: secret files and key patterns, email addresses other than the brand inboxes, phone numbers other than toll-free lines, SSN-shaped and card-shaped numbers, a name from `private-names.local.json`, local and workspace paths. Any hit removes `repo/` and lists it; report in `check/repo-scan.txt`. A public line the tool needs (a county office number) passes only when the reviewer adds a line `<exact text> | approved by <reviewer> YYYY-MM-DD` to `builds/<slug>/REVIEWER-APPROVED-PUBLIC-DATA.txt` (exact match, 6 or more characters). A symlink anywhere in `src/` stops the build. The public `src/tool.json` drops `builder`, `notes`, `launch` and `connectOrigins`. Pushed only once the GitHub account exists (`config.json` `github`). |
| Launch standard (c): email capture | `config.json` `emailCapture`, `email/README.md`, `email/footer.txt` | Off now: no block renders on any page and CSP `form-action` stays `'none'`. Turning it on needs the account date, the date double opt-in was seen on, a test sign-up date, a Kit form URL on an allowed origin, and the live privacy page naming Kit; a half-set config stops the build. With email on, a tool's `privacy` line must read like "Nothing you type into the tool leaves your browser" (no email in it; the page adds "the email form below is separate"), and tool.json `emailCopyReviewed` must hold "<reviewer> YYYY-MM-DD" from a separate reviewer who reread every privacy statement on the page and made each name the email form as the one exception; the build stops otherwise. The block is one field, no pre-checked box, and says the address goes to Kit, confirmation first, one-click unsubscribe, sender Lamport Labs, LLC. `footer.txt` is the CAN-SPAM footer for every email (sender, mailing address, reason, one-click unsubscribe). |
| /tools/ index | `kit.mjs index tools`, `template/tools-index.html` | Lists every live tool in `builds/`, newest first, with CollectionPage JSON-LD. Refuses to build empty: it ships with the first tool. |
| 6. Ship-log and Ledger generator | `kit.mjs ship` | `ship/ship-log-row.html` and `ship-log-entry.json` (Stitch ship-log row), `ship/ledger-row.md` with category, the day-14 measure date and the 7-day AEO recheck date; `ship/state-aeo-recheck.md`, the dated row for State.md. Blocks a category area repeat inside 7 ships. |
| 7. This README | `README.md` | |
| Check | `kit.mjs check` | about 40 rules over all text, attributes, meta, JSON-LD and tool.js strings; any quoting. Report in `builds/<slug>/check/kit-check.txt`. Exit 1 on any FAIL. |
| Example | `example/src/` | a complete small tool (Business Days Counter) showing every component; noindex, never ships |
| Self-test | `test/run.mjs` | 147 tests of the generators, the checker (every bypass found in review stays caught), the launch standard (directories, checklist, AEO recheck, repo scan, email gates) and the counter. Run after any kit change. |
| Screenshots | `test/shots.mjs` | real 390 and 1440 px full-page shots with the main action run, plus overflow, font, tap-target and console report. Read the shots at full size before review. Needs playwright-core (`KIT_PLAYWRIGHT`, `KIT_CHROMIUM` to point at your own). |

## Components (class names in kit.css)

Use these inside `tool.html`; copy from `example/src/tool.html`.

- Cards: `.fig` (with `.fig-head` and a `.label.fig-label` like `FIG. 01 // INPUT`), `.fig-dim` for results.
- Grids: `.bento` plus `.bento-2`, `.bento-3`, `.bento-7-5` (inputs left, result right at 1024 px and up; stacked on phones).
- Fields: `.field` wrapping `<label>` and `.input`, `.textarea` or `.select` (16 px text, so iPhones do not zoom). `.hint` for help text.
- Buttons: `.btn.btn-primary` (one per tool, crimson), `.btn.btn-secondary` (teal outline), `.btn-ghost`, `.btn-sm`, `.btn-block` (full width on phones).
- Results: `.figure` (big Archivo number), `.figure-alert`, `.result-empty` placeholder, `.result[hidden]`.
- Tables: wrap `.table` in `.table-wrap` so it scrolls inside its box on phones; `.num` right-aligns figures.
- Timelines and logs: `.ledger` with `.ledger-row` and `.when`.
- Flags: `.flag.flag-alert`, `.flag-ok`, `.flag-info`. Always with words ("OPEN HOLD"), never color alone.
- `.notice` for a caution box, `.chip-live`, `.chip-coming`, `.chip-plain`.
- Type: `.display-xl`, `.display-lg`, `.headline-lg`, `.headline-md`, `.title-md`, `.body-md`, `.body-sm`, `.label`, `.muted`, `.m0`.

Design rules from Stitch v2: near-black canvas, crimson and teal light, 2 px corners, 1 px rules, Archivo for titles and key figures, Geist Mono for everything else. One crimson button per tool. No photos of things the tool does not do, no mock numbers.

## How a builder hands back

`builds/<slug>/` holds: `SPEC.md` (given), `src/`, `out/` (built), `aeo/`, `launch/`, `check/kit-check.txt` (0 FAIL), `tests/` with a passing log, `NOTES.md` (what you checked against which source, and anything left as FIELD VERIFY). Re-run `kit.mjs all <slug>` after every change; `out/` is rebuilt from `src/` each time, so never hand-edit `out/`.

## Compose notes (the maintainer, under the deploy lock)

- The kit itself ships first as its own release: `out/assets/kit/v1/` (kit.css, counter.js, fonts and both OFL files), plus the `/tools/` index page. Tool releases after that only add `out/tools/<slug>/`; the check confirms each build's preview copy of `assets/kit/v1/` matches the kit byte for byte, so compose skips it.
- `/assets/kit/v1/` is versioned. Never change a file there after it is live; a change makes `v2`.
- Paste the `aeo/` parts as `aeo/README.md` says. `feed-event.json` time comes from `date` at deploy, never typed.
- Ledger.md (pass another with `--ledger`) needs a `category` column (header in `ship/ledger-row.md`) before the first row goes in.
- The use counter Worker is separate: its own reviewed release with a daily write cap, a log and an off switch. Only after it is live does `config.json` get `counterEndpoint`; rebuild the tools, and their CSP `connect-src` opens to that one origin.
- Before `counterEndpoint` is set, the live `/privacy/` page must say what the counter records (tool name, day, returning flag; no IP stored, no cookie, nothing typed) and the two local-storage values. Same release as the Worker.
- The kit release also needs `/tools/` (from `kit.mjs index tools`) and a nav or footer link to it on the main site.

## Fonts and licenses

See `LICENSES.md`. Both fonts are SIL Open Font License 1.1 and self-hosted under `/assets/kit/v1/fonts/`. No Google Fonts call.
