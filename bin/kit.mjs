#!/usr/bin/env node
// LamportAI Useful Things kit v1. One command line for every kit step.
//
//   node kit/bin/kit.mjs new    <slug>   scaffold builds/<slug>/src/ (never overwrites)
//   node kit/bin/kit.mjs build  <slug>   render the tool page into builds/<slug>/out/ (kit items 1 and 2)
//   node kit/bin/kit.mjs aeo    <slug>   JSON-LD, llms.txt, llms-full.txt, sitemap, feed.json parts (item 4)
//   node kit/bin/kit.mjs launch <slug>   X post and thread, Show HN draft, free-directory checklist (item 5)
//   node kit/bin/kit.mjs repo   <slug>   repo-ready open-source folder builds/<slug>/repo/ (launch standard a)
//   node kit/bin/kit.mjs scan   <slug>   secrets and personal-data scan of builds/<slug>/repo/ (also run by repo)
//   node kit/bin/kit.mjs check  <slug>   every page rule; exit 1 on any FAIL
//   node kit/bin/kit.mjs all    <slug>   build, aeo, check, launch, repo (with scan)
//   node kit/bin/kit.mjs ship   <slug> --date YYYY-MM-DD   ship-log, Ledger row, State.md AEO recheck row; ship day only
//   node kit/bin/kit.mjs index  tools    the /tools/ index page from every live tool in builds/
//
// Options: --builds <dir> (default: the builds/ folder next to kit/), --ledger <file> (default ../Ledger.md),
// --config <file> (default kit/config.json; the self-test uses it to try email settings).
// Zero dependencies: Node 18 or newer. Writes only inside builds/<slug>/ (index: builds/_tools-index/).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FACTORY = path.resolve(KIT, '..');
const WORKSPACE = path.resolve(FACTORY, '..', '..');
const CONFIG_FILE = (() => { const i = process.argv.indexOf('--config'); return i > 0 && process.argv[i + 1] ? path.resolve(process.argv[i + 1]) : path.join(KIT, 'config.json'); })();
const CONFIG = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
// Optional local files, never committed (*.local.json is in kit/.gitignore). See README "Local overrides".
//   kit.local.json            {owner, approvalQueue, deployLock, aeoCompare, xRule, voiceCheck}: your own process wording and voice checker
//   private-names.local.json  {names: [...]}: names the page, the launch drafts and the repo scan must never carry
// KIT_LOCAL and KIT_PRIVATE_NAMES (paths) add to or replace them; the self-test uses KIT_PRIVATE_NAMES.
const readJsonIf = (f) => { try { return f ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; } catch { return null; } };
const LOCAL = readJsonIf(process.env.KIT_LOCAL || path.join(KIT, 'kit.local.json')) || {};
const reEsc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PRIVATE_NAMES = [...new Set([...(readJsonIf(path.join(KIT, 'private-names.local.json'))?.names || []), ...(readJsonIf(process.env.KIT_PRIVATE_NAMES)?.names || [])])].filter((n) => typeof n === 'string' && n.trim().length >= 2).map((n) => n.trim());
const NAME_RE = PRIVATE_NAMES.length ? new RegExp(PRIVATE_NAMES.map((n) => `\\b${reEsc(n)}\\b`).join('|'), 'gi') : null;
const HANDLE = String(CONFIG.xHandle || '').replace(/^@/, '');
// the brand's X handle is public and may contain a private name; it is removed before the name rule runs
const namesIn = (s) => NAME_RE ? (HANDLE ? String(s).replace(new RegExp(reEsc(HANDLE), 'gi'), '') : String(s)).match(NAME_RE) || [] : [];
const OWNER = LOCAL.owner || 'the owner';
const QUEUE = LOCAL.approvalQueue ? ` (${LOCAL.approvalQueue})` : '';
const DEPLOY_LOCK = LOCAL.deployLock ? `\`${LOCAL.deployLock}\`` : 'your deploy lock';
const AEO_COMPARE = LOCAL.aeoCompare ? `\`${LOCAL.aeoCompare}\` saying REAL GAIN` : 'a repeat of the same three questions, in a later wave, that shows the change';
const X_RULE = LOCAL.xRule ? ` ${LOCAL.xRule}` : '';
const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const EM = String.fromCharCode(0x2014), EN = String.fromCharCode(0x2013);
const DASH_RE = new RegExp(`[${EM}${EN}]`, 'g');

// ---------- small helpers ----------
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const unesc = (s) => String(s ?? '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16))).replace(/&mdash;/g, EM).replace(/&ndash;/g, EN).replace(/&amp;/g, '&');
const strongify = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const plain = (s) => String(s ?? '').replace(/\*\*(.+?)\*\*/g, '$1');
const read = (p) => fs.readFileSync(p, 'utf8');
const exists = (p) => fs.existsSync(p);
function write(p, s) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); }
function copyDir(src, dst) {
  if (!exists(src)) return;
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const a = path.join(src, e.name), b = path.join(dst, e.name);
    if (fs.lstatSync(a).isSymbolicLink()) die(`symlink not allowed: ${a} (copy the real file in instead)`);
    if (e.isDirectory()) copyDir(a, b); else fs.copyFileSync(a, b);
  }
}
function listFiles(dir) { return exists(dir) ? fs.readdirSync(dir, { recursive: true }).filter((f) => fs.statSync(path.join(dir, f)).isFile()) : []; }
function render(tpl, vars) {
  let out = tpl.replace(/\{\{\{(\w+)\}\}\}/g, (_, k) => (vars[k] ?? ''));
  out = out.replace(/\{\{(\w+)\}\}/g, (_, k) => esc(vars[k] ?? ''));
  return out;
}
function args() {
  const a = process.argv.slice(2);
  const opts = { _: [] };
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith('--')) { const k = a[i].slice(2); const v = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true; opts[k] = v; }
    else opts._.push(a[i]);
  }
  return opts;
}
const OPTS = args();
const BUILDS = path.resolve(OPTS.builds || path.join(FACTORY, 'builds'));
const LEDGER = path.resolve(OPTS.ledger || path.join(FACTORY, 'Ledger.md'));
const rel = (p) => path.relative(process.cwd(), p) || '.';
const paths = (slug) => {
  const root = path.join(BUILDS, slug);
  return { root, src: path.join(root, 'src'), out: path.join(root, 'out'), page: path.join(root, 'out', 'tools', slug),
    aeo: path.join(root, 'aeo'), launch: path.join(root, 'launch'), ship: path.join(root, 'ship'), repo: path.join(root, 'repo') };
};
const category = (c) => CONFIG.categories.find((x) => x.slug === c);
const toolUrl = (slug) => `${CONFIG.site}/tools/${slug}/`;
// BREADTH RULE compares groups, so tax and personal finance count as one area.
function groupOf(cell) {
  const v = String(cell || '').trim().toLowerCase();
  const c = CONFIG.categories.find((x) => x.slug === v || x.label.toLowerCase() === v || v.startsWith(x.label.toLowerCase()) || v.startsWith(x.slug));
  return c ? (c.group || c.slug) : v;
}
const originOf = (u) => { const x = new URL(u); if (x.protocol !== 'https:') throw new Error(`${u} must be https`); return x.origin; };
const counterOrigin = () => (CONFIG.counterEndpoint ? originOf(CONFIG.counterEndpoint) : '');
const emailOn = () => !!(CONFIG.emailCapture && CONFIG.emailCapture.enabled);

