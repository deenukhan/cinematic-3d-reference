/* Run a Three.js scene file. First time only: npm install --prefix <this folder>
   node shot.mjs my_scene.js --mode sheet     16 frames in one picture, to check the shot
   ... --mode draft    small, quick MP4 of the whole move
   ... --mode final    two silent 1920x1080 MP4s: NAME_reference.mp4 (colours, to look at) and NAME_movement.mp4 (soft grey, to upload to Seedance)
   Options: --out FOLDER (default: next to the scene file), --frames N (sheet only), --part 8-16 (only these seconds) */
import fs from 'fs'; import http from 'http'; import os from 'os'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args.splice(i, 2)[1]; }, stop = m => { console.error(m); process.exit(1); };
const mode = opt('mode', 'sheet'), frames = +opt('frames', 16), part = opt('part')?.split('-').map(Number), out = opt('out'), scene = args[0] && path.resolve(args[0]);
if (!scene || !fs.existsSync(scene)) stop('Scene file not found. Use: node shot.mjs my_scene.js --mode sheet'); if (!['sheet', 'draft', 'final'].includes(mode)) stop('--mode is sheet, draft or final');
let puppeteer; try { puppeteer = (await import('puppeteer-core')).default; } catch { stop(`First run:  npm install --prefix "${here}"`); }
const PF = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean), browser = [process.env.CHROME,
  ...{ darwin: ['', os.homedir()].flatMap(h => ['Google Chrome', 'Microsoft Edge', 'Brave Browser'].map(n => `${h}/Applications/${n}.app/Contents/MacOS/${n}`)), win32: PF.flatMap(p => [`${p}\\Google\\Chrome\\Application\\chrome.exe`, `${p}\\Microsoft\\Edge\\Application\\msedge.exe`]), linux: ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/microsoft-edge', '/usr/bin/chromium', '/usr/bin/chromium-browser'] }[process.platform] || []].find(p => p && fs.existsSync(p));
if (!browser) stop('No Chrome or Edge found. Install Google Chrome, or set CHROME to the browser program.');
const PAGE = `<!doctype html><meta charset="utf-8"><script type="importmap">{"imports":{"three":"/kit/node_modules/three/build/three.module.js","three/addons/":"/kit/node_modules/three/examples/jsm/","mediabunny":"/kit/node_modules/mediabunny/dist/bundles/mediabunny.min.mjs"}}</script><script type="module">import '/kit/kit.js';try{await import('/scene.js');window.ready=1}catch(e){window.ready=String(e.stack||e)}</script>`;
const srv = http.createServer((q, r) => {                                       // only this computer can reach it, and only the kit and the scene file are served
  const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end(PAGE);
  const f = u === '/scene.js' ? scene : u.startsWith('/kit/') ? path.join(here, u.slice(5)) : ''; if (!f || (f !== scene && !f.startsWith(here + path.sep)) || !fs.existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': 'text/javascript' }); fs.createReadStream(f).pipe(r);
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const b = await puppeteer.launch({ executablePath: browser, headless: true, protocolTimeout: 36e5, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--enable-unsafe-swiftshader', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] }); let code = 0;
try {
  const pg = await b.newPage(); pg.on('console', m => { const t = m.text(); if (/^(CHECK|  )/.test(t)) console.log(t); else if (m.type() === 'error' && !/404/.test(t)) console.log('BROWSER', t); });
  await pg.goto(`http://127.0.0.1:${srv.address().port}/`); await pg.waitForFunction('window.ready', { timeout: 12e4 }); const ok = await pg.evaluate('window.ready'); if (ok !== 1) throw Error('Error in the scene file:\n' + ok);
  const r = await pg.evaluate(o => renderShot(o), { mode, frames, part }), dir = out ? path.resolve(out) : path.dirname(scene); fs.mkdirSync(dir, { recursive: true });
  const save = (end, data) => { const file = path.join(dir, r.name + (part ? `_${part[0]}-${part[1]}s` : '') + end); fs.writeFileSync(file, Buffer.from(data, 'base64')); console.log(`DONE ${file} (${(fs.statSync(file).size / 1e6).toFixed(1)} MB)`); };
  save({ sheet: '_sheet.png', draft: '_draft.mp4', final: '_reference.mp4' }[mode], r.data); if (r.grey) save('_movement.mp4', r.grey); console.log(`Took ${r.seconds.toFixed(0)} s`);
} catch (e) { console.error(String(e.message || e)); code = 1; } finally { await b.close(); srv.close(); } process.exit(code);
