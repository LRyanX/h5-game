// 用法：node tools/build.mjs [01 02 ...]   （不带参数 = 全部）
// 每件作品：NN-slug/src/main.js（入口，可 import 'three'）+ NN-slug/src/shell.html（含 <!--GAME--> 占位）
// 输出：NN-slug/play.html 单文件（three.js 一起内联，可离线打开）
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const want = process.argv.slice(2);
const dirs = fs.readdirSync(ROOT).filter(d => /^\d\d-/.test(d) && fs.existsSync(path.join(ROOT, d, 'src/main.js')))
  .filter(d => !want.length || want.includes(d.slice(0, 2)));

let failed = 0;
for (const d of dirs) {
  const src = path.join(ROOT, d, 'src');
  try {
    const r = await build({
      entryPoints: [path.join(src, 'main.js')], bundle: true, format: 'iife', minify: true,
      target: 'es2020', write: false, legalComments: 'none', logLevel: 'silent',
      nodePaths: [path.join(ROOT, 'tools/node_modules')]
    });
    const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
    const shell = fs.readFileSync(path.join(src, 'shell.html'), 'utf8');
    if (!shell.includes('<!--GAME-->')) throw new Error('shell.html 缺少 <!--GAME--> 占位');
    const html = shell.replace('<!--GAME-->', () => '<script>' + js + '</script>');
    fs.writeFileSync(path.join(ROOT, d, 'play.html'), html);
    console.log('OK  ', d, (html.length / 1024).toFixed(0) + ' KB');
  } catch (e) {
    failed++;
    console.log('FAIL', d, '\n' + (e.errors ? e.errors.map(x => `${x.location?.file}:${x.location?.line} ${x.text}`).join('\n') : e.message));
  }
}
process.exit(failed ? 1 : 0);
