// Takes screenshots of the running game through Chrome's DevTools protocol, several pages at once.
//   node tools/shoot.mjs screenshots 84                         every scene in shots.json
//   node tools/shoot.mjs <outDir> <quality> name=query [...]    scenes named here
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PROFILES = process.env.PROFILES ?? tmpdir();
const [outDir, quality, ...jobs] = process.argv.slice(2);
const root = fileURLToPath(new URL('../game', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
mkdirSync(outDir, { recursive: true });

const server = createServer((request, response) => {
  const path = new URL(request.url, 'http://x').pathname;
  try {
    const body = readFileSync(resolve(join(root, path === '/' ? 'index.html' : path)));
    response.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/html' }).end(body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));
const site = `http://127.0.0.1:${server.address().port}/`;

const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${mkdtempSync(join(PROFILES, 'chrome-'))}`, '--window-size=1280,800', '--hide-scrollbars', '--mute-audio', '--no-first-run', '--use-angle=d3d11', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const endpoint = await new Promise((ok, fail) => {
  let text = '';
  chrome.stderr.on('data', (d) => {
    text += d;
    const m = text.match(/ws:\/\/\S+/);
    if (m) ok(m[0]);
  });
  setTimeout(() => fail(new Error('Chrome did not start')), 20000).unref();
});

function connect(url) {
  const socket = new WebSocket(url);
  const waiting = new Map();
  const listeners = [];
  let id = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) waiting.get(message.id)?.(message.result ?? message);
    else listeners.forEach((f) => f(message));
  };
  return new Promise((ok) => {
    socket.onopen = () => ok({
      send: (method, params = {}) => new Promise((done) => {
        id += 1;
        waiting.set(id, done);
        socket.send(JSON.stringify({ id, method, params }));
      }),
      listen: (f) => listeners.push(f),
      close: () => socket.close(),
    });
  });
}

const port = new URL(endpoint).port;
const noisy = {};
async function shoot(job) {
  const at = job.indexOf('=');
  const [name, query] = [job.slice(0, at), job.slice(at + 1)];
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const page = await connect(target.webSocketDebuggerUrl);
  page.listen((m) => {
    if (m.method === 'Runtime.exceptionThrown') console.log(name, 'ERROR', m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && (noisy[name] = (noisy[name] ?? 0) + 1) < 4) console.log(name, m.params.type, m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 400));
  });
  await page.send('Runtime.enable');
  await page.send('Page.enable');
  await page.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  const began = Date.now();
  await page.send('Page.navigate', { url: `${site}?${query}` });
  let state = null;
  while (Date.now() - began < 55000) {
    state = (await page.send('Runtime.evaluate', { expression: 'window.__shotReady ? String(window.__shotMet) : ""' })).result?.value;
    if (state) break;
    await new Promise((ok) => setTimeout(ok, 120));
  }
  const { data } = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: Number(quality) });
  writeFileSync(join(outDir, `${name}.jpg`), Buffer.from(data, 'base64'));
  console.log(name, state ? `scene met: ${state}` : 'TIMED OUT', `${((Date.now() - began) / 1000).toFixed(1)}s`, `${Math.round(data.length * 0.75 / 1024)} KiB`);
  page.close();
  await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`);
}

const listed = () => JSON.parse(readFileSync(new URL('../shots.json', import.meta.url), 'utf8')).map((shot) => `${shot.name.replace('.jpg', '')}=${shot.query.slice(1)}`);
const queue = jobs.length ? [...jobs] : listed();
await Promise.all(Array.from({ length: Math.min(2, queue.length) }, async () => {
  while (queue.length) await shoot(queue.shift());
}));
chrome.kill();
server.close();
process.exit(0);
