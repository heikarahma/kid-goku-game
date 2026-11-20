# Dragon Ball: Beyond the Clouds (3D Open World Adventure)

Game petualangan **Open World 3D Dragon Ball** yang menggunakan asset 3D asli Son Goku 69-sendi dari folder `Goku` (`Goku/source/mesh.dae` beserta seluruh 12 tekstur). Jelajahi dunia terbuka Gunung Paozu, Pulau Kame House, Taman Sakura, hingga Puncak Menara Karin, temukan ketujuh Bola Naga menggunakan Dragon Radar, hancurkan penghalang dengan teriakan Kamehameha, dan bangkitkan Dewa Naga Shenron untuk mengabulkan permintaanmu!

## 🚀 Cara Menjalankan Game
1. Buka file [index.html](file:///C:/Users/User/.gemini/antigravity/scratch/kid-goku-game/index.html) langsung di browser Anda, atau jalankan server lokal via `node server.js` lalu buka `http://localhost:3000/`.
2. Seluruh audio, efek suara, teriakan Kamehameha, dan model 3D terintegrasi secara lokal tanpa ketergantungan eksternal.

---

## 🎮 Kontrol Permainan
| Tombol | Fungsi |
|---|---|
| **W, A, S, D** / Panah | Gerak 360° relatif terhadap kamera |
| **V** / tahan **ALT** | Mode Jalan Santai / Lari |
| **SHIFT** + Gerak | Sprint Anime (darat) / Turbo Supersonik (Awan Kinton) |
| **SPASI** | Lompat Dinamis (darat) / Terbang Naik (Awan Kinton) |
| **C** / **CTRL** | Terbang Turun (saat menaiki Awan Kinton) |
| **F** / **Q** | Panggil / Turun Awan Kinton (Flying Nimbus) |
| **E** | Salto Tongkat Nyoi-bo (Power Pole Vault) & Hancurkan Penghalang Dekat |
| **K** | **💥 Jurus KAMEHAMEHA!** (Teriakan suara Goku + Sinar Ki Pemusnah) |
| **G** | Sapaan `"Ossu! Ora Goku!"` |
| **R** | Pindai Radar Naga (deteksi jarak & lokasi Bola Naga terdekat) |
| **M** / **H** | Bisu/Aktifkan Suara · Buka/Tutup Panduan Kontrol |
| **Drag Mouse** / **Scroll** | Putar Kamera 360° & Zoom |

## 🔊 Audio Kamehameha Kustom (MP3 / WAV / OGG)
- Secara default game memakai sintesis vokal bawaan di [sound_engine.js](file:///C:/Users/User/.gemini/antigravity/scratch/kid-goku-game/sound_engine.js).
- Untuk memakai audio asli (misalnya klip suara Goku Kamehameha), simpan file bernama `kamehameha.mp3` (atau `.wav` / `.ogg`) di folder game ini, atau klik tombol **`🎵 Audio Kame`** di pojok kanan atas game untuk memilih file audio langsung dari komputer Anda.
