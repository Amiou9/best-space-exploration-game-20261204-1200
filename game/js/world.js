// world.js — Sistem Bintang Nusantara: bintang, 8 planet pulau, stasiun,
// sabuk asteroid, dan pickup Rempah + Kristal. Semua prosedural, tanpa file.
// RNG deterministik (mulberry32) supaya ?seed= memberi tata letak yang sama.
import * as THREE from 'three';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const PLANETS = [
  { name: 'Jawa', color: 0x3fae5a, radius: 14, orbit: 90, size: 1.0, flavor: 'Pusat perdagangan rempah Nusantara' },
  { name: 'Sumatera', color: 0x2e8b6a, radius: 16, orbit: 140, size: 1.15, flavor: 'Hutan hujan dan kopi dataran tinggi' },
  { name: 'Kalimantan', color: 0x4caf50, radius: 18, orbit: 190, size: 1.3, flavor: 'Paru-paru hijau, sungai raksasa' },
  { name: 'Sulawesi', color: 0x7fb069, radius: 12, orbit: 240, size: 0.85, flavor: 'Teluk dalam dan terumbu karang' },
  { name: 'Bali', color: 0xffb703, radius: 9, orbit: 280, size: 0.65, flavor: 'Pulau dewata, sawah berundak' },
  { name: 'Lombok', color: 0x219ebc, radius: 10, orbit: 320, size: 0.7, flavor: 'Pantai putih dan Gunung Rinjani' },
  { name: 'Flores', color: 0xfb8500, radius: 11, orbit: 360, size: 0.75, flavor: 'Danau tiga warna Kelimutu' },
  { name: 'Papua', color: 0x8e44ad, radius: 20, orbit: 420, size: 1.45, flavor: 'Ujung timur, surga burung cenderawasih' },
];

const SYSTEM_RADIUS = 460;

