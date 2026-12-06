# NUSANTARA VOYAGE — Ekspedisi Rempah

![make.fun badge](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)
![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Amiou9/best-space-exploration-game-20261204-1200/rank.svg)
![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Amiou9/best-space-exploration-game-20261204-1200/reward.svg)

Game eksplorasi luar angkasa 3D (three.js) di **Sistem Bintang Nusantara**.
Kau Kapten KM **Elang Laut**: terbang antariksa, kunjungi 8 planet yang dinamai
pulau Indonesia, kumpulkan **8 Rempah** dan **4 Kristal**, hindari sabuk
asteroid, lalu kembali ke **Stasiun Nusantara** sebelum lambungmu hancur.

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

## Yang ada di game

- **Misi jelas**: "Ekspedisi Rempah" — kumpulkan 8 Rempah + 4 Kristal, kembali ke stasiun. Skor + bonus waktu.
- **Bahan bakar** yang membuat rute jadi keputusan: boros saat boost, isi ulang cepat di dekat stasiun, pelan di dekat planet.
- **8 planet** (Jawa, Sumatera, Kalimantan, Sulawesi, Bali, Lombok, Flores, Papua) dengan tekstur prosedural dan kalimat penemuan masing-masing — setiap planet yang pertama kali didekati masuk ke **log penemuan**.
- **Sabuk asteroid** 70 bongkah: tabrakan mengurangi lambung 12 dan melempar kapal.
- **Radar minimap** (kanan atas): bintang, planet, stasiun, pickup, dan kapal — top-down.
- **HUD lengkap**: objektif, jumlah Rempah/Kristal, bar bahan bakar dan lambung, kecepatan, log.
- **Save otomatis** (localStorage): perjalanan berlanjut dari menu utama, plus rekor skor terbaik.
- **Suara sintetis WebAudio**: pickup, penemuan, tabrakan, fanfare misi selesai, dengung mesin mengikuti throttle. Tanpa file audio.
- **Deterministik**: `?seed=` mengatur tata letak sistem; `?shot=start|play|end` menata keadaan untuk screenshot.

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
