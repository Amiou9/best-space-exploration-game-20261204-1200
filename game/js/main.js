// main.js — NUSANTARA VOYAGE: pilot KM Elang Laut di Sistem Bintang Nusantara.
// Misi "Ekspedisi Rempah": kumpulkan 8 Rempah + 4 Kristal, kembali ke Stasiun
// Nusantara. Bahan bakar, lambung, radar, log penemuan, save otomatis.
import * as THREE from 'three';
import { World } from './world.js';
import { Ship } from './ship.js';
import { HUD } from './hud.js';
import { AudioFX } from './audio.js';
import { applyShot } from './shots.js';

const SAVE_KEY = 'nusantara-voyage-save-v1';
const BEST_KEY = 'nusantara-voyage-best-v1';
const NEED_REMPAH = 8;
const NEED_KRISTAL = 4;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1);

class Game {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    document.getElementById('game').appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 4000);
    this.world = new World(this.scene, seed);
    this.ship = new Ship(this.scene);
    this.hud = new HUD();
    this.audio = new AudioFX();

    this.mode = 'title';
    this.fuel = 100;
    this.hull = 100;
    this.rempah = 0;
    this.kristal = 0;
    this.elapsed = 0;
    this.invulnUntil = 0;
    this.discovered = new Set();
    this.saveTimer = 0;
    this.shotMode = false;
    this.input = { thrust: false, reverse: false, left: false, right: false, up: false, down: false, strafeLeft: false, strafeRight: false, brake: false, boost: false, mouseDX: 0, mouseDY: 0 };
    this.bindInput();
    this.bindButtons();
    addEventListener('resize', () => this.onResize());

    const save = this.readSave();
    this.hud.showTitle(!!save, this.readBest());
    this.hud.addLog('Selamat datang di Sistem Bintang Nusantara, Kapten.');
    this.hud.update(this.hudState());
    this.clock = new THREE.Clock();
    this.renderer.setAnimationLoop(() => this.tick());
  }

  // ---------- save / best ----------
  readSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { return null; } }
  readBest() { try { return JSON.parse(localStorage.getItem(BEST_KEY) || 'null'); } catch { return null; } }
  writeSave() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        rempah: this.rempah, kristal: this.kristal, fuel: this.fuel, hull: this.hull,
        elapsed: this.elapsed, pos: this.ship.pos.toArray(), discovered: [...this.discovered],
      }));
    } catch { /* penyimpanan opsional */ }
  }
  clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* abaikan */ } }
  writeBest(score, time) {
    const prev = this.readBest();
    if (!prev || score > prev.score) {
      try { localStorage.setItem(BEST_KEY, JSON.stringify({ score, time })); } catch { /* abaikan */ }
    }
  }

  // ---------- input ----------
  bindInput() {
    const key = (code, down) => {
      const i = this.input;
      switch (code) {
        case 'KeyW': case 'ArrowUp': i.thrust = down; break;
        case 'KeyS': case 'ArrowDown': i.reverse = down; break;
        case 'KeyA': case 'ArrowLeft': i.left = down; break;
        case 'KeyD': case 'ArrowRight': i.right = down; break;
        case 'KeyQ': i.strafeLeft = down; break;
        case 'KeyE': i.strafeRight = down; break;
        case 'Space': i.brake = down; break;
        case 'ShiftLeft': case 'ShiftRight': i.boost = down; break;
      }
    };
    addEventListener('keydown', (e) => {
      if (e.code === 'Space') e.preventDefault();
      if (e.repeat) return;
      key(e.code, true);
      if (e.code === 'KeyP' || e.code === 'Escape') this.togglePause();
      if (e.code === 'KeyR' && (this.mode === 'over' || this.mode === 'complete')) this.restart();
      if (e.code === 'KeyM') { this.audio.muted = !this.audio.muted; this.hud.toast(this.audio.muted ? 'Suara dimatikan (M)' : 'Suara dinyalakan (M)'); }
      if (e.code === 'Enter' && this.mode === 'title') this.startGame();
    });
    addEventListener('keyup', (e) => key(e.code, false));
    let dragging = false, lx = 0, ly = 0;
    const cv = this.renderer.domElement;
    cv.addEventListener('pointerdown', (e) => { dragging = true; lx = e.clientX; ly = e.clientY; this.audio.ensure(); });
    addEventListener('pointermove', (e) => {
      if (!dragging) return;
      this.input.mouseDX += e.clientX - lx;
      this.input.mouseDY += e.clientY - ly;
      lx = e.clientX; ly = e.clientY;
    });
    addEventListener('pointerup', () => { dragging = false; });
  }

  bindButtons() {
    const click = (id, fn) => document.getElementById(id).addEventListener('click', () => { this.audio.ensure(); this.audio.click(); fn(); });
    click('start-btn', () => this.startGame());
    click('continue-btn', () => this.startGame({ resume: true }));
    click('resume-btn', () => this.togglePause());
    click('again-btn', () => this.restart());
    click('menu-btn', () => this.toTitle());
    click('over-restart-btn', () => this.restart());
    click('over-menu-btn', () => this.toTitle());
  }

  // ---------- alur ----------
  toTitle() {
    this.mode = 'title';
    this.hud.showTitle(!!this.readSave(), this.readBest());
    this.hud.addLog('Kembali ke Stasiun Nusantara.');
  }

  startGame(opts = {}) {
    this.audio.ensure();
    if (opts.resume) {
      const s = this.readSave();
      if (s) {
        this.rempah = s.rempah; this.kristal = s.kristal; this.fuel = s.fuel; this.hull = s.hull;
        this.elapsed = s.elapsed || 0;
        this.ship.pos.fromArray(s.pos || [150, 2, 74]);
        this.discovered = new Set(s.discovered || []);
      }
    } else if (!opts.skipSave) {
      this.resetRun();
    }
    this.mode = 'playing';
    this.hud.hideOverlays();
    this.hud.toast('Misi: kumpulkan 8 Rempah + 4 Kristal, kembali ke Stasiun Nusantara.');
    this.hud.addLog('Ekspedisi Rempah dimulai. Selamat berlayar, Kapten.');
  }

  resetRun() {
    this.rempah = 0; this.kristal = 0; this.fuel = 100; this.hull = 100;
    this.elapsed = 0; this.discovered = new Set();
    this.ship.reset();
    for (const p of this.world.pickups) if (p.collected) this.world.respawnPickup(p);
    this.clearSave();
  }

  restart() { this.resetRun(); this.mode = 'playing'; this.hud.hideOverlays(); this.hud.toast('Ekspedisi dimulai lagi.'); }

  togglePause() {
    if (this.mode === 'playing') { this.mode = 'paused'; this.hud.showPause(); }
    else if (this.mode === 'paused') { this.mode = 'playing'; this.hud.hidePause(); }
  }

  setResources(r, k) { this.rempah = r; this.kristal = k; }
  log(text) { this.hud.addLog(text); }

  score() {
    const timeBonus = this.mode === 'complete' ? Math.max(0, Math.round(600 - this.elapsed)) * 2 : 0;
    return this.rempah * 100 + this.kristal * 150 + timeBonus;
  }

  fmtTime(s) { const m = Math.floor(s / 60); const ss = Math.floor(s % 60); return `${m}:${String(ss).padStart(2, '0')}`; }

  completeMission() {
    if (this.mode !== 'playing') return;
    this.mode = 'complete';
    const score = this.score();
    this.writeBest(score, this.fmtTime(this.elapsed));
    this.clearSave();
    this.audio.complete();
    this.hud.addLog(`Misi selesai! Skor ${score} — rempah Nusantara sampai di stasiun.`);
    this.hud.showComplete(`Skor ${score}  •  Waktu ${this.fmtTime(this.elapsed)}  •  Rempah 8/8  •  Kristal 4/4`);
  }

  gameOver(reason) {
    if (this.mode !== 'playing') return;
    this.mode = 'over';
    this.audio.damage();
    this.clearSave();
    this.hud.addLog(`Misi gagal: ${reason}`);
    this.hud.showOver(`${reason}  •  Rempah ${this.rempah}/8  •  Kristal ${this.kristal}/4  •  Waktu ${this.fmtTime(this.elapsed)}`);
  }

  // ---------- update ----------
  hudState() {
    const f = this.ship.forward();
    return {
      rempah: this.rempah, kristal: this.kristal, fuel: this.fuel, hull: this.hull,
      speed: this.ship.speed(),
      objective: this.rempah >= NEED_REMPAH && this.kristal >= NEED_KRISTAL
        ? 'Kargo penuh — kembali ke Stasiun Nusantara!'
        : `Kumpulkan Rempah ${this.rempah}/8 dan Kristal ${this.kristal}/4`,
      planets: this.world.planets.map((p) => ({ x: p.mesh.position.x, z: p.mesh.position.z, color: p.color, radius: p.radius })),
      station: { x: this.world.station.pos.x, z: this.world.station.pos.z },
      pickups: this.world.pickups.map((p) => ({ x: p.mesh.position.x, z: p.mesh.position.z, type: p.type, collected: p.collected })),
      asteroidsNear: this.world.asteroids.filter((a) => a.mesh.position.distanceTo(this.ship.pos) < 160).map((a) => ({ x: a.mesh.position.x, z: a.mesh.position.z })),
      ship: { x: this.ship.pos.x, z: this.ship.pos.z, fx: f.x, fz: f.z },
    };
  }

  tick() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    if (this.mode === 'playing') {
      this.elapsed += dt;
      const canThrust = this.fuel > 0;
      const input = { ...this.input, thrust: this.input.thrust && canThrust };
      this.ship.update(dt, input);
      this.input.mouseDX = 0; this.input.mouseDY = 0;

      // bahan bakar: boros saat thrust/boost, isi ulang pelan, cepat dekat stasiun
      const drain = this.ship.boosting ? 5.5 : this.ship.thrusting ? 2.2 : 0;
      this.fuel = Math.max(0, this.fuel - drain * dt);
      const dStation = this.ship.pos.distanceTo(this.world.station.pos);
      let regen = 0.6;
      if (dStation < this.world.station.refuelRadius) regen = 9;
      else {
        for (const p of this.world.planets) {
          if (this.ship.pos.distanceTo(p.mesh.position) < p.discoverRadius) { regen = 2.5; break; }
        }
      }
      this.fuel = Math.min(100, this.fuel + regen * dt);
      if (this.fuel <= 0 && drain > 0) this.hud.toast('Bahan bakar habis! Menunggu pengisian darurat…', 1800);

      this.audio.setThrottle(this.ship.thrusting ? (this.ship.boosting ? 1 : 0.6) : 0);
      this.world.update(dt);
      this.checkPickups();
      this.checkDiscovery();
      this.checkAsteroids();
      if (this.rempah >= NEED_REMPAH && this.kristal >= NEED_KRISTAL && dStation < this.world.station.dockRadius) {
        this.completeMission();
      }
      this.saveTimer += dt;
      if (this.saveTimer > 5) { this.saveTimer = 0; this.writeSave(); }
    } else if (this.mode === 'title' && !this.shotMode) {
      // sinematik: kamera mengorbit stasiun pelan
      this.world.update(dt);
      const t = performance.now() / 1000;
      this.camera.position.set(150 + Math.cos(t * 0.08) * 46, 14, 30 + Math.sin(t * 0.08) * 46);
      this.camera.lookAt(150, 0, 30);
    } else {
      this.world.update(dt);
      this.ship.updateCamera(dt, this.camera);
    }
    if (this.mode === 'playing' || this.mode === 'paused' || this.mode === 'over' || this.mode === 'complete') {
      this.ship.updateCamera(dt, this.camera);
    }
    this.hud.update(this.hudState());
    this.renderer.render(this.scene, this.camera);
  }

  checkPickups() {
    for (const p of this.world.pickups) {
      if (p.collected) continue;
      if (this.ship.pos.distanceTo(p.mesh.position) < 7.5) {
        p.collected = true;
        p.mesh.visible = false;
        p.respawnAt = this.world.time + 20;
        if (p.type === 'rempah') {
          this.rempah++;
          this.hud.addLog(`Rempah +1 (${this.rempah}/8)`);
          if (this.rempah === NEED_REMPAH) this.hud.toast('Rempah penuh! Tinggal Kristal, lalu pulang.');
        } else {
          this.kristal++;
          this.hud.addLog(`Kristal +1 (${this.kristal}/4)`);
          if (this.kristal === NEED_KRISTAL) this.hud.toast('Kristal penuh! Tinggal Rempah, lalu pulang.');
        }
        this.audio.pickup();
        this.writeSave();
      }
    }
  }

  checkDiscovery() {
    for (const p of this.world.planets) {
      if (this.discovered.has(p.name)) continue;
      if (this.ship.pos.distanceTo(p.mesh.position) < p.discoverRadius) {
        this.discovered.add(p.name);
        this.hud.addLog(`Ditemukan: Planet ${p.name} — ${p.flavor}`);
        this.audio.discover();
      }
    }
  }

  checkAsteroids() {
    if (this.world.time < this.invulnUntil) return;
    for (const a of this.world.asteroids) {
      if (this.ship.pos.distanceTo(a.mesh.position) < a.radius + 2.2) {
        this.hull -= 12;
        this.invulnUntil = this.world.time + 1.2;
        this.ship.knockback(a.mesh.position, 22);
        this.audio.damage();
        this.hud.addLog('Tabrakan asteroid! Lambung -12');
        this.hud.toast('Tabrakan asteroid! Lambung -12', 1800);
        if (this.hull <= 0) { this.hull = 0; this.gameOver('Lambung kapal hancur.'); }
        break;
      }
    }
  }

  onResize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
  }
}

const game = new Game();
game.shotMode = applyShot(game, params);

// Kait debug untuk verifikasi otomatis (bukan cheat untuk pemain).
window.__game = {
  get mode() { return game.mode; },
  get fuel() { return game.fuel; },
  get hull() { return game.hull; },
  get rempah() { return game.rempah; },
  get kristal() { return game.kristal; },
  get score() { return game.score(); },
  get shipPos() { return game.ship.pos.toArray(); },
  get shipSpeed() { return game.ship.speed(); },
  start: () => game.startGame(),
  teleport: (x, y, z) => { game.ship.pos.set(x, y, z); game.ship.vel.set(0, 0, 0); },
  setResources: (r, k) => game.setResources(r, k),
  complete: () => game.completeMission(),
  pickups: () => game.world.pickups.filter((p) => !p.collected).map((p) => ({ type: p.type, x: p.mesh.position.x, y: p.mesh.position.y, z: p.mesh.position.z })),
  stationPos: () => game.world.station.pos.toArray(),
  dock: () => { game.setResources(8, 4); const s = game.world.station.pos; game.ship.pos.set(s.x, s.y, s.z + 10); game.ship.vel.set(0, 0, 0); },
};
