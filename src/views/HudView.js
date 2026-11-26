/* =====================================================================
   HUD & OVERLAY DOM VIEW (src/views/HudView.js)
   - Encapsulates all DOM UI updates: loading/title transitions, vitals,
     Dragon Ball slots, Boss HUD, Combo Badge, Speedlines, Toast, NPC
     prompt, Shenron modal, and F3 Dev Telemetry overlay
   ===================================================================== */
(function (global) {
  'use strict';

  const HudView = {
    _toastTimer: null,
    _fpsSmooth: 60,
    _lastNimbusContext: null,

    revealTitleScreen() {
      const loadScreen = document.getElementById('loading-screen');
      if (loadScreen) {
        loadScreen.style.pointerEvents = 'none';
        loadScreen.style.opacity = '0';
        setTimeout(() => { loadScreen.style.display = 'none'; }, 500);
      }
      const titleOverlay = document.getElementById('title-overlay');
      if (titleOverlay) titleOverlay.classList.add('visible');
    },

    showGameHud() {
      const titleOverlay = document.getElementById('title-overlay');
      const hudRoot = document.getElementById('hud-root');
      if (titleOverlay) titleOverlay.classList.remove('visible');
      if (hudRoot) hudRoot.classList.add('visible');
    },

    showToast(text) {
      const toast = document.getElementById('toast-msg');
      if (!toast) return;
      toast.innerHTML = text;
      toast.classList.add('show');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => {
        toast.classList.remove('show');
      }, 2900);
    },

    triggerKameFlash() {
      const flash = document.getElementById('kame-flash');
      if (!flash) return;
      flash.classList.add('active');
      setTimeout(() => flash.classList.remove('active'), 240);
    },

    updateGraphicsButton(isLite) {
      const btn = document.getElementById('gfx-btn');
      if (btn) btn.innerText = isLite ? '⚙️ Lite' : '⚙️ HD';
    },

    applyMobileLayout(mode) {
      if (document.body && document.body.classList) {
        document.body.classList.remove('mobile-one-right', 'mobile-one-left', 'mobile-two-hand');
        document.body.classList.add(`mobile-${mode}`);
      }
      const btn = document.getElementById('hand-mode-btn');
      if (btn) {
        const labels = { 'one-right': '✋ 1T', 'one-left': '🤚 1T', 'two-hand': '👐 2T' };
        btn.innerText = labels[mode] || '✋ 1T';
      }
    },

    updateMuteButton(isMuted) {
      const btn = document.getElementById('mute-btn');
      if (btn) btn.innerText = isMuted ? '🔇' : '🔊';
    },

    toggleControlsLegend() {
      const legend = document.getElementById('controls-legend');
      if (legend) legend.classList.toggle('collapsed');
    },

    togglePerfOverlay() {
      const perfEl = document.getElementById('perf-overlay');
      if (perfEl) {
        perfEl.style.display = perfEl.style.display === 'none' ? 'block' : 'none';
      }
    },

    updatePerfOverlay(rawDt, renderer, vfxActiveCount) {
      const perfEl = document.getElementById('perf-overlay');
      if (!perfEl || perfEl.style.display === 'none') return;
      const M = global.Game.Utils.Math;
      this._fpsSmooth = M.damp(this._fpsSmooth, rawDt > 0 ? (1 / rawDt) : 60, 6, rawDt);
      const info = renderer.info.render;
      perfEl.innerText = `FPS: ${Math.round(this._fpsSmooth)} | Draws: ${info.calls} | Tris: ${(info.triangles / 1000).toFixed(1)}k | VFX Pool: ${vfxActiveCount}`;
    },

    updateKiBar(ki) {
      const kiFill = document.getElementById('ki-fill');
      const kiText = document.getElementById('ki-text');
      if (kiFill) kiFill.style.width = `${ki}%`;
      if (kiText) kiText.innerText = `${Math.round(ki)}%`;
      const kameBtn = document.getElementById('touch-kame-btn');
      if (kameBtn) {
        const st = global.Game.Models.GameStateModel;
        const canFire = st.wishUltraKame || st.wishSuperAura || ki >= 35;
        kameBtn.classList.toggle('is-dim', !canFire);
      }
    },

    updateVitals(player, keys, worldView, sprintHeld) {
      const isSprint = sprintHeld !== undefined ? sprintHeld : keys.shift;
      const altEl = document.getElementById('alt-text');
      const spdEl = document.getElementById('spd-text');
      const hpFill = document.getElementById('hp-fill');
      const hpText = document.getElementById('hp-text');
      if (altEl) altEl.innerText = player.altitude;
      if (spdEl) spdEl.innerText = Math.round(player.horizontalSpeed * 3.2);
      const hpPct = Math.round((player.hp / player.maxHp) * 100);
      if (hpFill) hpFill.style.width = `${hpPct}%`;
      if (hpText) hpText.innerText = `${Math.round(player.hp)}/${player.maxHp}`;

      const surf = worldView.getSurfaceType(player.pos.x, player.pos.z, player.pos.y);
      const modeEl = document.getElementById('mode-text');
      if (modeEl) {
        if (player.isNimbus) {
          modeEl.innerText = isSprint ? 'KINTON TURBO' : 'AWAN KINTON';
          modeEl.style.color = '#ffd166';
        } else if (player.isSwimming) {
          modeEl.innerText = 'BERENANG';
          modeEl.style.color = '#48cae4';
        } else if (player.isWading || surf === 'water') {
          modeEl.innerText = 'AIR DANGKAL';
          modeEl.style.color = '#72efdd';
        } else {
          modeEl.innerText = 'DI DARAT';
          modeEl.style.color = '#a8e6cf';
        }
      }

      // Sync mobile ground/flight controls only when Nimbus state changes (zero 60fps DOM churn)
      if (this._lastNimbusContext !== player.isNimbus) {
        this._lastNimbusContext = player.isNimbus;
        if (document.body && document.body.classList) {
          document.body.classList.toggle('is-nimbus', player.isNimbus);
        }
        const setTouchLabel = (btn, ico, lbl, title, aria) => {
          if (!btn) return;
          btn.innerHTML = `<span class="tb-ico">${ico}</span><span class="tb-lbl">${lbl}</span>`;
          btn.title = title;
          if (btn.setAttribute) btn.setAttribute('aria-label', aria);
        };
        setTouchLabel(
          document.getElementById('touch-jump'),
          '⬆',
          player.isNimbus ? 'Naik' : 'Lompat',
          player.isNimbus ? 'Terbang Naik' : 'Lompat (2x Salto)',
          player.isNimbus ? 'Terbang naik Awan Kinton' : 'Lompat'
        );
        const nimbusBtn = document.getElementById('touch-nimbus-btn');
        setTouchLabel(
          nimbusBtn,
          '☁️',
          player.isNimbus ? 'Lepas' : 'Kinton',
          player.isNimbus ? 'Turun dari Awan Kinton' : 'Panggil Awan Kinton',
          player.isNimbus ? 'Turun dari Awan Kinton' : 'Panggil Awan Kinton'
        );
        if (nimbusBtn) nimbusBtn.classList.toggle('is-active', player.isNimbus);
      }
    },

    updateBossHud(enemyHud, shenronActive) {
      const bossHud = document.getElementById('boss-hud');
      if (!bossHud) return;
      if (enemyHud.visible && !shenronActive) {
        bossHud.classList.add('visible');
        const nameEl = document.getElementById('boss-name-text');
        const tagEl = document.getElementById('boss-status-tag');
        const fillEl = document.getElementById('boss-hp-fill');
        if (nameEl) {
          nameEl.innerText = enemyHud.stolenBallId
            ? `🔥 PRABOWO MENCURI BOLA ${enemyHud.stolenBallId}★!`
            : `⚔️ PRABOWO · PEMBURU BOLA NAGA`;
        }
        if (tagEl) tagEl.innerText = `${enemyHud.hp}/${enemyHud.maxHp} · ${enemyHud.dist} m`;
        if (fillEl) fillEl.style.width = `${Math.max(0, (enemyHud.hp / enemyHud.maxHp) * 100)}%`;
      } else {
        bossHud.classList.remove('visible');
      }
    },

    syncDragonBallSlot(ballId, isCollected, isStolen, worldView) {
      const slot = document.getElementById(`db-${ballId}`);
      if (slot) {
        slot.classList.toggle('collected', !!isCollected);
        slot.classList.toggle('stolen', !!isStolen);
      }
      if (worldView && worldView.altarPedestals) {
        const ped = worldView.altarPedestals[ballId - 1];
        if (ped) {
          ped.material.color.setHex(isCollected ? 0xffb703 : (isStolen ? 0xd90429 : 0x3b4248));
          ped.material.opacity = isCollected ? 0.95 : (isStolen ? 0.75 : 0.45);
        }
      }
    },

    showComboBadge(comboCount, specialTag) {
      const badge = document.getElementById('combo-badge');
      const numEl = document.getElementById('combo-num');
      const lblEl = document.getElementById('combo-label');
      if (!badge || !numEl || !lblEl) return;
      numEl.innerText = `${comboCount} HIT${comboCount > 1 ? 'S' : ''}`;
      lblEl.innerText = specialTag || (
        comboCount >= 6 ? 'SUPER SAIYAN RUSH!' : (comboCount >= 3 ? 'GREAT COMBO!' : 'MARTIAL ARTS!')
      );
      badge.classList.remove('visible');
      void badge.offsetWidth;
      badge.classList.add('visible');
    },

    hideComboBadge() {
      const badge = document.getElementById('combo-badge');
      if (badge) badge.classList.remove('visible');
    },

    updateSpeedlines(wantSpeedlines, isKameBlast) {
      const speedlinesEl = document.getElementById('speedlines-overlay');
      if (!speedlinesEl) return;
      speedlinesEl.style.opacity = wantSpeedlines ? (isKameBlast ? '0.78' : '0.45') : '0';
    },

    updateNpcPrompt(nearNpc, gameStarted, shenronActive) {
      const npcPromptEl = document.getElementById('npc-prompt');
      if (!npcPromptEl) return;
      if (nearNpc && gameStarted && !shenronActive) {
        npcPromptEl.style.display = 'block';
        const isMobile = typeof window !== 'undefined' && window.innerWidth <= 900;
        npcPromptEl.innerText = isMobile
          ? `💬 Tap Bicara · ${nearNpc.name}`
          : `💬 Tekan [T] Bicara dengan ${nearNpc.name}`;
      } else {
        npcPromptEl.style.display = 'none';
      }
    },

    updateNearestRegionLabel(playerPos, landmarks) {
      let bestName = 'Gunung Paozu';
      let bestD = Infinity;
      for (let i = 0; i < landmarks.length; i++) {
        const lm = landmarks[i];
        const d = Math.hypot(playerPos.x - lm.x, playerPos.z - lm.z);
        if (d < bestD) {
          bestD = d;
          bestName = `${lm.icon} ${lm.name}`;
        }
      }
      const pill = document.getElementById('region-pill');
      if (pill) pill.innerText = bestD < 130 ? bestName : '🌿 Lembah Gunung Paozu';
    },

    setShenronSummonActive(active) {
      if (document.body && document.body.classList) {
        document.body.classList.toggle('shenron-summon', !!active);
      }
    },

    updateShenronModal(wishesLeft = 3, grantedWishes = []) {
      const counter = document.getElementById('shenron-wish-counter');
      if (counter) {
        counter.innerText = `🐉 SISA PERMINTAAN: ${wishesLeft} / 3`;
      }
      const desc = document.getElementById('shenron-desc-text');
      if (desc) {
        desc.innerText = wishesLeft === 3
          ? '"Wahai petualang pemberani yang telah mengumpulkan ketujuh Bola Naga... Sebutkan 3 permintaanmu, dan aku akan mengabulkannya!"'
          : (wishesLeft > 0
            ? `"Permintaanmu telah dikabulkan! Masih tersisa ${wishesLeft} permintaan lagi, sebutkan keinginanmu berikutnya!"`
            : '"Ketiga permintaanmu telah dikabulkan! Sampai jumpa kembali, wahai petualang!"');
      }
      if (document.querySelectorAll) {
        document.querySelectorAll('.wish-btn[data-wish]').forEach(btn => {
          const w = btn.getAttribute('data-wish');
          const done = grantedWishes.includes(w);
          btn.disabled = done;
          btn.classList.toggle('is-granted', done);
        });
      }
    },

    showShenronModal(wishesLeft = 3, grantedWishes = []) {
      this.updateShenronModal(wishesLeft, grantedWishes);
      const modal = document.getElementById('shenron-modal');
      if (modal) modal.style.display = 'flex';
    },

    hideShenronModal() {
      const modal = document.getElementById('shenron-modal');
      if (modal) modal.style.display = 'none';
    },

    setWishPill(label) {
      const wishPill = document.getElementById('wish-pill');
      if (!wishPill) return;
      wishPill.classList.add('active');
      wishPill.innerText = label;
    },

    showScatterButton() {
      const btn = document.getElementById('scatter-btn');
      if (btn) btn.classList.add('visible');
    }
  };

  global.Game.Views.HudView = HudView;
})(window);
