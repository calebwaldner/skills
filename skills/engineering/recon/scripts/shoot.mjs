/*
Usage: node shoot.mjs <workdir> [name regex]

Serves <workdir>/design over http, takes every shot in <workdir>/shots.mjs (or those whose
name matches the regex), and writes out/<name>.png plus contact sheets in sheets/.
Exits 1 if any shot failed.

shots.mjs:

  export default {
    design: 'Main.dc.html',                      // relative to design/; a section can override it
    viewport: { width: 1440, height: 900 },      // the size the design was drawn for
    ready: page => page.locator('.grid').waitFor(),   // optional: the design has rendered
    sections: [
      {
        title: 'Albums panel',
        shots: [
          {
            name: 'new-album-error-duplicate',   // unique, kebab-case; numbers are added for you
            caption: 'New Album error: the name is already used.',
            run: async (page, { drag, park }) => {
              await page.getByRole('button', { name: 'New Album' }).click();
              return page.getByRole('dialog');
            },
            settle: 250,                         // optional: ms to wait before the picture
          },
        ],
      },
    ],
  };

Every shot starts on a freshly loaded page (a Playwright Page), so shots never affect each other.

What `run` returns is the frame:
  nothing                   the viewport
  'full'                    the full scrolling page
  a locator, or an array    a crop around all of them, with a 16px margin
  { x, y, width, height }   that rectangle, in page pixels

Helpers, for the two things that otherwise go wrong:
  await park()              scroll to the top and move the pointer to the corner. Clicking leaves
                            the pointer behind, so the picture shows a hover state unless you park.
  await drag(from, to)      press on `from`, move to `to` in steps and stay there, still pressed, for
                            a mid-drag picture. Each is a locator (its center) or [x, y]. To drop:
                            await page.mouse.up().

For a state that passes by itself (progress, a spinner), set `settle: 0`, or freeze time:
await page.clock.install() before the click that starts it, then await page.clock.runFor(ms).
A locator waits for its element, so cropping to one that is hidden during the state photographs
the moment after it.
*/
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadPlan } from './plan.mjs';

const MARGIN = 16;
const PARALLEL = 4;
const PER_SHEET = 6;

function loadPlaywright() {
  const places = [
    process.env.RECON_PLAYWRIGHT,
    process.cwd(),
    path.join(process.cwd(), 'contractors-cloud-spa'),
    path.join(os.homedir(), 'Developer/code/contractors-cloud-stratus/contractors-cloud-spa'),
  ].filter(Boolean);
  for (const place of places) {
    try {
      return createRequire(path.join(place, 'package.json'))('playwright');
    } catch (error) {
      if (error.code !== 'MODULE_NOT_FOUND') throw error;
    }
  }
  throw new Error(`Playwright not found in:\n  ${places.join('\n  ')}\nSet RECON_PLAYWRIGHT to a folder whose node_modules has it.`);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.woff': 'font/woff', '.woff2': 'font/woff2',
};

async function serve(root) {
  const server = http.createServer((request, response) => {
    const file = path.join(root, decodeURIComponent(new URL(request.url, 'http://x').pathname));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'content-type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(response);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}

function helpers(page) {
  const point = async target => {
    if (Array.isArray(target)) return target;
    const box = await target.boundingBox();
    if (!box) throw new Error('drag: target is not visible');
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  return {
    park: async () => {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.mouse.move(0, 0);
    },
    drag: async (from, to) => {
      const [x, y] = await point(from);
      const [toX, toY] = await point(to);
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 8, y + 8, { steps: 3 });
      await page.mouse.move(toX - 4, toY - 2, { steps: 8 });
      await page.mouse.move(toX, toY, { steps: 3 });
    },
  };
}

async function frame(page, target) {
  if (!target) return {};
  if (target === 'full') return { fullPage: true };
  if (typeof target.width === 'number') return { fullPage: true, clip: target };
  const locators = Array.isArray(target) ? target : [target];
  const scroll = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));
  const boxes = await Promise.all(locators.map(locator => locator.boundingBox()));
  if (boxes.some(box => !box)) throw new Error('the element to crop to is not visible');
  const pageSize = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    height: Math.max(document.documentElement.scrollHeight, window.innerHeight),
  }));
  const left = Math.max(0, Math.min(...boxes.map(box => box.x)) + scroll.x - MARGIN);
  const top = Math.max(0, Math.min(...boxes.map(box => box.y)) + scroll.y - MARGIN);
  const right = Math.min(pageSize.width, Math.max(...boxes.map(box => box.x + box.width)) + scroll.x + MARGIN);
  const bottom = Math.min(pageSize.height, Math.max(...boxes.map(box => box.y + box.height)) + scroll.y + MARGIN);
  return { fullPage: true, clip: { x: left, y: top, width: right - left, height: bottom - top } };
}

