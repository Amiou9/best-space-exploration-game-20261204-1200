# NUSANTARA VOYAGE — Ekspedisi Rempah

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Amiou9/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Amiou9/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Game eksplorasi luar angkasa 3D (three.js) di **Sistem Bintang Nusantara**.
Kau Kapten KM **Elang Laut**: terbang antariksa, kunjungi 8 planet yang dinamai
pulau Indonesia — Jawa, Sumatera, Kalimantan, Sulawesi, Bali, Lombok, Flores,
Papua — kumpulkan **8 Rempah** dan **4 Kristal**, hindari sabuk asteroid
70 bongkah, lalu kembali ke **Stasiun Nusantara** sebelum lambungmu hancur.
Bahan bakar membuat rute jadi keputusan: boros saat boost, isi ulang cepat di
dekat stasiun, pelan di dekat planet. Ada radar minimap, HUD lengkap, log
penemuan, save otomatis (localStorage), suara sintetis WebAudio tanpa file
audio, dan tata letak deterministik via `?seed=` serta `?shot=start|play|end`.

Entri untuk [make.fun — Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200).
Kode referral: `f2azfct1`.

## Cara main

| Kontrol | Aksi |
|---|---|
| W / ↑ | Gas (thrust) |
| S / ↓ | Mundur |
| A / D | Belok kiri / kanan |
| Q / E | Geser (strafe) |
| Shift | Boost |
| Spasi | Rem |
| Drag mouse | Arah pandang |
| P | Jeda |
| M | Suara on/off |
| R | Ulangi (saat misi selesai/gagal) |

## Menjalankan

```sh
node serve.ts        # http://localhost:8080
```

## Penyerahan

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) menyalin `game/` dan `screenshots/`
ke output lalu menulis `dossier.json` dengan library `vendor/makefun-game.ts`.

## Struktur

- `game/index.html` — halaman + import map three.js
- `game/js/main.js` — loop game, misi, bahan bakar, save
- `game/js/world.js` — sistem bintang: planet, stasiun, asteroid, pickup
- `game/js/ship.js` — kapal, fisika thrust/drift, kamera kejar
- `game/js/hud.js` — HUD, radar, log, overlay
- `game/js/audio.js` — efek suara sintetis
- `game/js/shots.js` — penataan deterministik untuk screenshot
- `game/vendor/three.module.min.js` + `three.core.min.js` — three.js (vendored)
- `screenshots/` — 3 screenshot JPEG asli dari game (cover: `1-start.jpg`)
- `tools/test.mjs` — verifikasi headless (CDP): load, terbang, pickup, misi selesai

## Lisensi

MIT — lihat `LICENSE`.
