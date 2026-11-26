/* =====================================================================
   OPEN WORLD PROGRESSION CONTROLLER (src/controllers/WorldController.js)
   - Dragon Ball discovery, Sky Boost Ring time-trial chains, Dragon Radar
     scanning, NPC interaction rewards, Shenron summoning & wish granting
   ===================================================================== */
(function (global) {
  'use strict';

  const WorldController = {
    _summonTimer: null,

    cancelPendingSummon() {
      if (this._summonTimer) {
        clearTimeout(this._summonTimer);
        this._summonTimer = null;
      }
    },

    scheduleShenronSummon(delayMs = 3800, closeStory = false) {
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      if (player.collectedCount !== 7 || state.shenron.active) return;
      this.cancelPendingSummon();
      this._summonTimer = setTimeout(() => {
        this._summonTimer = null;
        if (player.collectedCount === 7 && !state.shenron.active) {
          if (closeStory) global.Game.Controllers.StoryController.close();
          this.summonShenron();
        }
      }, delayMs);
    },

    getNearestDragonBall() {
      const player = global.Game.Models.PlayerModel;
      const worldView = global.Game.Views.WorldView;
      let best = null;
      let bestDist = Infinity;

      for (let i = 0; i < worldView.dragonBalls.length; i++) {
        const b = worldView.dragonBalls[i];
        if (b.collected || b.stolenByEnemy) continue;
        const d = player.pos.distanceTo(b.mesh.position);
        if (d < bestDist) {
          bestDist = d;
          best = { ball: b, dist: d };
        }
      }
      return best;
    },

    cycleRadarZoom() {
      const state = global.Game.Models.GameStateModel;
      global.Game.Views.AudioView.playRadarBeep(false);
      const r = state.cycleRadarZoom();
      global.Game.Views.HudView.showToast(`📡 Jarak Radar Naga: ${r} meter`);
    },

    triggerRadarPulse() {
      const player = global.Game.Models.PlayerModel;
      const audio = global.Game.Views.AudioView;
      const vfx = global.Game.Views.VfxView;
      const hud = global.Game.Views.HudView;

      audio.playRadarPulseScan();
      vfx.spawnShockwaveRing(new THREE.Vector3(player.pos.x, player.pos.y + 1.2, player.pos.z), 0x48ff9b, 48, 0.95);
      const nearest = this.getNearestDragonBall();
      const enemyCtrl = global.Game.Controllers.EnemyController;
      if (nearest) {
        hud.showToast(`📡 Bola ${nearest.ball.id}★ terdeteksi di ${nearest.ball.region} (${Math.round(nearest.dist)} m)`);
      } else if (enemyCtrl && enemyCtrl.stolenBallId) {
        const dist = Math.round(player.pos.distanceTo(enemyCtrl.pos));
        hud.showToast(`🔥 Bola ${enemyCtrl.stolenBallId}★ dicuri PRARORO! (${dist} m · ikuti ikon berlian di radar!)`);
      } else {
        hud.showToast('✨ Semua 7 Bola Naga sudah terkumpul!');
      }
    },

    triggerNpcTalk() {
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const audio = global.Game.Views.AudioView;
      const vfx = global.Game.Views.VfxView;
      const hud = global.Game.Views.HudView;
      const npcCtrl = global.Game.Controllers.NpcController;

      npcCtrl.interact({
        onTalk: (npc) => {
          audio.playBallCollect(3);
          player.hp = player.maxHp;
          state.ki = 100;
          player.nimbusBoostTimer = 6.0;
          vfx.spawnShockwaveRing(new THREE.Vector3(player.pos.x, player.pos.y + 1.5, player.pos.z), 0xffe066, 10, 0.55);
          vfx.spawnDamagePopup(player.pos, npc.id === 'karin' ? 'SENZU 100%!' : 'KAME BUFF!', '#80ffdb', 4.2);
          hud.showToast(`💬 <b>${npc.name}</b><br><small>${npc.dialogue}</small>`);
        },
        onCooldown: (npc) => {
          hud.showToast(`💬 <b>${npc.name}</b> · Beristirahat ${Math.ceil(npc.rewardCooldown)}d lagi sebelum buff berikutnya.`);
        }
      });
    },

    checkWorldPickups(dt) {
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const saveModel = global.Game.Models.SaveModel;
      const worldView = global.Game.Views.WorldView;
      const audio = global.Game.Views.AudioView;
      const vfx = global.Game.Views.VfxView;
      const hud = global.Game.Views.HudView;
      const storyCtrl = global.Game.Controllers.StoryController;

      // 1. Dragon Balls
      for (let i = 0; i < worldView.dragonBalls.length; i++) {
        const ball = worldView.dragonBalls[i];
        if (!ball.collected && !ball.stolenByEnemy) {
          const dist = player.pos.distanceTo(ball.mesh.position);
          if (dist < 4.8) {
            ball.collected = true;
            ball.mesh.visible = false;
            if (!player.collectedBallIds.includes(ball.id)) {
              player.collectedBallIds.push(ball.id);
            }
            player.collectedCount = player.collectedBallIds.length;
            state.ki = 100;
            audio.playBallCollect(player.collectedCount);

            hud.syncDragonBallSlot(ball.id, true, false, worldView);

            vfx.spawnShockwaveRing(ball.mesh.position, 0xffd166, 12, 0.75);
            for (let p = 0; p < 16; p++) {
              vfx.spawnParticle(
                ball.mesh.position, 0xffe066, 0.65, 0.85,
                8 + Math.random() * 10,
                (Math.random() - 0.5) * 14,
                (Math.random() - 0.5) * 14
              );
            }

            hud.showToast(`⭐ BOLA NAGA BINTANG ${ball.id} DITEMUKAN! (${player.collectedCount}/7)<br><small>${ball.name} · ${ball.region}</small>`);
            saveModel.unlockStory(ball.id);
            const advCtrl = global.Game.Controllers.AdventureController;
            if (advCtrl && advCtrl.onDragonBallCollected) advCtrl.onDragonBallCollected(ball.id);
            storyCtrl.show(ball.id, true);

            if (player.collectedCount === 7 && !state.shenron.active) {
              this.scheduleShenronSummon(3800, true);
            }
          }
        }
      }

      // 2. Sky Boost Rings (Time-Trial Chain Combo)
      player.ringChainTimer = Math.max(0, (player.ringChainTimer || 0) - (dt || 0.016));
      if (player.ringChainTimer <= 0) player.ringChainCount = 0;
      for (let i = 0; i < worldView.skyRings.length; i++) {
        const ring = worldView.skyRings[i];
        if (ring.cooldown <= 0 && player.pos.distanceTo(ring.pos) < ring.radius) {
          ring.cooldown = 3.0;
          state.ki = 100;
          player.nimbusBoostTimer = 2.6;
          player.ringChainCount = (player.ringChainCount || 0) + 1;
          player.ringChainTimer = 9.0;
          saveModel.recordRingChain(player.ringChainCount);
          audio.playSkyRingBoost();
          vfx.spawnShockwaveRing(ring.pos, 0x00e5ff, 14, 0.6);
          vfx.spawnDamagePopup(ring.pos, `RING x${player.ringChainCount}!`, '#72efdd', 4.5);
          hud.showToast(`💨 CINCIN LANGIT CHAIN x${player.ringChainCount}! (Rekor: x${saveModel.data.bestRingChain}) · Ki Penuh!`);
          const advCtrl = global.Game.Controllers.AdventureController;
          if (advCtrl && advCtrl.onSkyRingPassed) advCtrl.onSkyRingPassed(i);
        }
      }
    },

    summonShenron() {
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const worldView = global.Game.Views.WorldView;
      const audio = global.Game.Views.AudioView;
      const hud = global.Game.Views.HudView;

      state.shenron.active = true;
      state.shenron.modalShown = false;
      state.shenron.timer = 0;
      state.shenron.wishesLeft = 3;
      state.shenron.grantedWishes = [];
      state.shenron.scatterOnExit = false;
      state.shenron.roarTimer = 0;
      state.shenron.roarPlayed = false;
      state.shenron.departing = false;
      state.shenron.departTimer = 0;
      state.cameraShake = 0.28;

      hud.setShenronSummonActive(true);
      audio.playShenronSummon();

      const forward = new THREE.Vector3(Math.sin(player.rotY), 0, Math.cos(player.rotY)).normalize();
      const sx = player.pos.x + forward.x * 42;
      const sz = player.pos.z + forward.z * 42;
      const sy = Math.max(worldView.waterY + 1, worldView.getTerrainHeight(sx, sz));

      worldView.shenronGroup.position.set(sx, sy, sz);
      worldView.shenronGroup.lookAt(player.pos.x, sy, player.pos.z);
      // Pre-apply t=0 emergence frame so Shenlong never pops in at full scale for 1 frame
      worldView.updateWorld(0, state.animTime, state.shenron);
      worldView.shenronGroup.visible = true;

      hud.showToast('⚡ LANGIT MENGGELAP... KELUARLAH DEWA NAGA SHENLONG! (3 Permintaan)');
    },

    updateShenron(dt) {
      const state = global.Game.Models.GameStateModel;
      if (!state.shenron.active) return;

      if (state.shenron.roarTimer > 0) {
        state.shenron.roarTimer = Math.max(0, state.shenron.roarTimer - dt);
      }

      // Smooth departure ascent after all 3 wishes are granted
      if (state.shenron.departing) {
        state.shenron.departTimer += dt;
        if (state.shenron.departTimer >= 1.35) {
          const player = global.Game.Models.PlayerModel;
          const worldView = global.Game.Views.WorldView;
          const audio = global.Game.Views.AudioView;
          const hud = global.Game.Views.HudView;
          const playerCtrl = global.Game.Controllers.PlayerController;

          state.shenron.active = false;
          state.shenron.departing = false;
          worldView.shenronGroup.visible = false;
          hud.setShenronSummonActive(false);
          hud.showScatterButton();

          if (state.shenron.scatterOnExit) {
            this.scatterBallsAgain(true);
          }
          if (!player.isNimbus) playerCtrl.toggleNimbus();
          else audio.setBgmMode('nimbus');
        }
        return;
      }

      state.shenron.timer += dt;

      // Sync jaw roar + tremor with dramatic emergence roar at t = 1.85s
      if (!state.shenron.roarPlayed && state.shenron.timer >= 1.85) {
        state.shenron.roarPlayed = true;
        state.shenron.roarTimer = 1.45;
        state.cameraShake = Math.max(state.cameraShake, 0.24);
      }

      if (state.shenron.timer >= 3.55 && !state.shenron.modalShown) {
        state.shenron.modalShown = true;
        global.Game.Views.HudView.showShenronModal(state.shenron.wishesLeft, state.shenron.grantedWishes);
      }
    },

    grantWish(wishType) {
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const saveModel = global.Game.Models.SaveModel;
      const audio = global.Game.Views.AudioView;
      const vfx = global.Game.Views.VfxView;
      const hud = global.Game.Views.HudView;

      if (!state.shenron.active || state.shenron.departing || state.shenron.wishesLeft <= 0) return;
      if (state.shenron.grantedWishes.includes(wishType)) return;

      saveModel.recordWish();
      state.shenron.grantedWishes.push(wishType);
      state.shenron.wishesLeft = Math.max(0, state.shenron.wishesLeft - 1);
      const isFinalWish = state.shenron.wishesLeft === 0;

      audio.playWishGranted(isFinalWish);
      state.shenron.roarTimer = 1.05;
      state.cameraShake = Math.max(state.cameraShake, isFinalWish ? 0.30 : 0.20);

      let wishLabel = '';
      if (wishType === 'aura') {
        state.wishSuperAura = true;
        hud.setWishPill('⚡ AURA DEWA');
        wishLabel = 'Aura Emas & Kekuatan Dewa Aktif!';
      } else if (wishType === 'kame') {
        state.wishUltraKame = true;
        hud.setWishPill('💥 ULTRA KAMEHAMEHA');
        wishLabel = 'Kamehameha Ultra Raksasa Terbuka!';
      } else if (wishType === 'senzu') {
        player.maxHp = Math.max(player.maxHp, 200);
        player.hp = player.maxHp;
        hud.setWishPill('💚 DAYA SENZU 200 HP');
        wishLabel = 'Max HP Permanen 200 & Energi Pulih 100%!';
      } else {
        state.wishInfiniteNimbus = true;
        state.shenron.scatterOnExit = true;
        hud.setWishPill('🐉 SAYAP BEBAS');
        wishLabel = 'Sayap Kinton Abadi & 7 Bola Naga Siap Disebar!';
      }

      state.ki = 100;
      for (let i = 0; i < 28; i++) {
        vfx.spawnParticle(
          new THREE.Vector3(player.pos.x, player.pos.y + 3, player.pos.z),
          i % 2 === 0 ? 0xffe066 : 0x64ff9b,
          0.9, 1.25,
          11 + Math.random() * 14,
          (Math.random() - 0.5) * 24,
          (Math.random() - 0.5) * 24
        );
      }

      const grantedNum = 3 - state.shenron.wishesLeft;
      if (!isFinalWish) {
        hud.updateShenronModal(state.shenron.wishesLeft, state.shenron.grantedWishes);
        hud.showToast(`✨ Permintaan ${grantedNum}/3 Dikabulkan! ${wishLabel}`);
        return;
      }

      // All 3 wishes granted: trigger graceful 1.35s golden skyward departure
      hud.hideShenronModal();
      state.shenron.departing = true;
      state.shenron.departTimer = 0;
      hud.showToast(`🐉 3/3 PERMINTAAN DIKABULKAN! ${wishLabel} Shenlong kembali ke langit!`);
    },

    scatterBallsAgain(silent = false) {
      this.cancelPendingSummon();
      const player = global.Game.Models.PlayerModel;
      const worldView = global.Game.Views.WorldView;
      const audio = global.Game.Views.AudioView;
      const hud = global.Game.Views.HudView;
      const enemyCtrl = global.Game.Controllers.EnemyController;

      worldView.scatterDragonBallsAgain();
      worldView.dragonBalls.forEach(b => { b.stolenByEnemy = false; });
      player.collectedBallIds = [];
      player.collectedCount = 0;
      for (let i = 1; i <= 7; i++) {
        hud.syncDragonBallSlot(i, false, false, worldView);
      }
      enemyCtrl.reset(worldView);
      if (!silent) {
        audio.playBallCollect(1);
        hud.showToast('🔄 7 Bola Naga Baru telah disebar ke seluruh penjuru Gunung Paozu!');
      }
    }
  };

  global.Game.Controllers.WorldController = WorldController;
})(window);
