// 无头 Chrome 实测：node tools/shot.mjs <NN> [steps.mjs] [--size 390x844,400x580]
// 需要本地服务在 http://localhost:8770 （serve Period15 目录）；没开就自动起一个临时服务。
// steps.mjs 可选：export default async (page, size, shot) => { ... }，用 page.mouse / page.touchscreen 操作，shot('名字') 截图。
// 输出：Period15/NN-slug/test/<尺寸>-<名字>.png，并打印控制台报错。
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const no = args[0];
const dir = fs.readdirSync(ROOT).find(d => d.startsWith(no + '-'));
if (!dir) { console.error('找不到作品', no); process.exit(1); }
const stepsFile = args.find(a => a.endsWith('.mjs'));
const sizeArg = args[args.indexOf('--size') + 1];
const sizes = (args.includes('--size') ? sizeArg : '390x844,400x580').split(',').map(s => s.split('x').map(Number));

async function up(url) { return new Promise(r => http.get(url, res => { res.resume(); r(res.statusCode < 500); }).on('error', () => r(false))); }
let server = null, base = 'http://localhost:8770';
if (!(await up(base + '/'))) {
  // 临时静态服务（随机端口）
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json' };
  server = http.createServer((q, s) => {
    const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
    s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
  }).listen(0);
  base = 'http://localhost:' + server.address().port;
}

const outDir = path.join(ROOT, dir, 'test');
fs.mkdirSync(outDir, { recursive: true });
const steps = stepsFile ? (await import(pathToFileURL(path.resolve(stepsFile)).href)).default : null;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
let errors = 0;
for (const [w, h] of sizes) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: w < 768 });
  const page = await ctx.newPage();
  const tag = `${w}x${h}`;
  await page.route('**/favicon.ico', r => r.fulfill({ status: 204, body: '' }));
  page.on('response', r => { if (r.status() >= 400) console.log(`[${tag} http ${r.status()}]`, r.url()); });
  page.on('console', m => { if (/GL Driver Message|GPU stall/.test(m.text())) return; if (m.type() === 'error' || m.type() === 'warning') { if (m.type() === 'error') errors++; console.log(`[${tag} ${m.type()}]`, m.text().slice(0, 300)); } });
  page.on('pageerror', e => { errors++; console.log(`[${tag} pageerror]`, e.message.slice(0, 300)); });
  await page.goto(`${base}/${dir}/play.html`);
  await page.waitForTimeout(1500);
  const shot = async name => { const f = path.join(outDir, `${tag}-${name}.png`); await page.screenshot({ path: f }); console.log('shot', path.relative(ROOT, f)); };
  await shot('00-open');
  if (steps) await steps(page, { w, h }, shot);
  await ctx.close();
}
await browser.close();
if (server) server.close();
console.log(errors ? `控制台错误 ${errors} 条` : '控制台无错误');
process.exit(errors ? 1 : 0);
