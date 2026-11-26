/* =====================================================================
   COMBAT & KAMEHAMEHA CONTROLLER (src/controllers/CombatController.js)
   - 4-Hit martial arts melee combo + Nyoi-bo finisher + hitstop
   - Target Lock-On ([Tab]) & Perfect Parry / Guard mechanics
   - Free-aim 3D Kamehameha charge, blast, raymarch terrain/tree/boulder
     destruction, and Rival / Guardian beam & melee hit resolution
   ===================================================================== */
(function (global) {
  'use strict';

  const CombatController = {
    _enemyHooks: null,

    toggleLockOn() {
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const sceneView = global.Game.Views.SceneView;
      const hud = global.Game.Views.HudView;
      const enemyCtrl = global.Game.Controllers.EnemyController;
      const guardianCtrl = global.Game.Controllers.GuardianController;

      if (state.lockedTarget) {
        state.lockedTarget = null;
        sceneView.lockOnReticle.visible = false;
        hud.showToast('🔓 Target Lock-On Dilepas');
        return;
      }

      let best = null;
      let bestDist = 65;
      if (enemyCtrl.group && enemyCtrl.group.visible && enemyCtrl.state !== 'COOLDOWN') {
        const d = player.pos.distanceTo(enemyCtrl.pos);
        if (d < bestDist) {
          bestDist = d;
          best = { kind: 'rival', pos: enemyCtrl.pos, name: 'Praroro' };
        }
      }
      const gTarget = guardianCtrl.getNearestTarget(player.pos, bestDist);
      if (gTarget) {
        best = { kind: 'guardian', ref: gTarget, pos: gTarget.pos, name: gTarget.name };
      }

      if (best) {
        state.lockedTarget = best;
        sceneView.lockOnReticle.visible = true;
        hud.showToast(`🎯 Lock-On: ${best.name} ([Tab] Lepas)`);
      } else {
        hud.showToast('🎯 Tidak ada musuh dalam jangkauan Lock-On.');
      }
    },

    updateLockOn(dt, animTime) {
      const M = global.Game.Utils.Math;
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const sceneView = global.Game.Views.SceneView;
      const enemyCtrl = global.Game.Controllers.EnemyController;

      if (!state.lockedTarget) return;

      const stillValid = state.lockedTarget.kind === 'rival'
        ? (enemyCtrl.group && enemyCtrl.group.visible && enemyCtrl.state !== 'COOLDOWN')
        : (state.lockedTarget.ref && state.lockedTarget.ref.alive);

      if (!stillValid || player.pos.distanceTo(state.lockedTarget.pos) > 85) {
        state.lockedTarget = null;
        sceneView.lockOnReticle.visible = false;
        return;
      }

      sceneView.lockOnReticle.visible = true;
      sceneView.lockOnReticle.position.set(
        state.lockedTarget.pos.x,
        state.lockedTarget.pos.y + 2.2,
        state.lockedTarget.pos.z
      );
      sceneView.lockOnReticle.lookAt(sceneView.camera.position);
      sceneView.lockOnReticle.rotation.z = animTime * 3.2;

      if (!state.keys.mouseDragging && state.kamePhase === 'NONE') {
        const desiredLockYaw = Math.atan2(
          player.pos.x - state.lockedTarget.pos.x,
          player.pos.z - state.lockedTarget.pos.z
        );
        state.camera.yaw = M.lerpAngle(state.camera.yaw, desiredLockYaw, M.dampFactor(4.5, dt));
      }
    },

    registerComboHit(specialTag = '') {
      const player = global.Game.Models.PlayerModel;
      const saveModel = global.Game.Models.SaveModel;
      const hud = global.Game.Views.HudView;

      player.comboCount = (player.comboCount || 0) + 1;
      player.comboDisplayTimer = 2.4;
      saveModel.recordCombo(player.comboCount);
      hud.showComboBadge(player.comboCount, specialTag);
    },

    getEnemyCombatHooks() {
      if (this._enemyHooks) return this._enemyHooks;

      const self = this;
      this._enemyHooks = {
        onToast: (msg) => global.Game.Views.HudView.showToast(msg),

        onImpactFx: (pos, heavy, blocked) => {
          const state = global.Game.Models.GameStateModel;
          const audio = global.Game.Views.AudioView;
          const vfx = global.Game.Views.VfxView;

          audio.playCombatHit(heavy, blocked);
          const fxPos = new THREE.Vector3(pos.x, pos.y + 2.2, pos.z);
          vfx.spawnShockwaveRing(fxPos, blocked ? 0x90e0ef : (heavy ? 0xff9f1c : 0xffe066), heavy ? 9.5 : 5.5, 0.36, 0);
          for (let i = 0; i < (heavy ? 10 : 5); i++) {
            vfx.spawnParticle(
              fxPos,
              blocked ? 0x72efdd : 0xffbe0b,
              heavy ? 0.72 : 0.48, 0.35,
              5 + Math.random() * 7,
              (Math.random() - 0.5) * 14,
              (Math.random() - 0.5) * 14
            );
          }
          vfx.spawnDamagePopup(
            pos,
            blocked ? 'GUARD!' : (heavy ? 'CRIT!!' : 'HIT!'),
            blocked ? '#80f0ff' : (heavy ? '#ff6b35' : '#ffe066'),
            heavy ? 4.2 : 3.2
          );
          state.cameraShake = Math.max(state.cameraShake, heavy ? 0.28 : 0.14);
        },

        onHitPlayer: (pushDir) => {
          const state = global.Game.Models.GameStateModel;
          const player = global.Game.Models.PlayerModel;
          const worldView = global.Game.Views.WorldView;
          const audio = global.Game.Views.AudioView;
          const vfx = global.Game.Views.VfxView;
          const hud = global.Game.Views.HudView;
          const enemyCtrl = global.Game.Controllers.EnemyController;

          if (player.invulnTimer > 0 || player.isNimbus || state.kamePhase !== 'NONE' || state.isCutsceneActive()) return null;
          if (player.isBlocking) {
            player.invulnTimer = 0.45;
            player.hp = Math.max(10, player.hp - 4);
            player.vel.x += pushDir.x * 7;
            player.vel.z += pushDir.z * 7;
            audio.playCombatHit(false, true);
            vfx.spawnShockwaveRing(new THREE.Vector3(player.pos.x, player.pos.y + 2.1, player.pos.z), 0x00e5ff, 6.0, 0.32, 0);
            hud.showToast('🛡️ Serangan Praroro ditangkis! Bola Nagamu tetap aman!');
            return null;
          }

          player.invulnTimer = 0.95;
          player.hp = Math.max(0, player.hp - 16);
          player.vel.x += pushDir.x * 16;
          player.vel.z += pushDir.z * 16;
          player.vel.y = Math.max(player.vel.y, 6);
          player.isGrounded = false;
          audio.playCombatHit(true, false);
          state.cameraShake = Math.max(state.cameraShake, 0.32);
          vfx.spawnShockwaveRing(new THREE.Vector3(player.pos.x, player.pos.y + 2.0, player.pos.z), 0xff4d6d, 7.5, 0.4, 0);

          let stolenId = null;
          if (player.collectedBallIds.length > 0 && !enemyCtrl.stolenBallId) {
            stolenId = player.collectedBallIds.pop();
            player.collectedCount = player.collectedBallIds.length;
            const ball = worldView.dragonBalls.find(b => b.id === stolenId);
            if (ball) {
              ball.collected = false;
              ball.stolenByEnemy = true;
              ball.mesh.visible = false;
            }
            hud.syncDragonBallSlot(stolenId, false, true, worldView);
            global.Game.Controllers.WorldController.cancelPendingSummon();
            audio.playEnemySteal();
            hud.showToast(`😱 PRARORO MEREBUT BOLA ${stolenId}★! Kejar & lawan dengan [J] / [E] / [K]!`);
          } else {
            hud.showToast('💥 Terkena serangan Praroro! Lawan balik [J] atau Tangkis [B]!');
          }

          if (player.hp <= 0) {
            player.hp = 55;
            hud.showToast('🔥 Goku bangkit kembali dengan semangat penuh!');
          }
          return stolenId;
        },

        onBallRecovered: (ballId, dropPos) => {
          const state = global.Game.Models.GameStateModel;
          const player = global.Game.Models.PlayerModel;
          const worldView = global.Game.Views.WorldView;
          const audio = global.Game.Views.AudioView;
          const vfx = global.Game.Views.VfxView;
          const hud = global.Game.Views.HudView;
          const worldCtrl = global.Game.Controllers.WorldController;

          if (!player.collectedBallIds.includes(ballId)) {
            player.collectedBallIds.push(ballId);
          }
          player.collectedCount = player.collectedBallIds.length;
          const ball = worldView.dragonBalls.find(b => b.id === ballId);
          if (ball) {
            ball.collected = true;
            ball.stolenByEnemy = false;
            ball.mesh.visible = false;
          }
          hud.syncDragonBallSlot(ballId, true, false, worldView);
          audio.playBallCollect(player.collectedCount);
          vfx.spawnShockwaveRing(new THREE.Vector3(dropPos.x, dropPos.y + 2, dropPos.z), 0xffd166, 12, 0.75);
          for (let p = 0; p < 14; p++) {
            vfx.spawnParticle(
              new THREE.Vector3(dropPos.x, dropPos.y + 2, dropPos.z),
              0xffe066, 0.65, 0.75, 8 + Math.random() * 10,
              (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14
            );
          }
          hud.showToast(`🎉 BOLA NAGA ${ballId}★ BERHASIL DIREBUT KEMBALI! (${player.collectedCount}/7)`);
          if (player.collectedCount === 7 && !state.shenron.active) {
            worldCtrl.scheduleShenronSummon(1300, false);
          }
        },

        onDefeated: () => {
          global.Game.Views.AudioView.playEnemyDefeat();
          global.Game.Views.HudView.showToast('🏆 PRARORO KALAH & KABUR PUSING! Bola Nagamu aman!');
        }
      };

      void self;
      return this._enemyHooks;
    },

    triggerMeleeAttack() {
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const pv = global.Game.Views.PlayerView;
      const audio = global.Game.Views.AudioView;
      const vfx = global.Game.Views.VfxView;
      const enemyCtrl = global.Game.Controllers.EnemyController;

      if (!state.started || player.isNimbus || state.kamePhase !== 'NONE' || state.isCutsceneActive()) return;
      if (player.meleeTimer > 0.08) return;
      state.isGreetingPlaying = false;

      if (enemyCtrl.group && enemyCtrl.group.visible && enemyCtrl.state !== 'COOLDOWN') {
        const dx = enemyCtrl.pos.x - player.pos.x;
        const dz = enemyCtrl.pos.z - player.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 15 && d > 0.2) {
          player.rotY = Math.atan2(dx, dz);
          if (player.isGrounded && d > 3.0) {
            player.vel.x += (dx / d) * 13;
            player.vel.z += (dz / d) * 13;
          }
        }
      }

      player.meleeStep = (player.comboResetTimer > 0) ? ((player.meleeStep % 4) + 1) : 1;
      player.meleeDuration = player.meleeStep === 4 ? 0.42 : (player.meleeStep === 3 ? 0.35 : 0.25);
      player.meleeTimer = player.meleeDuration;
      player.meleeHitDone = false;
      player.comboResetTimer = 0.85;
      audio.playMeleeSwing(Math.min(3, player.meleeStep));

      vfx.spawnMeleeArc(player.pos, player.rotY, player.meleeStep);

      if (player.meleeStep === 4) {
        pv.backPole.visible = false;
        pv.powerPoleMesh.visible = true;
        pv.powerPoleMesh.position.set(0, 2.2, 1.85);
        pv.powerPoleMesh.rotation.set(Math.PI / 2, 0, 0);
        setTimeout(() => {
          if (!player.isVaulting) {
            pv.powerPoleMesh.visible = false;
            pv.powerPoleMesh.rotation.set(0, 0, 0);
            pv.backPole.visible = true;
          }
        }, 360);
      }
    },

    updateCombatTimersAndMelee(dt, rawDt) {
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const saveModel = global.Game.Models.SaveModel;
      const sceneView = global.Game.Views.SceneView;
      const worldView = global.Game.Views.WorldView;
      const audio = global.Game.Views.AudioView;
      const vfx = global.Game.Views.VfxView;
      const hud = global.Game.Views.HudView;
      const enemyCtrl = global.Game.Controllers.EnemyController;
      const guardianCtrl = global.Game.Controllers.GuardianController;
      const hooks = this.getEnemyCombatHooks();

      if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
      if (player.perfectParryTimer > 0) player.perfectParryTimer = Math.max(0, player.perfectParryTimer - dt);
      if (player.comboResetTimer > 0) player.comboResetTimer = Math.max(0, player.comboResetTimer - dt);
      if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
      if (player.dashTimer > 0) player.dashTimer = Math.max(0, player.dashTimer - dt);

      if (player.comboDisplayTimer > 0) {
        player.comboDisplayTimer = Math.max(0, player.comboDisplayTimer - rawDt);
        if (player.comboDisplayTimer <= 0) {
          player.comboCount = 0;
          hud.hideComboBadge();
        }
      }

      player.isBlocking = state.started && state.keys.b && !player.isNimbus &&
        state.kamePhase === 'NONE' && !state.shenron.active && player.meleeTimer <= 0;

      if (player.meleeTimer > 0) {
        player.meleeTimer = Math.max(0, player.meleeTimer - dt);
        if (!player.meleeHitDone && player.meleeTimer <= player.meleeDuration * 0.56) {
          player.meleeHitDone = true;
          const hitDir = new THREE.Vector3(Math.sin(player.rotY), 0, Math.cos(player.rotY)).normalize();
          const adv = global.Game.Models.AdventureModel;
          const advCtrl = global.Game.Controllers.AdventureController;
          const dmgMul = adv ? adv.getDamageMultiplier() : 1.0;
          const stepDmg = Math.round(([18, 22, 32, 46][player.meleeStep - 1] || 18) * dmgMul);
          const reach = player.meleeStep === 4 ? 7.8 : (player.meleeStep === 3 ? 6.4 : 5.4);
          const isHeavyStep = player.meleeStep >= 3;

          const landedRival = enemyCtrl.checkMeleeHit(player.pos, reach, hitDir, stepDmg, isHeavyStep, hooks);
          const landedGuardian = guardianCtrl.checkMeleeHit(player.pos, reach, hitDir, stepDmg, {
            onImpact: (pos, heavy) => hooks.onImpactFx(pos, heavy, false),
            onDefeat: (u) => {
              saveModel.recordEnemyDefeat();
              if (advCtrl && advCtrl.onGuardianDefeated) advCtrl.onGuardianDefeated(u);
              vfx.spawnExplosionBlast(u.pos, 1.0, false, false, hitDir, worldView);
              state.ki = Math.min(100, state.ki + 25);
              player.hp = Math.min(player.maxHp, player.hp + 15);
              hud.showToast(`🏆 ${u.name} Dikalahkan! (+25 Ki · +15 HP)`);
            }
          });
          const landedRrDrop = advCtrl && advCtrl.checkRrDropHit ? advCtrl.checkRrDropHit(player.pos, reach) : false;
          if (advCtrl && advCtrl.tryCatchFishByAttack) advCtrl.tryCatchFishByAttack(player.pos, reach);
          const landed = landedRival || landedGuardian || landedRrDrop;

          if (player.meleeStep === 4) {
            const slamPos = player.pos.clone().addScaledVector(hitDir, 2.8);
            slamPos.y += 1.2;
            vfx.spawnShockwaveRing(slamPos, 0xff5400, 10.5, 0.44, Math.PI / 2);
            vfx.spawnShockwaveRing(slamPos, 0xffd166, 7.5, 0.36, 0);
            state.cameraShake = Math.max(state.cameraShake, 0.26);
          }
          if (isHeavyStep) {
            worldView.destructibles.forEach(d => {
              if (!d.destroyed && player.pos.distanceTo(d.pos) < d.radius + (player.meleeStep === 4 ? 6.5 : 4.8)) {
                worldView.shatterDestructible(d, sceneView.scene, hitDir);
                if (advCtrl && advCtrl.onDestructibleShattered) advCtrl.onDestructibleShattered(d);
                audio.playBoulderDestroy();
              }
            });
          }
          if (landed) {
            state.ki = Math.min(100, state.ki + (isHeavyStep ? 12 : 7));
            if (isHeavyStep) player.hitstopTimer = 0.048;
            this.registerComboHit(
              player.meleeStep === 4 ? 'NYOI-BO SMASH!' : (player.meleeStep === 3 ? 'DRAGON KICK!' : '')
            );
          }
        }
      }

      if (state.started && !state.shenron.active && player.invulnTimer <= 0 && player.hp < player.maxHp) {
        player.hp = Math.min(player.maxHp, player.hp + dt * 3.5);
      }
    },

    syncKameGroupTransform() {
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const pv = global.Game.Views.PlayerView;

      if (state.kamePhase === 'NONE') return;
      const ks = state.kameState;
      const aimYaw = (ks && typeof ks.aimYaw === 'number') ? ks.aimYaw : player.rotY;
      const aimPitch = (ks && typeof ks.aimPitch === 'number') ? ks.aimPitch : 0;
      player.rotY = aimYaw;

      pv.kameGroup.position.copy(player.pos);
      pv.kameGroup.rotation.order = 'YXZ';
      pv.kameGroup.rotation.y = aimYaw;
      pv.kameGroup.rotation.x = state.kamePhase === 'BLAST' ? -aimPitch : 0;

      if (state.kamePhase === 'CHARGE') {
        const rightOffset = new THREE.Vector3(-0.65, 2.1, -0.1).applyAxisAngle(new THREE.Vector3(0, 1, 0), aimYaw);
        pv.kameGroup.position.add(rightOffset);
      } else {
        const cp = Math.cos(aimPitch), sp = Math.sin(aimPitch);
        const dir3D = new THREE.Vector3(Math.sin(aimYaw) * cp, sp, Math.cos(aimYaw) * cp).normalize();
        pv.kameGroup.position.y += 2.5 + sp * 0.45;
        pv.kameGroup.position.x += dir3D.x * 0.95;
        pv.kameGroup.position.z += dir3D.z * 0.95;
        if (ks) ks.beamDir = dir3D;
      }
    },

    finishKamehameha() {
      const state = global.Game.Models.GameStateModel;
      const pv = global.Game.Views.PlayerView;

      pv.kiSphere.visible = false;
      pv.kiBeamCore.visible = false;
      pv.kiBeamOuter.visible = false;
      pv.kiHelix1.visible = false;
      pv.kiHelix2.visible = false;
      pv.kiBeamCore.scale.set(1, 1, 1);
      pv.kiBeamOuter.scale.set(1, 1, 1);
      pv.kiHelix1.scale.set(1, 1, 1);
      pv.kiHelix2.scale.set(1, 1, 1);
      pv.kiBeamCore.material.opacity = 0.95;
      pv.kiBeamOuter.material.opacity = 0.62;
      pv.kiHelix1.material.opacity = 0.78;
      pv.kiHelix2.material.opacity = 0.78;
      pv.kiSphere.material.opacity = 0.94;
      pv.kiCoreGlow.material.opacity = 0.45;
      pv.beamPulseRings.forEach(r => {
        r.mesh.visible = false;
        r.mesh.material.opacity = 0.8;
      });
      pv.kameLight.intensity = 0;
      state.kamePhase = 'NONE';
      state.kameState = null;
    },

    triggerKameBlastImpact(ks) {
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const pv = global.Game.Views.PlayerView;
      const sceneView = global.Game.Views.SceneView;
      const worldView = global.Game.Views.WorldView;
      const vfx = global.Game.Views.VfxView;
      const hud = global.Game.Views.HudView;

      state.kamePhase = 'BLAST';
      this.syncKameGroupTransform();

      const scaleMul = ks.scaleMul;
      const isUltra = ks.isUltra;
      pv.kiBeamCore.visible = true;
      pv.kiBeamOuter.visible = true;
      pv.kiHelix1.visible = true;
      pv.kiHelix2.visible = true;
      pv.kiBeamCore.material.opacity = 0.95;
      pv.kiBeamOuter.material.opacity = 0.62;
      pv.kiHelix1.material.opacity = 0.80;
      pv.kiHelix2.material.opacity = 0.80;
      pv.kiBeamCore.scale.set(scaleMul, scaleMul, 0.08);
      pv.kiBeamOuter.scale.set(scaleMul, scaleMul, 0.08);
      pv.kiHelix1.scale.set(scaleMul, scaleMul, 0.08);
      pv.kiHelix2.scale.set(scaleMul, scaleMul, 0.08);
      pv.beamPulseRings.forEach(r => {
        r.mesh.visible = true;
        r.mesh.material.opacity = 0.85;
      });
      pv.kameLight.intensity = 3.8;
      state.cameraShake = isUltra ? 0.68 : 0.46;

      hud.triggerKameFlash();

      const aimYaw = typeof ks.aimYaw === 'number' ? ks.aimYaw : player.rotY;
      const aimPitch = typeof ks.aimPitch === 'number' ? ks.aimPitch : 0;
      const cp = Math.cos(aimPitch), sp = Math.sin(aimPitch);
      const beamDir = new THREE.Vector3(Math.sin(aimYaw) * cp, sp, Math.cos(aimYaw) * cp).normalize();
      ks.beamDir = beamDir;
      ks.trailSteps = [8, 20, 34, 50, 68, 88, 108, 128];
      ks.nextTrailIdx = 0;
      ks.aftershockSteps = [16, 36, 58, 82, 106];
      ks.nextAftershockIdx = 0;
      ks.beamTerrainBlocked = false;
      ks.destroyedObjects = 0;
      ks.destroyedTrees = 0;
      ks.toastSent = false;
      ks.wakeTimer = 0;
      ks.sweepScorchTimer = 0;

      const muzzlePos = pv.kameGroup.position.clone().addScaledVector(beamDir, 2.5);
      vfx.spawnShockwaveRing(muzzlePos, isUltra ? 0xffe066 : 0x80f0ff, 11.5 * scaleMul, 0.60, 0);
      vfx.spawnExplosionBlast(muzzlePos, 0.72 * scaleMul, isUltra, false, beamDir, worldView);

      const groundAtMuzzle = worldView.getRenderedTerrainHeight(muzzlePos.x, muzzlePos.z);
      if (muzzlePos.y - groundAtMuzzle < 8.5) {
        worldView.spawnScorchCrater(muzzlePos.x, muzzlePos.z, 3.6 * scaleMul, sceneView.scene, isUltra);
      }
    },

    sweepKamePathDestruction(ks, beamFrontDist, dt) {
      const BEAM_LEN = global.Game.Config.kameBeamLength;
      const state = global.Game.Models.GameStateModel;
      const saveModel = global.Game.Models.SaveModel;
      const pv = global.Game.Views.PlayerView;
      const sceneView = global.Game.Views.SceneView;
      const worldView = global.Game.Views.WorldView;
      const audio = global.Game.Views.AudioView;
      const vfx = global.Game.Views.VfxView;
      const hud = global.Game.Views.HudView;
      const enemyCtrl = global.Game.Controllers.EnemyController;
      const guardianCtrl = global.Game.Controllers.GuardianController;
      const hooks = this.getEnemyCombatHooks();

      const beamDir = ks.beamDir;
      if (!beamDir) return;
      const scaleMul = ks.scaleMul;
      const isUltra = ks.isUltra;

      // 1. Live 3D Raymarch along steered beam
      ks.impactDist = null;
      ks.sweepScorchTimer = (ks.sweepScorchTimer || 0) - dt;
      for (let d = 6; d <= beamFrontDist; d += 6) {
        const sx = pv.kameGroup.position.x + beamDir.x * d;
        const sy = pv.kameGroup.position.y + beamDir.y * d;
        const sz = pv.kameGroup.position.z + beamDir.z * d;
        const th = worldView.getRenderedTerrainHeight(sx, sz);
        const overWater = th < worldView.waterY;
        const surfY = overWater ? worldView.waterY : th;

        if (sy <= surfY + 1.8) {
          ks.impactDist = d;
          if (ks.sweepScorchTimer <= 0) {
            ks.sweepScorchTimer = 0.085;
            const hitPos = new THREE.Vector3(sx, surfY + 0.85, sz);
            vfx.spawnExplosionBlast(hitPos, 1.35 * scaleMul, isUltra, overWater, beamDir, worldView);
            if (!overWater) {
              worldView.spawnScorchCrater(sx, sz, 5.4 * scaleMul, sceneView.scene, isUltra);
            }
            audio.playKameTrailExplosion(0.88, false);
            state.cameraShake = Math.max(state.cameraShake, isUltra ? 0.42 : 0.28);
          }
          break;
        }
      }

      while (ks.nextTrailIdx < ks.trailSteps.length) {
        const stepDist = ks.trailSteps[ks.nextTrailIdx];
        if (beamFrontDist < stepDist) break;
        ks.nextTrailIdx++;
        if (ks.impactDist && stepDist > ks.impactDist + 4) continue;

        const sx = pv.kameGroup.position.x + beamDir.x * stepDist;
        const sy = pv.kameGroup.position.y + beamDir.y * stepDist;
        const sz = pv.kameGroup.position.z + beamDir.z * stepDist;
        const th = worldView.getRenderedTerrainHeight(sx, sz);
        const overWater = th < worldView.waterY;
        const surfaceY = overWater ? worldView.waterY + 0.35 : th + 0.65;
        const clearance = sy - th;

        if (clearance <= 24 * scaleMul && clearance > 0) {
          const trailPos = new THREE.Vector3(sx, surfaceY, sz);
          const proximityScale = THREE.MathUtils.clamp(1.2 - clearance / (26 * scaleMul), 0.55, 1.2);
          vfx.spawnExplosionBlast(trailPos, proximityScale * scaleMul, isUltra, overWater, beamDir, worldView);
          if (!overWater) {
            worldView.spawnScorchCrater(sx, sz, 4.2 * scaleMul * proximityScale, sceneView.scene, isUltra);
          }
          if (ks.nextTrailIdx % 2 === 1) {
            audio.playKameTrailExplosion(0.75 * proximityScale, false);
          }
        }
      }

      const effectiveReach = ks.impactDist ? Math.min(beamFrontDist, ks.impactDist + 6) : beamFrontDist;

      // 1b. Hit Rival Enemy, Red Ribbon Guardians & Supply Drop Event Crate
      const adv = global.Game.Models.AdventureModel;
      const advCtrl = global.Game.Controllers.AdventureController;
      const beamDmg = Math.round((isUltra ? 120 : 85) * (adv ? adv.getDamageMultiplier() : 1.0));
      const hitEnemy = enemyCtrl.checkBeamHit(
        pv.kameGroup.position,
        beamDir,
        effectiveReach,
        5.8 * scaleMul,
        beamDmg,
        hooks
      );
      if (hitEnemy) {
        vfx.spawnExplosionBlast(
          new THREE.Vector3(enemyCtrl.pos.x, enemyCtrl.pos.y + 1.8, enemyCtrl.pos.z),
          1.45 * scaleMul, isUltra, false, beamDir, worldView
        );
      }
      if (advCtrl && advCtrl.checkRrDropHit) {
        advCtrl.checkRrDropHit(pv.kameGroup.position, 5.8 * scaleMul, beamDir, effectiveReach);
      }
      guardianCtrl.checkBeamHit(
        pv.kameGroup.position,
        beamDir,
        effectiveReach,
        5.8 * scaleMul,
        beamDmg,
        {
          onImpact: (pos, heavy) => hooks.onImpactFx(pos, heavy, false),
          onDefeat: (u) => {
            saveModel.recordEnemyDefeat();
            if (advCtrl && advCtrl.onGuardianDefeated) advCtrl.onGuardianDefeated(u);
            vfx.spawnExplosionBlast(u.pos, 1.2, isUltra, false, beamDir, worldView);
            hud.showToast(`💥 ${u.name} Hancur Terkena Kamehameha! (+25 Ki)`);
            state.ki = Math.min(100, state.ki + 25);
          }
        }
      );

      // 2. Shatter Boulders & Crates
      const objCorridorWidth = 5.2 * scaleMul;
      let hitAnyNewObject = false;
      worldView.destructibles.forEach(d => {
        if (d.destroyed) return;
        const toObj = d.pos.clone().sub(pv.kameGroup.position);
        const proj = toObj.dot(beamDir);
        if (proj >= -2 && proj <= effectiveReach + 4) {
          const closest = pv.kameGroup.position.clone().addScaledVector(beamDir, proj);
          const perpDist = closest.distanceTo(d.pos);
          if (perpDist <= d.radius + objCorridorWidth) {
            worldView.shatterDestructible(d, sceneView.scene, beamDir);
            if (advCtrl && advCtrl.onDestructibleShattered) advCtrl.onDestructibleShattered(d);
            vfx.spawnExplosionBlast(d.pos, 1.38 * scaleMul, isUltra, false, beamDir, worldView);
            ks.destroyedObjects++;
            hitAnyNewObject = true;
            state.cameraShake = Math.max(state.cameraShake, isUltra ? 0.55 : 0.36);
          }
        }
      });

      // 3. Blast Forest & Sakura Trees
      const treeCorridorWidth = 5.5 * scaleMul;
      let hitAnyTree = false;
      for (let i = 0; i < worldView.trees.length; i++) {
        const t = worldView.trees[i];
        if (t.blasted) continue;
        const dx = t.pos.x - pv.kameGroup.position.x;
        const dz = t.pos.z - pv.kameGroup.position.z;
        const proj = dx * beamDir.x + dz * beamDir.z;
        if (proj >= 2 && proj <= effectiveReach + 3) {
          const cx = pv.kameGroup.position.x + beamDir.x * proj;
          const cz = pv.kameGroup.position.z + beamDir.z * proj;
          const horizDist = Math.hypot(t.pos.x - cx, t.pos.z - cz);
          const vertDist = Math.abs(pv.kameGroup.position.y - t.pos.y);
          if (horizDist <= t.radius + treeCorridorWidth && vertDist <= 15 * scaleMul) {
            worldView.blastTree(t, sceneView.scene, beamDir);
            vfx.spawnExplosionBlast(t.pos, 1.12 * scaleMul, isUltra, false, beamDir, worldView);
            ks.destroyedTrees++;
            hitAnyTree = true;
          }
        }
      }

      if (hitAnyNewObject) {
        audio.playBoulderDestroy();
      } else if (hitAnyTree) {
        audio.playKameTrailExplosion(0.85, true);
      }

      if (!ks.toastSent && (ks.destroyedObjects + ks.destroyedTrees) > 0 && ks.nextTrailIdx >= 2) {
        ks.toastSent = true;
        if (ks.destroyedObjects > 0 && ks.destroyedTrees > 0) {
          hud.showToast(`💥 Kamehameha Menghancurkan ${ks.destroyedObjects} Penghalang & ${ks.destroyedTrees} Pohon!`);
        } else if (ks.destroyedObjects > 0) {
          hud.showToast(`💥 ${ks.destroyedObjects} Penghalang Hancur Lebur Terkena Kamehameha!`);
        } else {
          hud.showToast(`💥 ${ks.destroyedTrees} Pohon Luluh Lantak Dilewati Kamehameha!`);
        }
      }

      // 4. Ongoing multi-wave fireballs & embers
      const reachLimit = ks.impactDist ? Math.min(BEAM_LEN, ks.impactDist) : 118;
      if (ks.aftershockSteps && ks.nextAftershockIdx < ks.aftershockSteps.length) {
        const triggerProgress = 0.22 + ks.nextAftershockIdx * 0.13;
        if (ks.blastProg >= triggerProgress) {
          const adist = Math.min(reachLimit, ks.aftershockSteps[ks.nextAftershockIdx]);
          ks.nextAftershockIdx++;
          const ax = pv.kameGroup.position.x + beamDir.x * adist;
          const az = pv.kameGroup.position.z + beamDir.z * adist;
          const ath = worldView.getRenderedTerrainHeight(ax, az);
          if (pv.kameGroup.position.y - ath <= 28 * scaleMul) {
            const overW = ath < worldView.waterY;
            const apos = new THREE.Vector3(ax, (overW ? worldView.waterY : ath) + 0.75, az);
            vfx.spawnExplosionBlast(apos, 1.18 * scaleMul, isUltra, overW, beamDir, worldView);
            audio.playKameTrailExplosion(0.7, false);
          }
        }
      }

      ks.wakeTimer += dt;
      if (ks.wakeTimer > 0.065) {
        ks.wakeTimer = 0;
        const randDist = 10 + Math.random() * Math.max(12, Math.min(effectiveReach, 115));
        const wx = pv.kameGroup.position.x + beamDir.x * randDist;
        const wz = pv.kameGroup.position.z + beamDir.z * randDist;
        const wth = worldView.getRenderedTerrainHeight(wx, wz);
        if (pv.kameGroup.position.y - wth < 24 * scaleMul) {
          const overW = wth < worldView.waterY;
          const wy = (overW ? worldView.waterY : wth) + 0.5;
          vfx.spawnParticle(
            new THREE.Vector3(wx, wy, wz),
            overW ? 0xc8f6ff : (Math.random() < 0.35 ? 0x26201d : (Math.random() < 0.5 ? 0xff6d00 : 0xffb703)),
            (0.75 + Math.random() * 0.65) * scaleMul,
            0.72,
            10 + Math.random() * 14,
            beamDir.x * 12 + (Math.random() - 0.5) * 14,
            beamDir.z * 12 + (Math.random() - 0.5) * 14
          );
        }
      }
    },

    updateKamehameha(dt, animTime) {
      const BEAM_LEN = global.Game.Config.kameBeamLength;
      const M = global.Game.Utils.Math;
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const pv = global.Game.Views.PlayerView;
      const sceneView = global.Game.Views.SceneView;
      const worldView = global.Game.Views.WorldView;
      const audio = global.Game.Views.AudioView;
      const vfx = global.Game.Views.VfxView;
      const keys = state.keys;

      if (state.kamePhase === 'NONE' || !state.kameState) return;
      if (state.shenron.active) {
        this.finishKamehameha();
        return;
      }

      const ks = state.kameState;
      ks.elapsedMs = (ks.elapsedMs || 0) + dt * 1000;
      const elapsedMs = ks.elapsedMs;
      const scaleMul = ks.scaleMul;
      ks.pulseBoost = M.damp(ks.pulseBoost, 0, 12, dt);

      // Free 3D Kamehameha Aim Steering (keyboard + mobile thumbstick)
      const yawSpeed = state.kamePhase === 'CHARGE' ? 2.5 : 1.75;
      const pitchSpeed = state.kamePhase === 'CHARGE' ? 1.6 : 1.25;
      let steered = false;
      if (keys.a) { ks.aimYaw += yawSpeed * dt; steered = true; }
      if (keys.d) { ks.aimYaw -= yawSpeed * dt; steered = true; }
      if (keys.w) { ks.aimPitch = THREE.MathUtils.clamp(ks.aimPitch + pitchSpeed * dt, -0.68, 0.88); steered = true; }
      if (keys.s) { ks.aimPitch = THREE.MathUtils.clamp(ks.aimPitch - pitchSpeed * dt, -0.68, 0.88); steered = true; }
      if (state.joy.active) {
        if (Math.abs(state.joy.x) > 0.15) {
          ks.aimYaw -= state.joy.x * yawSpeed * dt;
          steered = true;
        }
        if (Math.abs(state.joy.y) > 0.15) {
          ks.aimPitch = THREE.MathUtils.clamp(ks.aimPitch + state.joy.y * pitchSpeed * dt, -0.68, 0.88);
          steered = true;
        }
      }
      if (steered && !keys.mouseDragging) {
        state.camera.yaw = M.lerpAngle(state.camera.yaw, ks.aimYaw + Math.PI, M.dampFactor(5.5, dt));
      }

      if (elapsedMs < ks.chargeMs) {
        state.kamePhase = 'CHARGE';
        this.syncKameGroupTransform();
        const p = THREE.MathUtils.clamp(elapsedMs / ks.chargeMs, 0, 1);
        ks.chargeProg = p;

        if (ks.syllablesMs && ks.nextSyllable < ks.syllablesMs.length && elapsedMs >= ks.syllablesMs[ks.nextSyllable]) {
          ks.nextSyllable++;
          ks.pulseBoost = 0.36;
          vfx.spawnShockwaveRing(pv.kameGroup.position.clone(), ks.isUltra ? 0xffe066 : 0x72efdd, 3.6 * scaleMul, 0.34, 0);
        }

        const squeeze = p > 0.93 ? 1 - ((p - 0.93) / 0.07) * 0.16 : 1;
        const sphereBase = (0.24 + p * 1.24) * squeeze + ks.pulseBoost * 0.45;
        const flicker = Math.sin(animTime * (28 + p * 36)) * (0.04 + 0.08 * p);
        pv.kiSphere.scale.setScalar(Math.max(0.2, (sphereBase + flicker) * scaleMul));
        pv.kiSphere.material.opacity = 0.90 + 0.08 * p;
        pv.kiCoreGlow.material.opacity = 0.35 + 0.32 * p;
        pv.kameLight.intensity = 2.0 + 3.2 * p + ks.pulseBoost * 2.5;

        if (Math.random() < 0.48 + p * 0.48) {
          const offset = new THREE.Vector3((Math.random() - 0.5) * 4.4, (Math.random() - 0.5) * 3.2, (Math.random() - 0.5) * 4.4);
          vfx.spawnParticle(
            pv.kameGroup.position.clone().add(offset),
            ks.isUltra ? 0xffe066 : 0x72efdd,
            (0.30 + p * 0.16) * scaleMul,
            0.26, 0.6,
            -offset.x * 3.4, -offset.z * 3.4
          );
        }
        if (player.isGrounded && Math.random() < 0.22 + p * 0.35) {
          const ang = Math.random() * Math.PI * 2;
          const r = 1.6 + Math.random() * 2.8;
          vfx.spawnParticle(
            new THREE.Vector3(player.pos.x + Math.cos(ang) * r, player.pos.y + 0.12, player.pos.z + Math.sin(ang) * r),
            0x8b7b66,
            0.22 + Math.random() * 0.18,
            0.75, 2.6 + p * 4.5,
            -Math.cos(ang) * 0.6, -Math.sin(ang) * 0.6
          );
        }
        return;
      }

      if (!ks.blastTriggered) {
        ks.blastTriggered = true;
        this.triggerKameBlastImpact(ks);
      }

      this.syncKameGroupTransform();
      const blastElapsed = elapsedMs - ks.chargeMs;
      const bp = THREE.MathUtils.clamp(blastElapsed / ks.blastMs, 0, 1);
      ks.blastProg = bp;

      const sweepFrontDist = THREE.MathUtils.clamp((blastElapsed / 420) * BEAM_LEN + 10, 10, BEAM_LEN);
      if (bp < 0.88) {
        this.sweepKamePathDestruction(ks, sweepFrontDist, dt);
      }

      if (!ks.climaxTriggered && blastElapsed >= ks.climaxMs) {
        ks.climaxTriggered = true;
        ks.pulseBoost = 0.44;
        state.cameraShake = Math.max(state.cameraShake, ks.isUltra ? 0.52 : 0.36);
        const climaxTargets = [28, 56, 86];
        climaxTargets.forEach((d, idx) => {
          if (!ks.beamDir || (ks.impactDist && d > ks.impactDist + 6)) return;
          const cx = pv.kameGroup.position.x + ks.beamDir.x * d;
          const cz = pv.kameGroup.position.z + ks.beamDir.z * d;
          const cth = worldView.getRenderedTerrainHeight(cx, cz);
          if (pv.kameGroup.position.y - cth <= 30 * scaleMul || idx === 0) {
            const overW = cth < worldView.waterY;
            const cpos = new THREE.Vector3(cx, Math.max(worldView.waterY, cth) + 0.9, cz);
            vfx.spawnExplosionBlast(cpos, (1.45 + idx * 0.25) * scaleMul, ks.isUltra, overW, ks.beamDir, worldView);
            if (!overW) worldView.spawnScorchCrater(cx, cz, 6.2 * scaleMul, sceneView.scene, ks.isUltra);
          }
        });
        audio.playKameTrailExplosion(1.15, true);
      }

      const extendZ = THREE.MathUtils.clamp(blastElapsed / 125, 0.08, 1.0);
      const tailFade = bp > 0.82 ? Math.max(0, 1 - (bp - 0.82) / 0.18) : 1.0;
      const pulse = 1.0 + 0.11 * Math.sin(animTime * 44) + ks.pulseBoost * 0.45;
      const radScale = scaleMul * pulse * (0.12 + 0.88 * tailFade);

      pv.kiBeamCore.scale.set(radScale, radScale, extendZ);
      pv.kiBeamOuter.scale.set(radScale * 1.05, radScale * 1.05, extendZ);
      pv.kiHelix1.scale.set(radScale * 0.96, radScale * 0.96, extendZ);
      pv.kiHelix2.scale.set(radScale * 0.96, radScale * 0.96, extendZ);
      pv.kiHelix1.rotation.z = animTime * 16.5;
      pv.kiHelix2.rotation.z = -animTime * 14.0;
      pv.kiBeamCore.material.opacity = 0.95 * tailFade;
      pv.kiBeamOuter.material.opacity = 0.62 * tailFade;
      pv.kiHelix1.material.opacity = 0.82 * tailFade;
      pv.kiHelix2.material.opacity = 0.72 * tailFade;
      pv.kiSphere.scale.setScalar((1.05 + 0.12 * Math.sin(animTime * 38)) * scaleMul * (0.2 + 0.8 * tailFade));
      pv.kiSphere.material.opacity = 0.92 * tailFade;
      pv.kiCoreGlow.material.opacity = 0.45 * tailFade;
      pv.kameLight.intensity = 3.8 * tailFade;

      pv.beamPulseRings.forEach(r => {
        r.offset = (r.offset + dt * 2.5) % 1;
        r.mesh.position.z = r.offset * BEAM_LEN * extendZ;
        const s = (0.7 + r.offset * 0.9) * (ks.isUltra ? 2.1 : 1.0) * (0.25 + 0.75 * tailFade);
        r.mesh.scale.setScalar(s);
        r.mesh.material.opacity = 0.82 * tailFade;
      });

      if (bp >= 1) {
        this.finishKamehameha();
      }
    },

    fireKamehameha() {
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const pv = global.Game.Views.PlayerView;
      const audio = global.Game.Views.AudioView;
      const hud = global.Game.Views.HudView;

      if (!state.started || state.kamePhase !== 'NONE' || state.isCutsceneActive()) return;

      const adv = global.Game.Models.AdventureModel;
      const isUltra = state.wishUltraKame || state.wishSuperAura;
      const kiCost = adv ? adv.getKameKiCost(isUltra) : (isUltra ? 0 : 35);
      if (state.ki < kiCost) {
        hud.showToast('⚡ Energi Ki belum cukup! Tunggu mengisi atau lewati Cincin Langit.');
        return;
      }
      state.ki = Math.max(0, state.ki - kiCost);

      state.kamePhase = 'CHARGE';
      const timings = audio.playKamehameha(isUltra) || { chargeMs: 1440, blastMs: 1450 };
      const chargeMul = adv ? adv.getKameChargeMultiplier() : 1.0;
      const isMobile = typeof window !== 'undefined' && window.innerWidth <= 900;
      const aimHint = isMobile ? 'Geser layar untuk membidik bebas!' : 'Arahkan bebas dengan [WASD / Panah] atau [Drag Mouse]!';
      hud.showToast(isUltra ? `💥 SUPER KAMEHAMEHA!! ${aimHint}` : `💥 KAMEHAMEHA!! ${aimHint}`);

      const scaleMul = isUltra ? 2.2 : 1.0;
      state.kameState = {
        elapsedMs: 0,
        chargeMs: Math.round(timings.chargeMs * chargeMul),
        blastMs: timings.blastMs,
        syllablesMs: timings.syllablesMs || null,
        climaxMs: timings.climaxMs || Math.round(timings.blastMs * 0.42),
        nextSyllable: 0,
        chargeProg: 0,
        pulseBoost: 0,
        blastTriggered: false,
        climaxTriggered: false,
        impactPoint: null,
        aimYaw: player.rotY,
        aimPitch: 0.02,
        sweepScorchTimer: 0,
        isUltra,
        scaleMul
      };

      pv.kiSphere.visible = true;
      pv.kiSphere.scale.setScalar(0.24 * scaleMul);
      pv.kiBeamCore.visible = false;
      pv.kiBeamOuter.visible = false;
      pv.beamPulseRings.forEach(r => r.mesh.visible = false);
      pv.kameLight.intensity = 2.2;

      pv.kiBeamOuter.material.color.setHex(isUltra ? 0x22eeff : 0x00b8ff);
      pv.kiCoreGlow.material.color.setHex(isUltra ? 0xffe066 : 0x00b4ff);
      pv.kiHelix1.material.color.setHex(isUltra ? 0xffe066 : 0x90f8ff);
      pv.kiHelix2.material.color.setHex(isUltra ? 0x00f5ff : 0x00b4ff);
      pv.kiHelix1.visible = false;
      pv.kiHelix2.visible = false;
      this.syncKameGroupTransform();
    },

    updateAmbientLightningVfx() {
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const pv = global.Game.Views.PlayerView;
      const worldView = global.Game.Views.WorldView;
      const vfx = global.Game.Views.VfxView;

      if (!this._tmpArcStart) {
        this._tmpArcStart = new THREE.Vector3();
        this._tmpArcEnd = new THREE.Vector3();
      }
      if ((state.kamePhase === 'CHARGE' || state.kamePhase === 'BLAST') &&
          Math.random() < (state.kamePhase === 'BLAST' ? 0.55 : 0.32)) {
        const kp = pv.kameGroup.position;
        const lStart = this._tmpArcStart.set(
          kp.x + (Math.random() - 0.5) * 2.2,
          kp.y + (Math.random() - 0.5) * 2.2,
          kp.z + (Math.random() - 0.5) * 2.2
        );
        const lEnd = this._tmpArcEnd;
        if (state.kamePhase === 'BLAST' && state.kameState && state.kameState.beamDir) {
          lEnd.copy(kp)
            .addScaledVector(state.kameState.beamDir, 6 + Math.random() * 24);
          lEnd.x += (Math.random() - 0.5) * 4;
          lEnd.y += (Math.random() - 0.5) * 4;
          lEnd.z += (Math.random() - 0.5) * 4;
        } else {
          lEnd.set(
            player.pos.x + (Math.random() - 0.5) * 4.5,
            player.pos.y + Math.random() * 4.2,
            player.pos.z + (Math.random() - 0.5) * 4.5
          );
        }
        vfx.spawnLightningArc(lStart, lEnd, state.kameState && state.kameState.isUltra ? 0xffe066 : 0x90f8ff, 0.13, 1.45);
      } else if (state.shenron.active && worldView.shenronGroup && Math.random() < 0.25) {
        const sp = worldView.shenronGroup.position;
        this._tmpArcStart.set(sp.x + (Math.random() - 0.5) * 35, sp.y + 65, sp.z + (Math.random() - 0.5) * 35);
        this._tmpArcEnd.set(sp.x + (Math.random() - 0.5) * 18, sp.y + 2, sp.z + (Math.random() - 0.5) * 18);
        vfx.spawnLightningArc(this._tmpArcStart, this._tmpArcEnd, 0xb5ff80, 0.18, 4.5);
      }
    }
  };

  global.Game.Controllers.CombatController = CombatController;
})(window);
