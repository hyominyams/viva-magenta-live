// Record a live slide as a perfectly smooth 60 fps video, without screen recording.
// A headless Chrome/Edge opens the page with ?rec=step, then repeats: advance exactly
// 1/60 s (window.__liveStep(), see ../template) and take a screenshot. How fast the
// computer is does not matter, so nothing stutters. Free: Node 22+, Chrome or Edge, ffmpeg.
//
//   node render_frames.mjs https://you.github.io/deck/slide1/ 6 slide1.mp4
//   node render_frames.mjs <url> <seconds> <out.mp4> [--size 1920x1080] [--step "Stage.step()"]
//        [--ready "window.Demo && Demo.started"]
//
// Screen-recording PowerPoint itself is not a good idea: it shows a web add-in at about
// 15 frames a second, so motion looks choppy whatever recorder you use.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : def;
};
const size = opt('--size', '1920x1080');
const stepExpr = opt('--step', 'window.__liveStep()');
const readyExpr = opt('--ready', "typeof window.__liveReady === 'function' ? window.__liveReady() : true");
const [pageUrl, secs, out] = args;
if (!pageUrl || !secs || !out) {
  console.error('usage: node render_frames.mjs <url> <seconds> <out.mp4> [--size WxH] [--step js] [--ready js]');
  process.exit(1);
}
const [W, H] = size.split('x').map(Number);
const url = new URL(pageUrl);
url.searchParams.set('rec', 'step');

const browser = process.env.BROWSER_PATH || [
  process.env['PROGRAMFILES(X86)'] && path.join(process.env['PROGRAMFILES(X86)'], 'Microsoft/Edge/Application/msedge.exe'),
  process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Microsoft/Edge/Application/msedge.exe'),
  process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Google/Chrome/Application/chrome.exe'),
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge',
].find((p) => p && fs.existsSync(p));
if (!browser) throw new Error('no Chrome/Edge found; set BROWSER_PATH');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const port = 9300 + Math.floor(Math.random() * 600);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'live-render-'));
const chrome = spawn(browser, ['--headless=new', '--hide-scrollbars', `--window-size=${W},${H}`,
  '--force-device-scale-factor=1', `--user-data-dir=${profile}`, `--remote-debugging-port=${port}`,
  '--no-first-run', 'about:blank'], { stdio: 'ignore' });

try {
  let wsUrl;
  for (let i = 0; i < 100 && !wsUrl; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      wsUrl = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl;
    } catch {}
    if (!wsUrl) await sleep(200);
  }
  if (!wsUrl) throw new Error('headless browser did not start');
  const ws = new WebSocket(wsUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let seq = 0;
  const pending = new Map();
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    const p = msg.id && pending.get(msg.id);
    if (!p) return;
    pending.delete(msg.id);
    msg.error ? p.rej(new Error(msg.error.message)) : p.res(msg.result);
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const id = ++seq;
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || expression);
    return r.result.value;
  };

  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: url.href });
  let ok = false;
  for (let i = 0; i < 200 && !ok; i++) {
    await sleep(100);
    ok = await evaluate(`document.readyState === 'complete' && (!document.fonts || document.fonts.status === 'loaded') && !!(${readyExpr})`).catch(() => false);
  }
  if (!ok) throw new Error('page did not get ready (check --ready)');
  await sleep(500);

  const ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', '60',
    '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out],
    { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((r) => ff.on('close', r));
  const frames = Math.round(Number(secs) * 60);
  const t0 = Date.now();
  for (let f = 0; f <= frames; f++) {
    if (f) await evaluate(stepExpr);
    const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 93 });
    if (!ff.stdin.write(Buffer.from(data, 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 60 === 0) process.stdout.write(`\r${(f / 60).toFixed(0)}/${secs}s`);
  }
  ff.stdin.end();
  await done;
  console.log(`\rwrote ${out}: ${frames + 1} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  await send('Browser.close').catch(() => {});
  ws.close();
} finally {
  chrome.kill();
  setTimeout(() => fs.rmSync(profile, { recursive: true, force: true }), 1500).unref?.();
}
