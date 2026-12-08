#!/usr/bin/env node
// Real-viewport screenshots of a built tool and the /tools/ index, with the main action run for real.
//   node kit/test/shots.mjs <builds-dir> <slug> <out-dir> [fill-script.json]
// Needs playwright-core and a Chromium. Set KIT_PLAYWRIGHT (path to a playwright-core folder; default: resolve
// playwright-core normally) and KIT_CHROMIUM (browser binary; default: Playwright's own). Prints overflow and console errors.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';

const [buildsDir, slug, outDir, fillFile] = process.argv.slice(2);
if (!buildsDir || !slug || !outDir) { console.error('usage: shots.mjs <builds-dir> <slug> <out-dir> [fill.json]'); process.exit(2); }
const PW = process.env.KIT_PLAYWRIGHT || 'playwright-core';
const CHROME = process.env.KIT_CHROMIUM || undefined;
let chromium;
try { ({ chromium } = createRequire(import.meta.url)(PW)); } catch { console.error('shots.mjs needs playwright-core: npm i playwright-core, or set KIT_PLAYWRIGHT to its folder (and KIT_CHROMIUM to a browser binary if Playwright has none installed)'); process.exit(2); }
const fill = fillFile ? JSON.parse(fs.readFileSync(fillFile, 'utf8')) : null; // {fields: {"#id": "value"}, click: "selector", wait: "selector"}
fs.mkdirSync(outDir, { recursive: true });

const roots = [path.join(buildsDir, slug, 'out'), path.join(buildsDir, '_tools-index', 'out')];
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  let rel = decodeURIComponent(q.url.split('?')[0]); if (rel.endsWith('/')) rel += 'index.html';
  for (const root of roots) { const f = path.join(root, rel); if (f.startsWith(root) && fs.existsSync(f)) { r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); return r.end(fs.readFileSync(f)); } }
  r.writeHead(404); r.end();
});
await new Promise((res) => srv.listen(0, res));
const base = `http://localhost:${srv.address().port}`;
const browser = await chromium.launch({ executablePath: CHROME });
const report = [];
async function shoot(url, width, name, act) {
  const page = await browser.newPage({ viewport: { width, height: width < 600 ? 844 : 900 }, deviceScaleFactor: 1 });
  const errs = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(base + url, { waitUntil: 'networkidle' });
  if (act) await act(page);
  await page.waitForTimeout(300);
  const m = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth,
    archivo: document.fonts.check('600 32px Archivo'), geist: document.fonts.check('14px "Geist Mono"'),
    over: [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > document.documentElement.clientWidth + 1 && !e.closest('.table-wrap'); }).slice(0, 5).map((e) => e.tagName + '.' + e.className),
    smallTargets: [...document.querySelectorAll('a, button, input, select, textarea, summary')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height < 44 && !e.closest('.answer, .faq .a, .sources, .notice, .follow p') && e.offsetParent; }).slice(0, 5).map((e) => e.tagName + ' "' + (e.textContent || '').trim().slice(0, 20) + '" ' + Math.round(e.getBoundingClientRect().height)),
  }));
  await page.screenshot({ path: path.join(outDir, name), fullPage: true });
  report.push(`${name}: scrollWidth ${m.scrollWidth}/${m.clientWidth}, fonts Archivo ${m.archivo} Geist Mono ${m.geist}, overflow [${m.over.join(', ')}], under-44px targets [${m.smallTargets.join(', ')}], console [${errs.join(' | ')}]`);
  await page.close();
}
const run = fill ? async (page) => { for (const [sel, v] of Object.entries(fill.fields || {})) await page.fill(sel, v); await page.click(fill.click); if (fill.wait) await page.waitForSelector(fill.wait, { state: 'visible' }); } : null;
const toolUrl = `/tools/${slug}/?internal=1`;
await shoot(toolUrl, 390, `${slug}-390.png`);
if (run) await shoot(toolUrl, 390, `${slug}-390-result.png`, run);
await shoot(toolUrl, 1440, `${slug}-1440${run ? '-result' : ''}.png`, run);
if (fs.existsSync(path.join(buildsDir, '_tools-index', 'out', 'tools', 'index.html'))) {
  await shoot('/tools/', 390, 'tools-index-390.png');
  await shoot('/tools/', 1440, 'tools-index-1440.png');
}
await browser.close(); srv.close();
console.log(report.join('\n'));
