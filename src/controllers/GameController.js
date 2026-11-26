/* =====================================================================
   MAIN GAME ORCHESTRATOR CONTROLLER (src/controllers/GameController.js)
   - Bootstraps all Models, Views, and Controllers in deterministic order
   - Drives the main 60fps requestAnimationFrame open-world loop
   ===================================================================== */
(function (global) {
  'use strict';

  const MOBILE_LAYOUT_KEY = 'kid_goku_mobile_layout_v1';
  const MOBILE_LAYOUTS = ['one-right', 'one-left', 'two-hand'];

  const GameController = {
    _lastTime: 0,
    _regionUpdateTimer: 0,
    _hasCustomMobileLayout: false,

    init() {
      const cfg = global.Game.Config;
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const sceneView = global.Game.Views.SceneView;
      const worldView = global.Game.Views.WorldView;
      const playerView = global.Game.Views.PlayerView;
      const vfxView = global.Game.Views.VfxView;
      const hudView = global.Game.Views.HudView;
      const radarView = global.Game.Views.RadarView;
      const enemyCtrl = global.Game.Controllers.EnemyController;
      const guardianCtrl = global.Game.Controllers.GuardianController;
      const npcCtrl = global.Game.Controllers.NpcController;
      const advCtrl = global.Game.Controllers.AdventureController;
      const inputCtrl = global.Game.Controllers.InputController;

      // 1. Initialize 3D Scene, Renderer, Camera & Lights
      sceneView.init(14);

      // 2. Build Open World, Rival Boss, Red Ribbon Guardians & Iconic NPCs
      worldView.build(sceneView.scene);
      enemyCtrl.build(sceneView.scene, worldView);
      guardianCtrl.build(sceneView.scene, worldView);
      npcCtrl.build(sceneView.scene, worldView);

      // 3. Initialize Player Model & 3D Player / Nimbus / Kamehameha View
      const actualStartY = worldView.getGroundHeight(cfg.defaultSpawn.x, cfg.defaultSpawn.z);
      player.init(cfg.defaultSpawn.x, actualStartY, cfg.defaultSpawn.z);
      sceneView.cameraLook.set(cfg.defaultSpawn.x, actualStartY + 2.6, cfg.defaultSpawn.z);
      playerView.init(sceneView.scene, player);

      // 4. Initialize Zero-GC Pooled 3D VFX, Dragon Radar, Adventure Progression & Inputs
      vfxView.init(sceneView.scene, playerView.nimbusWispTex);
      radarView.init();
      if (advCtrl) advCtrl.init();
      this.initMobileLayout();
      inputCtrl.init();

      // 5. Load Kid Goku 69-Bone Rig & Launch Open-World Loop
      playerView.loadRiggedGoku(() => {
        hudView.revealTitleScreen();
      });

      this._lastTime = performance.now();
      state.animTime = 0;
      requestAnimationFrame(() => this.animate());
    },

    startAdventure() {
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const audio = global.Game.Views.AudioView;
      const hud = global.Game.Views.HudView;

      audio.init();
      audio.playOssu();
      audio.setBgmMode('explore');
      state.started = true;
      player.rotY = Math.PI;
      state.camera.yaw = 0;
      state.camera.pitch = 0.24;
      state.camera.targetDist = 14.5;
      hud.showGameHud();
      hud.showToast('🐉 Petualangan Dimulai! Ikuti Radar Naga & Kumpulkan 7 Bola Naga!');
    },

    toggleGraphicsMode() {
      const state = global.Game.Models.GameStateModel;
      state.isLiteGraphics = !state.isLiteGraphics;
      global.Game.Views.SceneView.applyGraphicsQuality(state.isLiteGraphics);
      global.Game.Views.HudView.showToast(
        state.isLiteGraphics
          ? '📱 Mode Grafik LITE Aktif (Hemat Baterai & Lancar di HP)'
          : '🖥️ Mode Grafik HD Aktif (Bayangan Penuh)'
      );
    },

    toggleMute() {
      const isMuted = global.Game.Views.AudioView.toggleMute();
      global.Game.Views.HudView.updateMuteButton(isMuted);
    },

    toggleControlsLegend() {
      global.Game.Views.HudView.toggleControlsLegend();
    },

    initMobileLayout() {
      const state = global.Game.Models.GameStateModel;
      let saved = null;
      try { saved = localStorage.getItem(MOBILE_LAYOUT_KEY); } catch (_) {}
      if (MOBILE_LAYOUTS.includes(saved)) {
        this._hasCustomMobileLayout = true;
        state.mobileLayout = saved;
        global.Game.Views.HudView.applyMobileLayout(saved);
      } else {
        this.syncAutoMobileLayout();
      }
    },

    syncAutoMobileLayout() {
      if (this._hasCustomMobileLayout) return;
      const state = global.Game.Models.GameStateModel;
      const isPortrait = window.innerHeight >= window.innerWidth;
      state.mobileLayout = isPortrait ? 'one-right' : 'two-hand';
      global.Game.Views.HudView.applyMobileLayout(state.mobileLayout);
    },

    cycleMobileLayout() {
      const state = global.Game.Models.GameStateModel;
      const nextIdx = (MOBILE_LAYOUTS.indexOf(state.mobileLayout) + 1) % MOBILE_LAYOUTS.length;
      const next = MOBILE_LAYOUTS[nextIdx];
      this._hasCustomMobileLayout = true;
      state.mobileLayout = next;
      try { localStorage.setItem(MOBILE_LAYOUT_KEY, next); } catch (_) {}
      global.Game.Views.HudView.applyMobileLayout(next);
      const msgs = {
        'one-right': '✋ Mode 1 Tangan (Kanan) — Geser joystick ke tepi untuk Sprint!',
        'one-left': '🤚 Mode 1 Tangan (Kiri) — Geser joystick ke tepi untuk Sprint!',
        'two-hand': '👐 Mode 2 Tangan — Joystick kiri, Aksi kanan!'
      };
      global.Game.Views.HudView.showToast(msgs[next]);
    },

    animate() {
      requestAnimationFrame(() => this.animate());

      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const saveModel = global.Game.Models.SaveModel;
      const sceneView = global.Game.Views.SceneView;
      const worldView = global.Game.Views.WorldView;
      const playerView = global.Game.Views.PlayerView;
      const vfxView = global.Game.Views.VfxView;
      const hudView = global.Game.Views.HudView;
      const radarView = global.Game.Views.RadarView;
      const audioView = global.Game.Views.AudioView;
      const playerCtrl = global.Game.Controllers.PlayerController;
      const combatCtrl = global.Game.Controllers.CombatController;
      const worldCtrl = global.Game.Controllers.WorldController;
      const enemyCtrl = global.Game.Controllers.EnemyController;
      const guardianCtrl = global.Game.Controllers.GuardianController;
      const npcCtrl = global.Game.Controllers.NpcController;
      const advCtrl = global.Game.Controllers.AdventureController;
      const advModel = global.Game.Models.AdventureModel;

      const now = performance.now();
      const rawDt = Math.min((now - this._lastTime) / 1000, 0.08);
      this._lastTime = now;

      // Snappy anime hitstop freeze on heavy martial-arts impacts
      let dt = rawDt;
      if (player.hitstopTimer > 0) {
        player.hitstopTimer = Math.max(0, player.hitstopTimer - rawDt);
        dt = rawDt * 0.14;
      }
      state.animTime += dt;
      const animTime = state.animTime;

      // 1. Update World, Clouds, Shenron & Debris
      worldView.updateWorld(dt, animTime, state.shenron);

      // 2. Update Combat Timers, Melee & Rival / Guardian / NPC Systems
      const cutsceneActive = state.isCutsceneActive();
      combatCtrl.updateCombatTimersAndMelee(dt, rawDt);
      const enemyHooks = combatCtrl.getEnemyCombatHooks();

      enemyCtrl.update(dt, animTime, {
        player,
        worldBuilder: worldView,
        gameStarted: state.started,
        shenronActive: cutsceneActive,
        onToast: enemyHooks.onToast,
        onHitPlayer: enemyHooks.onHitPlayer,
        onBallRecovered: enemyHooks.onBallRecovered,
        onDefeated: () => {
          saveModel.recordEnemyDefeat();
          enemyHooks.onDefeated();
          if (advCtrl && advCtrl.onPraroroDefeated) advCtrl.onPraroroDefeated();
        }
      });

      guardianCtrl.update(dt, animTime, {
        player,
        worldBuilder: worldView,
        camera: sceneView.camera,
        gameStarted: state.started,
        shenronActive: cutsceneActive,
        onImpact: (pos, heavy) => enemyHooks.onImpactFx(pos, heavy, false),
        onDefeat: (u) => {
          saveModel.recordEnemyDefeat();
          if (advCtrl && advCtrl.onGuardianDefeated) advCtrl.onGuardianDefeated(u);
          vfxView.spawnExplosionBlast(u.pos, 1.05, false, false, null, worldView);
          state.ki = Math.min(100, state.ki + 25);
          hudView.showToast(`🏆 ${u.name} Dihancurkan! (+25 Ki)`);
        },
        onParrySuccess: (fxPos) => {
          player.hitstopTimer = 0.055;
          state.ki = Math.min(100, state.ki + 25);
          if (advCtrl && advCtrl.onPerfectParry) advCtrl.onPerfectParry();
          audioView.playCombatHit(true, true);
          vfxView.spawnShockwaveRing(new THREE.Vector3(player.pos.x, player.pos.y + 2.0, player.pos.z), 0x00f5ff, 11.0, 0.42, 0);
          vfxView.spawnDamagePopup(fxPos, 'PERFECT PARRY!!', '#00f5ff', 4.6);
          hudView.showToast('⚡ PERFECT PARRY! Serangan dipantulkan (+25 Ki)!');
        },
        onHitPlayer: (pushDir, dmg) => {
          if (player.invulnTimer > 0 || player.isNimbus || state.kamePhase !== 'NONE' || cutsceneActive) return;
          if (player.isBlocking) {
            player.invulnTimer = 0.35;
            audioView.playCombatHit(false, true);
            vfxView.spawnDamagePopup(player.pos, 'BLOCK!', '#80f0ff', 3.4);
            return;
          }
          player.invulnTimer = 0.75;
          player.hp = Math.max(10, player.hp - dmg);
          player.vel.x += pushDir.x * 11;
          player.vel.z += pushDir.z * 11;
          audioView.playCombatHit(false, false);
          vfxView.spawnDamagePopup(player.pos, `-${dmg}`, '#ff4d6d', 3.4);
          state.cameraShake = Math.max(state.cameraShake, 0.20);
        }
      });

      const nearNpc = npcCtrl.update(dt, animTime, player.pos);
      if (advCtrl && advCtrl.update) {
        advCtrl.update(dt, animTime);
      } else {
        hudView.updateNpcPrompt(nearNpc, state.started, cutsceneActive);
      }

      // 3. Target Lock-On, Shenron Timer & Environment Lighting
      combatCtrl.updateLockOn(dt, animTime);
      worldCtrl.updateShenron(dt);
      sceneView.updateEnvironmentLighting(player.pos, worldView);

      // 4. Ki Regeneration
      const baseKiRate = (state.wishSuperAura || state.wishUltraKame) ? 55 : 22;
      const kiRate = baseKiRate * (advModel ? advModel.getKiRegenMultiplier() : 1.0);
      if (state.kamePhase === 'NONE') {
        state.ki = Math.min(100, state.ki + dt * kiRate);
      }
      hudView.updateKiBar(state.ki);

      // 5. Player Physics, Animation Pose & 3D Character Visuals
      const inputMove = playerCtrl.computeMovementInput();
      const { animState, moveSpeedRatio, groundNorm } = playerCtrl.updatePhysics(dt, animTime, inputMove);
      playerView.updateFrameVisuals(dt, animTime, animState, moveSpeedRatio, groundNorm, player, state, worldView);

      // 6. Anime Speedlines, Kamehameha Beam & Zero-GC VFX Pool
      const sprintHeld = state.isSprintHeld();
      const wantSpeedlines = state.started && !cutsceneActive && (
        state.kamePhase === 'BLAST' ||
        player.dashTimer > 0 ||
        (player.isNimbus && sprintHeld && player.horizontalSpeed > 45) ||
        (!player.isNimbus && sprintHeld && player.horizontalSpeed > 28)
      );
      hudView.updateSpeedlines(wantSpeedlines, state.kamePhase === 'BLAST');

      combatCtrl.updateKamehameha(dt, animTime);
      combatCtrl.updateAmbientLightningVfx();
      vfxView.update(dt);

      // 7. HUD Vitals, Boss Bar, Region Label & Dev Telemetry
      hudView.updatePerfOverlay(rawDt, sceneView.renderer, vfxView.activeCount);
      if (state.started) {
        hudView.updateVitals(player, state.keys, worldView, sprintHeld);
        hudView.updateBossHud(enemyCtrl.getHudState(player.pos), cutsceneActive);

        this._regionUpdateTimer += dt;
        if (this._regionUpdateTimer > 0.35) {
          this._regionUpdateTimer = 0;
          hudView.updateNearestRegionLabel(player.pos, worldView.landmarks);
        }
      }

      // 8. Adaptive Audio, Pickups & Dragon Radar
      audioView.update(player.horizontalSpeed, player.isNimbus, player.isNimbus && sprintHeld, player.altitude);
      if (state.started && !cutsceneActive) {
        worldCtrl.checkWorldPickups(dt);
      }
      radarView.draw(dt, {
        player,
        gameState: state,
        worldView,
        enemyController: enemyCtrl,
        nearestBall: worldCtrl.getNearestDragonBall(),
        onPing: (isClose) => audioView.playRadarBeep(isClose)
      });

      // 9. Cinematic Camera & WebGL Frame Render
      sceneView.updateCamera(dt, animTime, player, state, worldView, inputMove);
      sceneView.render();
    }
  };

  global.Game.Controllers.GameController = GameController;

  // Auto-boot once DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => GameController.init());
  } else {
    GameController.init();
  }
})(window);
