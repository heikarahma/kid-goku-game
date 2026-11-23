/* =====================================================================
   DRAGON BALL 1★–7★ ANIMATED SIDE STORY CHRONICLE (js/story_system.js)
   - Self-contained animated 60fps cutscene canvas stage for Stars 1..7
   - JRPG Typewriter narration, bouncy Goku quote reveal, cinema letterbox,
     and full chapter archive navigation
   ===================================================================== */
(function (global) {
  'use strict';

  const STORIES = {
    1: {
      name: 'Yi Xing Qiu (Bola Naga Bintang 1)',
      title: 'Bintang Pertama: Awal Mula Legenda Shenron',
      region: 'Lembah Sungai Paozu',
      body: 'Bola Naga Bintang 1 adalah inti pertama yang diciptakan oleh Kami-sama dari sebuah patung naga suci di atas langit. Konon, siapa pun yang pertama kali menyentuh cahayanya akan memulai takdir petualangan besar melintasi lembah, samudra, hingga puncak awan.',
      quote: '“Wah, hangat sekali bola bintang satu ini! Rasanya seperti ada suara naga yang memanggil dari balik sungai!” — Son Goku'
    },
    2: {
      name: 'Er Xing Qiu (Bola Naga Bintang 2)',
      title: 'Bintang Kedua: Rahasia Reruntuhan Kuno',
      region: 'Reruntuhan Kuno Barat',
      body: 'Tersimpan di antara pilar-pilar batu peradaban kuno yang telah berdiri ratusan tahun sebelum kelahiran Goku. Para tetua gunung percaya bola bintang dua ini menjaga keseimbangan antara kekuatan fisik dan ketenangan batin seorang pendekar sejati.',
      quote: '“Kakek Gohan pernah cerita soal reruntuhan ini! Ternyata bola bintang dua bersembunyi di sini selama ini!” — Son Goku'
    },
    3: {
      name: 'San Xing Qiu (Bola Naga Bintang 3)',
      title: 'Bintang Ketiga: Warisan Sang Master Kura-Kura',
      region: 'Pulau Kame House',
      body: 'Terhempas ombak tropis hingga terdampar di pantai pasir putih Pulau Kame House milik Master Roshi. Bola bintang tiga ini menjadi saksi bisu latihan keras para murid aliran Kura-Kura, termasuk jurus legendaris Kamehameha yang mengguncang samudra.',
      quote: '“Hehe! Bau laut di Pulau Kame House selalu bikin lapar! Master Roshi pasti kaget aku menemukan bola bintang tiga di sini!” — Son Goku'
    },
    4: {
      name: 'Si Xing Qiu (Bola Naga Bintang 4)',
      title: 'Bintang Keempat: Kenangan Abadi Kakek Gohan',
      region: 'Kuil Rumah Gunung Paozu',
      body: 'Inilah Bola Naga paling berharga di hati Goku—peninggalan satu-satunya dari mendiang Kakek Gohan yang membesarkannya dengan penuh kasih di Gunung Paozu. Bagi Goku, bola bintang empat bukan sekadar pusaka pengabul permintaan, melainkan jiwa sang Kakek sendiri.',
      quote: '“Kakek! Aku sudah menemukanmu lagi! Aku janji akan menjagamu baik-baik dan terus berlatih jadi lebih kuat!” — Son Goku'
    },
    5: {
      name: 'Wu Xing Qiu (Bola Naga Bintang 5)',
      title: 'Bintang Kelima: Ujian Puncak Tebing Karst',
      region: 'Puncak Pilar Karst Barat',
      body: 'Bertengger tinggi di puncak tebing karst curam yang hanya bisa dicapai oleh mereka yang menguasai lompatan Tongkat Nyoi-bo atau tunggangan Awan Kinton. Bola bintang lima melambangkan tekad baja yang pantang menyerah meski diterpa angin pegunungan.',
      quote: '“Fiuuh, tinggi banget! Untung ada Awan Kinton dan Tongkat Nyoi-bo—pemandangan dari atas sini keren banget!” — Son Goku'
    },
    6: {
      name: 'Liu Xing Qiu (Bola Naga Bintang 6)',
      title: 'Bintang Keenam: Bisikan Kelopak Sakura Utara',
      region: 'Taman Sakura Utara',
      body: 'Tersembunyi di dataran tinggi yang diselimuti kelopak bunga sakura yang terus berguguran sepanjang musim. Legenda mengatakan bola bintang enam hanya menampakkan kilau terangnya kepada jiwa yang murni dan berhati tulus, sama seperti syarat menaiki Awan Kinton.',
      quote: '“Kelopak bunganya wangi dan indah sekali! Bola bintang enam ini berkilau cocok banget sama warna langit!” — Son Goku'
    },
    7: {
      name: 'Qi Xing Qiu (Bola Naga Bintang 7)',
      title: 'Bintang Ketujuh: Berkah Puncak Menara Suci Karin',
      region: 'Puncak Menara Karin (Korin)',
      body: 'Bola terakhir yang dijaga di menara suci menembus awan tempat Master Karin meracik Kacang Senzu dan Air Suci. Dengan terkumpulnya bintang ketujuh, ketujuh resonansi Bola Naga akhirnya menyatu—menggelapkan langit dunia untuk memanggil Sang Dewa Naga, Shenron!',
      quote: '“Yatta!! Ketujuh Bola Naga akhirnya lengkap! Ayo kita panggil Dewa Naga Shenron sekarang juga!” — Son Goku'
    }
  };

  const STAR_COORDS = {
    1: [[0, 0]],
    2: [[-9, 0], [9, 0]],
    3: [[0, -9], [-9, 7], [9, 7]],
    4: [[-8, -8], [8, -8], [-8, 8], [8, 8]],
    5: [[0, 0], [-10, -8], [10, -8], [-8, 10], [8, 10]],
    6: [[0, 0], [0, -12], [11, -6], [11, 6], [0, 12], [-11, 6]],
    7: [[0, 0], [0, -12], [11, -6], [11, 6], [0, 12], [-11, 6], [-11, -6]]
  };

  const BG_PALETTES = {
    1: ['#0d2e5c', '#1c78c0', '#63c5ff'],
    2: ['#1e1b2e', '#463358', '#a0724c'],
    3: ['#0e4b7a', '#ff7b54', '#ffd166'],
    4: ['#241332', '#7a3b48', '#f4a261'],
    5: ['#12263a', '#2b5876', '#8ecae6'],
    6: ['#2b173a', '#9d4edd', '#ffafcc'],
    7: ['#071e1a', '#0f4c3a', '#2ec4b6']
  };

  function drawMiniStar(ctx, cx, cy, outerR, innerR) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  const StorySystem = {
    stories: STORIES,
    activeBallId: null,
    _rafId: null,
    _autoCloseTimer: null,
    _typeTimer: null,
    _fullText: '',
    _charIdx: 0,
    _hooks: null,

    init(hooks) {
      this._hooks = hooks || {};
    },

    _drawStageFrame() {
      const modal = document.getElementById('db-story-modal');
      if (!modal || !modal.classList.contains('open') || !this.activeBallId) {
        this._rafId = null;
        return;
      }
      const cv = document.getElementById('story-stage-canvas');
      if (!cv) return;
      const ctx = cv.getContext('2d');
      const W = cv.width, H = cv.height;
      const t = performance.now() * 0.001;
      const id = this.activeBallId;

      const pal = BG_PALETTES[id] || BG_PALETTES[1];
      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, pal[0]);
      bgGrad.addColorStop(0.62, pal[1]);
      bgGrad.addColorStop(1, pal[2]);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      const cx = W * 0.5, cy = H * 0.52 + Math.sin(t * 2.6) * 5;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.35);
      for (let r = 0; r < 14; r++) {
        ctx.rotate((Math.PI * 2) / 14);
        ctx.fillStyle = r % 2 === 0 ? 'rgba(255, 232, 130, 0.14)' : 'rgba(255, 195, 45, 0.06)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-14, -240);
        ctx.lineTo(14, -240);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      if (id === 1) {
        ctx.strokeStyle = 'rgba(255, 224, 102, 0.42)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 14) {
          const y = H * 0.45 + Math.sin(x * 0.025 - t * 2.4) * 26;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.fillStyle = 'rgba(120, 230, 255, 0.25)';
        for (let w = 0; w < 3; w++) {
          ctx.beginPath();
          ctx.moveTo(0, H);
          for (let x = 0; x <= W; x += 24) {
            ctx.lineTo(x, H - 16 - w * 9 + Math.sin(x * 0.03 + t * 2.5 + w) * 4);
          }
          ctx.lineTo(W, H);
          ctx.fill();
        }
      } else if (id === 2) {
        for (let p = 0; p < 6; p++) {
          const px = 45 + p * 95;
          const ph = 52 + (p % 2) * 28;
          ctx.fillStyle = 'rgba(26, 22, 34, 0.65)';
          ctx.fillRect(px, H - ph, 24, ph);
          ctx.fillStyle = `rgba(255, 209, 102, ${0.35 + Math.sin(t * 4 + p) * 0.25})`;
          ctx.fillRect(px + 9, H - ph + 8, 6, ph - 16);
        }
      } else if (id === 3) {
        ctx.fillStyle = 'rgba(0, 180, 216, 0.38)';
        for (let w = 0; w < 4; w++) {
          ctx.beginPath();
          ctx.moveTo(0, H);
          for (let x = 0; x <= W; x += 20) {
            ctx.lineTo(x, H - 14 - w * 10 + Math.sin(x * 0.035 + t * 3.0 + w * 1.4) * 5);
          }
          ctx.lineTo(W, H);
          ctx.fill();
        }
      } else if (id === 4) {
        for (let f = 0; f < 18; f++) {
          const fx = ((f * 73 + t * 22) % (W + 40)) - 20;
          const fy = 22 + ((f * 37) % 105) + Math.sin(t * 2.4 + f) * 10;
          const fa = 0.4 + 0.55 * Math.sin(t * 4.5 + f * 1.7);
          ctx.fillStyle = `rgba(255, 232, 120, ${Math.max(0.1, fa)})`;
          ctx.beginPath();
          ctx.arc(fx, fy, 2.2 + (f % 3), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (id === 5) {
        ctx.fillStyle = 'rgba(15, 28, 44, 0.55)';
        [[70, 95], [165, 118], [405, 110], [495, 88]].forEach(([mx, mh]) => {
          ctx.beginPath();
          ctx.moveTo(mx - 42, H);
          ctx.lineTo(mx - 14, H - mh);
          ctx.lineTo(mx + 14, H - mh);
          ctx.lineTo(mx + 42, H);
          ctx.fill();
        });
        ctx.strokeStyle = 'rgba(220, 245, 255, 0.45)';
        ctx.lineWidth = 2;
        for (let s = 0; s < 8; s++) {
          const sx = ((t * 240 + s * 95) % (W + 120)) - 60;
          const sy = 18 + (s * 17) % 110;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + 48, sy - 4);
          ctx.stroke();
        }
      } else if (id === 6) {
        for (let p = 0; p < 24; p++) {
          const px = ((p * 61 + t * 38) % (W + 30)) - 15;
          const py = ((p * 29 + t * 24) % (H + 20)) - 10;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(t * 2 + p);
          ctx.fillStyle = p % 2 === 0 ? 'rgba(255, 195, 224, 0.85)' : 'rgba(255, 148, 196, 0.78)';
          ctx.beginPath();
          ctx.ellipse(0, 0, 5.5, 3.0, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (id === 7) {
        ctx.fillStyle = 'rgba(230, 248, 245, 0.25)';
        ctx.fillRect(W * 0.5 - 6, cy + 28, 12, H - cy);
        if (Math.sin(t * 11) > 0.75) {
          ctx.strokeStyle = 'rgba(180, 255, 190, 0.85)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(cx - 140, 0);
          ctx.lineTo(cx - 105, 48);
          ctx.lineTo(cx - 125, 76);
          ctx.lineTo(cx - 80, 148);
          ctx.stroke();
        }
      }

      for (let sp = 0; sp < 10; sp++) {
        const a = t * 1.9 + (sp / 10) * Math.PI * 2;
        const sx = cx + Math.cos(a) * (54 + Math.sin(t * 3 + sp) * 8);
        const sy = cy + Math.sin(a) * (24 + Math.cos(t * 2.5 + sp) * 5);
        ctx.fillStyle = 'rgba(255, 248, 180, 0.9)';
        drawMiniStar(ctx, sx, sy, 4.5, 1.8);
      }

      const orbR = 34 + Math.sin(t * 3.8) * 1.6;
      const haloG = ctx.createRadialGradient(cx, cy, orbR * 0.6, cx, cy, orbR * 2.1);
      haloG.addColorStop(0, 'rgba(255, 214, 70, 0.65)');
      haloG.addColorStop(1, 'rgba(255, 160, 0, 0)');
      ctx.fillStyle = haloG;
      ctx.beginPath();
      ctx.arc(cx, cy, orbR * 2.1, 0, Math.PI * 2);
      ctx.fill();

      const orbG = ctx.createRadialGradient(cx - 11, cy - 12, 4, cx, cy, orbR);
      orbG.addColorStop(0, '#fff9b8');
      orbG.addColorStop(0.45, '#ffb703');
      orbG.addColorStop(0.85, '#e85d04');
      orbG.addColorStop(1, '#9d0208');
      ctx.fillStyle = orbG;
      ctx.beginPath();
      ctx.arc(cx, cy, orbR, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255, 248, 210, 0.85)';
      ctx.stroke();

      ctx.fillStyle = '#c1121f';
      (STAR_COORDS[id] || STAR_COORDS[1]).forEach(([ox, oy]) => {
        drawMiniStar(ctx, cx + ox, cy + oy, 5.2, 2.2);
      });

      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.ellipse(cx - 12, cy - 13, 10, 5.5, -0.55, 0, Math.PI * 2);
      ctx.fill();

      this._rafId = requestAnimationFrame(() => this._drawStageFrame());
    },

    skipTypewriter() {
      if (!this._typeTimer) return;
      clearInterval(this._typeTimer);
      this._typeTimer = null;
      const bodyEl = document.getElementById('story-body');
      const quoteEl = document.getElementById('story-quote');
      if (bodyEl) bodyEl.innerText = this._fullText;
      if (quoteEl) quoteEl.classList.add('shown');
    },

    show(ballId, isNewPickup = false) {
      const data = STORIES[ballId];
      if (!data) return;
      const modal = document.getElementById('db-story-modal');
      if (!modal) return;

      const count = this._hooks && this._hooks.getCollectedCount ? this._hooks.getCollectedCount() : 1;
      this.activeBallId = ballId;
      document.body.classList.add('story-cinema');
      document.getElementById('story-orb-badge').innerText = `${ballId}★`;
      document.getElementById('story-stage-badge').innerText = isNewPickup
        ? `✨ BOLA NAGA BINTANG ${ballId} DITEMUKAN!`
        : `📖 ARSIP KISAH · BINTANG ${ballId}`;
      document.getElementById('story-kicker').innerText = `SIDE STORY BOLA NAGA · BINTANG ${ballId} (${count}/7)`;
      document.getElementById('story-title').innerText = data.title;
      document.getElementById('story-region').innerText = `📍 ${data.region} · ${data.name}`;

      const bodyEl = document.getElementById('story-body');
      const quoteEl = document.getElementById('story-quote');
      quoteEl.innerText = data.quote;
      quoteEl.classList.remove('shown');
      this._fullText = data.body;
      this._charIdx = 0;
      bodyEl.innerText = '';
      clearInterval(this._typeTimer);
      this._typeTimer = setInterval(() => {
        this._charIdx += 3;
        if (this._charIdx >= this._fullText.length) {
          bodyEl.innerText = this._fullText;
          clearInterval(this._typeTimer);
          this._typeTimer = null;
          quoteEl.classList.add('shown');
        } else {
          bodyEl.innerText = this._fullText.slice(0, this._charIdx);
        }
      }, 22);

      if (isNewPickup && this._hooks && this._hooks.onCelebrate) {
        this._hooks.onCelebrate();
      }

      modal.classList.add('open');
      if (this._rafId) cancelAnimationFrame(this._rafId);
      this._rafId = requestAnimationFrame(() => this._drawStageFrame());

      clearTimeout(this._autoCloseTimer);
      this._autoCloseTimer = setTimeout(() => this.close(), 15000);
    },

    close() {
      const modal = document.getElementById('db-story-modal');
      if (modal) modal.classList.remove('open');
      document.body.classList.remove('story-cinema');
      clearTimeout(this._autoCloseTimer);
      clearInterval(this._typeTimer);
      this._typeTimer = null;
      if (this._rafId) {
        cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
      this.activeBallId = null;
    },

    stepChapter(dir) {
      const ids = this._hooks && this._hooks.getCollectedIds ? this._hooks.getCollectedIds() : [];
      if (!ids.length) return;
      const sorted = [...ids].sort((a, b) => a - b);
      const curIdx = sorted.indexOf(this.activeBallId);
      const nextIdx = curIdx === -1 ? 0 : (curIdx + dir + sorted.length) % sorted.length;
      this.show(sorted[nextIdx], false);
    },

    openCollected(ballId) {
      const ids = this._hooks && this._hooks.getCollectedIds ? this._hooks.getCollectedIds() : [];
      if (ids.includes(ballId)) {
        this.show(ballId, false);
      } else if (this._hooks && this._hooks.onLockedToast) {
        this._hooks.onLockedToast(ballId);
      }
    }
  };

  global.StorySystem = StorySystem;
})(window);
