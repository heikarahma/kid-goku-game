# Dragon Ball: Beyond the Clouds (3D Open World Adventure)

Game petualangan **Open World 3D Dragon Ball** yang menggunakan asset 3D asli Son Goku 69-sendi beserta seluruh 12 tekstur terintegrasi (`assets/models/goku_user_dae_data.js`). Jelajahi dunia terbuka Gunung Paozu, Pulau Kame House, Taman Sakura, hingga Puncak Menara Karin, temukan ketujuh Bola Naga menggunakan Dragon Radar, hancurkan penghalang dengan teriakan Kamehameha, dan bangkitkan Dewa Naga Shenlong untuk mengabulkan 3 permintaanmu!

## 🚀 Cara Menjalankan Game
1. Buka file [index.html](./index.html) langsung di browser Anda, atau jalankan server lokal via `node server.js` lalu buka `http://localhost:3000/`.
2. Seluruh audio, efek suara, teriakan Kamehameha, dan model 3D terintegrasi secara lokal tanpa ketergantungan eksternal (kompatibel untuk `file://`, server lokal, maupun deploy statis seperti Vercel).

---

## 🗂️ Struktur Proyek (MVC)

```text
kid-goku-game/
├── index.html                      # Entry point HTML (View template + import MVC)
├── manifest.json / favicon.svg     # Konfigurasi PWA & ikon aplikasi
├── server.js                       # Server HTTP statis lokal
├── vercel.json / .vercelignore     # Konfigurasi deploy produksi Vercel
├── assets/
│   ├── audio/                      # File audio & bundle SFX offline (Kamehameha, Ossu)
│   ├── models/                     # Rig 69-sendi Goku & 6 model 3D CC0 karakter Side Story (.glb)
│   └── portraits/                  # Potret avatar 7 karakter Side Story (1★–7★)
├── libs/                           # Library pihak ketiga (Three.js, ColladaLoader, GLTFLoader, ZzFX)
├── scripts/                        # Self-check regresi layout mobile, combat & Shenlong
└── src/
    ├── config/
    │   └── GameConfig.js           # Konstanta fisika, gerakan, kabut & radar
    ├── utils/
    │   ├── MathUtils.js            # Helper damping, sudut, & Catmull-Rom spline
    │   └── TerrainPhysics.js       # Evaluasi tinggi terrain, permukaan & kolisi 3D
    ├── models/                     # [M] State, Data, Persistence & Lore
    │   ├── GameStateModel.js       # State sesi game, Ki, Wish, Kamera, Input, Lock-On
    │   ├── PlayerModel.js          # State entitas Goku (posisi, HP, combo, bola naga)
    │   ├── SaveModel.js            # Penyimpanan progres, BP, quest, medali & rekor di localStorage
    │   ├── StoryModel.js           # Data kisah Side Story & pilihan RPG Bola Naga 1★–7★
    │   └── AdventureModel.js       # Siklus waktu, quest mentor, Time-Trial, event Red Ribbon & BP
    ├── views/                      # [V] Tampilan CSS, 3D Scene, VFX, HUD, Radar & Audio
    │   ├── styles/main.css         # Stylesheet utama HUD, Title Screen & Modal
    │   ├── SceneView.js            # Scene Three.js, kamera sinematik, pencahayaan & kualitas HD/Lite
    │   ├── ShenlongView.js         # Rig 3D Dewa Naga Shenlong & animasi kemunculan/kepergian
    │   ├── WorldView.js            # Dunia terbuka 3D, terrain, landmark & altar Bola Naga
    │   ├── PlayerView.js           # Rig 69-sendi Goku, pose biomekanik, Awan Kinton & Kamehameha
    │   ├── VfxView.js              # Engine VFX 3D object-pooled (zero-GC)
    │   ├── HudView.js              # Tampilan DOM HUD, Boss Bar, Toast & Modal Shenron
    │   ├── RadarView.js            # Renderer 2D Canvas Dragon Radar
    │   ├── StoryView.js            # Renderer animasi cutscene 60fps & typewriter Side Story
    │   └── AudioView.js            # Engine Web Audio, sintesis vokal, BGM adaptif & SFX
    └── controllers/                # [C] Input, Logika Gameplay, Fisika, Combat, AI & Loop Utama
        ├── InputController.js      # Binding keyboard, mouse, sentuh mobile & tombol UI
        ├── PlayerController.js     # Fisika jalan/renang/Awan Kinton, lompat, Nyoi-bo & Ki Dash
        ├── CombatController.js     # Kombo 4-Hit, Kamehameha 3D, Lock-On, Parry & destruksi
        ├── EnemyController.js      # AI & duel Rival Boss ("Praroro - Pemburu Bola Naga")
        ├── GuardianController.js   # AI & proyektil Red Ribbon Drone & Armored Enforcer
        ├── NpcController.js        # 7 Karakter Side Story 3D (1★–7★) interaktif dengan Goku
        ├── StoryController.js      # Alur pembukaan, pilihan RPG, arsip & navigasi bab Side Story
        ├── AdventureController.js  # Quest mentor, masak api unggun, tangkap ikan, Time-Trial & event dunia
        ├── WorldController.js      # Pickup Bola Naga, Cincin Langit, pemanggilan Shenlong & Wish
        └── GameController.js       # Bootstrap aplikasi & main requestAnimationFrame loop
```

---

## 🎮 Kontrol Permainan
| Tombol | Fungsi |
|---|---|
| **W, A, S, D** / Panah | Gerak 360° relatif terhadap kamera |
| **V** / tahan **ALT** | Mode Jalan Santai / Lari |
| **SHIFT** + Gerak | Sprint Anime (darat) / Turbo Supersonik (Awan Kinton) |
| **SPASI** | Lompat Dinamis & 2x Salto (darat) / Terbang Naik (Awan Kinton) |
| **C** / **CTRL** | Terbang Turun (saat menaiki Awan Kinton) |
| **F** / **Q** | Panggil / Turun Awan Kinton (Flying Nimbus) |
| **E** | Salto Tongkat Nyoi-bo (Power Pole Vault) & Hancurkan Penghalang Dekat |
| **X** | Ki Dash / Menghindar Cepat |
| **J** / **Klik** | Kombo Beladiri 4-Hit + Nyoi-bo Smash |
| **B** | Tangkis / Perfect Parry |
| **K** | **💥 Jurus KAMEHAMEHA!** (Teriakan suara Goku + Sinar Ki Pemusnah) |
| **Tab** | Lock-On Target Musuh |
| **T** | Interaksi & Dialog dengan 7 Karakter Side Story (1★–7★), Api Unggun & Ikan |
| **G** | Sapaan `"Ossu! Ora Goku!"` |
| **R** | Pindai Radar Naga (deteksi jarak & lokasi Bola Naga terdekat) |
| **M** / **H** / **F3** | Bisu Suara · Panduan Kontrol · Overlay FPS/Telemetry |
| **Drag Mouse** / **Scroll** | Putar Kamera 360° & Zoom |

## 🔊 Audio Kamehameha Kustom (MP3 / WAV / OGG)
- Secara default game memuat audio dari [assets/audio/](./assets/audio/) dengan fallback sintesis vokal bawaan di [src/views/AudioView.js](./src/views/AudioView.js).
- Anda juga dapat mengganti audio dengan menaruh file `kamehameha.mp3` (atau `.wav` / `.ogg`) di folder `assets/audio/` atau di root proyek.
