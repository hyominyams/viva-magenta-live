// Screenshots every slide's finished state (?still) at 1920x1080 with headless Edge.
// Needs the local server: npm run serve   (or BASE=https://... node scripts/capture.mjs)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import url from 'node:url';
import { SLIDES } from './slides.mjs';

const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'deck', 'captures');
const EDGE = process.env.EDGE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BASE = (process.env.BASE || 'http://localhost:5173').replace(/\/$/, '');
const profile = path.join(os.tmpdir(), 'vml-capture-profile'); // never touch the user's Edge profile

fs.mkdirSync(outDir, { recursive: true });
// node scripts/capture.mjs [id ...]  — only those pages (e.g. demo-intro); default: every slide
const ids = process.argv.slice(2);
for (const s of ids.length ? ids.map((id) => ({ id })) : SLIDES) {
  const out = path.join(outDir, `${s.id}.png`);
  execFileSync(EDGE, [
    '--headless=new',
    '--hide-scrollbars',
    '--window-size=1920,1080',
    '--force-device-scale-factor=1',
    `--user-data-dir=${profile}`,
    '--virtual-time-budget=5000',
    `--screenshot=${out}`,
    `${BASE}/slides/${s.id}/?still`,
  ], { stdio: 'ignore', timeout: 60000 });
  console.log('captured', s.id, fs.statSync(out).size, 'bytes');
}
