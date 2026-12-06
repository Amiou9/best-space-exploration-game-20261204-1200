// shots.js — Penataan deterministik untuk screenshot (?shot=start|play|end
// &seed=): render asli dari kode game yang sama, hanya keadaan awalnya
// diatur — pola yang sama dipakai kit starter (shots.json).
export function applyShot(game, params) {
  const shot = params.get('shot');
  if (!shot) return false;
  if (shot === 'start') {
    game.toTitle();
    // kamera: kapal menghadap stasiun, planet Jawa + bintang di latar
    game.ship.pos.set(150, 4, 86);
    game.ship.yaw = Math.PI * 0.06;
    game.ship.vel.set(0, 0, 0);
    game.ship.aimLateral = 17; // kapal bergeser ke kiri frame, tidak tertutup panel judul
    game.ship.updateCamera(1, game.camera);
    return true;
  }
  if (shot === 'play') {
    game.startGame({ skipSave: true });
    game.ship.pos.set(96, 2, 62);
    game.ship.yaw = Math.PI * 0.78;
    game.ship.vel.set(-6, 0, -8);
    game.setResources(3, 1);
    game.log('Ditemukan: Planet Jawa — Pusat perdagangan rempah Nusantara');
    game.log('Rempah +1 (3/8)');
    game.log('Kristal +1 (1/4)');
    game.ship.updateCamera(1, game.camera);
    return true;
  }
  if (shot === 'end') {
    game.startGame({ skipSave: true });
    game.setResources(8, 4);
    game.ship.pos.set(150, 2, 56);
    game.ship.yaw = 0;
    game.ship.vel.set(0, 0, -4);
    game.log('Ditemukan: Planet Papua — Ujung timur, surga burung cenderawasih');
    game.log('Rempah +1 (8/8) — kargo penuh!');
    game.log('Kristal +1 (4/4) — kargo penuh!');
    game.ship.aimLateral = 17; // kapal bergeser ke kiri frame, tidak tertutup panel selesai
    game.completeMission();
    game.ship.updateCamera(1, game.camera);
    return true;
  }
  return false;
}