// ---------- tool.json ----------
function noSymlinks(dir) {
  if (fs.lstatSync(dir).isSymbolicLink()) die(`symlink not allowed: ${dir}`);
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const a = path.join(dir, e.name);
    if (e.isSymbolicLink()) die(`symlink not allowed: ${a} (copy the real file in instead)`);
    if (e.isDirectory()) noSymlinks(a);
  }
}
function loadTool(slug) {
  if (!SLUG_RE.test(slug)) die(`bad slug "${slug}" (lowercase letters, digits, hyphens; 3 to 64 chars)`);
  const p = path.join(paths(slug).src, 'tool.json');
  if (!exists(p)) die(`missing ${rel(p)}. Run: node kit/bin/kit.mjs new ${slug}`);
  noSymlinks(paths(slug).src);
  let t;
  try { t = JSON.parse(read(p)); } catch (e) { die(`tool.json is not valid JSON: ${e.message}`); }
  const errs = validateTool(t, slug);
  if (errs.length) die('tool.json problems:\n  - ' + errs.join('\n  - '));
  return t;
}
function approvedOrigins(slug) {
  const f = path.join(paths(slug).root, 'REVIEWER-APPROVED-ORIGINS.txt');
  return exists(f) ? read(f).split('\n').map((l) => l.trim()).filter((l) => /^https:\/\//.test(l)) : [];
}
function validateTool(t, slug) {
  const e = [];
  const req = ['slug', 'name', 'category', 'status', 'title', 'description', 'h1', 'answer', 'who', 'howTitle', 'steps', 'faqs', 'sources', 'schemaCategory', 'builder'];
  for (const k of req) if (t[k] === undefined || t[k] === null || t[k] === '') e.push(`${k} is required`);
  if (t.slug !== slug) e.push(`slug "${t.slug}" does not match folder "${slug}"`);
  if (t.category && !category(t.category)) e.push(`category "${t.category}" not in kit/config.json (${CONFIG.categories.map((c) => c.slug).join(', ')})`);
  if (!['coming', 'live', 'experiment'].includes(t.status)) e.push('status must be coming, live or experiment');
  if (t.title && t.title.length > 60) e.push(`title is ${t.title.length} chars (max 60)`);
  if (t.description && (t.description.length < 70 || t.description.length > 160)) e.push(`description is ${t.description.length} chars (70 to 160)`);
  if (!Array.isArray(t.steps) || t.steps.length < 2 || t.steps.length > 4) e.push('steps: 2 to 4 items');
  if (!Array.isArray(t.faqs) || t.faqs.length < 3) e.push('faqs: at least 3 {q, a}');
  else t.faqs.forEach((f, i) => { if (!f.q || !f.a) e.push(`faqs[${i}] needs q and a`); });
  if (!Array.isArray(t.sources) || t.sources.length < 1) e.push('sources: at least 1 {label, url, read}');
  else t.sources.forEach((s, i) => {
    if (!s.label || !/^https:\/\//.test(s.url || '')) e.push(`sources[${i}] needs label and an https url`);
    if (!DATE_RE.test(s.read || '')) e.push(`sources[${i}].read must be the date read, YYYY-MM-DD`);
  });
  const cat = category(t.category);
  if (cat && cat.advice && !t.disclaimer) e.push(`category ${t.category} needs a disclaimer (inform and cite, never advice)`);
  if (t.shipped && !DATE_RE.test(t.shipped)) e.push('shipped must be YYYY-MM-DD or null');
  if (t.status === 'live' && !t.shipped) e.push('status live needs a shipped date');
  if (t.status === 'live' && t.noindex) e.push('a live tool cannot be noindex');
  for (const o of t.connectOrigins || []) if (!/^https:\/\/[a-z0-9.-]+$/.test(o)) e.push(`connectOrigins entry "${o}" must be a bare https origin`);
  if (t.repoUrl && !/^https:\/\/github\.com\//.test(t.repoUrl)) e.push('repoUrl must be a https://github.com/ URL or absent');
  if (emailOn()) {
    if (t.privacy && (!/\binto the tool\b/i.test(t.privacy) || /e-?mail/i.test(t.privacy))) e.push('email capture is on, so the privacy line must be about the tool only, e.g. "Nothing you type into the tool leaves your browser" (the email form sends an address)');
    // Word lists both miss false wording and block honest pages, so the gate is a person: a separate reviewer rereads every privacy statement with the form on.
    if (!/^\S.* \d{4}-\d{2}-\d{2}$/.test(t.emailCopyReviewed || '')) e.push('email capture is on: emailCopyReviewed must be "<reviewer> YYYY-MM-DD", set by a separate reviewer after rereading every privacy statement on the page (answer, steps, FAQs, description) and making each one name the email form as the one exception');
  }
  if (t.usesAI !== undefined && typeof t.usesAI !== 'boolean') e.push('usesAI must be true or false (AI-only directories are listed only when true)');
  if (t.multiFeature !== undefined && typeof t.multiFeature !== 'boolean') e.push('multiFeature must be true or false (AlternativeTo declines one-job tools)');
  if (t.notable !== undefined && typeof t.notable !== 'boolean') e.push('notable must be true or false (Show HN and Product Hunt only for notable ships)');
  if (t.aeoQuestions !== undefined && (!Array.isArray(t.aeoQuestions) || t.aeoQuestions.length !== 3 || t.aeoQuestions.some((q) => typeof q !== 'string' || q.length < 8))) e.push('aeoQuestions: exactly 3 questions a stranger would type, or leave it out to use the first 3 FAQs');
  return e;
}

// ---------- 1 + 2: page ----------
function cmdNew(slug) {
  if (!SLUG_RE.test(slug)) die(`bad slug "${slug}"`);
  const p = paths(slug);
  const ex = path.join(KIT, 'example', 'src');
  let made = 0;
  for (const f of ['tool.json', 'tool.html', 'tool.js']) {
    const dst = path.join(p.src, f);
    if (exists(dst)) { console.log(`keep ${rel(dst)} (exists)`); continue; }
    let s = read(path.join(ex, f));
    if (f === 'tool.json') {
      const j = JSON.parse(s);
      Object.assign(j, { slug, name: 'TODO name', category: 'TODO', status: 'coming', shipped: null, noindex: false,
        title: 'TODO title (max 60 chars)', description: 'TODO 70 to 160 chars: what it does, for whom, free, in the browser.',
        h1: 'TODO h1', answer: 'TODO answer-first paragraph: what this is and who it is for, in the first sentence.',
        who: 'TODO', builder: 'TODO', notes: '', related: [], featureList: [],
        launch: { pain: { text: 'TODO', url: 'https://TODO' }, facts: [], screenshot: null } });
      s = JSON.stringify(j, null, 2) + '\n';
    }
    write(dst, s); made++;
    console.log(`made ${rel(dst)}`);
  }
  fs.mkdirSync(path.join(p.src, 'data'), { recursive: true });
  console.log(made ? `Next: edit ${rel(p.src)}/, then node kit/bin/kit.mjs all ${slug}` : 'Nothing new.');
}

function jsonLd(t) {
  const url = toolUrl(t.slug);
  const app = {
    '@type': 'WebApplication', '@id': url + '#app', name: t.name, url,
    description: plain(t.answer), applicationCategory: t.schemaCategory, operatingSystem: 'Any (runs in a web browser)',
    browserRequirements: 'Requires JavaScript', isAccessibleForFree: true, inLanguage: 'en',
    publisher: { '@type': 'Organization', name: 'LamportAI', url: CONFIG.site + '/' },
  };
  if (t.featureList?.length) app.featureList = t.featureList;
  if (t.shipped) app.datePublished = t.shipped;
  if (t.repoUrl) app.sameAs = [t.repoUrl];
  if (t.sources?.length) app.citation = t.sources.map((s) => ({ '@type': 'CreativeWork', name: s.label, url: s.url }));
  const faq = { '@type': 'FAQPage', '@id': url + '#faq', mainEntity: t.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };
  const crumbs = { '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'LamportAI', item: CONFIG.site + '/' },
    { '@type': 'ListItem', position: 2, name: 'Free tools', item: CONFIG.site + '/tools/' },
    { '@type': 'ListItem', position: 3, name: t.name, item: url } ] };
  return { '@context': 'https://schema.org', '@graph': [app, faq, crumbs] };
}

function csp(connectExtra = []) {
  // self lets a tool fetch its own data/ files; same origin, so nothing leaves lamportai.com
  const connect = ["'self'", counterOrigin(), ...connectExtra].filter(Boolean);
  const form = emailOn() && CONFIG.emailCapture.formAction ? originOf(CONFIG.emailCapture.formAction) : "'none'";
  return ["default-src 'none'", "script-src 'self'", "style-src 'self'", "font-src 'self'", "img-src 'self' data:",
    `connect-src ${connect.join(' ')}`, "manifest-src 'self'", "base-uri 'none'", `form-action ${form}`, "object-src 'none'"].join('; ');
}

// Launch standard (c): the email block renders nothing until the Kit account exists and config says so.
// Turning it on needs every gate below; a half-set config stops the build instead of shipping a form that drops addresses.
function emailGates() {
  const E = CONFIG.emailCapture || {};
  const errs = [];
  const today = new Date().toISOString().slice(0, 10);
  const realDate = (v) => DATE_RE.test(v || '') && !isNaN(Date.parse(v + 'T00:00:00Z')) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v && v >= '2026-12-07' && v <= today;
  if (!realDate(E.accountCreated)) errs.push('accountCreated must be the real date the Kit account was made (YYYY-MM-DD, not in the future)');
  if (!realDate(E.doubleOptInConfirmed)) errs.push('doubleOptInConfirmed must be the real date someone saw double opt-in ON in the Kit form settings (YYYY-MM-DD, not in the future)');
  if (!realDate(E.testSignupConfirmed)) errs.push('testSignupConfirmed must be the real date a test address got the confirmation email and only then showed as a subscriber (YYYY-MM-DD, not in the future)');
  if (realDate(E.accountCreated) && realDate(E.doubleOptInConfirmed) && realDate(E.testSignupConfirmed) && !(E.accountCreated <= E.doubleOptInConfirmed && E.doubleOptInConfirmed <= E.testSignupConfirmed)) errs.push('dates out of order: account, then double opt-in seen, then test sign-up');
  let origin = '';
  try { origin = originOf(E.formAction || ''); } catch { errs.push('formAction must be the https Kit form URL'); }
  if (origin && !(E.allowedFormOrigins || []).includes(origin)) errs.push(`formAction origin ${origin} is not in allowedFormOrigins`);
  if (!['/privacy/', `${CONFIG.site}/privacy/`].includes(E.privacyUrl || '')) errs.push(`privacyUrl must be /privacy/ or ${CONFIG.site}/privacy/ (our own privacy page, which names Kit)`);
  if (E.privacyNamesKit !== true) errs.push('privacyNamesKit must be true: the live privacy page says emails go to Kit before the form ships');
  return errs;
}
function emailBlock() {
  if (!emailOn()) return '';
  const errs = emailGates();
  if (errs.length) die('email capture is enabled but not ready (turn enabled off or fix):\n  - ' + errs.join('\n  - '));
  const E = CONFIG.emailCapture;
  return `<section class="fig" aria-labelledby="email-title">
    <span class="label fig-label">NEXT TOOL</span>
    <h2 class="headline-md" id="email-title">Get the next free tool by email</h2>
    <form class="stack" action="${esc(E.formAction)}" method="post">
      <div class="field"><label for="email-input">Email</label><input class="input" type="email" id="email-input" name="email_address" autocomplete="email" required></div>
      <button class="btn btn-secondary btn-block" type="submit">Send me the next tool</button>
    </form>
    <p class="body-sm muted m0">This form is the one part of the page that sends what you type: your email goes to Kit, the service that sends our emails, and is used only for these emails. You get a confirmation email first, and nothing else is sent until you click it. Unsubscribe in one click from any email. Sent by Lamport Labs, LLC. <a href="${esc(E.privacyUrl)}">Privacy</a></p>
  </section>`;
}

const SHARED_VARS = () => ({ counterEndpoint: CONFIG.counterEndpoint || '', counterHosts: (CONFIG.counterHosts || ['lamportai.com']).join(' '), emailHtml: emailBlock() });

function cmdBuild(slug) {
  const t = loadTool(slug);
  const p = paths(slug);
  const toolHtml = exists(path.join(p.src, 'tool.html')) ? read(path.join(p.src, 'tool.html')) : '';
  if (!toolHtml.trim()) die('src/tool.html is empty: the tool markup goes there');
  const cat = category(t.category);
  const statusMap = { live: ['chip-live', 'Live free tool'], coming: ['chip-coming', 'Coming'], experiment: ['chip-plain', 'Experiment'] };
  const ld = JSON.stringify(jsonLd(t)).replace(/</g, '\\u003c');
  const vars = {
    ...SHARED_VARS(),
    title: t.title, description: t.description, url: toolUrl(slug), robots: t.noindex ? 'noindex, nofollow' : 'index, follow',
    csp: csp(t.connectOrigins || []), slug, name: t.name, h1: t.h1,
    statusChipClass: statusMap[t.status][0], statusLabel: statusMap[t.status][1], categoryLabel: cat.label,
    answerHtml: strongify(t.answer),
    privacyItem: t.privacy ? `<li>${esc(t.privacy)}${emailOn() ? ' (the email form below is separate)' : ''}</li>` : '',
    toolHtml,
    disclaimerHtml: t.disclaimer ? `<aside class="notice" role="note"><span class="label">GENERAL INFORMATION</span><br>${strongify(t.disclaimer)}</aside>` : '',
    howTitle: t.howTitle,
    stepsHtml: t.steps.map((s) => `      <li>${strongify(s)}</li>`).join('\n'),
    faqHtml: t.faqs.map((f, i) => `      <details${i === 0 ? ' open' : ''}><summary>${esc(f.q)}</summary><div class="a body-md">${esc(f.a)}</div></details>`).join('\n'),
    sourcesHtml: t.sources.map((s) => `      <li><a href="${esc(s.url)}" rel="noopener">${esc(s.label)}</a><span class="read">Read ${esc(s.read)}</span></li>`).join('\n'),
    relatedHtml: t.related?.length ? `<section class="stack" aria-labelledby="related-title"><span class="label fig-label">RELATED</span><h2 class="headline-md" id="related-title">Related free pages</h2><ul class="sources">\n${t.related.map((r) => `      <li><a href="${esc(r.url)}">${esc(r.label)}</a></li>`).join('\n')}\n    </ul></section>` : '',
    repoHtml: t.repoUrl ? `<li><a href="${esc(t.repoUrl)}" rel="noopener">Open source</a></li>` : '',
    footerLine: `A free tool from LamportAI, a brand of Lamport Labs, LLC.${t.shipped ? ' Shipped ' + t.shipped + '.' : ''}`,
    jsonld: ld,
    scripts: exists(path.join(p.src, 'tool.js')) ? `<script src="/tools/${slug}/tool.js" defer></script>` : '',
  };
  const html = render(read(path.join(KIT, 'template', 'index.html')), vars);
  fs.rmSync(p.out, { recursive: true, force: true });
  write(path.join(p.page, 'index.html'), html);
  if (exists(path.join(p.src, 'tool.js'))) fs.copyFileSync(path.join(p.src, 'tool.js'), path.join(p.page, 'tool.js'));
  copyDir(path.join(p.src, 'data'), path.join(p.page, 'data'));
  copyDir(path.join(p.src, 'assets'), path.join(p.page, 'assets'));
  // preview copy of the kit; at compose time these must hash-match the kit release
  copyDir(path.join(KIT, 'assets', 'kit', 'v1'), path.join(p.out, 'assets', 'kit', 'v1'));
  fs.copyFileSync(path.join(KIT, 'assets', 'favicon.svg'), path.join(p.out, 'favicon.svg'));
  console.log(`built ${rel(path.join(p.page, 'index.html'))} (preview: python3 -m http.server 8787 -d ${rel(p.out)}, then /tools/${slug}/?internal=1)`);
}

// ---------- 4: AEO ----------
function cmdAeo(slug) {
  const t = loadTool(slug);
  const p = paths(slug);
  const url = toolUrl(slug);
  const day = t.shipped || 'SHIP-DATE';
  fs.rmSync(p.aeo, { recursive: true, force: true });
  write(path.join(p.aeo, 'jsonld.json'), JSON.stringify(jsonLd(t), null, 2) + '\n');
  write(path.join(p.aeo, 'llms.txt.part'), `- [${t.name}](${url}): ${plain(t.answer)} Free, runs in the browser.\n`);
  const full = [
    `## ${t.name}`, '', `URL: ${url}`, `Category: ${category(t.category).label}`, t.shipped ? `Shipped: ${t.shipped}` : 'Status: coming', '',
    plain(t.answer), '', `Who it is for: ${t.who}`, '', 'How it works:', ...t.steps.map((s, i) => `${i + 1}. ${plain(s)}`), '',
    ...(t.privacy ? [`Privacy: ${t.privacy}.`.replace(/\.\.$/, '.'), ''] : []), ...(t.disclaimer ? [plain(t.disclaimer), ''] : []),
    'Questions:', ...t.faqs.flatMap((f) => [`Q: ${f.q}`, `A: ${f.a}`]), '',
    'Sources:', ...t.sources.map((s) => `- ${s.label}: ${s.url} (read ${s.read})`), '',
  ].join('\n');
  write(path.join(p.aeo, 'llms-full.txt.part'), full + '\n');
  write(path.join(p.aeo, 'sitemap.part.xml'), `  <url><loc>${url}</loc><lastmod>${day}</lastmod></url>\n`);
  write(path.join(p.aeo, 'feed-event.json'), JSON.stringify({
    agent: 'Builder agent', type: 'ship', text: `Builder agent shipped ${t.name}, a free tool, at lamportai.com/tools/${slug}/`,
    time: 'SET AT COMPOSE from the deploy time (format "Dec 8, 9:31 AM")', iso: 'SET AT COMPOSE from the deploy time',
  }, null, 2) + '\n');
  write(path.join(p.aeo, 'README.md'), [
    `# AEO parts for ${t.name}`, '',
    'Pasted into the live release at compose time, under the deploy lock. Nothing here is live.', '',
    `- \`jsonld.json\`: already inlined in \`out/tools/${slug}/index.html\`; kept here for review.`,
    '- `llms.txt.part`: one line, appended under a `## Free tools` heading in `out/llms.txt` (create the heading once).',
    '- `llms-full.txt.part`: one section, appended to `out/llms-full.txt`.',
    '- `sitemap.part.xml`: one `<url>`, inserted before `</urlset>` in `out/sitemap.xml`.',
    '- `feed-event.json`: one event, prepended to `events` in `out/feed.json` (keep its shape: agent, type, text, time, iso; bump `count` and `generated`). Fill `time` and `iso` from the real deploy time with `date`, never typed.',
    '- The `/tools/` index card comes from `node kit/bin/kit.mjs index tools`, rebuilt from every live tool.', '',
  ].join('\n'));
  console.log(`aeo parts in ${rel(p.aeo)}/`);
}

// ---------- 5: launch post, Show HN, directories ----------
const X_URL_LEN = 23;
const xLen = (s) => s.replace(/https?:\/\/\S+/g, 'x'.repeat(X_URL_LEN)).length;
const HYPE = /\b(10x|one tenth|revolutionary|game[- ]?changer|viral|insane|world'?s first|best ever|guaranteed|thousands of|millions of|users love|everyone)\b/i;
const numbersIn = (s) => (s.replace(/https?:\/\/\S+/g, '').replace(/\(read \d{4}-\d{2}-\d{2}\)/g, '').replace(/^\d+\. /gm, '').match(/\d[\d,.%]*\d|\d/g) || []).map((n) => n.replace(/[.,]$/, ''));
function sourceOk(src, slug) {
  if (/^https:\/\/\S+$/.test(src)) return true;
  // a path that starts with kit/ means this kit folder, whatever the folder is called in a clone
  return [WORKSPACE, FACTORY, paths(slug).root, KIT].some((base) => exists(path.resolve(base, src))) || (/^kit\//.test(src) && exists(path.resolve(KIT, src.slice(4))));
}
function cmdLaunch(slug) {
  const t = loadTool(slug);
  const p = paths(slug);
  const L = t.launch || {};
  const url = toolUrl(slug);
  fs.rmSync(p.launch, { recursive: true, force: true });
  const errs = [];
  if (!L.pain?.text || !/^https:\/\/\S+$/.test(L.pain?.url || '')) errs.push('launch.pain needs text and an https url (the real public post the pick came from)');
  (L.facts || []).forEach((f, i) => {
    if (!f.text || !f.source) errs.push(`launch.facts[${i}] needs text and source`);
    else if (!sourceOk(f.source, slug)) errs.push(`launch.facts[${i}].source "${f.source}" is not an https URL or a file that exists`);
  });
  if (errs.length) die('launch problems:\n  - ' + errs.join('\n  - '));
  const first = plain(t.answer).split(/(?<=\.)\s/)[0];
  const posts = [];
  posts.push(`New free tool: ${t.name}.\n\n${first}\n\n${url}`);
  posts.push(`Why it exists: ${L.pain.text}`);
  posts.push('How it works:\n' + t.steps.map((s, i) => `${i + 1}. ${plain(s)}`).join('\n') + (t.privacy ? `\n\n${t.privacy}.`.replace(/\.\.$/, '.') : ''));
  if (L.facts?.length) posts.push(L.facts.map((f) => `- ${f.text}`).join('\n'));
  posts.push(`Free, no account. Every fact on the page links its source.${t.repoUrl ? ' Open source: ' + t.repoUrl : ''}\n\n${url}`);
  // every number must already be in checked page text or a sourced fact; pain.text gets no free pass
  const allowedText = [t.name, t.tagline || '', t.description, t.who, plain(t.answer), ...t.steps.map(plain), t.privacy || '', ...t.sources.map((s) => s.label), ...(L.facts || []).map((f) => f.text), url].join(' ');
  const allowedNums = new Set(numbersIn(allowedText));
  const showTitle = `Show HN: ${t.name}, ${t.tagline || plain(t.description).split(/(?<=\.)\s/)[0].replace(/\.$/, '')}`;
  const showBody = [
    plain(t.answer), '',
    `Who it is for: ${t.who}`, '',
    'How it works:', ...t.steps.map((s, i) => `${i + 1}. ${plain(s)}`), '',
    ...(t.privacy ? [`${t.privacy}.`.replace(/\.\.$/, '.'), ''] : []),
    `How it was built: by ${t.builder} from a written spec, using the LamportAI tool kit (one page, plain JavaScript, no server).${t.repoUrl ? ' Source: ' + t.repoUrl : ''}`, '',
    'Sources:', ...t.sources.map((s) => `- ${s.label}: ${s.url} (read ${s.read})`), '',
    ...(L.facts?.length ? ['Facts:', ...L.facts.map((f) => `- ${f.text}`), ''] : []),
    url,
  ].join('\n');
  const problems = [];
  const scan = (label, s) => {
    if (DASH_RE.test(s)) problems.push(`${label} has an em or en dash`);
    DASH_RE.lastIndex = 0;
    if (/--/.test(s)) problems.push(`${label} has a double hyphen`);
    if (/\S[ \t]-[ \t]/.test(s)) problems.push(`${label} has a spaced hyphen used as a dash`);
    if (voice) for (const h of voice.checkText(s, { openers: false }).filter((h) => !/dash|hyphen/.test(h.what))) problems.push(`${label}: ${h.what}`);
    if (HYPE.test(s)) problems.push(`${label} has a hype or unproven word: "${s.match(HYPE)[0]}"`);
    if (namesIn(s).length) problems.push(`${label} names a person`);
    for (const n of numbersIn(s)) if (!allowedNums.has(n)) problems.push(`${label}: number "${n}" is not in the page text or a sourced fact`);
  };
  posts.forEach((s, i) => { if (xLen(s) > 280) problems.push(`post ${i + 1} is ${xLen(s)} characters (X limit 280)`); scan(`post ${i + 1}`, s); });
  if (showTitle.length > 80) problems.push(`Show HN title is ${showTitle.length} characters (HN limit 80); set a shorter tool.json tagline`);
  scan('Show HN title', showTitle); scan('Show HN text', showBody);
  const phTagline = t.tagline || plain(t.description).split(/(?<=\.)\s/)[0].replace(/\.$/, '');
  if (t.notable === true && phTagline.length > 60) problems.push(`Product Hunt tagline is ${phTagline.length} characters (limit 60); set a shorter tool.json tagline`);
  if (problems.length) die('launch problems (nothing written):\n  - ' + problems.join('\n  - '));

  const md = [
    `# Launch post: ${t.name}`, '',
    `Status: DRAFT. Post only when all three hold: (1) the tool URL returns 200 on ${CONFIG.site.replace(/^https?:\/\//, '')}, (2) the separate reviewer SHIP is filed, (3) ${OWNER} has approved this post${QUEUE}.${X_RULE} Original post plus thread from the official account; no replies to accounts that did not engage first; log the post.`, '',
    `Pain source (not linked in the post): ${L.pain.url}`, '',
    `Screenshot to attach: ${L.screenshot || 'NONE YET: take a real 390 px screenshot of the live tool (no mockups) before posting'}`, '',
    ...posts.flatMap((s, i) => [`## ${i === 0 ? 'Post' : 'Thread ' + (i + 1)} (${xLen(s)}/280)`, '', '```text', s, '```', '']),
    '## Fact sources', '', ...(L.facts?.length ? L.facts.map((f) => `- ${f.text}: ${f.source}`) : ['- (no extra facts; posts use only the page text)']), '',
  ].join('\n');
  write(path.join(p.launch, 'x-post.md'), md);
  write(path.join(p.launch, 'x-post.json'), JSON.stringify({ slug, url, status: 'draft', posts, painUrl: L.pain.url }, null, 2) + '\n');
  write(path.join(p.launch, 'show-hn.md'), [
    `# Show HN draft: ${t.name}`, '',
    `Status: DRAFT for ${OWNER}${QUEUE}; never posted by an agent. Only for a notable ship. Post the URL as the link, then this text as the first comment.`, '',
    `Title (${showTitle.length}/80):`, '', '```text', showTitle, '```', '', 'First comment:', '', '```text', showBody, '```', '',
  ].join('\n'));
  if (t.notable === true) write(path.join(p.launch, 'product-hunt.md'), [
    `# Product Hunt draft: ${t.name}`, '',
    `Status: DRAFT for ${OWNER}${QUEUE}. Product Hunt posts only from a personal account, so this is a public post in a person's name: that person posts it, when they choose. Never posted by an agent. A new account waits one week before it can post (Product Hunt launch guide, read 2026-12-07).`, '',
    `- Name: ${t.name}`, `- Tagline (${phTagline.length}/60): ${phTagline}`, `- Link: ${url}`, '- Pricing: Free', `- Topics: ${category(t.category).label}`,
    `- Gallery: ${L.screenshot || 'at least one real screenshot of the live tool (no mockups)'}`, '', 'Maker comment:', '', '```text', showBody, '```', '',
  ].join('\n'));
  const D = JSON.parse(read(path.join(KIT, 'directories.json')));
  const fitsTool = (d) => !d.ownerOnly && (!d.notableOnly || t.notable === true) && (!d.multiFeatureOnly || t.multiFeature === true) && (d.fits === 'any' || (d.fits === 'ai' && t.usesAI === true) || (d.fits === 'developer' && t.category === 'developer-tools'));
  const go = D.directories.filter((d) => ['yes', 'no-fee-stated'].includes(d.free) && fitsTool(d));
  const notNow = D.directories.filter((d) => !go.includes(d));
  const why = (d) => d.ownerOnly ? `OWNER ONLY: ${d.ownerOnly}${t.notable === true ? ` This ship is notable: draft it for ${OWNER}${QUEUE}.` : ' Not a notable ship.'}` : d.free === 'skip' ? 'SKIP: ' + d.paid : !['yes', 'no-fee-stated'].includes(d.free) ? `SKIP for now: ${d.free}. ${d.requirements}` : d.notableOnly && t.notable !== true ? 'SKIP: notable ships only (tool.json notable is not true)' : d.multiFeatureOnly && t.multiFeature !== true ? 'SKIP: declines simple one-job tools (tool.json multiFeature is not true)' : d.fits === 'ai' ? 'SKIP: AI tools only, and this tool does not use AI (tool.json usesAI)' : 'SKIP: developer tools only';
  const cell = (s) => String(s || '').replace(/\|/g, '/').replace(/\n/g, ' ');
  const shortLine = plain(t.answer).split(/(?<=\.)\s/)[0];
  const tags = [category(t.category).label, 'free tool', 'no sign-up', ...(t.featureList || []).slice(0, 3)].map((s) => s.toLowerCase());
  write(path.join(p.launch, 'directories.md'), [
    `# Free directory listings: ${t.name}`, '',
    `Status: for the builder or the person submitting, after the tool is live and the reviewer SHIP is filed. Free listings only, never pay, no paid "featured" or "skip the line" step, no paid submission service. Submit under the brand with ${D.submitEmail}. Before each submit, open that directory's own submit page that day; if a fee, a required paid tier, an identity check or a required badge you have not decided on appears, skip it and write why in the done column. A free account is a sign-up: the person submitting uses ${D.submitEmail}, no card. Directory list verified ${D.verified} (kit/directories.json).`, '',
    '## Submit to these (free, fits this tool)', '',
    '| directory | submit page | needs | verified | done (date, result) |', '|---|---|---|---|---|',
    ...go.map((d) => `| ${cell(d.name)} | ${d.submitUrl} | ${d.free === 'no-fee-stated' ? 'No fee shown, but the page does not say free. ' : ''}${cell(d.requirements)} | ${d.verified || 'not on its own page'} | |`), '',
    '## Not for this tool', '',
    '| directory | why |', '|---|---|',
    ...notNow.map((d) => `| ${cell(d.name)} | ${cell(why(d))} |`), '',
    '## Listing text (copy as written; every line is from the checked page text)', '',
    `- Name: ${t.name}`, `- URL: ${url}`, `- Pricing: Free, no account`, `- Category: ${category(t.category).label}`,
    `- Headline (short): ${t.tagline || shortLine}`,
    `- One line (up to 160): ${t.description}`,
    `- Description: ${plain(t.answer)} ${t.steps.map(plain).join(' ')}${t.privacy ? ' ' + `${t.privacy}.`.replace(/\.\.$/, '.') : ''}`,
    `- Who it is for: ${t.who}`,
    `- Tags: ${tags.join(', ')}`,
    `- Maker: LamportAI (Lamport Labs, LLC). Contact ${D.submitEmail}.`,
    ...(t.repoUrl ? [`- Source code: ${t.repoUrl}`] : []),
    `- Screenshot: ${L.screenshot || 'take a real 390 px screenshot of the live tool first; no mockups'}`, '',
    'AI Tools Directory and similar sites reject machine-written descriptions; this text comes from the reviewed page, and the person submitting reads it before pasting.', '',
  ].join('\n'));
  const qs = aeoQuestions(t);
  write(path.join(p.launch, 'CHECKLIST.md'), [
    `# Ship checklist: ${t.name}`, '',
    'Work top to bottom. Tick each line with the date and the evidence. Nothing here sends, posts, buys or signs up on its own; each outside step names its gate.', '',
    '## Before deploy', '',
    `- [ ] \`check/kit-check.txt\` shows 0 FAIL (\`node kit/bin/kit.mjs all ${slug}\`)`,
    '- [ ] Separate reviewer SHIP filed, with a `Checks run:` line',
    '- [ ] Visual check PASS: full-page screenshots read at 390 and 1440 px (`test/shots.mjs`)',
    `- [ ] On ship day: tool.json status live, shipped and noindex false from \`date\`, \`all\` rerun, then \`ship ${slug} --date <that date>\` and \`index tools\``,
    `- [ ] Composed and deployed under ${DEPLOY_LOCK}`, '',
    '## Right after deploy', '',
    `- [ ] ${url} returns 200 and the page reads right on a phone`,
    '- [ ] `aeo/` parts pasted (llms.txt, llms-full.txt, sitemap, feed.json); feed time from `date`',
    '- [ ] Ledger row appended from `ship/ledger-row.md`; ship-log row from `ship/ship-log-row.html`',
    '- [ ] State.md AEO recheck row appended from `ship/state-aeo-recheck.md`',
    '- [ ] Real 390 px screenshot of the live tool saved and its path set in tool.json `launch.screenshot`', '',
    '## Distribution (free only)', '',
    `- [ ] X post and thread: \`launch/x-post.md\` is a draft; it goes to ${OWNER}${QUEUE} and waits for approval before posting`,
    `- [ ] Directories: \`launch/directories.md\` (${go.length} fit this tool); re-check each submit page is still free that day`,
    ...(t.notable === true ? [`- [ ] Product Hunt: \`launch/product-hunt.md\`. Goes to ${OWNER}${QUEUE}; posted from a personal account by that person, never an agent`] : []),
    `- [ ] Show HN: \`launch/show-hn.md\`${t.notable ? ' (marked notable)' : ' (only if this ship is notable; tool.json notable is not set)'}. Goes to ${OWNER}${QUEUE}; never posted by an agent`,
    `- [ ] Open-source repo: \`repo/\` passed the scan; push only once the GitHub account exists (${CONFIG.github?.accountExists ? 'account exists' : 'no account yet'}), then set tool.json repoUrl and rerun \`all\``,
    '- [ ] Email: nothing to do until the Kit account exists (kit/email/README.md)', '',
    '## Day 7 AEO recheck', '',
    'Is the page indexed, does lamportai.com/llms.txt list it, and do ChatGPT, Perplexity and Google AI answers name or cite it for these three questions? Log the result in the Ledger notes.', '',
    ...qs.map((q, i) => `${i + 1}. ${q}`), '',
    '## Day 14', '', '- [ ] Outside uses from the counter (internal excluded) into the Ledger row', '',
  ].join('\n'));
  write(path.join(p.launch, 'aeo-recheck.md'), [
    `# 7-day AEO recheck: ${t.name}`, '',
    `The dated row for State.md is written by \`kit.mjs ship\` (ship/state-aeo-recheck.md), because the date is ship day plus 7. Questions: ${t.aeoQuestions ? 'tool.json aeoQuestions' : 'NOT SET. These are the first three FAQs as a stand-in; ship refuses until tool.json aeoQuestions holds the 3 questions a stranger would ask an AI assistant'}:`, '',
    ...qs.map((q, i) => `${i + 1}. ${q}`), '',
    `Checks: (1) the URL is indexed (site: search on Google and Bing), (2) lamportai.com/llms.txt and llms-full.txt list it, (3) ChatGPT, Perplexity and Google AI answers, each asked the three questions in a fresh session: named, cited with a link, or absent. Record each answer as observed, with the date. No "improved" claim without ${AEO_COMPARE}.`, '',
  ].join('\n'));
  console.log(`launch drafts in ${rel(p.launch)}/ (x-post.md ${posts.length} posts, show-hn.md, directories.md ${go.length} free fits, CHECKLIST.md, aeo-recheck.md)`);
}
function aeoQuestions(t) {
  return Array.isArray(t.aeoQuestions) && t.aeoQuestions.length ? t.aeoQuestions : t.faqs.slice(0, 3).map((f) => f.q);
}

// ---------- launch standard (a): repo-ready folder ----------
const SECRET_RE = /((api[_-]?key|access[_-]?key|private[_-]?key|client[_-]?secret|secret|token|password|passwd|auth)(?:[_-]?(?:key|token|secret))?["'`]?\s*[:=]\s*["'`][^"'`\s]{8,}|\b[sr]k_(live|test)_[A-Za-z0-9]{10,}|\b(?:whsec|github_pat)_[A-Za-z0-9_]{16,}|\b(?:api[_-]?key|client[_-]?secret|secret|token|password|passwd)\s*[:=]\s*(?=[A-Za-z_-]*\d)[A-Za-z0-9_-]{12,}|\bAIza[0-9A-Za-z_-]{30,}|\beyJ[\w-]{8,}\.[\w-]{8,}\.|Bearer\s+[A-Za-z0-9._-]{20,}|hooks\.slack\.com\/services\/|discord(app)?\.com\/api\/webhooks\/|BEGIN [A-Z ]*PRIVATE KEY|AKIA[0-9A-Z]{16}|\bsk-[A-Za-z0-9_-]{20,}|\bgh[pousr]_[A-Za-z0-9]{20,}|CLOUDFLARE_API_TOKEN|xox[bap]-[A-Za-z0-9-]{10,})/i;
// env-file style lines (API_KEY=abc...), case-sensitive so ordinary code (myKey = f(x)) does not trip it
const ENV_SECRET_RE = /^[ \t]*(?:(?:\/\/|#|\*)[ \t]*)?(?:export[ \t]+)?[A-Z0-9_]*(?:KEY|SECRET|TOKEN|PASSWORD|PASSWD)[A-Z0-9_]*[ \t]*=[ \t]*[^\s"'`]{8,}/m;
function cmdRepo(slug) {
  const t = loadTool(slug);
  const p = paths(slug);
  if (!exists(path.join(p.page, 'index.html'))) die(`build first: node kit/bin/kit.mjs build ${slug}`);
  fs.rmSync(p.repo, { recursive: true, force: true });
  copyDir(p.out, path.join(p.repo, 'site'));
  copyDir(p.src, path.join(p.repo, 'src'));
  const pub = { ...t }; for (const k of ['builder', 'notes', 'launch', 'connectOrigins']) delete pub[k];
  write(path.join(p.repo, 'src', 'tool.json'), JSON.stringify(pub, null, 2) + '\n');
  const year = (t.shipped || new Date().toISOString()).slice(0, 4);
  write(path.join(p.repo, 'LICENSE'), `MIT License\n\nCopyright (c) ${year} Lamport Labs, LLC\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the "Software"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.\n\nThe fonts in site/assets/kit/v1/fonts/ are not under MIT: they are under the\nSIL Open Font License 1.1 (OFL-Archivo.txt, OFL-Geist.txt in the same folder).\n`);
  write(path.join(p.repo, 'README.md'), [
    `# ${t.name}`, '', plain(t.answer), '',
    t.status === 'live' ? `Live: ${toolUrl(slug)}` : `Page (not live yet): ${toolUrl(slug)}`, '', `Who it is for: ${t.who}`, '',
    '## How it works', '', ...t.steps.map((s, i) => `${i + 1}. ${plain(s)}`), '',
    ...(t.privacy ? [`${t.privacy}.`.replace(/\.\.$/, '.'), ''] : []), ...(t.disclaimer ? [plain(t.disclaimer), ''] : []),
    '## Run it locally', '', '```sh', 'python3 -m http.server 8787 -d site', `# open http://localhost:8787/tools/${slug}/`, '```', '',
    '`site/` is the built page. `src/` is what it is built from (tool.json for the words, tool.html and tool.js for the tool, data/ for the tables).', '',
    '## Sources', '', ...t.sources.map((s) => `- ${s.label}: ${s.url} (read ${s.read})`), '',
    '## Follow the build', '', `Follow the build on X: ${CONFIG.xUrl}`, '',
    '## License', '', 'MIT, copyright Lamport Labs, LLC. Fonts: SIL Open Font License 1.1.', '',
  ].join('\n'));
  write(path.join(p.repo, '.gitignore'), '.env\n.env.*\n*.pem\n*.key\n.DS_Store\nnode_modules/\n');
  const found = scanRepo(slug);
  if (found.length) { fs.rmSync(p.repo, { recursive: true, force: true }); die(`repo folder removed, scan found:\n  - ${found.join('\n  - ')}\nFix the source (src/), or if a hit is public data (an agency phone line), have the reviewer add the exact text to builds/${slug}/REVIEWER-APPROVED-PUBLIC-DATA.txt, then rerun.`); }
  console.log(`repo-ready folder in ${rel(p.repo)}/ (MIT, secrets and personal-data scan clean; push waits for the GitHub account)`);
}

// Secrets and personal-data scan over every file in repo/. A hit removes the folder (cmdRepo) or exits 1 (cmdScan).
const BINARY_RE = /\.(woff2?|png|jpe?g|gif|webp|ico|avif)$/i;
const ALLOWED_EMAILS = [...new Set(['hello@lamportai.com', ...(CONFIG.allowedEmails || [])].map((e) => e.toLowerCase()))];
const TOLL_FREE = /^(800|833|844|855|866|877|888)$/;
function luhn(digits) { let s = 0; for (let i = 0; i < digits.length; i++) { let d = Number(digits[digits.length - 1 - i]); if (i % 2) { d *= 2; if (d > 9) d -= 9; } s += d; } return s % 10 === 0; }
function approvedPublicData(p) {
  const allowFile = path.join(p.root, 'REVIEWER-APPROVED-PUBLIC-DATA.txt');
  // each line: <exact text> | approved by <reviewer> YYYY-MM-DD ; anything else is ignored
  return exists(allowFile) ? read(allowFile).split('\n').map((l) => l.match(/^(.{6,}?)\s+\|\s+approved by \S.* \d{4}-\d{2}-\d{2}\s*$/)).filter(Boolean).map((m) => m[1].trim()) : [];
}
function scanRepo(slug) {
  const p = paths(slug);
  const allowed = approvedPublicData(p);
  const hits = [];
  for (const f of listFiles(p.repo)) {
    const name = f.split(path.sep).join('/');
    if (/(^|\/)\.env(\.|$)|\.pem$|\.key$|(^|\/)id_(rsa|ed25519)|\.p12$|\.sqlite$|\.db$/i.test(name)) { hits.push(`${name}: secret-type file`); continue; }
    const raw = fs.readFileSync(path.join(p.repo, f));
    const text = raw.toString('utf8');
    if (BINARY_RE.test(name)) { if (/PRIVATE KEY|AKIA[0-9A-Z]{16}/.test(raw.toString('latin1'))) hits.push(`${name}: key text inside a binary file`); continue; }
    const add = (what, m) => { if (!allowed.includes(m.trim())) hits.push(`${name}: ${what} "${m.slice(0, 40)}"`); };
    const sec = text.match(SECRET_RE) || text.match(ENV_SECRET_RE); if (sec) hits.push(`${name}: possible secret "${sec[0].slice(0, 24)}..."`);
    for (const m of text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [])
      if (!ALLOWED_EMAILS.includes(m.toLowerCase()) && !/@example\.(com|org|net)$/i.test(m) && !/\.(woff2?|png|svg|jpe?g)$/i.test(m)) add('email address', m);
    for (const m of text.matchAll(/(?<![\w.-])(?:\+?1[ -]?)?\(?([2-9]\d{2})\)?[ .-]?([2-9]\d{2})[ .-]?(\d{4})(?![\w-])/g)) if (!TOLL_FREE.test(m[1])) add('phone number', m[0].trim());
    for (const m of text.match(/(?<!\d)\d{3}-\d{2}-\d{4}(?!\d)/g) || []) add('SSN-shaped number', m);
    for (const m of text.match(/(?<!\d)(?:\d{4}([ -])\d{4}\1\d{4}\1\d{1,7}|\d{4}([ -])\d{6}\2\d{5}|\d{13,19})(?![\d])/g) || []) { const d = m.replace(/\D/g, ''); if (d.length >= 13 && d.length <= 19 && luhn(d) && !/^(\d)\1+$/.test(d)) add('card-shaped number', m); }
    for (const m of namesIn(text)) add('person name', m);
    for (const m of text.match(/\/(Users|home)\/[A-Za-z0-9._-]+/g) || []) add('local path', m);
    for (const m of text.match(/\b(?:my-workspace|Planning\/_logs|Customers\/[A-Za-z0-9-]+)\b/g) || []) add('workspace path', m);
  }
  write(path.join(p.root, 'check', 'repo-scan.txt'), `repo scan for ${slug}: ${hits.length ? hits.length + ' hit(s)' : 'clean'}\n${hits.join('\n')}\n`);
  return hits;
}
function cmdScan(slug) {
  loadTool(slug);
  if (!exists(paths(slug).repo)) die(`no repo folder: node kit/bin/kit.mjs repo ${slug}`);
  const hits = scanRepo(slug);
  if (hits.length) { console.error('kit: repo scan hits:\n  - ' + hits.join('\n  - ')); process.exit(1); }
  console.log(`repo scan clean: ${rel(paths(slug).repo)}/`);
}

// ---------- 6: ship log + Ledger ----------
function ledgerRows() {
  if (!exists(LEDGER)) die(`no Ledger at ${rel(LEDGER)} (pass --ledger)`);
  const lines = read(LEDGER).split('\n');
  const hi = lines.findIndex((l) => /^\|\s*#\s*\|/.test(l));
  if (hi < 0) die(`no table header starting "| # |" in ${rel(LEDGER)}`);
  const head = lines[hi].split('|').map((c) => c.trim().toLowerCase());
  const ci = head.indexOf('category');
  const rows = [];
  for (let i = hi + 2; i < lines.length && lines[i].startsWith('|'); i++) {
    const cells = lines[i].split('|').map((c) => c.trim());
    if (!/^\d+$/.test(cells[1])) continue;
    rows.push({ n: Number(cells[1]), category: ci >= 0 ? cells[ci] : '' });
  }
  return { rows, hasCategory: ci >= 0 };
}
const LEDGER_HEADER = '| # | name | lamportai.com URL | shipped date | category | status | day-14 outside users | notes |\n|---|---|---|---|---|---|---|---|';
function cmdShip(slug) {
  const t = loadTool(slug);
  const p = paths(slug);
  const date = OPTS.date;
  if (!DATE_RE.test(date || '')) die('ship needs --date YYYY-MM-DD (the real deploy date, from `date`)');
  if (t.status !== 'live' || t.shipped !== date || t.noindex) die(`not ready to ship: tool.json needs status "live", shipped "${date}" and no noindex (now: status ${t.status}, shipped ${t.shipped}, noindex ${!!t.noindex}). Fix it, run kit.mjs all, then ship.`);
  if (runCheck(slug, { quiet: true }).fails) die(`kit check fails for ${slug}: run node kit/bin/kit.mjs all ${slug} and fix every FAIL first`);
  if (!t.aeoQuestions) die('ship needs tool.json aeoQuestions: the 3 questions a stranger would ask ChatGPT, Perplexity or Google that this tool answers (they drive the 7-day AEO recheck)');
  const { rows, hasCategory } = ledgerRows();
  if (!hasCategory) die(`BREADTH RULE cannot be checked: ${rel(LEDGER)} has no "category" column. Add it (header below, fill past rows), then ship.\n${LEDGER_HEADER}`);
  const url = toolUrl(slug);
  const n = rows.length ? Math.max(...rows.map((r) => r.n)) + 1 : 1;
  const recent = rows.slice(-(CONFIG.breadthWindow - 1));
  const mine = groupOf(t.category);
  const clash = recent.filter((r) => groupOf(r.category) === mine);
  if (clash.length && !OPTS['allow-breadth']) die(`BREADTH RULE: area "${mine}" already shipped in the last ${CONFIG.breadthWindow - 1} rows (row ${clash.map((r) => r.n).join(', ')}). Ship a different category first.`);
  const d14 = new Date(date + 'T12:00:00Z'); d14.setUTCDate(d14.getUTCDate() + 14);
  const day14 = d14.toISOString().slice(0, 10);
  const d7 = new Date(date + 'T12:00:00Z'); d7.setUTCDate(d7.getUTCDate() + 7);
  const cell = (s) => String(s).replace(/\|/g, '/').replace(/\n/g, ' ');
  const ledgerRow = `| ${n} | ${cell(t.name)} | ${url} | ${date} | ${t.category} | live | TODO (measure ${day14}: outside uses from the counter, internal excluded) | ${cell(t.notes || `built by ${t.builder}`)}; AEO recheck ${d7.toISOString().slice(0, 10)} |`;
  const entry = { date, slug, name: t.name, url, category: t.category, categoryLabel: category(t.category).label, status: 'live', type: 'live', builder: t.builder, note: t.notes || plain(t.description) };
  const rowHtml = `<div class="tr" data-kind="free"><time datetime="${esc(date)}">${esc(date)}</time><div class="ti"><b>${esc(t.name)}</b><a class="sub" href="/tools/${esc(slug)}/">lamportai.com/tools/${esc(slug)}/</a></div><p class="b-sm">${esc(entry.note)}</p><span class="st st-free">Free, no revenue yet</span></div>\n`;
  write(path.join(p.ship, 'ledger-row.md'), [`# Ledger row for ${t.name}`, '', 'Append under the Ledger table. Day-14 measure and 7-day AEO recheck dates are in the row.', '', ledgerRow, ''].join('\n'));
  write(path.join(p.ship, 'ship-log-entry.json'), JSON.stringify(entry, null, 2) + '\n');
  write(path.join(p.ship, 'ship-log-row.html'), rowHtml);
  const recheck = d7.toISOString().slice(0, 10);
  write(path.join(p.ship, 'state-aeo-recheck.md'), [`# State.md AEO recheck row for ${t.name}`, '', 'Append under "## AEO rechecks" in State.md (add the heading and header once). The hourly tick runs it on the date; steps in launch/aeo-recheck.md. Log the result in the Ledger notes.', '', '| slug | recheck date | questions | result |', '|---|---|---|---|', `| ${slug} | ${recheck} | ${aeoQuestions(t).map(cell).join('; ')} | pending |`, ''].join('\n'));
  console.log(`ship parts in ${rel(p.ship)}/ (Ledger row #${n}, AEO recheck ${d7.toISOString().slice(0, 10)}, day 14 = ${day14})`);
}

// ---------- /tools/ index ----------
function cmdIndex() {
  const tools = (exists(BUILDS) ? fs.readdirSync(BUILDS) : []).filter((d) => SLUG_RE.test(d) && exists(path.join(BUILDS, d, 'src', 'tool.json')))
    .map((d) => { try { return JSON.parse(read(path.join(BUILDS, d, 'src', 'tool.json'))); } catch { return null; } })
    .filter((t) => t && (t.status === 'live' || t.status === 'experiment') && t.shipped && !t.noindex && exists(path.join(BUILDS, t.slug, 'out', 'tools', t.slug, 'index.html')))
    .sort((a, b) => (b.shipped || '').localeCompare(a.shipped || ''));
  if (!tools.length && !OPTS['allow-empty']) die('no live tools with a built page in builds/: the /tools/ index ships with the first tool, never empty');
  const cards = tools.map((t) => `      <a class="fig tool-card" href="/tools/${esc(t.slug)}/">
        <div class="fig-head"><span class="label fig-label">${esc(category(t.category)?.label || t.category)}</span><span class="label muted">${t.status === 'experiment' ? 'Experiment' : 'Live'} ${esc(t.shipped)}</span></div>
        <span class="headline-md">${esc(t.name)}</span>
        <span class="body-sm muted">${esc(t.description)}</span>
      </a>`).join('\n');
  const url = CONFIG.site + '/tools/';
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'CollectionPage', '@id': url, name: 'Free tools from LamportAI', url, isPartOf: { '@type': 'WebSite', name: 'LamportAI', url: CONFIG.site + '/' },
      mainEntity: { '@type': 'ItemList', numberOfItems: tools.length, itemListElement: tools.map((t, i) => ({ '@type': 'ListItem', position: i + 1, url: toolUrl(t.slug), name: t.name })) } },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'LamportAI', item: CONFIG.site + '/' }, { '@type': 'ListItem', position: 2, name: 'Free tools', item: url }] } ] };
  const html = render(read(path.join(KIT, 'template', 'tools-index.html')), {
    ...SHARED_VARS(), csp: csp([]), url, count: String(tools.length), cardsHtml: cards || '      <p class="result-empty body-sm">The first tool is on its way.</p>',
    jsonld: JSON.stringify(ld).replace(/</g, '\\u003c'),
  });
  const root = path.join(BUILDS, '_tools-index');
  fs.rmSync(root, { recursive: true, force: true });
  write(path.join(root, 'out', 'tools', 'index.html'), html);
  copyDir(path.join(KIT, 'assets', 'kit', 'v1'), path.join(root, 'out', 'assets', 'kit', 'v1'));
  fs.copyFileSync(path.join(KIT, 'assets', 'favicon.svg'), path.join(root, 'out', 'favicon.svg'));
  for (const t of tools) copyDir(path.join(BUILDS, t.slug, 'out', 'tools', t.slug), path.join(root, 'out', 'tools', t.slug));
  write(path.join(root, 'aeo', 'llms.txt.part'), `- [Free tools](${url}): every free tool LamportAI has shipped, newest first (${tools.length} live).\n`);
  write(path.join(root, 'aeo', 'sitemap.part.xml'), `  <url><loc>${url}</loc><lastmod>${tools[0]?.shipped || 'SHIP-DATE'}</lastmod></url>\n`);
  console.log(`built ${rel(path.join(root, 'out', 'tools', 'index.html'))} with ${tools.length} tool(s)`);
}

