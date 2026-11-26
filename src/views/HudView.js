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
    _discoveryTimer: null,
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
        perfEl.classList.toggle('visible');
      }
    },

    updatePerfOverlay(rawDt, renderer, vfxActiveCount) {
      const perfEl = document.getElementById('perf-overlay');
      if (!perfEl || !perfEl.classList.contains('visible')) return;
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
        const adv = global.Game.Models.AdventureModel;
        const isUltra = st.wishUltraKame || st.wishSuperAura;
        const cost = adv ? adv.getKameKiCost(isUltra) : (isUltra ? 0 : 35);
        kameBtn.classList.toggle('is-dim', ki < cost);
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
          const lvTag = enemyHud.level > 1 ? ` Lv.${enemyHud.level}` : '';
          nameEl.innerText = enemyHud.stolenBallId
            ? `🔥 PRARORO${lvTag} MENCURI BOLA ${enemyHud.stolenBallId}★!`
            : `⚔️ PRARORO${lvTag} · PEMBURU BOLA NAGA`;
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
      const target = nearNpc ? { icon: '💬', actionText: nearNpc.name } : null;
      this.updateInteractPrompt(target, gameStarted, shenronActive);
    },

    updateInteractPrompt(interact, gameStarted, cutsceneActive) {
      const npcPromptEl = document.getElementById('npc-prompt');
      if (!npcPromptEl) return;
      if (interact && gameStarted && !cutsceneActive) {
        npcPromptEl.style.display = 'block';
        const isMobile = typeof window !== 'undefined' && window.innerWidth <= 900;
        const ico = interact.icon || '💬';
        npcPromptEl.innerText = isMobile
          ? `${ico} Tap · ${interact.actionText}`
          : `${ico} Tekan [T] · ${interact.actionText}`;
      } else {
        npcPromptEl.style.display = 'none';
      }
    },

    showDiscoveryBanner(icon, title, subtitle) {
      const el = document.getElementById('discovery-banner');
      const titleEl = document.getElementById('discovery-title');
      const subEl = document.getElementById('discovery-sub');
      if (!el || !titleEl || !subEl) return;
      titleEl.innerText = `${icon} ${title}`;
      subEl.innerText = subtitle || 'WILAYAH BARU DITEMUKAN';
      el.classList.add('show');
      clearTimeout(this._discoveryTimer);
      this._discoveryTimer = setTimeout(() => el.classList.remove('show'), 3200);
    },

    updateAdventureHud(adv, saveData) {
      if (!adv || !saveData) return;
      const bpEl = document.getElementById('bp-pill');
      if (bpEl) bpEl.innerText = `⚡ BP ${saveData.bp || 10}`;

      const timeEl = document.getElementById('time-pill');
      if (timeEl) {
        const phase = adv.getTimePhase();
        const ico = phase === 'Pagi' ? '🌅' : (phase === 'Siang' ? '☀️' : (phase === 'Senja' ? '🌇' : '🌙'));
        timeEl.innerText = `${ico} ${phase}`;
      }

      const senzuBtn = document.getElementById('senzu-btn');
      if (senzuBtn) {
        const cnt = saveData.senzuCount || 0;
        senzuBtn.innerText = `🫘 ${cnt}`;
        senzuBtn.classList.toggle('is-empty', cnt <= 0);
      }

      const tracker = document.getElementById('quest-tracker');
      if (tracker) {
        if (adv.activeTrial) {
          const r = adv.TRIAL_ROUTES[adv.activeTrial.routeId];
          tracker.style.display = 'flex';
          tracker.innerText = `⏱️ ${r.name} · Ring ${adv.activeTrial.nextIdx}/${r.rings.length} · ${adv.activeTrial.elapsed.toFixed(1)}d`;
        } else if (adv.activeQuest) {
          const q = adv.QUESTS[adv.activeQuest.id];
          const tTxt = adv.activeQuest.timeLimit > 0 ? ` · ${Math.ceil(adv.activeQuest.timer)}d` : '';
          tracker.style.display = 'flex';
          tracker.innerText = `📜 ${q.title} (${adv.activeQuest.progress}/${adv.activeQuest.goal}${tTxt})`;
        } else if (adv.rrEvent && adv.rrEvent.active) {
          tracker.style.display = 'flex';
          tracker.innerText = `🚨 Event Red Ribbon · ${adv.rrEvent.region}`;
        } else if (adv.foodBuffTimer > 0) {
          tracker.style.display = 'flex';
          tracker.innerText = `🍖 Buff Kenyang Paozu · ${Math.ceil(adv.foodBuffTimer)}d`;
        } else {
          tracker.style.display = 'none';
        }
      }
    },

    showCampfireModal(adv, saveData) {
      const modal = document.getElementById('campfire-modal');
      if (!modal) return;
      const cookBtn = document.getElementById('campfire-cook-btn');
      const restBtn = document.getElementById('campfire-rest-btn');
      const fishN = saveData.fishCount || 0;
      if (cookBtn) {
        cookBtn.innerHTML = `<strong>🍖 Panggang Ikan Paozu (Stok: ${fishN})</strong><small>Pulihkan 100% HP/Ki + Buff 90d (+22% Kecepatan, +15% Damage, +35% Regen Ki)</small>`;
        cookBtn.disabled = fishN <= 0;
      }
      if (restBtn) {
        const phase = adv.getTimePhase();
        const nextPhase = (phase === 'Pagi' || phase === 'Siang') ? 'Senja' : (phase === 'Senja' ? 'Malam Berbintang' : 'Pagi Cerah');
        restBtn.innerHTML = `<strong>⛺ Istirahat → ${nextPhase}</strong><small>Ubah waktu dunia & pulihkan 100% HP/Ki Goku</small>`;
      }
      if (document.body && document.body.classList) document.body.classList.add('modal-open');
      modal.classList.add('open');
    },

    hideCampfireModal() {
      const modal = document.getElementById('campfire-modal');
      if (modal) modal.classList.remove('open');
      if (document.body && document.body.classList) document.body.classList.remove('modal-open');
    },

    showJournalModal(adv, saveData, worldView) {
      const modal = document.getElementById('journal-modal');
      const body = document.getElementById('journal-body');
      if (!modal || !body) return;

      const bp = saveData.bp || 10;
      const rank = adv.getRank(bp);
      const landmarks = (worldView && worldView.landmarks) ? worldView.landmarks : [];
      const discCount = (saveData.discoveredLandmarks || []).length;

      const questHtml = Object.values(adv.QUESTS).map(q => {
        const done = (saveData.completedQuests || []).includes(q.id);
        const active = adv.activeQuest && adv.activeQuest.id === q.id;
        const badge = done ? '✅ Selesai' : (active ? `⏳ ${adv.activeQuest.progress}/${q.goal}` : '⬜ Belum');
        return `<div class="j-row"><div><b>${q.title}</b><small>${q.rewardLabel}</small></div><span class="j-badge ${done ? 'done' : ''}">${badge}</span></div>`;
      }).join('');

      const trialHtml = Object.values(adv.TRIAL_ROUTES).map(r => {
        const rec = (saveData.trialMedals || {})[r.id];
        const mTxt = rec
          ? `${rec.medal === 'gold' ? '🥇' : (rec.medal === 'silver' ? '🥈' : '🥉')} ${rec.bestSec}d`
          : '⬜ Belum dicoba';
        return `<div class="j-row"><div><b>⏱️ ${r.name}</b><small>Emas ≤ ${r.gold}d · Perak ≤ ${r.silver}d</small></div><span class="j-badge ${rec ? 'done' : ''}">${mTxt}</span></div>`;
      }).join('');

      const lmHtml = landmarks.map(lm => {
        const found = (saveData.discoveredLandmarks || []).includes(lm.name);
        return `<span class="j-chip ${found ? 'found' : ''}">${found ? lm.icon : '🔒'} ${lm.name}</span>`;
      }).join('');

      const npcCtrl = global.Game && global.Game.Controllers && global.Game.Controllers.NpcController;
      const npcs = (npcCtrl && Array.isArray(npcCtrl.npcs)) ? npcCtrl.npcs : [];
      const metList = saveData.metNpcs || [];
      const npcHtml = npcs.map(n => {
        const met = metList.includes(n.id);
        const imgTag = n.portrait
          ? `<img class="j-npc-thumb ${met ? '' : 'locked'}" src="${n.portrait}" alt="${n.shortName}">`
          : (met ? n.icon : '🔒');
        return `<span class="j-chip j-npc-chip ${met ? 'found' : ''}">${imgTag}<span>${n.ballId}★ ${n.shortName}</span></span>`;
      }).join('');

      body.innerHTML = `
        <div class="j-stats-grid">
          <div class="j-stat"><small>Battle Power</small><b>⚡ ${bp}</b><span>${rank}</span></div>
          <div class="j-stat"><small>Bekal Goku</small><b>🫘 ${saveData.senzuCount || 0} · 🐟 ${saveData.fishCount || 0}</b><span>Senzu · Ikan</span></div>
          <div class="j-stat"><small>Rival Praroro</small><b>⚔️ Lv.${saveData.praroroLevel || 1}</b><span>${saveData.enemiesDefeated || 0} Musuh Kalah</span></div>
        </div>
        <div class="j-section-title">👥 Karakter Side Story (${metList.length}/${npcs.length || 7})</div>
        <div class="j-chips">${npcHtml}</div>
        <div class="j-section-title">📜 Misi Mentor & Dunia</div>
        ${questHtml}
        <div class="j-section-title">🏁 Sky Ring Time-Trial</div>
        ${trialHtml}
        <div class="j-section-title">🗺️ Eksplorasi Dunia (${discCount}/${landmarks.length})</div>
        <div class="j-chips">${lmHtml}</div>
      `;

      if (document.body && document.body.classList) document.body.classList.add('modal-open');
      modal.classList.add('open');
    },

    hideJournalModal() {
      const modal = document.getElementById('journal-modal');
      if (modal) modal.classList.remove('open');
      if (document.body && document.body.classList) document.body.classList.remove('modal-open');
    },

    showNpcDialogueModal(npc, adv, saveData) {
      const modal = document.getElementById('npc-dialogue-modal');
      if (!modal || !npc) return;
      const badgeEl = document.getElementById('npc-dlg-badge');
      const portraitEl = document.getElementById('npc-dlg-portrait');
      const nameEl = document.getElementById('npc-dlg-name');
      const titleEl = document.getElementById('npc-dlg-title');
      const lineEl = document.getElementById('npc-dlg-line');
      const gokuEl = document.getElementById('npc-dlg-goku');
      const replyEl = document.getElementById('npc-dlg-reply');
      const giftBtn = document.getElementById('npc-talk-gift-btn');
      const storyBtn = document.getElementById('npc-talk-story-btn');
      const questBtn = document.getElementById('npc-talk-quest-btn');

      if (badgeEl) badgeEl.innerText = `${npc.ballId}★`;
      if (portraitEl) {
        if (npc.portrait) {
          portraitEl.src = npc.portrait;
          portraitEl.alt = npc.name;
          portraitEl.style.display = 'block';
          portraitEl.style.borderColor = npc.accent || '#ffd166';
        } else {
          portraitEl.style.display = 'none';
        }
      }
      if (nameEl) nameEl.innerText = npc.name;
      if (titleEl) titleEl.innerText = npc.title || `Karakter Side Story Bintang ${npc.ballId}★`;
      if (lineEl) lineEl.innerText = npc.greeting || npc.dialogue;
      if (gokuEl) gokuEl.innerText = npc.gokuLine || '“Ossu! Senang bertemu denganmu!”';
      if (replyEl) { replyEl.innerText = ''; replyEl.style.display = 'none'; }
      if (giftBtn) giftBtn.innerText = npc.giftLabel || '✨ Terima Berkah';

      const unlocked = (saveData && saveData.unlockedStories) || [];
      const collected = (global.Game.Models.PlayerModel && global.Game.Models.PlayerModel.collectedBallIds) || [];
      const hasStory = unlocked.includes(npc.ballId) || collected.includes(npc.ballId);
      if (storyBtn) {
        storyBtn.innerText = hasStory
          ? `📖 Buka Side Story Bola ${npc.ballId}★`
          : `🔍 Petunjuk Lokasi Bola ${npc.ballId}★`;
      }
      if (questBtn) {
        if (npc.questId && adv && adv.QUESTS[npc.questId]) {
          const qDef = adv.QUESTS[npc.questId];
          const done = adv.hasCompletedQuest(npc.questId);
          questBtn.style.display = 'block';
          questBtn.innerText = done ? `✅ Misi ${qDef.title} (Selesai)` : `📜 Misi: ${qDef.title}`;
        } else {
          questBtn.style.display = 'none';
        }
      }

      if (document.body && document.body.classList) document.body.classList.add('modal-open');
      modal.classList.add('open');
    },

    updateNpcDialogueReply(text) {
      const replyEl = document.getElementById('npc-dlg-reply');
      if (!replyEl) return;
      replyEl.innerText = text;
      replyEl.style.display = 'block';
    },

    hideNpcDialogueModal() {
      const modal = document.getElementById('npc-dialogue-modal');
      if (modal) modal.classList.remove('open');
      if (document.body && document.body.classList) document.body.classList.remove('modal-open');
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