function planetTexture(baseColor, rng) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const base = new THREE.Color(baseColor);
  g.fillStyle = '#' + base.getHexString();
  g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 26; i++) {
    const y = rng() * 128;
    const h = 3 + rng() * 12;
    const shade = base.clone().offsetHSL(0, 0, (rng() - 0.5) * 0.35);
    g.fillStyle = '#' + shade.getHexString();
    g.globalAlpha = 0.35 + rng() * 0.4;
    g.fillRect(0, y, 256, h);
  }
  g.globalAlpha = 0.5;
  for (let i = 0; i < 40; i++) {
    const shade = base.clone().offsetHSL(0, 0, (rng() - 0.5) * 0.5);
    g.fillStyle = '#' + shade.getHexString();
    g.beginPath();
    g.arc(rng() * 256, rng() * 128, 2 + rng() * 7, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class World {
  constructor(scene, seed = 1) {
    this.scene = scene;
    this.rng = mulberry32(seed);
    this.seed = seed;
    this.planets = [];
    this.asteroids = [];
    this.pickups = [];
    this.time = 0;
    this.buildLights();
    this.buildStarfield();
    this.buildStar();
    this.buildPlanets();
    this.buildStation();
    this.buildAsteroids();
    this.buildPickups();
  }

  buildLights() {
    this.scene.add(new THREE.AmbientLight(0x8899bb, 0.55));
    const sun = new THREE.PointLight(0xfff2cc, 90000, 0, 1.6);
    sun.position.set(0, 0, 0);
    this.scene.add(sun);
  }

  buildStarfield() {
    const n = 1600;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = 900 + this.rng() * 700;
      const th = this.rng() * Math.PI * 2;
      const ph = Math.acos(2 * this.rng() - 1);
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = r * Math.cos(ph) * 0.6;
      pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false });
    this.scene.add(new THREE.Points(geo, mat));
  }

  buildStar() {
    const geo = new THREE.SphereGeometry(16, 32, 32);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
    const star = new THREE.Mesh(geo, mat);
    this.scene.add(star);
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(20, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xff9f1c, transparent: true, opacity: 0.25 }),
    );
    this.scene.add(glow);
    this.star = star;
  }

  buildPlanets() {
    PLANETS.forEach((def, i) => {
      const angle = (i / PLANETS.length) * Math.PI * 2 + this.rng() * 0.6;
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(def.radius, 32, 32),
        new THREE.MeshStandardMaterial({ map: planetTexture(def.color, this.rng), roughness: 0.9, metalness: 0.05 }),
      );
      mesh.position.set(Math.cos(angle) * def.orbit, (this.rng() - 0.5) * 12, Math.sin(angle) * def.orbit);
      this.scene.add(mesh);
      // orbit ring (thin, faint) so the map reads as a system
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(def.orbit - 0.4, def.orbit + 0.4, 128),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, side: THREE.DoubleSide }),
      );
      ring.rotation.x = Math.PI / 2;
      this.scene.add(ring);
      this.planets.push({
        ...def, mesh, angle, orbitSpeed: 0.004 + this.rng() * 0.006,
        discoverRadius: def.radius + 20,
      });
    });
  }

  buildStation() {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.CylinderGeometry(4, 4, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0xd9d9d9, roughness: 0.4, metalness: 0.7 }),
    );
    hull.rotation.z = Math.PI / 2;
    g.add(hull);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(8, 1.1, 10, 32),
      new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.35, metalness: 0.8, emissive: 0x664400 }),
    );
    g.add(ring);
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x1d3557, roughness: 0.3, metalness: 0.6 });
    for (const s of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(2, 10, 0.4), panelMat);
      panel.position.set(0, s * 11, 0);
      g.add(panel);
    }
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(1.2, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xff4d6d }),
    );
    beacon.position.set(0, 6, 0);
    g.add(beacon);
    g.position.set(150, 0, 30);
    this.scene.add(g);
    this.station = { group: g, pos: g.position.clone(), dockRadius: 22, refuelRadius: 34 };
    this.beacon = beacon;
  }

  buildAsteroids() {
    const geo = new THREE.IcosahedronGeometry(1, 0);
    const mat = new THREE.MeshStandardMaterial({ color: 0x8d99ae, roughness: 1, metalness: 0.1, flatShading: true });
    for (let i = 0; i < 70; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      const a = this.rng() * Math.PI * 2;
      const r = 245 + this.rng() * 60;
      mesh.position.set(Math.cos(a) * r, (this.rng() - 0.5) * 40, Math.sin(a) * r);
      const s = 1.6 + this.rng() * 3.2;
      mesh.scale.setScalar(s);
      mesh.rotation.set(this.rng() * 6, this.rng() * 6, this.rng() * 6);
      this.scene.add(mesh);
      this.asteroids.push({
        mesh, radius: s * 1.15,
        rotAxis: new THREE.Vector3(this.rng() - 0.5, this.rng() - 0.5, this.rng() - 0.5).normalize(),
        rotSpeed: 0.2 + this.rng() * 0.6,
      });
    }
  }

  buildPickups() {
    const rempahGeo = new THREE.OctahedronGeometry(1.6);
    const rempahMat = new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0x664400, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.4 });
    const kristalGeo = new THREE.TetrahedronGeometry(1.8);
    const kristalMat = new THREE.MeshStandardMaterial({ color: 0x4cc9f0, emissive: 0x118ab2, emissiveIntensity: 0.9, roughness: 0.2, metalness: 0.3 });
    for (let i = 0; i < 12; i++) this.spawnPickup('rempah', rempahGeo, rempahMat);
    for (let i = 0; i < 8; i++) this.spawnPickup('kristal', kristalGeo, kristalMat);
  }

  spawnPickup(type, geo, mat) {
    const mesh = new THREE.Mesh(geo, mat);
    let pos;
    if (type === 'rempah') {
      const p = this.planets[Math.floor(this.rng() * this.planets.length)];
      const a = this.rng() * Math.PI * 2;
      pos = p.mesh.position.clone().add(new THREE.Vector3(Math.cos(a) * (p.radius + 14 + this.rng() * 10), (this.rng() - 0.5) * 14, Math.sin(a) * (p.radius + 14 + this.rng() * 10)));
    } else {
      const a = this.rng() * Math.PI * 2;
      const r = 245 + this.rng() * 60;
      pos = new THREE.Vector3(Math.cos(a) * r, (this.rng() - 0.5) * 36, Math.sin(a) * r);
    }
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.pickups.push({ mesh, type, phase: this.rng() * Math.PI * 2, collected: false, respawnAt: 0 });
  }

  respawnPickup(p) {
    p.collected = false;
    p.respawnAt = 0;
    if (p.type === 'rempah') {
      const pl = this.planets[Math.floor(this.rng() * this.planets.length)];
      const a = this.rng() * Math.PI * 2;
      p.mesh.position.copy(pl.mesh.position).add(new THREE.Vector3(Math.cos(a) * (pl.radius + 16), (this.rng() - 0.5) * 14, Math.sin(a) * (pl.radius + 16)));
    } else {
      const a = this.rng() * Math.PI * 2;
      const r = 245 + this.rng() * 60;
      p.mesh.position.set(Math.cos(a) * r, (this.rng() - 0.5) * 36, Math.sin(a) * r);
    }
    p.mesh.visible = true;
  }

  update(dt) {
    this.time += dt;
    for (const p of this.planets) {
      p.angle += p.orbitSpeed * dt;
      p.mesh.position.x = Math.cos(p.angle) * p.orbit;
      p.mesh.position.z = Math.sin(p.angle) * p.orbit;
      p.mesh.rotation.y += dt * 0.05;
    }
    for (const a of this.asteroids) {
      a.mesh.rotateOnAxis(a.rotAxis, a.rotSpeed * dt);
    }
    for (const p of this.pickups) {
      if (p.collected) {
        if (p.respawnAt > 0 && this.time >= p.respawnAt) this.respawnPickup(p);
        continue;
      }
      p.mesh.rotation.y += dt * 1.2;
      p.mesh.position.y += Math.sin(this.time * 2 + p.phase) * dt * 0.8;
    }
    this.star.rotation.y += dt * 0.02;
    this.beacon.material.color.setHex(Math.sin(this.time * 4) > 0 ? 0xff4d6d : 0x881122);
  }

  get systemRadius() { return SYSTEM_RADIUS; }
}