// ---------- check ----------
// Voice check: your own checker if kit.local.json voiceCheck (or KIT_VOICE_CHECK) points at one that loads,
// else the built-in banned-word list in kit/voice-rules.txt. Both expose checkText(text) -> [{what}].
let voice = null, voiceSource = '';
const voicePath = process.env.KIT_VOICE_CHECK || (LOCAL.voiceCheck ? path.resolve(KIT, LOCAL.voiceCheck) : '');
if (voicePath) { try { voice = createRequire(import.meta.url)(voicePath); voiceSource = 'local voice checker'; } catch { voice = null; } }
if (!voice && exists(path.join(KIT, 'voice-rules.txt'))) {
  const banned = [];
  let on = false;
  for (const line of read(path.join(KIT, 'voice-rules.txt')).split(/\r?\n/)) {
    const l = line.trim().toLowerCase();
    if (!l || l.startsWith('#')) continue;
    if (/^\[.*\]$/.test(l)) { on = l === '[banned]'; continue; }
    if (on) banned.push(l);
  }
  const res = banned.map((w) => [w, new RegExp(`(^|[^\\p{L}\\p{N}'-])${reEsc(w)}(?=$|[^\\p{L}\\p{N}'-])`, 'iu')]);
  voice = { checkText: (text) => res.filter(([, re]) => re.test(text)).map(([w]) => ({ what: `banned word "${w}"` })) };
  voiceSource = 'kit/voice-rules.txt';
}
const TAG_RE = /<([a-zA-Z][\w:-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
const ATTR_RE = /([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
function tags(html) {
  const out = [];
  for (const m of html.matchAll(TAG_RE)) {
    const attrs = {};
    for (const a of m[2].matchAll(ATTR_RE)) attrs[a[1].toLowerCase()] = unesc(a[2] ?? a[3] ?? a[4] ?? '');
    out.push({ name: m[1].toLowerCase(), attrs, raw: m[0] });
  }
  return out;
}
const sameOrigin = (u) => /^\/(?!\/)/.test(u) || /^data:/.test(u) || /^https:\/\/lamportai\.com\//.test(u) || /^#/.test(u);
function jsStrings(js) {
  const out = [];
  for (const m of js.matchAll(/(["'`])((?:\\.|(?!\1)[^\\\n])*)\1/g)) out.push(m[2]);
  for (const m of js.matchAll(/\/\/([^\n]*)|\/\*([\s\S]*?)\*\//g)) out.push(m[1] ?? m[2]);
  return out.join('\n');
}
function runCheck(slug, { quiet = false } = {}) {
  const t = loadTool(slug);
  const p = paths(slug);
  const file = path.join(p.page, 'index.html');
  if (!exists(file)) die(`no page yet: run node kit/bin/kit.mjs build ${slug}`);
  const htmlRaw = read(file);
  const html = htmlRaw.replace(/<!--[\s\S]*?-->/g, '');
  const js = exists(path.join(p.page, 'tool.js')) ? read(path.join(p.page, 'tool.js')) : '';
  const T = tags(html);
  const visible = unesc(html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
  const attrText = T.flatMap((x) => Object.entries(x.attrs).filter(([k]) => !['href', 'src', 'content', 'class', 'id', 'for', 'type', 'rel', 'name', 'lang', 'charset', 'as', 'crossorigin', 'tabindex', 'role', 'method', 'action', 'autocomplete'].includes(k) || (k === 'content' && !['lk-slug', 'lk-counter', 'lk-hosts', 'viewport', 'robots', 'theme-color', 'twitter:card', 'twitter:site', 'twitter:creator'].includes(x.attrs.name) && !/Content-Security-Policy/i.test(x.attrs['http-equiv'] || '') && x.attrs.property !== 'og:url' && x.attrs.property !== 'og:type')).map(([, v]) => v)).join(' \n ');
  const ldText = (html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || [, ''])[1];
  const jsText = jsStrings(js);
  const dataStrings = [];
  const walk = (v) => { if (typeof v === 'string') dataStrings.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  for (const f of listFiles(path.join(p.page, 'data')).filter((f) => f.endsWith('.json'))) { try { walk(JSON.parse(read(path.join(p.page, 'data', f)))); } catch {} }
  // Public data a separate reviewer approved (a real place name that matches a private name, like "Sample County"): exact whole strings of 6 or more
  // characters from builds/<slug>/REVIEWER-APPROVED-PUBLIC-DATA.txt, skipped only in data/*.json. Page copy, tool.js and tool.json keep every check.
  const approvedData = approvedPublicData(p);
  const dataText = dataStrings.filter((v) => !/^https?:\/\//.test(v) && !approvedData.includes(v.trim())).join(' \n ');
  const badData = listFiles(path.join(p.page, 'data')).filter((f) => !f.endsWith('.json'));
  const strayCode = listFiles(p.page).filter((f) => /\.(css|js|mjs|html?)$/i.test(f) && f !== 'index.html' && f !== 'tool.js');
  const allText = [visible, attrText, ldText, jsText, dataText].join(' \n ');
  const results = [];
  const check = (name, ok, detail = '') => results.push({ name, ok: !!ok, detail });
  const warn = (name, ok, detail = '') => results.push({ name, ok: !!ok, detail, warnOnly: true });

  check('no unfilled {{placeholders}}', !/\{\{/.test(html));
  const todoHits = (JSON.stringify(t) + allText).match(/\bTODO\b/g);
  check('no TODO in tool.json, page or tool.js strings', !todoHits, todoHits ? `${todoHits.length} found` : '');
  const dashes = (allText + JSON.stringify(t)).match(DASH_RE) || [];
  check('no em or en dash anywhere (text, attributes, meta, JSON-LD, tool.js strings, tool.json)', dashes.length === 0, dashes.length ? `${dashes.length} found` : '');
  check('no double hyphen used as a dash', !/(^|[\s\w.,])--($|[\s\w])/m.test(visible + ' \n ' + attrText + ' \n ' + jsText + ' \n ' + dataText));
  if (voice) {
    const hits = voice.checkText(allText + '\n' + plain(JSON.stringify(t.launch || {})), { openers: false }).filter((h) => !/dash|hyphen/.test(h.what));
    check(`voice rules (${voiceSource} banned words), all text`, hits.length === 0, [...new Set(hits.map((h) => h.what))].slice(0, 5).join('; '));
  } else warn('voice rules', false, 'no voice checker: kit/voice-rules.txt is missing and kit.local.json voiceCheck is not set');
  const nameHits = namesIn(allText + ' \n ' + JSON.stringify(t));
  check(`first name rule: no private name anywhere (handle excepted)${NAME_RE ? '' : '; no private-names.local.json, nothing to match'}`, nameHits.length === 0, [...new Set(nameHits)].length ? `${nameHits.length} found` : '');
  check('no Stitch placeholder proof or aim-as-fact (142 shipped, 10x, one tenth)', !/142 shipped|\b10x\b|one tenth|day 142|\$120 \(vs/i.test(allText));
  const sell = allText.match(/\b(pricing|subscribe|subscription|upgrade to|buy now|free trial|paid plan|checkout)\b/gi);
  check('free-tool notice, no pricing or selling words', /Free tool/.test(visible) && !sell, sell ? sell.join(', ') : '');
  check('no Google Fonts, Tailwind CDN or other font CDN', !/fonts\.googleapis|fonts\.gstatic|cdn\.tailwindcss|use\.typekit|fonts\.bunny/i.test(html + js));

  // markup rules, any quoting
  const RES = { script: ['src'], img: ['src', 'srcset'], iframe: ['src'], frame: ['src'], source: ['src', 'srcset'], video: ['src', 'poster'], audio: ['src'], track: ['src'], embed: ['src'], object: ['data'], input: ['src'], image: ['href', 'xlink:href'], use: ['href', 'xlink:href'] };
  const extRes = [];
  for (const x of T) {
    for (const a of RES[x.name] || []) if (x.attrs[a] && !x.attrs[a].split(',').every((u) => sameOrigin(u.trim().split(/\s+/)[0]))) extRes.push(`<${x.name} ${a}=${x.attrs[a]}>`);
    if (x.name === 'link' && x.attrs.href && x.attrs.rel !== 'canonical' && !sameOrigin(x.attrs.href)) extRes.push(`<link href=${x.attrs.href}>`);
  }
  check('every script, stylesheet, font, image and media is same-origin', extRes.length === 0, extRes.slice(0, 4).join(', '));
  const banned = T.filter((x) => ['iframe', 'frame', 'object', 'embed', 'base', 'applet', 'portal'].includes(x.name)).map((x) => x.name);
  check('no iframe, object, embed or base tags', banned.length === 0, banned.join(', '));
  check('data/ holds only .json files (so every row is scanned)', badData.length === 0, badData.join(', '));
  check('no extra CSS, JS or HTML files in the tool folder (only index.html and tool.js)', strayCode.length === 0, strayCode.join(', '));
  check('no <style> element', !T.some((x) => x.name === 'style'));
  check('no inline style attributes (CSP style-src self)', !T.some((x) => 'style' in x.attrs));
  const handlers = T.flatMap((x) => Object.keys(x.attrs).filter((k) => /^on/.test(k)).map((k) => `${x.name} ${k}`));
  check('no inline event handlers', handlers.length === 0, handlers.slice(0, 4).join(', '));
  const jsUrls = T.flatMap((x) => Object.values(x.attrs)).filter((v) => /^\s*(javascript|vbscript):/i.test(v));
  check('no javascript: URLs', jsUrls.length === 0);
  const scripts = [...html.matchAll(/<script\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/script>/gi)];
  const inline = scripts.filter((m) => !/type\s*=\s*["']?application\/ld\+json/i.test(m[1]) && m[2].trim());
  check('no inline scripts besides JSON-LD (CSP script-src self)', inline.length === 0);
  const ldCount = scripts.filter((m) => /type\s*=\s*["']?application\/ld\+json/i.test(m[1])).length;
  check('exactly one JSON-LD block (the kit one)', ldCount === 1, String(ldCount));
  const cspMetas = T.filter((x) => x.name === 'meta' && x.attrs['http-equiv']);
  check('exactly one http-equiv meta: the kit CSP with default-src none', cspMetas.length === 1 && /^default-src 'none'/.test(cspMetas[0].attrs.content || ''));
  const forms = T.filter((x) => x.name === 'form' && x.attrs.action);
  const formOk = forms.every((x) => emailOn() && x.attrs.action === CONFIG.emailCapture.formAction);
  check('no form posts anywhere (email block only when enabled in config)', formOk);
  check('email capture hidden until enabled in config', emailOn() || !/id="email-title"/.test(html));

  // privacy: always scan tool.js; CSP is the real guard, this is the tripwire
  const NET = /\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts|RTCPeerConnection|SharedWorker|Worker|postMessage|eval)\b|\bimport\s*\(|new\s+Function|\bFunction\s*\(|\b(window|globalThis|self|top|parent|frames|navigator|document)\s*\[|\.(src|href|action|srcdoc)\s*=|setAttribute\s*\(\s*["'`](src|href|action|srcdoc|style|on\w+)|\blocation\b\s*(\.\s*\w+\s*)?=(?!=)|\blocation\s*\.\s*(assign|replace)|\.(search|hash|pathname|host|hostname|protocol)\s*=(?!=)|\bReflect\s*\.|\[\s*["'`][^\]]*["'`]\s*\+|\.open\s*\(|\.submit\s*\(|\.click\s*\(\s*\)|document\.cookie|\.innerHTML\s*=|insertAdjacentHTML|document\.write/g;
  // a fetch of the tool's own data file, as one string literal, is allowed
  const jsNoData = js.replace(new RegExp(`\\bfetch\\s*\\(\\s*(["'])(\\.\\/)?(data|/tools/${slug}/data)\\/[\\w.-]+\\.json\\1\\s*\\)`, 'g'), 'OWN_DATA()');
  const net = jsNoData.match(NET);
  const approved = approvedOrigins(slug);
  const unapproved = (t.connectOrigins || []).filter((o) => !approved.includes(o));
  check('tool.js: no network, dynamic code or raw HTML injection (use textContent)', !net || (t.connectOrigins?.length && !unapproved.length && net.every((n) => n === 'fetch')), net ? [...new Set(net)].join(', ') : '');
  check('connectOrigins: every extra origin is in REVIEWER-APPROVED-ORIGINS.txt', unapproved.length === 0, unapproved.join(', '));
  if (t.privacy && (t.connectOrigins || []).length) check('privacy line cannot claim local-only while the page connects out', false, 'drop the privacy line or the origins');

  check('exactly one h1', T.filter((x) => x.name === 'h1').length === 1);
  check('answer-first paragraph comes right after the h1', /<\/h1>\s*<p class="answer"/.test(html));
  check('title 60 chars or less', t.title.length <= 60, `${t.title.length}`);
  check('meta description 70 to 160 chars', t.description.length >= 70 && t.description.length <= 160, `${t.description.length}`);
  check('canonical is the lamportai.com tool URL', html.includes(`<link rel="canonical" href="${toolUrl(slug)}">`));
  check(`Follow the build on X CTA links ${CONFIG.xUrl}`, !!CONFIG.xUrl && html.includes(`href="${CONFIG.xUrl}"`) && /Follow the build on X/.test(visible));
  let ld = null;
  try { ld = JSON.parse(ldText); } catch { ld = null; }
  check('JSON-LD parses', !!ld);
  if (ld) {
    const types = (ld['@graph'] || []).map((g) => g['@type']);
    check('JSON-LD has WebApplication, FAQPage, BreadcrumbList', ['WebApplication', 'FAQPage', 'BreadcrumbList'].every((x) => types.includes(x)));
    const faq = ld['@graph'].find((g) => g['@type'] === 'FAQPage');
    const vis = t.faqs.every((f) => visible.includes(f.q) && visible.includes(f.a));
    check('every FAQPage question and answer is visible on the page, word for word', vis && faq?.mainEntity?.length === t.faqs.length);
  }
  check('counter script included', html.includes('<script src="/assets/kit/v1/counter.js" defer></script>'));
  check('lk-slug meta matches slug', html.includes(`<meta name="lk-slug" content="${slug}">`));
  warn('tool.js calls LamportKit.countUse() once per completed main action', /LamportKit\.countUse\s*\(/.test(js), js ? '' : 'no tool.js');
  for (const f of listFiles(path.join(p.page, 'data')).filter((f) => f.endsWith('.json'))) {
    let ok = true; try { JSON.parse(read(path.join(p.page, 'data', f))); } catch { ok = false; }
    check(`data/${f} is valid JSON`, ok);
  }
  if (t.status === 'live') {
    const left = listFiles(p.aeo).filter((f) => /SHIP-DATE/.test(read(path.join(p.aeo, f))));
    check('live tool: no SHIP-DATE left in aeo/ (run kit.mjs aeo again)', exists(p.aeo) && left.length === 0, left.join(', '));
  }
  if (!CONFIG.counterEndpoint) warn('counter endpoint set in kit/config.json', false, 'empty until the counter Worker ships; uses are not counted yet');
  const kitSrc = path.join(KIT, 'assets', 'kit', 'v1');
  const same = listFiles(kitSrc).every((f) => { const b = path.join(p.out, 'assets', 'kit', 'v1', f); return exists(b) && fs.readFileSync(b).equals(fs.readFileSync(path.join(kitSrc, f))); });
  check('preview kit assets match kit/assets/kit/v1 byte for byte', same);

  const fails = results.filter((r) => !r.ok && !r.warnOnly).length;
  const warns = results.filter((r) => !r.ok && r.warnOnly).length;
  const lines = results.map((r) => `${r.ok ? 'PASS' : r.warnOnly ? 'WARN' : 'FAIL'}  ${r.name}${r.detail ? '  (' + r.detail + ')' : ''}`);
  const report = [`kit check for ${slug}: ${results.length - fails - warns} pass, ${fails} fail, ${warns} warn`, ...lines].join('\n');
  write(path.join(p.root, 'check', 'kit-check.txt'), report + '\n');
  if (!quiet) console.log(report);
  return { fails, warns };
}
function cmdCheck(slug) { if (runCheck(slug).fails) process.exit(1); }

function die(msg) { console.error('kit: ' + msg); process.exit(1); }

const [cmd, slug] = OPTS._;
const cmds = { new: cmdNew, build: cmdBuild, aeo: cmdAeo, launch: cmdLaunch, repo: cmdRepo, scan: cmdScan, ship: cmdShip, check: cmdCheck, index: cmdIndex,
  all: (s) => { cmdBuild(s); cmdAeo(s); if (runCheck(s).fails) process.exit(1); cmdLaunch(s); cmdRepo(s); } };
if (!cmds[cmd] || !slug) { console.log(read(fileURLToPath(import.meta.url)).split('\n').slice(1, 19).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(cmd ? 1 : 0); }
cmds[cmd](slug);
