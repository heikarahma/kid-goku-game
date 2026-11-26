/* =====================================================================
   AAA OPEN-WORLD ADVENTURE & QUEST CONTROLLER
   (src/controllers/AdventureController.js)
   - Coordinates all interactive world activities beyond Dragon Balls:
     1. Landmark Discovery Banners & Battle Power (BP) progression
     2. Interactive Side Story RPG Choices (1★–7★)
     3. 3 Active Mentor Quests (Master Roshi, Master Karin, Bulma Hover-Pod)
     4. Living Open World: Day-Night cycle, Giant River Fish catching,
        Campfire cooking & rest, Paozu Dinosaur easter egg
     5. Senzu Bean inventory, Praroro Lv.1–Lv.5 evolution, Adventure Journal
     6. Sky Ring Time-Trial (2 medaled routes) & Red Ribbon Supply Drop Event
   ===================================================================== */
(function (global) {
  'use strict';

  const AdventureController = {
    _fishCooldowns: [0, 0, 0],
    _rrHitCooldown: 0,
    _dinoGreetCooldown: 0,

    init() {
      const adv = global.Game.Models.AdventureModel;
      const save = global.Game.Models.SaveModel;
      const hud = global.Game.Views.HudView;
      const enemyCtrl = global.Game.Controllers.EnemyController;

      if (enemyCtrl && enemyCtrl.applyLevel) {
        enemyCtrl.applyLevel(adv.getPraroroLevel());
      }
      if (hud && hud.updateAdventureHud) {
        hud.updateAdventureHud(adv, save.data);
      }
    },

    awardBp(amount, reasonLabel = '') {
      const save = global.Game.Models.SaveModel;
      const adv = global.Game.Models.AdventureModel;
      const hud = global.Game.Views.HudView;
      const prevRank = adv.getRank();
      const newBp = save.addBp(amount);
      const newRank = adv.getRank(newBp);
      if (hud && hud.updateAdventureHud) hud.updateAdventureHud(adv, save.data);
      if (newRank !== prevRank && hud) {
        hud.showToast(`🔥 NAIK PERINGKAT! Goku kini: <b>${newRank}</b> (BP ${newBp})!`);
      } else if (reasonLabel && hud) {
        hud.showToast(`⚡ +${amount} BP (${reasonLabel}) · Total BP: ${newBp}`);
      }
      return newBp;
    },

    update(dt, animTime) {
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const adv = global.Game.Models.AdventureModel;
      const save = global.Game.Models.SaveModel;
      const worldView = global.Game.Views.WorldView;
      const hud = global.Game.Views.HudView;
      const audio = global.Game.Views.AudioView;
      const npcCtrl = global.Game.Controllers.NpcController;

      const cutscene = state.isCutsceneActive();

      if (this._rrHitCooldown > 0) this._rrHitCooldown = Math.max(0, this._rrHitCooldown - dt);
      if (this._dinoGreetCooldown > 0) this._dinoGreetCooldown = Math.max(0, this._dinoGreetCooldown - dt);
      for (let i = 0; i < this._fishCooldowns.length; i++) {
        if (this._fishCooldowns[i] > 0) this._fishCooldowns[i] = Math.max(0, this._fishCooldowns[i] - dt);
      }

      if (!state.started || cutscene) {
        if (hud && hud.updateAdventureHud) hud.updateAdventureHud(adv, save.data);
        return;
      }

      // 1. Advance Day-Night cycle & temporary buffs
      adv.timeOfDay = (adv.timeOfDay + dt * adv.hoursPerSecond) % 24;
      if (adv.foodBuffTimer > 0) adv.foodBuffTimer = Math.max(0, adv.foodBuffTimer - dt);
      if (adv.storyBuffTimer > 0) {
        adv.storyBuffTimer = Math.max(0, adv.storyBuffTimer - dt);
        if (adv.storyBuffTimer <= 0) adv.storyBuffKind = null;
      }

      // 2. Landmark First-Time Discovery Banner
      if (worldView && Array.isArray(worldView.landmarks)) {
        for (let i = 0; i < worldView.landmarks.length; i++) {
          const lm = worldView.landmarks[i];
          if (save.data.discoveredLandmarks.includes(lm.name)) continue;
          if (Math.hypot(player.pos.x - lm.x, player.pos.z - lm.z) < adv.LANDMARK_DISCOVERY_RADIUS) {
            if (save.discoverLandmark(lm.name)) {
              save.addBp(45);
              if (audio && audio.playDiscoveryFanfare) audio.playDiscoveryFanfare();
              if (hud && hud.showDiscoveryBanner) {
                hud.showDiscoveryBanner(lm.icon, lm.name, `${save.data.discoveredLandmarks.length}/${worldView.landmarks.length} Landmark · +45 BP`);
              }
            }
            break;
          }
        }
      }

      // 3. Active Mentor Quest Countdown (e.g. Roshi 60s Trial)
      if (adv.activeQuest && adv.activeQuest.timeLimit > 0) {
        adv.activeQuest.timer -= dt;
        if (adv.activeQuest.timer <= 0) {
          const qDef = adv.QUESTS[adv.activeQuest.id];
          adv.activeQuest = null;
          if (hud) hud.showToast(`⏳ Waktu ${qDef ? qDef.title : 'Misi'} habis! Bicara lagi untuk mencoba ulang.`);
        }
      }

      // 4. Active Sky Ring Time-Trial Timer
      if (adv.activeTrial) {
        const route = adv.TRIAL_ROUTES[adv.activeTrial.routeId];
        adv.activeTrial.elapsed += dt;
        if (route && adv.activeTrial.elapsed > route.bronze + 12) {
          adv.activeTrial = null;
          if (worldView && worldView.setTrialTargetRing) worldView.setTrialTargetRing(-1);
          if (hud) hud.showToast(`⏱️ Time-Trial ${route.name} berakhir! Masuki cincin pertama lagi untuk mengulang.`);
        }
      }

      // 5. Dynamic Red Ribbon Supply Drop World Event
      const rr = adv.rrEvent;
      if (!rr.active) {
        rr.cooldown -= dt;
        if (rr.cooldown <= 0 && worldView && worldView.getRenderedTerrainHeight) {
          const spot = adv.RR_DROP_SPOTS[Math.floor(Math.random() * adv.RR_DROP_SPOTS.length)];
          rr.x = spot.x;
          rr.z = spot.z;
          rr.y = worldView.getRenderedTerrainHeight(spot.x, spot.z);
          rr.region = spot.region;
          rr.timer = 95;
          rr.active = true;
          if (worldView.showRrDrop) worldView.showRrDrop(rr.x, rr.y, rr.z);
          if (audio && audio.playRadarPulseScan) audio.playRadarPulseScan();
          if (hud) hud.showToast(`🚨 PASOKAN RED RIBBON JATUH di ${rr.region}! Hancurkan petinya (+1 Senzu · +85 BP)!`);
        }
      } else {
        rr.timer -= dt;
        if (rr.timer <= 0) {
          rr.active = false;
          rr.cooldown = 85;
          if (worldView && worldView.hideRrDrop) worldView.hideRrDrop();
        }
      }

      // 6. Contextual Nearest World Interactable (1 smart prompt for all props & NPCs!)
      adv.nearestInteract = this._findNearestInteractable(player.pos, worldView, npcCtrl, adv, save);
      if (hud && hud.updateInteractPrompt) {
        hud.updateInteractPrompt(adv.nearestInteract, state.started, cutscene);
      }
      if (hud && hud.updateAdventureHud) {
        hud.updateAdventureHud(adv, save.data);
      }
    },

    _findNearestInteractable(playerPos, worldView, npcCtrl, adv, save) {
      let best = null;
      let bestDist = Infinity;

      const consider = (cand, dist) => {
        if (dist < bestDist) {
          bestDist = dist;
          best = cand;
        }
      };

      // Priority 1: All 7 Dragon Ball Side Story Characters (1★–7★)
      const nearNpc = npcCtrl ? npcCtrl.nearestNpc : null;
      if (nearNpc) {
        const d = playerPos.distanceTo(nearNpc.pos);
        const tag = nearNpc.ballId ? ` (${nearNpc.ballId}★)` : '';
        consider({
          kind: 'npc',
          id: nearNpc.id,
          actionText: `Bicara · ${nearNpc.name}${tag}`,
          icon: nearNpc.icon || '💬',
          ref: nearNpc
        }, d);
      }

      // Priority 2: Goku Campfire (-15, 41)
      const campDist = Math.hypot(playerPos.x - adv.CAMPFIRE_POS.x, playerPos.z - adv.CAMPFIRE_POS.z);
      if (campDist < 9.5 && Math.abs(playerPos.y - 14) < 8) {
        const fishN = save.data.fishCount || 0;
        consider({
          kind: 'campfire',
          id: 'campfire',
          icon: '🔥',
          actionText: fishN > 0 ? `Api Unggun · Masak Ikan (${fishN}) / Istirahat` : 'Api Unggun · Istirahat & Ganti Waktu'
        }, campDist);
      }

      // Priority 3: Capsule Corp Hover-Pod (34, 34)
      const podDist = Math.hypot(playerPos.x - adv.HOVERPOD_POS.x, playerPos.z - adv.HOVERPOD_POS.z);
      if (podDist < 10.5 && Math.abs(playerPos.y - 14) < 8) {
        const done = adv.hasCompletedQuest('bulma_signal');
        consider({
          kind: 'hoverpod',
          id: 'hoverpod',
          icon: '📡',
          actionText: done ? 'Hover-Pod Bulma · Pindai Event Dunia' : 'Hover-Pod · Terima Sinyal Bulma'
        }, podDist);
      }

      // Priority 4: Friendly Paozu Dinosaur (72, 118)
      const dinoDist = Math.hypot(playerPos.x - adv.DINO_POS.x, playerPos.z - adv.DINO_POS.z);
      if (dinoDist < 15.5) {
        consider({ kind: 'dino', id: 'dino', icon: '🦕', actionText: 'Sapa Dinosaurus Paozu' }, dinoDist);
      }

      // Priority 5: Jumping Giant River Fish
      if (worldView && Array.isArray(worldView.jumpingFish)) {
        for (let i = 0; i < worldView.jumpingFish.length; i++) {
          const f = worldView.jumpingFish[i];
          if (!f.visible || this._fishCooldowns[i] > 0) continue;
          const fd = Math.hypot(playerPos.x - f.position.x, playerPos.z - f.position.z);
          if (fd < 10.5) {
            consider({ kind: 'fish', id: i, icon: '🐟', actionText: 'Tangkap Ikan Raksasa Paozu!', ref: f }, fd);
          }
        }
      }

      return best;
    },

    triggerInteract() {
      const state = global.Game.Models.GameStateModel;
      const adv = global.Game.Models.AdventureModel;
      if (!state.started || state.isCutsceneActive()) return false;
      const target = adv.nearestInteract;
      if (!target) return false;

      if (target.kind === 'npc') { this.openNpcDialogue(target.ref); return true; }
      if (target.kind === 'campfire') { this.openCampfireMenu(); return true; }
      if (target.kind === 'hoverpod') return this._interactHoverPod();
      if (target.kind === 'fish') return this.catchFish(target.id);
      if (target.kind === 'dino') return this.greetDinosaur();
      return false;
    },

    openNpcDialogue(npc) {
      if (!npc) return false;
      const adv = global.Game.Models.AdventureModel;
      const save = global.Game.Models.SaveModel;
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const hud = global.Game.Views.HudView;
      const audio = global.Game.Views.AudioView;

      if (adv.journalOpen) this.closeJournal();
      if (adv.campfireOpen) this.closeCampfireMenu();

      // Turn Goku toward the Side Story character & trigger friendly wave
      if (player && player.pos && npc.pos) {
        player.rotY = Math.atan2(npc.pos.x - player.pos.x, npc.pos.z - player.pos.z);
      }
      npc.happyTimer = 3.0;
      state.resetKeys();
      adv.dialogueNpc = npc;

      if (save.meetNpc(npc.id)) {
        save.addBp(25);
        if (audio && audio.playDiscoveryFanfare) audio.playDiscoveryFanfare();
      }
      if (hud && hud.showNpcDialogueModal) {
        hud.showNpcDialogueModal(npc, adv, save.data);
      }
      if (hud && hud.updateAdventureHud) hud.updateAdventureHud(adv, save.data);
      return true;
    },

    closeNpcDialogue() {
      const adv = global.Game.Models.AdventureModel;
      const hud = global.Game.Views.HudView;
      adv.dialogueNpc = null;
      if (hud && hud.hideNpcDialogueModal) hud.hideNpcDialogueModal();
    },

    claimNpcGift() {
      const adv = global.Game.Models.AdventureModel;
      const npc = adv.dialogueNpc;
      if (!npc) return false;
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const save = global.Game.Models.SaveModel;
      const audio = global.Game.Views.AudioView;
      const vfx = global.Game.Views.VfxView;
      const hud = global.Game.Views.HudView;
      const worldCtrl = global.Game.Controllers.WorldController;

      if (npc.rewardCooldown > 0) {
        const msg = `⏳ ${npc.name} sedang beristirahat (${Math.ceil(npc.rewardCooldown)}d lagi sebelum berkah berikutnya).`;
        if (hud && hud.updateNpcDialogueReply) hud.updateNpcDialogueReply(msg);
        return false;
      }

      npc.rewardCooldown = 15.0;
      npc.happyTimer = 2.8;
      if (audio && audio.playBallCollect) audio.playBallCollect(3);

      const type = npc.giftType || 'roshi_buff';
      let popup = 'BERKAH!';
      let ringCol = 0xffe066;

      if (type === 'bulma_scan') {
        state.ki = 100;
        ringCol = 0x48ff9b;
        popup = 'RADAR KALIBRASI!';
        if (worldCtrl && worldCtrl.triggerRadarPulse) worldCtrl.triggerRadarPulse();
      } else if (type === 'yamcha_fury') {
        player.hp = player.maxHp;
        adv.storyBuffKind = 'melee';
        adv.storyBuffTimer = 60;
        ringCol = 0xfacc15;
        popup = 'TINJU SERIGALA!';
      } else if (type === 'gohan_blessing') {
        player.hp = player.maxHp;
        state.ki = 100;
        save.addFish(1);
        ringCol = 0xffd166;
        popup = 'DOA KAKEK +1 IKAN!';
      } else if (type === 'krillin_boost') {
        state.ki = 100;
        player.nimbusBoostTimer = Math.max(player.nimbusBoostTimer, 15.0);
        ringCol = 0x38bdf8;
        popup = 'TURBO KRILLIN!';
      } else if (type === 'chichi_bento') {
        player.hp = player.maxHp;
        state.ki = 100;
        adv.foodBuffTimer = Math.max(adv.foodBuffTimer, 60);
        ringCol = 0xf472b6;
        popup = 'BENTO CHI-CHI!';
      } else if (type === 'karin_senzu') {
        player.hp = player.maxHp;
        state.ki = 100;
        if ((save.data.senzuCount || 0) < 3) save.addSenzu(1);
        ringCol = 0x48ff9b;
        popup = 'SENZU 100%!';
      } else {
        player.hp = player.maxHp;
        state.ki = 100;
        player.nimbusBoostTimer = Math.max(player.nimbusBoostTimer, 10.0);
        popup = 'KAME BUFF!';
      }

      if (vfx && vfx.spawnShockwaveRing) {
        vfx.spawnShockwaveRing(new THREE.Vector3(player.pos.x, player.pos.y + 1.5, player.pos.z), ringCol, 10, 0.55);
      }
      if (vfx && vfx.spawnDamagePopup) vfx.spawnDamagePopup(player.pos, popup, '#80ffdb', 4.2);
      if (hud && hud.updateNpcDialogueReply) hud.updateNpcDialogueReply(`${npc.icon} ${npc.replyLine}`);
      if (hud && hud.updateAdventureHud) hud.updateAdventureHud(adv, save.data);
      return true;
    },

    acceptNpcQuest() {
      const adv = global.Game.Models.AdventureModel;
      const npc = adv.dialogueNpc;
      if (!npc || !npc.questId) return false;
      const qDef = adv.QUESTS[npc.questId];
      if (!qDef) return false;
      const save = global.Game.Models.SaveModel;
      const hud = global.Game.Views.HudView;
      const audio = global.Game.Views.AudioView;

      if (adv.hasCompletedQuest(npc.questId)) {
        if (hud && hud.updateNpcDialogueReply) hud.updateNpcDialogueReply(`✅ Misi "${qDef.title}" sudah kamu selesaikan dengan gemilang!`);
        return false;
      }
      if (adv.activeQuest && adv.activeQuest.id === npc.questId) {
        if (hud && hud.updateNpcDialogueReply) hud.updateNpcDialogueReply(`📜 Progres ${qDef.title}: ${adv.activeQuest.progress}/${qDef.goal} — ${qDef.desc}`);
        return true;
      }
      adv.activeQuest = {
        id: npc.questId,
        progress: 0,
        goal: qDef.goal,
        timer: qDef.timeLimit,
        timeLimit: qDef.timeLimit
      };
      if (audio && audio.playQuestAccept) audio.playQuestAccept();
      if (hud && hud.updateNpcDialogueReply) hud.updateNpcDialogueReply(`📜 MISI DITERIMA: ${qDef.title}! ${qDef.desc}`);
      if (hud && hud.updateAdventureHud) hud.updateAdventureHud(adv, save.data);
      return true;
    },

    openNpcSideStory() {
      const adv = global.Game.Models.AdventureModel;
      const npc = adv.dialogueNpc;
      if (!npc || !npc.ballId) return false;
      const ballId = npc.ballId;
      const storyCtrl = global.Game.Controllers.StoryController;
      const worldView = global.Game.Views.WorldView;
      const player = global.Game.Models.PlayerModel;
      const hud = global.Game.Views.HudView;
      const unlocked = storyCtrl && storyCtrl._getUnlockedIds ? storyCtrl._getUnlockedIds() : [];

      if (unlocked.includes(ballId)) {
        this.closeNpcDialogue();
        storyCtrl.show(ballId, false);
        return true;
      }
      const ball = worldView && worldView.dragonBalls ? worldView.dragonBalls.find(b => b.id === ballId) : null;
      const distTxt = ball && player && player.pos
        ? ` (${Math.round(player.pos.distanceTo(ball.mesh.position))} m dari sini di ${ball.region})`
        : '';
      if (hud && hud.updateNpcDialogueReply) {
        hud.updateNpcDialogueReply(`🔒 Temukan Bola Naga Bintang ${ballId}★ terlebih dulu${distTxt} untuk membuka Side Story ${npc.name}!`);
      }
      return false;
    },

    greetNpcOssu() {
      const adv = global.Game.Models.AdventureModel;
      const npc = adv.dialogueNpc;
      if (!npc) return false;
      const audio = global.Game.Views.AudioView;
      const hud = global.Game.Views.HudView;
      npc.happyTimer = 3.2;
      if (audio && audio.playOssu) audio.playOssu();
      if (hud && hud.updateNpcDialogueReply) {
        hud.updateNpcDialogueReply(`👋 Goku: "Ossu! Ora Goku!" — ${npc.name}: ${npc.dialogue}`);
      }
      return true;
    },

    _interactHoverPod() {
      const adv = global.Game.Models.AdventureModel;
      const save = global.Game.Models.SaveModel;
      const hud = global.Game.Views.HudView;
      const audio = global.Game.Views.AudioView;
      const qDef = adv.QUESTS.bulma_signal;

      if (!adv.hasCompletedQuest('bulma_signal')) {
        if (adv.activeQuest && adv.activeQuest.id === 'bulma_signal') {
          hud.showToast(`📡 <b>Bulma:</b> "Sudah ${adv.activeQuest.progress}/${qDef.goal} Peti Red Ribbon hancur! Cari lagi di lembah!"`);
          return true;
        }
        adv.activeQuest = { id: 'bulma_signal', progress: 0, goal: qDef.goal, timer: 0, timeLimit: 0 };
        if (audio && audio.playQuestAccept) audio.playQuestAccept();
        hud.showToast(`📡 <b>Sinyal Bulma:</b> "${qDef.desc}"<br><small>Hadiah: ${qDef.rewardLabel}</small>`);
        hud.updateAdventureHud(adv, save.data);
        return true;
      }

      // Post-quest Bulma scan: reports active Red Ribbon drop or triggers one early!
      if (adv.rrEvent.active) {
        const p = global.Game.Models.PlayerModel.pos;
        const dist = Math.round(Math.hypot(p.x - adv.rrEvent.x, p.z - adv.rrEvent.z));
        hud.showToast(`📡 <b>Radar Bulma:</b> Peti Red Ribbon aktif di ${adv.rrEvent.region} (${dist} m)!`);
      } else {
        adv.rrEvent.cooldown = Math.min(adv.rrEvent.cooldown, 2.0);
        hud.showToast('📡 <b>Radar Bulma:</b> Mendeteksi sinyal pasokan Red Ribbon yang akan segera jatuh...');
      }
      if (audio && audio.playRadarPulseScan) audio.playRadarPulseScan();
      return true;
    },

    catchFish(fishIdx) {
      if (this._fishCooldowns[fishIdx] > 0) return false;
      const save = global.Game.Models.SaveModel;
      const adv = global.Game.Models.AdventureModel;
      const player = global.Game.Models.PlayerModel;
      const vfx = global.Game.Views.VfxView;
      const audio = global.Game.Views.AudioView;
      const hud = global.Game.Views.HudView;

      this._fishCooldowns[fishIdx] = 10.0;
      const count = save.addFish(1);
      save.addBp(12);
      if (audio && audio.playBallCollect) audio.playBallCollect(2);
      if (vfx && vfx.spawnDamagePopup) vfx.spawnDamagePopup(player.pos, '+1 IKAN PAOZU!', '#72efdd', 4.0);
      if (hud) {
        hud.showToast(`🐟 Ikan Raksasa Paozu tertangkap! (Stok: ${count}) · Panggang di Api Unggun Rumah Goku!`);
        hud.updateAdventureHud(adv, save.data);
      }
      return true;
    },

    tryCatchFishByAttack(originPos, reach = 7.5) {
      const worldView = global.Game.Views.WorldView;
      if (!worldView || !Array.isArray(worldView.jumpingFish)) return false;
      for (let i = 0; i < worldView.jumpingFish.length; i++) {
        const f = worldView.jumpingFish[i];
        if (!f.visible || this._fishCooldowns[i] > 0) continue;
        if (Math.hypot(originPos.x - f.position.x, originPos.z - f.position.z) < reach + 2.5) {
          return this.catchFish(i);
        }
      }
      return false;
    },

    greetDinosaur() {
      if (this._dinoGreetCooldown > 0) return false;
      const worldView = global.Game.Views.WorldView;
      const save = global.Game.Models.SaveModel;
      const adv = global.Game.Models.AdventureModel;
      const hud = global.Game.Views.HudView;
      const audio = global.Game.Views.AudioView;
      const worldCtrl = global.Game.Controllers.WorldController;

      this._dinoGreetCooldown = 6.0;
      if (worldView && worldView.dinosaur && worldView.dinosaur.userData) {
        worldView.dinosaur.userData.nodTimer = 3.2;
      }
      if (audio && audio.playOssu) audio.playOssu();

      const firstTime = save.befriendDino();
      if (firstTime) this.awardBp(30);
      const nearest = worldCtrl && worldCtrl.getNearestDragonBall ? worldCtrl.getNearestDragonBall() : null;
      const hint = nearest
        ? `Ia mengangguk ke arah ${nearest.ball.region} (Bola ${nearest.ball.id}★, ${Math.round(nearest.dist)} m)!`
        : 'Ia senang sekali melihat Goku sudah mengumpulkan semua Bola Naga!';
      if (hud) {
        hud.showToast(`🦕 <b>Dinosaurus Paozu:</b> "Roooaaar~!" ${firstTime ? '(+30 BP!) ' : ''}${hint}`);
      }
      return true;
    },

    openCampfireMenu() {
      const adv = global.Game.Models.AdventureModel;
      const save = global.Game.Models.SaveModel;
      const state = global.Game.Models.GameStateModel;
      const hud = global.Game.Views.HudView;
      if (adv.journalOpen) this.closeJournal();
      adv.campfireOpen = true;
      state.resetKeys();
      if (hud && hud.showCampfireModal) hud.showCampfireModal(adv, save.data);
    },

    closeCampfireMenu() {
      const adv = global.Game.Models.AdventureModel;
      const hud = global.Game.Views.HudView;
      adv.campfireOpen = false;
      if (hud && hud.hideCampfireModal) hud.hideCampfireModal();
    },

    cookFishAtCampfire() {
      const adv = global.Game.Models.AdventureModel;
      const save = global.Game.Models.SaveModel;
      const player = global.Game.Models.PlayerModel;
      const state = global.Game.Models.GameStateModel;
      const hud = global.Game.Views.HudView;
      const audio = global.Game.Views.AudioView;
      const vfx = global.Game.Views.VfxView;

      if ((save.data.fishCount || 0) <= 0) {
        if (hud) hud.showToast('🐟 Belum ada Ikan Paozu! Tangkap ikan yang melompat di Sungai Paozu terlebih dulu.');
        return false;
      }
      save.addFish(-1);
      adv.foodBuffTimer = 90;
      player.hp = player.maxHp;
      state.ki = 100;
      player.celebrateTimer = 1.8;
      this.closeCampfireMenu();
      this.awardBp(20);
      if (audio && audio.playCookSizzle) audio.playCookSizzle();
      if (vfx && vfx.spawnDamagePopup) vfx.spawnDamagePopup(player.pos, 'KENYANG! BUFF 90d', '#ffd166', 4.3);
      if (hud) {
        hud.showToast('🍖 Ikan Bakar Paozu mantap! HP & Ki 100% + Buff Kecepatan/Damage/Ki selama 90 detik!');
        hud.updateAdventureHud(adv, save.data);
      }
      return true;
    },

    restAtCampfire() {
      const adv = global.Game.Models.AdventureModel;
      const save = global.Game.Models.SaveModel;
      const player = global.Game.Models.PlayerModel;
      const state = global.Game.Models.GameStateModel;
      const hud = global.Game.Views.HudView;
      const audio = global.Game.Views.AudioView;

      const phase = adv.getTimePhase();
      if (phase === 'Pagi' || phase === 'Siang') adv.timeOfDay = 17.6; // Senja
      else if (phase === 'Senja') adv.timeOfDay = 22.0;               // Malam Berbintang
      else adv.timeOfDay = 7.5;                                       // Pagi Cerah

      player.hp = player.maxHp;
      state.ki = 100;
      this.closeCampfireMenu();
      if (audio && audio.playDiscoveryFanfare) audio.playDiscoveryFanfare();
      if (hud) {
        hud.showToast(`⛺ Beristirahat di Api Unggun... Kini memasuki waktu <b>${adv.getTimePhase()}</b>! HP & Ki pulih 100%.`);
        hud.updateAdventureHud(adv, save.data);
      }
      return true;
    },

    useSenzu() {
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const adv = global.Game.Models.AdventureModel;
      const save = global.Game.Models.SaveModel;
      const hud = global.Game.Views.HudView;
      const audio = global.Game.Views.AudioView;
      const vfx = global.Game.Views.VfxView;

      if (!state.started || state.shenron.active) return false;
      if ((save.data.senzuCount || 0) <= 0) {
        if (hud) hud.showToast('🫘 Stok Kacang Senzu habis! Selesaikan Misi Master Karin atau Event Red Ribbon.');
        return false;
      }
      save.addSenzu(-1);
      player.hp = player.maxHp;
      state.ki = 100;
      player.invulnTimer = Math.max(player.invulnTimer, 1.0);
      if (audio && audio.playSenzuCrunch) audio.playSenzuCrunch();
      if (vfx && vfx.spawnShockwaveRing) {
        vfx.spawnShockwaveRing(new THREE.Vector3(player.pos.x, player.pos.y + 1.6, player.pos.z), 0x48ff9b, 10, 0.55);
        vfx.spawnDamagePopup(player.pos, 'SENZU 100%!', '#80ffdb', 4.4);
      }
      if (hud) {
        hud.showToast(`🫘 Kacang Senzu dimakan! HP & Ki pulih 100% (Sisa: ${save.data.senzuCount})`);
        hud.updateAdventureHud(adv, save.data);
      }
      return true;
    },

    openJournal() {
      const adv = global.Game.Models.AdventureModel;
      const save = global.Game.Models.SaveModel;
      const state = global.Game.Models.GameStateModel;
      const hud = global.Game.Views.HudView;
      const worldView = global.Game.Views.WorldView;
      if (!state.started || state.shenron.active) return;
      if (adv.campfireOpen) this.closeCampfireMenu();
      adv.journalOpen = true;
      state.resetKeys();
      if (hud && hud.showJournalModal) hud.showJournalModal(adv, save.data, worldView);
    },

    closeJournal() {
      const adv = global.Game.Models.AdventureModel;
      const hud = global.Game.Views.HudView;
      adv.journalOpen = false;
      if (hud && hud.hideJournalModal) hud.hideJournalModal();
    },

    toggleJournal() {
      const adv = global.Game.Models.AdventureModel;
      if (adv.journalOpen) this.closeJournal();
      else this.openJournal();
    },

    applyStoryChoice(ballId, choiceKey) {
      const save = global.Game.Models.SaveModel;
      const adv = global.Game.Models.AdventureModel;
      const player = global.Game.Models.PlayerModel;
      const state = global.Game.Models.GameStateModel;
      const hud = global.Game.Views.HudView;
      const audio = global.Game.Views.AudioView;
      const storyModel = global.Game.Models.StoryModel;

      const data = storyModel.getStory(ballId);
      if (!data || !data.choices || !data.choices[choiceKey]) return false;
      if (!save.recordStoryChoice(ballId, choiceKey)) return false; // idempotent

      const ch = data.choices[choiceKey];
      if (ch.bp) save.addBp(ch.bp);
      if (ch.fish) save.addFish(ch.fish);
      if (ch.senzu) save.addSenzu(ch.senzu);
      if (ch.fullHeal) { player.hp = player.maxHp; state.ki = 100; }
      if (ch.nimbusBoost) player.nimbusBoostTimer = Math.max(player.nimbusBoostTimer, ch.nimbusBoost);
      if (ch.buffKind && ch.buffDur) {
        adv.storyBuffKind = ch.buffKind;
        adv.storyBuffTimer = ch.buffDur;
      }
      if (ch.startQuest && !adv.hasCompletedQuest(ch.startQuest) && !adv.activeQuest) {
        const qDef = adv.QUESTS[ch.startQuest];
        if (qDef) {
          adv.activeQuest = { id: qDef.id, progress: 0, goal: qDef.goal, timer: qDef.timeLimit, timeLimit: qDef.timeLimit };
        }
      }

      if (audio && audio.playQuestComplete) audio.playQuestComplete();
      if (hud) {
        hud.updateAdventureHud(adv, save.data);
        hud.showToast(`✨ Pilihan Side Story ${ballId}★: ${ch.rewardText}`);
      }
      return true;
    },

    _advanceQuest(questId, delta = 1) {
      const adv = global.Game.Models.AdventureModel;
      if (!adv.activeQuest || adv.activeQuest.id !== questId) return;
      adv.activeQuest.progress = Math.min(adv.activeQuest.goal, adv.activeQuest.progress + delta);
      const save = global.Game.Models.SaveModel;
      const hud = global.Game.Views.HudView;
      const audio = global.Game.Views.AudioView;

      if (adv.activeQuest.progress >= adv.activeQuest.goal) {
        const qDef = adv.QUESTS[questId];
        adv.activeQuest = null;
        save.completeQuest(questId);
        if (questId === 'karin_trial') save.addSenzu(2);
        if (questId === 'bulma_signal') save.addSenzu(1);
        this.awardBp(qDef.rewardBp);
        if (audio && audio.playQuestComplete) audio.playQuestComplete();
        if (hud) {
          hud.showToast(`🏆 MISI SELESAI: <b>${qDef.title}</b>!<br><small>${qDef.rewardLabel} · +${qDef.rewardBp} BP!</small>`);
        }
      }
      if (hud && hud.updateAdventureHud) hud.updateAdventureHud(adv, save.data);
    },

    onDragonBallCollected(ballId) {
      this.awardBp(35);
      void ballId;
    },

    onDestructibleShattered(d) {
      this._advanceQuest('roshi_trial', 1);
      if (d && d.type === 'crate') {
        this._advanceQuest('bulma_signal', 1);
      }
    },

    onGuardianDefeated() {
      this.awardBp(20);
      this._advanceQuest('roshi_trial', 2);
    },

    onPerfectParry() {
      this._advanceQuest('karin_trial', 2);
    },

    onPraroroDefeated() {
      const adv = global.Game.Models.AdventureModel;
      const save = global.Game.Models.SaveModel;
      const hud = global.Game.Views.HudView;
      const enemyCtrl = global.Game.Controllers.EnemyController;
      const curLv = adv.getPraroroLevel();
      this.awardBp(75 + curLv * 25);
      if (save.levelUpPraroro()) {
        const nextLv = adv.getPraroroLevel();
        if (enemyCtrl && enemyCtrl.applyLevel) enemyCtrl.applyLevel(nextLv);
        if (hud) hud.showToast(`🔥 PRARORO BEREVOLUSI KE LV.${nextLv}! Pertarungan berikutnya akan makin sengit!`);
      }
    },

    checkRrDropHit(originPos, reach = 6.5, beamDir = null, maxBeamDist = 0) {
      const adv = global.Game.Models.AdventureModel;
      const rr = adv.rrEvent;
      if (!rr.active || this._rrHitCooldown > 0) return false;

      let hit = false;
      if (beamDir && maxBeamDist > 0) {
        const dx = rr.x - originPos.x;
        const dy = (rr.y + 1.9) - originPos.y;
        const dz = rr.z - originPos.z;
        const proj = dx * beamDir.x + dy * beamDir.y + dz * beamDir.z;
        if (proj >= -2 && proj <= maxBeamDist + 4) {
          const perp = Math.hypot(
            rr.x - (originPos.x + beamDir.x * proj),
            (rr.y + 1.9) - (originPos.y + beamDir.y * proj),
            rr.z - (originPos.z + beamDir.z * proj)
          );
          if (perp <= reach + 2.6) hit = true;
        }
      } else {
        const d = Math.hypot(originPos.x - rr.x, originPos.z - rr.z);
        if (d <= reach + 2.8 && Math.abs(originPos.y - rr.y) < 7) hit = true;
      }

      if (!hit) return false;
      this._rrHitCooldown = 0.5;
      rr.active = false;
      rr.cooldown = 95;

      const worldView = global.Game.Views.WorldView;
      const vfx = global.Game.Views.VfxView;
      const audio = global.Game.Views.AudioView;
      const save = global.Game.Models.SaveModel;
      const hud = global.Game.Views.HudView;

      if (worldView && worldView.hideRrDrop) worldView.hideRrDrop();
      if (vfx && vfx.spawnExplosionBlast) {
        vfx.spawnExplosionBlast(new THREE.Vector3(rr.x, rr.y + 2, rr.z), 1.2, false, false, beamDir, worldView);
      }
      if (audio && audio.playQuestComplete) audio.playQuestComplete();
      save.addSenzu(1);
      this.awardBp(85);
      this._advanceQuest('bulma_signal', 1);
      this._advanceQuest('roshi_trial', 1);
      if (hud) {
        hud.showToast('💥 PETI PASOKAN RED RIBBON HANCUR! Hadiah: +1 Kacang Senzu & +85 BP!');
        hud.updateAdventureHud(adv, save.data);
      }
      return true;
    },

    onSkyRingPassed(ringIdx) {
      const adv = global.Game.Models.AdventureModel;
      const save = global.Game.Models.SaveModel;
      const player = global.Game.Models.PlayerModel;
      const worldView = global.Game.Views.WorldView;
      const hud = global.Game.Views.HudView;
      const audio = global.Game.Views.AudioView;

      this._advanceQuest('karin_trial', 1);
      if (!player.isNimbus) return;

      // Advance active trial if this is the next ring in sequence
      if (adv.activeTrial) {
        const route = adv.TRIAL_ROUTES[adv.activeTrial.routeId];
        if (route && route.rings[adv.activeTrial.nextIdx] === ringIdx) {
          adv.activeTrial.nextIdx++;
          if (adv.activeTrial.nextIdx >= route.rings.length) {
            const sec = adv.activeTrial.elapsed;
            const medal = sec <= route.gold ? 'gold' : (sec <= route.silver ? 'silver' : 'bronze');
            const medalIcon = medal === 'gold' ? '🥇 EMAS' : (medal === 'silver' ? '🥈 PERAK' : '🥉 PERUNGGU');
            const improved = save.recordTrialMedal(route.id, medal, sec);
            const bpGain = improved ? route.rewardBp[medal] : 25;
            adv.activeTrial = null;
            if (worldView && worldView.setTrialTargetRing) worldView.setTrialTargetRing(-1);
            this.awardBp(bpGain);
            if (audio && audio.playQuestComplete) audio.playQuestComplete();
            if (hud) {
              hud.showToast(`🏁 TIME-TRIAL ${route.name.toUpperCase()} SELESAI (${sec.toFixed(1)}d)! Medali ${medalIcon} · +${bpGain} BP!`);
              hud.updateAdventureHud(adv, save.data);
            }
          } else {
            if (worldView && worldView.setTrialTargetRing) {
              worldView.setTrialTargetRing(route.rings[adv.activeTrial.nextIdx]);
            }
          }
          return;
        }
      }

      // Start a Time-Trial when flying through the entry ring of any route
      const routeKeys = Object.keys(adv.TRIAL_ROUTES);
      for (let i = 0; i < routeKeys.length; i++) {
        const route = adv.TRIAL_ROUTES[routeKeys[i]];
        if (route.rings[0] === ringIdx) {
          adv.activeTrial = { routeId: route.id, nextIdx: 1, elapsed: 0 };
          if (worldView && worldView.setTrialTargetRing) worldView.setTrialTargetRing(route.rings[1]);
          if (hud) {
            hud.showToast(`⏱️ TIME-TRIAL DIMULAI: ${route.name}! Terbang lewat ${route.rings.length} cincin secepat mungkin!`);
            hud.updateAdventureHud(adv, save.data);
          }
          break;
        }
      }
    }
  };

  if (global.Game && global.Game.Controllers) {
    global.Game.Controllers.AdventureController = AdventureController;
  }
})(window);
