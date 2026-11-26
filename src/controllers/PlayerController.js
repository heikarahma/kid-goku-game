/* =====================================================================
   PLAYER MOVEMENT & PHYSICS CONTROLLER (src/controllers/PlayerController.js)
   - Manages on-foot/wading/swimming physics, Flying Nimbus sky flight,
     double-jump somersaults, Nyoi-bo Power Pole Vault, Ki Dash, greeting,
     world collision, slope handling, and animation state selection
   ===================================================================== */
(function (global) {
  'use strict';

  const PlayerController = {
    _greetingTimer: null,

    toggleNimbus() {
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const pv = global.Game.Views.PlayerView;
      const worldView = global.Game.Views.WorldView;
      const audio = global.Game.Views.AudioView;
      const vfx = global.Game.Views.VfxView;
      const hud = global.Game.Views.HudView;

      if (!state.started || state.isCutsceneActive()) return;
      audio.init();
      player.isNimbus = !player.isNimbus;
      state.keys.c = false;
      state.keys.b = false;
      player.isVaulting = false;
      player.vaultPoleActive = false;
      pv.gokuWrapper.rotation.x = 0;
      pv.powerPoleMesh.visible = false;
      pv.vaultPoleGroup.visible = false;
      pv.backPole.visible = true;

      if (player.isNimbus) {
        audio.playNimbusSummon();
        audio.setBgmMode('nimbus');
        pv.nimbusGroup.visible = true;
        player.vel.y = Math.max(player.vel.y, 11);
        player.isGrounded = false;
        vfx.spawnShockwaveRing(new THREE.Vector3(player.pos.x, player.pos.y + 0.5, player.pos.z), 0xffd166, 9, 0.55);
        const isMobile = typeof window !== 'undefined' && window.innerWidth <= 900;
        hud.showToast(
          isMobile
            ? '☁️ Awan Kinton! Tahan ⬆ Naik · ⬇ Turun · Dorong penuh untuk Turbo!'
            : '☁️ Awan Kinton Dipanggil! [Spasi] Naik · [C] Turun · [Shift] Turbo!'
        );
      } else {
        pv.nimbusGroup.visible = false;
        audio.setBgmMode('explore');
        audio.playJump();
        player.isGrounded = false;
        player.airJumpsLeft = 1;
        const heightFromGround = player.pos.y - worldView.getGroundHeight(player.pos.x, player.pos.z, player.pos.y);
        player.vel.y = Math.max(player.vel.y * 0.35, 12.0);
        const fwdX = Math.sin(player.rotY), fwdZ = Math.cos(player.rotY);
        player.vel.x = player.vel.x * 0.45 + fwdX * 8.0;
        player.vel.z = player.vel.z * 0.45 + fwdZ * 8.0;
        player.dismountFlipTimer = heightFromGround > 4.0 ? 0.56 : 0.36;
        player.dismountFlipTotal = player.dismountFlipTimer;
        vfx.spawnShockwaveRing(new THREE.Vector3(player.pos.x, player.pos.y - 0.3, player.pos.z), 0xffd166, 7.5, 0.45);
        for (let w = 0; w < 6; w++) {
          vfx.spawnNimbusWisp(
            new THREE.Vector3(player.pos.x + (Math.random() - 0.5) * 2.4, player.pos.y - 0.4, player.pos.z + (Math.random() - 0.5) * 2.4),
            2.4 + Math.random() * 1.2,
            0.65,
            (Math.random() - 0.5) * 4,
            -0.5 + Math.random() * 1.5,
            (Math.random() - 0.5) * 4
          );
        }
        hud.showToast('🦅 Melompat dari Awan Kinton!');
      }
    },

    triggerVault() {
      const cfg = global.Game.Config;
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const pv = global.Game.Views.PlayerView;
      const sceneView = global.Game.Views.SceneView;
      const worldView = global.Game.Views.WorldView;
      const audio = global.Game.Views.AudioView;
      const vfx = global.Game.Views.VfxView;
      const hud = global.Game.Views.HudView;
      const enemyCtrl = global.Game.Controllers.EnemyController;
      const combatCtrl = global.Game.Controllers.CombatController;

      if (!state.started || player.isNimbus || player.isVaulting || state.kamePhase !== 'NONE' || state.isCutsceneActive()) return;
      audio.playVault();
      player.isVaulting = true;
      player.isGrounded = false;
      player.vaultTimer = 0;
      player.vaultSpin = 0;
      player.vaultRetractLen = 0;
      player.vaultPoleActive = true;
      player.airJumpsLeft = 1;

      const fwdX = Math.sin(player.rotY);
      const fwdZ = Math.cos(player.rotY);
      const anchorX = player.pos.x + fwdX * 0.72;
      const anchorZ = player.pos.z + fwdZ * 0.72;
      const anchorY = Math.max(worldView.waterY - 0.3, worldView.getGroundHeight(anchorX, anchorZ, player.pos.y + 1.5));
      player.vaultAnchor.set(anchorX, anchorY, anchorZ);

      player.vel.y = state.wishSuperAura ? cfg.vaultSpeed * 1.25 : cfg.vaultSpeed;
      player.vel.x += fwdX * 8.5;
      player.vel.z += fwdZ * 8.5;

      pv.backPole.visible = false;
      pv.powerPoleMesh.visible = false;
      pv.vaultPoleGroup.visible = true;
      pv.vaultPoleGroup.position.copy(player.vaultAnchor);
      pv.vaultPoleShaft.scale.y = 2.0;
      pv.vaultPoleTopCap.position.y = 2.0;

      vfx.spawnShockwaveRing(new THREE.Vector3(anchorX, anchorY + 0.15, anchorZ), 0xff4d6d, 9.5, 0.48);
      vfx.spawnShockwaveRing(new THREE.Vector3(anchorX, anchorY + 0.25, anchorZ), 0xffd166, 6.2, 0.36);
      for (let i = 0; i < 8; i++) {
        vfx.spawnParticle(
          new THREE.Vector3(anchorX, anchorY + 0.2, anchorZ),
          i % 2 === 0 ? 0xe6dec3 : 0xffd166,
          0.55, 0.45,
          5 + Math.random() * 6,
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10
        );
      }

      const poleDir = new THREE.Vector3(fwdX, 0, fwdZ);
      const advCtrl = global.Game.Controllers.AdventureController;
      worldView.destructibles.forEach(d => {
        if (!d.destroyed && player.pos.distanceTo(d.pos) < d.radius + 5.5) {
          worldView.shatterDestructible(d, sceneView.scene, new THREE.Vector3(poleDir.x, 0.4, poleDir.z));
          if (advCtrl && advCtrl.onDestructibleShattered) advCtrl.onDestructibleShattered(d);
          audio.playBoulderDestroy();
          state.ki = Math.min(100, state.ki + 25);
        }
      });
      if (advCtrl && advCtrl.checkRrDropHit) advCtrl.checkRrDropHit(player.pos, 7.5);
      if (advCtrl && advCtrl.tryCatchFishByAttack) advCtrl.tryCatchFishByAttack(player.pos, 7.5);
      enemyCtrl.checkMeleeHit(player.pos, 7.8, poleDir, 30, true, combatCtrl.getEnemyCombatHooks());

      hud.showToast('⚡ NYOI-BO, MEMANJANG!! (Salto Tongkat Ajaib)');
    },

    triggerKiDash() {
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const keys = state.keys;
      const camYaw = state.camera.yaw;
      const audio = global.Game.Views.AudioView;
      const vfx = global.Game.Views.VfxView;

      if (!state.started || state.kamePhase !== 'NONE' || state.isCutsceneActive()) return;
      if (player.dashCooldown > 0) return;
      audio.init();
      audio.playVault();

      let mx = 0, mz = 0;
      if (keys.a) mx -= 1;
      if (keys.d) mx += 1;
      if (keys.w) mz += 1;
      if (keys.s) mz -= 1;
      if (state.joy.active) {
        mx += state.joy.x;
        mz += state.joy.y;
      }

      let dx, dz;
      if (mx !== 0 || mz !== 0) {
        const len = Math.hypot(mx, mz);
        mx /= len; mz /= len;
        dx = Math.cos(camYaw) * mx - Math.sin(camYaw) * mz;
        dz = -Math.sin(camYaw) * mx - Math.cos(camYaw) * mz;
        player.rotY = Math.atan2(dx, dz);
      } else {
        dx = Math.sin(player.rotY);
        dz = Math.cos(player.rotY);
      }

      player.dashDir.set(dx, 0, dz).normalize();
      player.dashTimer = 0.22;
      const adv = global.Game.Models.AdventureModel;
      player.dashCooldown = 0.55 * (adv ? adv.getDashCooldownMultiplier() : 1.0);
      player.invulnTimer = Math.max(player.invulnTimer, 0.28);
      const dashSpd = player.isNimbus ? 135 : 64;
      player.vel.x = dx * dashSpd;
      player.vel.z = dz * dashSpd;
      if (!player.isGrounded && !player.isNimbus) {
        player.vel.y = Math.max(player.vel.y, 4.5);
      }

      const burstPos = new THREE.Vector3(player.pos.x, player.pos.y + 1.8, player.pos.z);
      vfx.spawnShockwaveRing(burstPos, state.wishSuperAura ? 0xffd166 : 0x00e5ff, 8.5, 0.34, 0);
      for (let i = 0; i < 8; i++) {
        vfx.spawnParticle(
          burstPos,
          i % 2 === 0 ? 0x72efdd : 0xffd166,
          0.55, 0.32,
          2 + Math.random() * 4,
          -dx * (10 + Math.random() * 14) + (Math.random() - 0.5) * 6,
          -dz * (10 + Math.random() * 14) + (Math.random() - 0.5) * 6
        );
      }
      state.cameraShake = Math.max(state.cameraShake, 0.12);
    },

    playGreeting() {
      const state = global.Game.Models.GameStateModel;
      const audio = global.Game.Views.AudioView;
      const hud = global.Game.Views.HudView;
      if (!state.started || state.kamePhase !== 'NONE') return;

      state.isGreetingPlaying = true;
      state.greetingStartTime = performance.now();
      const adv = global.Game.Models.AdventureModel;
      const advCtrl = global.Game.Controllers.AdventureController;
      const player = global.Game.Models.PlayerModel;
      if (adv && advCtrl && player && Math.hypot(player.pos.x - adv.DINO_POS.x, player.pos.z - adv.DINO_POS.z) < 20) {
        advCtrl.greetDinosaur();
      } else {
        audio.playOssu();
        hud.showToast("👋 'Ossu! Ora Goku!' (Halo, Aku Son Goku!)");
      }
      clearTimeout(this._greetingTimer);
      this._greetingTimer = setTimeout(() => {
        state.isGreetingPlaying = false;
      }, 1680);
    },

    computeMovementInput() {
      const state = global.Game.Models.GameStateModel;
      const keys = state.keys;
      const camYaw = state.camera.yaw;

      let moveX = 0, moveZ = 0;
      if (state.started && !state.isCutsceneActive() && state.kamePhase === 'NONE') {
        if (keys.a) moveX -= 1;
        if (keys.d) moveX += 1;
        if (keys.w) moveZ += 1;
        if (keys.s) moveZ -= 1;
        if (state.joy.active) {
          moveX += state.joy.x;
          moveZ += state.joy.y;
        }
      }

      const rawLen = Math.hypot(moveX, moveZ);
      if (rawLen > 1) {
        moveX /= rawLen;
        moveZ /= rawLen;
      }
      const inputLen = Math.min(1, rawLen);

      const forwardX = -Math.sin(camYaw);
      const forwardZ = -Math.cos(camYaw);
      const rightX = Math.cos(camYaw);
      const rightZ = -Math.sin(camYaw);

      return {
        moveX,
        moveZ,
        inputLen,
        dirX: rightX * moveX + forwardX * moveZ,
        dirZ: rightZ * moveX + forwardZ * moveZ
      };
    },

    updatePhysics(dt, animTime, inputMove) {
      const cfg = global.Game.Config;
      const M = global.Game.Utils.Math;
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const pv = global.Game.Views.PlayerView;
      const worldView = global.Game.Views.WorldView;
      const audio = global.Game.Views.AudioView;
      const vfx = global.Game.Views.VfxView;
      const keys = state.keys;
      const { inputLen, dirX, dirZ } = inputMove;

      const prevRotY = player.rotY;
      player.jumpBuffer = Math.max(0, player.jumpBuffer - dt);
      player.coyoteTimer = player.isGrounded ? 0.14 : Math.max(0, player.coyoteTimer - dt);
      player.landSquash = Math.max(0, player.landSquash - dt);
      player.hardLandTimer = Math.max(0, (player.hardLandTimer || 0) - dt);
      player.celebrateTimer = Math.max(0, (player.celebrateTimer || 0) - dt);
      if (player.celebrateTimer > 0 && (player.horizontalSpeed > 2.2 || !player.isGrounded || player.isNimbus)) {
        player.celebrateTimer = 0;
      }
      player.nimbusBoostTimer = Math.max(0, player.nimbusBoostTimer - dt);

      const adv = global.Game.Models.AdventureModel;
      const foodSpd = adv ? adv.getSpeedMultiplier() : 1.0;
      const wishSpeedMul = (state.wishSuperAura ? 1.45 : 1.0) * foodSpd;
      const nimbusWishMul = ((state.wishInfiniteNimbus || state.wishSuperAura) ? 1.35 : 1.0) * foodSpd;

      const sprintHeld = state.isSprintHeld();

      if (state.started && !state.shenron.active) {
        if (player.isNimbus) {
          const boostActive = sprintHeld || player.nimbusBoostTimer > 0;
          const baseFly = boostActive ? cfg.nimbusBoostSpeed : cfg.nimbusFlySpeed;
          const speed = baseFly * nimbusWishMul;

          player.vel.x = M.damp(player.vel.x, dirX * speed, cfg.flightAcceleration, dt);
          player.vel.z = M.damp(player.vel.z, dirZ * speed, cfg.flightAcceleration, dt);

          if (keys.space) {
            player.vel.y = M.damp(player.vel.y, 32 * nimbusWishMul, 5.5, dt);
          } else if (keys.c) {
            player.vel.y = M.damp(player.vel.y, -28 * nimbusWishMul, 5.5, dt);
          } else {
            player.vel.y = M.damp(player.vel.y, Math.sin(animTime * 2.8) * 1.4, 3.5, dt);
          }

          player.pos.addScaledVector(player.vel, dt);

          const minFloor = Math.max(
            worldView.waterY + 1.8,
            worldView.getGroundHeight(player.pos.x, player.pos.z, player.pos.y) + 2.2
          );
          if (player.pos.y < minFloor) {
            player.pos.y = minFloor;
            if (player.vel.y < 0) player.vel.y = 0;
          }
          if (player.pos.y > 420) {
            player.pos.y = 420;
            if (player.vel.y > 0) player.vel.y = 0;
          }

          if (Math.hypot(player.vel.x, player.vel.z) > 0.6 && state.kamePhase === 'NONE') {
            const targetRot = Math.atan2(player.vel.x, player.vel.z);
            player.rotY = M.lerpAngle(player.rotY, targetRot, M.dampFactor(9, dt));
          }

          pv.updateNimbusVisuals(dt, animTime, player, keys);
        } else {
          const terrainAndPlatY = worldView.getGroundHeight(player.pos.x, player.pos.z, player.pos.y);
          const waterDepth = worldView.waterY - terrainAndPlatY;
          player.waterDepth = waterDepth;
          player.isWading = waterDepth > 0.08 && waterDepth < 1.35;
          const deepWater = waterDepth >= 1.35;
          const swimSurfaceY = worldView.waterY - 1.82;

          const isWalk = keys.alt || player.walkToggle;
          let targetMaxSpeed = (sprintHeld ? cfg.sprintSpeed : (isWalk ? cfg.walkSpeed : cfg.runSpeed)) * wishSpeedMul;
          if (deepWater) targetMaxSpeed = cfg.swimSpeed * wishSpeedMul;
          else if (player.isWading) targetMaxSpeed *= 0.76;
          else if (player.isGrounded) {
            const sl = THREE.MathUtils.clamp(player.smoothSlope || 0, -0.75, 0.75);
            if (sl > 0.08) targetMaxSpeed *= Math.max(0.68, 1 - sl * 0.42);
            else if (sl < -0.08) targetMaxSpeed *= Math.min(1.22, 1 + (-sl) * 0.28);
          }

          const hasInput = inputLen > 0 && state.kamePhase === 'NONE';
          if (player.dashTimer > 0) {
            if (Math.random() < 0.85) {
              vfx.spawnParticle(
                new THREE.Vector3(player.pos.x, player.pos.y + 1.4, player.pos.z),
                state.wishSuperAura ? 0xffd166 : 0x72efdd,
                0.45, 0.24, 1.5,
                -player.dashDir.x * 6, -player.dashDir.z * 6
              );
            }
          } else {
            const accel = deepWater
              ? 5.2
              : (player.isGrounded
                ? (hasInput ? cfg.groundAcceleration : cfg.groundDeceleration)
                : cfg.airAcceleration);

            player.vel.x = M.damp(player.vel.x, dirX * targetMaxSpeed, accel, dt);
            player.vel.z = M.damp(player.vel.z, dirZ * targetMaxSpeed, accel, dt);

            if (player.isGrounded && !hasInput && player.prevSpeed > 22 &&
                player.horizontalSpeed < player.prevSpeed - 0.35 && Math.random() < 0.45) {
              vfx.spawnParticle(
                new THREE.Vector3(player.pos.x, player.pos.y + 0.12, player.pos.z),
                0xe6dec3, 0.46, 0.38, 1.8
              );
            }
          }

          // Jump + Mid-Air Double Jump Somersault
          if (player.jumpBuffer > 0 && state.kamePhase === 'NONE') {
            if (player.coyoteTimer > 0 || player.isSwimming) {
              audio.playJump();
              player.vel.y = state.wishSuperAura ? cfg.jumpSpeed * 1.18 : cfg.jumpSpeed;
              player.isGrounded = false;
              player.isSwimming = false;
              player.coyoteTimer = 0;
              player.jumpBuffer = 0;
              player.airJumpsLeft = 1;
              if (player.isWading || deepWater) {
                vfx.spawnShockwaveRing(new THREE.Vector3(player.pos.x, worldView.waterY + 0.05, player.pos.z), 0xb8f2ff, 5.5, 0.55);
                vfx.spawnParticle(new THREE.Vector3(player.pos.x, worldView.waterY + 0.2, player.pos.z), 0xd8f8ff, 0.7, 0.5, 5.5);
              } else {
                vfx.spawnParticle(new THREE.Vector3(player.pos.x, player.pos.y + 0.05, player.pos.z), 0xe6dec3, 0.55, 0.4, 2.0);
              }
            } else if (!player.isGrounded && player.airJumpsLeft > 0 && !player.isVaulting) {
              audio.playJump();
              player.airJumpsLeft--;
              player.vel.y = state.wishSuperAura ? cfg.jumpSpeed * 1.12 : cfg.jumpSpeed * 0.96;
              player.jumpBuffer = 0;
              player.doubleJumpSpin = 0.01;
              vfx.spawnShockwaveRing(new THREE.Vector3(player.pos.x, player.pos.y + 0.25, player.pos.z), 0x80f0ff, 5.8, 0.38);
              for (let p = 0; p < 5; p++) {
                vfx.spawnParticle(
                  new THREE.Vector3(player.pos.x, player.pos.y + 0.3, player.pos.z),
                  0xe0fbff, 0.42, 0.35, -2,
                  (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6
                );
              }
            }
          }

          if (deepWater && player.pos.y <= worldView.waterY - 0.55) {
            const wasSwim = player.isSwimming;
            player.isSwimming = true;
            player.isGrounded = false;
            if (!wasSwim && player.vel.y < -6) {
              audio.playLand(Math.min(1.4, -player.vel.y / 20), 'water');
              vfx.spawnShockwaveRing(new THREE.Vector3(player.pos.x, worldView.waterY + 0.05, player.pos.z), 0xb8f2ff, 8.5, 0.7);
              for (let p = 0; p < 8; p++) {
                vfx.spawnParticle(
                  new THREE.Vector3(player.pos.x, worldView.waterY + 0.2, player.pos.z),
                  0xd8f8ff, 0.6, 0.55, 5 + Math.random() * 6,
                  (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8
                );
              }
            }
            const buoyancyVel = (swimSurfaceY - player.pos.y) * 9.5;
            player.vel.y = M.damp(player.vel.y, buoyancyVel, 8, dt);
            player.pos.addScaledVector(player.vel, dt);
            if (player.pos.y < terrainAndPlatY + 0.1) {
              player.pos.y = terrainAndPlatY + 0.1;
              if (player.vel.y < 0) player.vel.y = 0;
            }
            if (player.isVaulting) {
              player.isVaulting = false;
              pv.gokuWrapper.rotation.x = 0;
            }
          } else {
            player.isSwimming = false;
            const startedOnGround = player.isGrounded && player.vel.y <= 0.1 && !player.isVaulting;
            player.vel.y -= cfg.gravity * dt;
            player.pos.addScaledVector(player.vel, dt);

            const exactFloor = worldView.getGroundHeight(player.pos.x, player.pos.z, player.pos.y);
            const horizSpd = Math.hypot(player.vel.x, player.vel.z);
            const slopeStickMargin = startedOnGround
              ? Math.max(0.85, horizSpd * dt * 2.1 + 0.38)
              : 0.08;

            if (player.pos.y <= exactFloor + slopeStickMargin && (startedOnGround || player.vel.y <= 0.2)) {
              const impactSpeed = Math.max(0, -player.vel.y);
              const prevAirTime = player.airTime || 0;
              player.pos.y = exactFloor;
              player.vel.y = 0;
              player.isGrounded = true;
              player.airTime = 0;
              player.heightAboveGround = 0;
              player.airJumpsLeft = 1;
              player.doubleJumpSpin = 0;

              if (!player.wasGrounded && prevAirTime > 0.14 && impactSpeed > 7.5) {
                const surf = worldView.getSurfaceType(player.pos.x, player.pos.z, player.pos.y);
                const isHighDrop = impactSpeed > 22;
                audio.playLand(Math.min(1.6, impactSpeed / 20), surf);
                player.landSquash = isHighDrop ? 0.42 : 0.26;
                if (isHighDrop && surf !== 'water' && !player.isWading) {
                  player.hardLandTimer = 0.42;
                  state.cameraShake = Math.max(state.cameraShake, 0.22);
                  vfx.spawnShockwaveRing(new THREE.Vector3(player.pos.x, exactFloor + 0.08, player.pos.z), 0xe6dec3, 9.2, 0.52);
                  for (let d = 0; d < 8; d++) {
                    vfx.spawnParticle(
                      new THREE.Vector3(player.pos.x, exactFloor + 0.12, player.pos.z),
                      0xe6dec3, 0.68, 0.55, 3 + Math.random() * 4,
                      (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12
                    );
                  }
                } else if (surf === 'water' || player.isWading) {
                  vfx.spawnShockwaveRing(new THREE.Vector3(player.pos.x, worldView.waterY + 0.05, player.pos.z), 0xb8f2ff, 6.5, 0.55);
                  vfx.spawnParticle(new THREE.Vector3(player.pos.x, worldView.waterY + 0.15, player.pos.z), 0xd8f8ff, 0.72, 0.45, 4.5);
                } else {
                  vfx.spawnShockwaveRing(new THREE.Vector3(player.pos.x, exactFloor + 0.06, player.pos.z), 0xe6dec3, 3.8, 0.42);
                  vfx.spawnParticle(new THREE.Vector3(player.pos.x, exactFloor + 0.08, player.pos.z), 0xe6dec3, 0.65, 0.42, 2.4);
                }
              }
              player.dismountFlipTimer = 0;
              if (player.isVaulting) {
                player.isVaulting = false;
                pv.gokuWrapper.rotation.x = 0;
              }
            } else {
              player.isGrounded = false;
              player.airTime = (player.airTime || 0) + dt;
              player.heightAboveGround = Math.max(0, player.pos.y - exactFloor);
            }
          }

          if (Math.hypot(player.vel.x, player.vel.z) > 0.6 && state.kamePhase === 'NONE') {
            const targetRot = Math.atan2(player.vel.x, player.vel.z);
            player.rotY = M.lerpAngle(player.rotY, targetRot, M.dampFactor(cfg.turnSharpness, dt));
          }

          pv.updateVaultPoleAndFlipVisuals(dt, player);
        }

        // Solid 3D World Object Collision
        worldView.resolveCollision(player.pos, player.isNimbus ? 1.85 : 1.05, 3.6, player.vel);

        // Smooth Soft World Boundary Keep-In
        const radialDist = Math.hypot(player.pos.x, player.pos.z);
        if (radialDist > worldView.playableRadius) {
          const clampRatio = worldView.playableRadius / radialDist;
          player.pos.x *= clampRatio;
          player.pos.z *= clampRatio;
        }
      }

      player.prevSpeed = player.horizontalSpeed;
      player.turnDelta = M.shortestAngleDelta(prevRotY, player.rotY);
      player.wasGrounded = player.isGrounded;
      player.horizontalSpeed = Math.hypot(player.vel.x, player.vel.z);
      if (state.isGreetingPlaying && (player.horizontalSpeed > 2.2 || !player.isGrounded)) {
        state.isGreetingPlaying = false;
      }

      const moveSpeedRatio = THREE.MathUtils.clamp(
        player.horizontalSpeed / (player.isNimbus ? cfg.nimbusBoostSpeed : cfg.sprintSpeed),
        0,
        1
      );

      // Compute smoothed forward slope under Goku
      if (!this._tmpGroundNorm) this._tmpGroundNorm = new THREE.Vector3();
      const groundNorm = worldView.getTerrainNormal(player.pos.x, player.pos.z, this._tmpGroundNorm);
      const gFwdX = Math.sin(player.rotY);
      const gFwdZ = Math.cos(player.rotY);
      player.terrainSlope = -(gFwdX * groundNorm.x + gFwdZ * groundNorm.z);
      player.smoothSlope = M.damp(player.smoothSlope || 0, player.terrainSlope, 8.5, dt);

      // Select Active Animation State
      let animState = 'IDLE';
      if (state.kamePhase === 'CHARGE') animState = 'KAME_CHARGE';
      else if (state.kamePhase === 'BLAST') animState = 'KAME_BLAST';
      else if (player.meleeTimer > 0) animState = `MELEE_${player.meleeStep || 1}`;
      else if (player.isBlocking) animState = 'GUARD';
      else if ((player.celebrateTimer || 0) > 0) animState = 'STORY_CELEBRATE';
      else if (state.isGreetingPlaying) animState = 'OSSU';
      else if (player.isNimbus) animState = 'NIMBUS';
      else if (player.dashTimer > 0) animState = 'DASH';
      else if (player.isSwimming) animState = 'SWIM';
      else if (player.isVaulting) {
        if ((player.vaultTimer || 0) < 0.28) animState = 'VAULT_EXTEND';
        else if ((player.vaultTimer || 0) < 0.78) animState = 'VAULT_FLIP';
        else animState = 'JUMP';
      }
      else if ((player.dismountFlipTimer || 0) > 0) animState = 'VAULT_FLIP';
      else if (!player.isGrounded && player.vel.y < -12 && (player.heightAboveGround || 0) > 4.5) animState = 'SKY_FALL';
      else if (!player.isGrounded && (player.vel.y > 2.5 || ((player.airTime || 0) > 0.14 && (player.heightAboveGround || 0) > 0.95))) animState = 'JUMP';
      else if ((player.hardLandTimer || 0) > 0 && player.horizontalSpeed < 4.5) animState = 'HARD_LAND';
      else if (player.horizontalSpeed > 0.75) animState = 'LOCOMOTION';

      player.altitude = Math.max(0, Math.round(player.pos.y));

      return { animState, moveSpeedRatio, groundNorm };
    }
  };

  global.Game.Controllers.PlayerController = PlayerController;
})(window);
