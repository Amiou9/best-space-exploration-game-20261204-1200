// tools/test.mjs — Verifikasi headless (CDP, Node stdlib + WebSocket global):
// load tanpa console error / request gagal, kapal bisa terbang, pickup bisa
// dikumpulkan, misi bisa diselesaikan, lalu 3 screenshot JPEG 1280x720.
// Pakai: node tools/test.mjs  (serve.ts harus jalan di :8080, chrome headless
// shell jalan dengan --remote-debugging-port=9222)
import { writeFileSync, statSync } from 'node:fs';

const SHELL = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`;
const BASE = 'http://localhost:8080';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) failures++;
}

async function getJson(url) {
  const res = await fetch(url);
  return res.json();
}

class CDP {
  constructor(wsUrl) { this.ws = new WebSocket(wsUrl); this.id = 0; this.pending = new Map(); this.events = []; }
  async open() {
    await new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    this.ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id && this.pending.has(d.id)) { this.pending.get(d.id)(d); this.pending.delete(d.id); }
      else if (d.method) this.events.push(d);
    };
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    const msg = { id, method, params };
    if (sessionId) msg.sessionId = sessionId;
    this.ws.send(JSON.stringify(msg));
    return new Promise((res) => this.pending.set(id, res));
  }
  async evaluate(sessionId, expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
    if (r.result?.exceptionDetails) return { error: r.result.exceptionDetails.text || 'eval error' };
    return r.result?.result?.value;
  }
  async key(sessionId, type, code, key, vk) {
    await this.send('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk }, sessionId);
  }
  async shot(sessionId, path) {
    const r = await this.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }, sessionId);
    const buf = Buffer.from(r.result.data, 'base64');
    writeFileSync(path, buf);
    return buf.length;
  }
}

const version = await getJson('http://localhost:9222/json/version');
const cdp = new CDP(version.webSocketDebuggerUrl);
await cdp.open();

// tutup target halaman sisa dari run sebelumnya (tiap target menjalankan game WebGL)
for (const t of await getJson('http://localhost:9222/json/list')) {
  if (t.type === 'page') { try { await cdp.send('Target.closeTarget', { targetId: t.id }); } catch { /* abaikan */ } }
}
await sleep(500);

const { result: { targetId } } = await cdp.send('Target.createTarget', { url: 'about:blank' });
const { result: { sessionId } } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
await cdp.send('Page.enable', {}, sessionId);
await cdp.send('Runtime.enable', {}, sessionId);
await cdp.send('Network.enable', {}, sessionId);
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, sessionId);

async function navigate(url) {
  cdp.events.length = 0;
  await cdp.send('Page.navigate', { url }, sessionId);
  await sleep(1000);
  // tunggu game benar-benar termuat (di bawah beban, parse three.js bisa lambat)
  for (let i = 0; i < 60; i++) {
    const ok = await cdp.evaluate(sessionId, `!!window.__game`);
    if (ok === true) break;
    await sleep(500);
  }
  await sleep(800);
}

function consoleErrors() {
  return cdp.events.filter((e) =>
    (e.method === 'Runtime.exceptionThrown') ||
    (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') ||
    (e.method === 'Network.loadingFailed' && !e.params.canceled) ||
    (e.method === 'Network.responseReceived' && e.params.response.status >= 400));
}

// ---- 1. shot=start: load + title ----
await navigate(`${BASE}/?shot=start&seed=1`);
check('WebGL tersedia', await cdp.evaluate(sessionId, `!!document.createElement('canvas').getContext('webgl2')`));
check('game object ada', await cdp.evaluate(sessionId, `!!window.__game`));
check('mode title di shot=start', (await cdp.evaluate(sessionId, `window.__game.mode`)) === 'title');
const errs1 = consoleErrors();
check('tanpa console error / request gagal (start)', errs1.length === 0, errs1.length ? JSON.stringify(errs1.slice(0, 2)) : '');
const s1 = await cdp.shot(sessionId, 'screenshots/1-start.jpg');
check('screenshot 1-start.jpg <= 256 KiB', s1 <= 262144, `${s1} byte`);

// ---- 2. shot=play: terbang + pickup ----
await navigate(`${BASE}/?shot=play&seed=1`);
check('mode playing di shot=play', (await cdp.evaluate(sessionId, `window.__game.mode`)) === 'playing');
check('resource awal shot=play (3 rempah, 1 kristal)', (await cdp.evaluate(sessionId, `window.__game.rempah + '/' + window.__game.kristal`)) === '3/1');
const before = await cdp.evaluate(sessionId, `window.__game.shipPos`);
await cdp.key(sessionId, 'keyDown', 'KeyW', 'w', 87);
await cdp.key(sessionId, 'rawKeyDown', 'KeyW', 'w', 87);
await sleep(2000);
await cdp.key(sessionId, 'keyUp', 'KeyW', 'w', 87);
const after = await cdp.evaluate(sessionId, `window.__game.shipPos`);
const speed = Number(await cdp.evaluate(sessionId, `window.__game.shipSpeed`)) || 0;
const moved = Math.hypot(after[0] - before[0], after[1] - before[1], after[2] - before[2]);
check('kapal bergerak saat W ditekan', moved > 5 && speed > 1, `pindah ${moved.toFixed(1)} unit, speed ${speed.toFixed(1)}`);
// teleport ke pickup rempah terdekat, tunggu, cek terkumpul
const tele = await cdp.evaluate(sessionId, `(() => { const p = window.__game.pickups().find(q => q.type === 'rempah'); if (!p) return null; window.__game.teleport(p.x, p.y, p.z); return p.type; })()`);
check('teleport ke pickup rempah', tele === 'rempah');
await sleep(700);
check('rempah bertambah setelah terbang melewatinya', (await cdp.evaluate(sessionId, `window.__game.rempah`)) === 4);
const errs2 = consoleErrors();
check('tanpa console error / request gagal (play)', errs2.length === 0, errs2.length ? JSON.stringify(errs2.slice(0, 2)) : '');
const s2 = await cdp.shot(sessionId, 'screenshots/2-play.jpg');
check('screenshot 2-play.jpg <= 256 KiB', s2 <= 262144, `${s2} byte`);

// ---- 3. shot=end: misi selesai ----
await navigate(`${BASE}/?shot=end&seed=1`);
await sleep(1200);
check('mode complete di shot=end', (await cdp.evaluate(sessionId, `window.__game.mode`)) === 'complete');
check('skor akhir > 0', (await cdp.evaluate(sessionId, `window.__game.score`)) > 0);
const errs3 = consoleErrors();
check('tanpa console error / request gagal (end)', errs3.length === 0, errs3.length ? JSON.stringify(errs3.slice(0, 2)) : '');
const s3 = await cdp.shot(sessionId, 'screenshots/3-end.jpg');
check('screenshot 3-end.jpg <= 256 KiB', s3 <= 262144, `${s3} byte`);

// ---- 4. dock manual: resource penuh + dekat stasiun = complete (tanpa shot) ----
await navigate(`${BASE}/?seed=1`);
await cdp.evaluate(sessionId, `window.__game.start()`);
await sleep(500);
await cdp.evaluate(sessionId, `window.__game.dock()`);
await sleep(800);
check('dock manual dengan kargo penuh menyelesaikan misi', (await cdp.evaluate(sessionId, `window.__game.mode`)) === 'complete');

// dimensi screenshot
for (const f of ['screenshots/1-start.jpg', 'screenshots/2-play.jpg', 'screenshots/3-end.jpg']) {
  const b = statSync(f).size;
  console.log(`  ${f}: ${b} byte`);
}

console.log(failures === 0 ? 'SEMUA VERIFIKASI LOLOS' : `${failures} VERIFIKASI GAGAL`);
try { await cdp.send('Target.closeTarget', { targetId }); } catch { /* abaikan */ }
process.exit(failures === 0 ? 0 : 1);