async function attempt(browser, plan, shot, url, file) {
  const context = await browser.newContext({ viewport: plan.viewport ?? { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const failedLoads = [];
  const pageErrors = [];
  page.on('requestfailed', request => failedLoads.push(`did not load: ${request.url().slice(0, 200)}`));
  page.on('response', response => response.status() >= 400 && failedLoads.push(`${response.status()}: ${response.url().slice(0, 200)}`));
  page.on('pageerror', error => pageErrors.push(`page error: ${error.message.split('\n')[0]}`));
  try {
    await page.goto(`${url}/${shot.design.split('/').map(encodeURIComponent).join('/')}`, { waitUntil: 'networkidle' });
    await plan.ready?.(page);
    await page.evaluate(() => document.fonts.ready);
    const target = await shot.run(page, helpers(page));
    if (shot.settle !== 0) await page.waitForTimeout(shot.settle ?? 250);
    await page.screenshot({ path: file, ...(await frame(page, target)) });
    return { ok: true, failedLoads, pageErrors };
  } catch (error) {
    return { ok: false, failedLoads, pageErrors, reason: error.message.split('\n').slice(0, 4).join(' / ') };
  } finally {
    await context.close();
  }
}

async function contactSheets(browser, workdir, shots) {
  const dir = path.join(workdir, 'sheets');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir);
  const escape = text => text.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  const page = await browser.newPage({ viewport: { width: 1900, height: 900 } });
  for (let i = 0; i < shots.length; i += PER_SHEET) {
    const cells = shots.slice(i, i + PER_SHEET).map(shot => {
      const image = fs.readFileSync(path.join(workdir, 'out', `${shot.name}.png`)).toString('base64');
      return `<div><b>${shot.number} ${shot.name}</b><p>${escape(shot.caption)}</p><img src="data:image/png;base64,${image}"></div>`;
    });
    await page.setContent(`<style>
      body{margin:8px;background:#999;display:grid;grid-template-columns:repeat(3,1fr);gap:12px;font:16px/1.3 sans-serif}
      p{margin:2px 0 6px} img{max-width:100%;max-height:760px;outline:1px solid #000}
    </style>${cells.join('')}`, { waitUntil: 'load' });
    const first = shots[i].number;
    const last = shots[Math.min(i + PER_SHEET, shots.length) - 1].number;
    await page.screenshot({ path: path.join(dir, `${first}-${last}.png`), fullPage: true });
  }
  await page.close();
}

const [workdirArg, only] = process.argv.slice(2);
if (!workdirArg) throw new Error('Usage: node shoot.mjs <workdir> [name regex]');
const workdir = fs.realpathSync(workdirArg);
const { plan, shots } = await loadPlan(workdir);
const chosen = only ? shots.filter(shot => new RegExp(only).test(shot.name)) : shots;
if (!chosen.length) throw new Error(`no shot name matches ${only}`);

fs.mkdirSync(path.join(workdir, 'out'), { recursive: true });
const server = await serve(path.join(workdir, 'design'));
const browser = await loadPlaywright().chromium.launch();
let failures = 0;
const queue = [...chosen];
await Promise.all(Array.from({ length: PARALLEL }, async () => {
  for (let shot = queue.shift(); shot; shot = queue.shift()) {
    const file = path.join(workdir, 'out', `${shot.name}.png`);
    fs.rmSync(file, { force: true });
    let result = await attempt(browser, plan, shot, server.url, file);
    if (!result.ok || result.failedLoads.length) result = await attempt(browser, plan, shot, server.url, file);
    if (!result.ok) failures += 1;
    const notes = [result.reason, ...result.failedLoads, ...result.pageErrors].filter(Boolean);
    console.log([`${result.ok ? 'ok  ' : 'FAIL'} ${shot.number} ${shot.name}`, ...notes].join('\n       '));
  }
}));
const taken = chosen.filter(shot => fs.existsSync(path.join(workdir, 'out', `${shot.name}.png`)));
await contactSheets(browser, workdir, taken);
await browser.close();
server.close();
console.log(`${chosen.length - failures} of ${chosen.length} taken. Contact sheets: ${path.join(workdir, 'sheets')}`);
process.exitCode = failures ? 1 : 0;
