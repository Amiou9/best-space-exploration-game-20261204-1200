// ship.js — Kapal "KM Elang Laut": mesh dari primitif, fisika thrust/drift,
// kontrol keyboard + drag mouse, kamera kejar (chase cam).
import * as THREE from 'three';

export class Ship {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.buildMesh();
    scene.add(this.group);

    this.pos = new THREE.Vector3(150, 2, 74);
    this.vel = new THREE.Vector3();
    this.yaw = Math.PI; // menghadap stasiun di (150, 0, 30)
    this.pitch = 0;
    this.roll = 0;
    this.thrusting = false;
    this.boosting = false;
    this.turnInput = 0;
    this.aimLateral = 0; // geser titik bidik ke samping (untuk screenshot: kapal tidak tertutup panel)
    this.camera = null;
    this.camPos = new THREE.Vector3(150, 8, 95);
  }

  buildMesh() {
    const hullMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.35, metalness: 0.6 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1d3557, roughness: 0.4, metalness: 0.7 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.3, metalness: 0.8 });

    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.5, 8), hullMat);
    nose.rotation.x = -Math.PI / 2;
    nose.position.z = -3.4;
    this.group.add(nose);

    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 4.5, 8), hullMat);
    body.rotation.x = Math.PI / 2;
    this.group.add(body);

    const cockpit = new THREE.Mesh(
      new THREE.SphereGeometry(0.85, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0x90e0ef, roughness: 0.1, metalness: 0.2 }),
    );
    cockpit.scale.set(1, 0.6, 1.4);
    cockpit.position.set(0, 0.75, -1.2);
    this.group.add(cockpit);

    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 1.8), darkMat);
      wing.position.set(s * 2.2, -0.1, 1.2);
      wing.rotation.z = s * -0.12;
      this.group.add(wing);
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.6, 1.4), goldMat);
      fin.position.set(s * 3.7, 0.5, 1.4);
      this.group.add(fin);
      const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 1.6, 10), darkMat);
      engine.rotation.x = Math.PI / 2;
      engine.position.set(s * 1.1, -0.15, 2.4);
      this.group.add(engine);
    }

    this.flameMat = new THREE.MeshBasicMaterial({ color: 0xff9f1c, transparent: true, opacity: 0 });
    for (const s of [-1, 1]) {
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.6, 8), this.flameMat);
      flame.rotation.x = Math.PI / 2;
      flame.position.set(s * 1.1, -0.15, 4.2);
      this.group.add(flame);
    }

    this.engineLight = new THREE.PointLight(0xff9f1c, 0, 26, 1.8);
    this.engineLight.position.set(0, 0, 4.5);
    this.group.add(this.engineLight);
  }

  forward() {
    return new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
  }

  right() {
    return new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
  }

  speed() { return this.vel.length(); }

  update(dt, input) {
    const TURN_RATE = 1.7;
    const PITCH_RATE = 1.2;
    this.turnInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    this.yaw += this.turnInput * TURN_RATE * dt;
    this.yaw += (input.mouseDX || 0) * 0.0035;
    const pitchIn = (input.up ? 1 : 0) - (input.down ? 1 : 0) - (input.mouseDY || 0) * 0.0035;
    this.pitch = THREE.MathUtils.clamp(this.pitch + pitchIn * PITCH_RATE * dt, -0.7, 0.7);

    const accel = new THREE.Vector3();
    this.thrusting = !!input.thrust;
    this.boosting = this.thrusting && !!input.boost;
    if (this.thrusting) {
      const power = this.boosting ? 58 : 34;
      accel.addScaledVector(this.forward(), power);
    }
    if (input.reverse) accel.addScaledVector(this.forward(), -16);
    if (input.strafeLeft) accel.addScaledVector(this.right(), -20);
    if (input.strafeRight) accel.addScaledVector(this.right(), 20);
    if (input.brake) this.vel.multiplyScalar(Math.max(0, 1 - 3.2 * dt));

    this.vel.addScaledVector(accel, dt);
    // drag halus + batas kecepatan: drift terasa tapi kapal tetap terkendali
    this.vel.multiplyScalar(Math.max(0, 1 - 0.45 * dt));
    const maxSpeed = this.boosting ? 95 : 62;
    if (this.vel.length() > maxSpeed) this.vel.setLength(maxSpeed);
    this.pos.addScaledVector(this.vel, dt);

    // jaga kapal di dalam sistem
    const r = Math.hypot(this.pos.x, this.pos.z);
    if (r > 470) {
      const pull = new THREE.Vector3(-this.pos.x, 0, -this.pos.z).normalize();
      this.vel.addScaledVector(pull, 26 * dt);
    }
    this.pos.y = THREE.MathUtils.clamp(this.pos.y, -40, 40);

    this.group.position.copy(this.pos);
    this.group.rotation.set(this.pitch, this.yaw, THREE.MathUtils.lerp(this.roll, -this.turnInput * 0.45, 0.15));
    this.roll = this.group.rotation.z;

    const flame = this.thrusting ? (this.boosting ? 1 : 0.65) : 0;
    this.flameMat.opacity = THREE.MathUtils.lerp(this.flameMat.opacity, flame, 0.3);
    this.engineLight.intensity = this.thrusting ? (this.boosting ? 60 : 30) : 0;
  }

  updateCamera(dt, camera) {
    // Selalu sinkronkan mesh ke posisi logis — update() hanya jalan saat
    // bermain, sementara kamera juga dipakai di layar judul / akhir.
    this.group.position.copy(this.pos);
    this.group.rotation.set(this.pitch, this.yaw, this.roll);
    const back = this.forward().clone().multiplyScalar(-15);
    const target = this.pos.clone().add(back).add(new THREE.Vector3(0, 5.5, 0));
    this.camPos.lerp(target, 1 - Math.pow(0.0001, dt));
    camera.position.copy(this.camPos);
    camera.lookAt(this.pos.clone().addScaledVector(this.forward(), 12).add(this.right().clone().multiplyScalar(this.aimLateral)));
  }

  knockback(fromPos, strength) {
    const dir = this.pos.clone().sub(fromPos).normalize();
    dir.y = 0.3;
    this.vel.addScaledVector(dir.normalize(), strength);
  }

  reset() {
    this.pos.set(150, 2, 74);
    this.vel.set(0, 0, 0);
    this.yaw = Math.PI;
    this.pitch = 0;
    this.aimLateral = 0;
    this.camPos.set(150, 8, 95);
  }
}
