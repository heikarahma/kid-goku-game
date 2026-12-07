/* =====================================================================
   RED RIBBON GUARDIANS & RANGED COMBAT SYSTEM (js/guardian_system.js)
   - Two distinct enemy archetypes guarding Dragon Ball landmarks:
     1. RR Battle Drone (hovering ranged unit firing dodgeable Ki bolts)
     2. RR Armored Enforcer (melee patrol guardian with telegraphed lunge)
   - Full melee, Kamehameha beam, Perfect Parry reflect, and Lock-On support
   ===================================================================== */
(function (global) {
  'use strict';

  const GuardianSystem = {
    units: [],
    projectiles: [],
    scene: null,
    _projGeo: null,
    _projMat: null,

    build(scene, worldBuilder) {
      this.scene = scene;
      this.units = [];
      this.projectiles = [];
      this._projGeo = new THREE.SphereGeometry(0.45, 10, 8);
      this._projMat = new THREE.MeshBasicMaterial({ color: 0xff2a55 });

      const spawns = [
        { type: 'enforcer', name: 'RR Enforcer · Reruntuhan', x: -136, z: 86, patrolR: 12 },
        { type: 'drone',    name: 'RR Battle Drone · Lembah', x: 58,   z: -128, patrolR: 16 },
        { type: 'enforcer', name: 'RR Enforcer · Jembatan',   x: -54,  z: -8,   patrolR: 11 },
        { type: 'drone',    name: 'RR Battle Drone · Sakura', x: 16,   z: -355, patrolR: 15 },
        { type: 'drone',    name: 'RR Battle Drone · Karst',  x: -158, z: -168, patrolR: 14 }
      ];

      spawns.forEach((sp, idx) => {
        const g = new THREE.Group();
        const groundY = worldBuilder.getGroundHeight(sp.x, sp.z);
        const startY = sp.type === 'drone' ? groundY + 4.2 : groundY;
        g.position.set(sp.x, startY, sp.z);

        const bodyMat = new THREE.MeshPhongMaterial({ color: sp.type === 'drone' ? 0xd92626 : 0x2d3748, shininess: 65 });
        const trimMat = new THREE.MeshPhongMaterial({ color: 0xf4f6f9, shininess: 85 });
        const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffbe0b });
        const rrRed = new THREE.MeshPhongMaterial({ color: 0xe6092b, shininess: 55 });

        let eyeMesh = null;
        let armL = null, armR = null;

        if (sp.type === 'drone') {
          const core = new THREE.Mesh(new THREE.SphereGeometry(1.15, 16, 14), bodyMat);
          core.castShadow = true;
          const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.16, 8, 20), trimMat);
          ring.rotation.x = Math.PI / 2;
          eyeMesh = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), eyeMat);
          eyeMesh.position.set(0, 0.1, 1.02);
          const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.1, 6), trimMat);
          ant.position.y = 1.45;
          g.add(core, ring, eyeMesh, ant);
        } else {
          // Stylized Red Ribbon Armored Troopers
          const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 1.8, 10), bodyMat);
          legs.position.y = 0.9;
          legs.castShadow = true;
          const chest = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.35, 0.78), rrRed);
          chest.position.y = 2.4;
          chest.castShadow = true;
          const head = new THREE.Mesh(new THREE.SphereGeometry(0.52, 14, 12), trimMat);
          head.position.y = 3.5;
          eyeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.22), eyeMat);
          eyeMesh.position.set(0, 3.52, 0.44);
          armR = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 1.25, 8), bodyMat);
          armR.position.set(-0.85, 2.35, 0.15);
          armL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 1.25, 8), bodyMat);
          armL.position.set(0.85, 2.35, 0.15);
          g.add(legs, chest, head, eyeMesh, armR, armL);
        }

        // Compact floating HP bar
        const hpTrack = new THREE.Mesh(
          new THREE.PlaneGeometry(2.2, 0.24),
          new THREE.MeshBasicMaterial({ color: 0x161922, side: THREE.DoubleSide })
        );
        hpTrack.position.y = sp.type === 'drone' ? 2.4 : 4.55;
        const hpFill = new THREE.Mesh(
          new THREE.PlaneGeometry(2.1, 0.16),
          new THREE.MeshBasicMaterial({ color: 0xff4d6d, side: THREE.DoubleSide })
        );
        hpFill.position.z = 0.02;
        hpTrack.add(hpFill);
        g.add(hpTrack);

        const fallbackParts = g.children.filter((c) => c !== hpTrack);
        const unit = {
          id: idx + 1,
          type: sp.type,
          name: sp.name,
          group: g,
          bodyMat,
          hitMaterials: [bodyMat],
          eyeMesh,
          armL,
          armR,
          hpTrack,
          hpFill,
          pos: new THREE.Vector3(sp.x, startY, sp.z),
          home: new THREE.Vector3(sp.x, startY, sp.z),
          vel: new THREE.Vector3(),
          rotY: 0,
          patrolR: sp.patrolR,
          patrolAng: idx * 1.4,
          hp: sp.type === 'drone' ? 55 : 75,
          maxHp: sp.type === 'drone' ? 55 : 75,
          alive: true,
          respawnTimer: 0,
          attackCooldown: 1.5 + idx * 0.4,
          windupTimer: 0,
          stunTimer: 0,
          hitFlash: 0,
          beamCooldown: 0
        };

        const glb = global.Game && global.Game.Utils && global.Game.Utils.GlbAssetLoader;
        if (glb) {
          const modelUrl = sp.type === 'drone'
            ? 'assets/models/blender/rr_drone.glb'
            : 'assets/models/blender/rr_enforcer.glb';
          glb.attach(modelUrl, g, {
            uniqueMaterials: true,
            fallbackNodes: fallbackParts,
            onLoaded: (model, materials) => {
              if (materials && materials.length) unit.hitMaterials = materials;
              const visor = model.getObjectByName('Visor');
              if (visor) unit.eyeMesh = visor;
              if (sp.type === 'enforcer') {
                const aL = model.getObjectByName('ArmL');
                const aR = model.getObjectByName('ArmR');
                if (aL) unit.armL = aL;
                if (aR) unit.armR = aR;
              }
            }
          });
        }

        scene.add(g);
        this.units.push(unit);
      });
    },

    _fireProjectile(unit, targetPos) {
      const dir = new THREE.Vector3(
        targetPos.x - unit.pos.x,
        (targetPos.y + 1.8) - unit.pos.y,
        targetPos.z - unit.pos.z
      ).normalize();
      const mesh = new THREE.Mesh(this._projGeo, this._projMat);
      mesh.position.copy(unit.pos).addScaledVector(dir, 1.4);
      this.scene.add(mesh);
      this.projectiles.push({
        mesh,
        vel: dir.multiplyScalar(34),
        life: 3.2,
        owner: unit,
        reflected: false
      });
    },

    damageUnit(u, amount, knockDir, hooks) {
      if (!u.alive) return false;
      u.hp = Math.max(0, u.hp - amount);
      u.hitFlash = 0.16;
      u.stunTimer = Math.max(u.stunTimer, 0.35);
      if (knockDir) {
        u.vel.x += knockDir.x * 14;
        u.vel.z += knockDir.z * 14;
      }
      const pct = Math.max(0.01, u.hp / u.maxHp);
      u.hpFill.scale.x = pct;
      u.hpFill.position.x = -(1 - pct) * 1.05;

      if (hooks && hooks.onImpact) hooks.onImpact(u.pos, amount >= 30);

      if (u.hp <= 0) {
        u.alive = false;
        u.group.visible = false;
        u.respawnTimer = 42.0;
        if (hooks && hooks.onDefeat) hooks.onDefeat(u);
      }
      return true;
    },

    checkMeleeHit(originPos, reach, hitDir, amount, hooks) {
      let hitAny = false;
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.alive) continue;
        const dx = u.pos.x - originPos.x;
        const dz = u.pos.z - originPos.z;
        const dist = Math.hypot(dx, dz);
        const dy = Math.abs(u.pos.y - originPos.y);
        if (dist > reach + 1.1 || dy > 5.5) continue;
        const dir = new THREE.Vector3(dx, 0, dz).normalize();
        if (dist > 2.4 && hitDir && dir.dot(hitDir) < 0.1) continue;
        if (this.damageUnit(u, amount, dir, hooks)) hitAny = true;
      }
      return hitAny;
    },

    checkBeamHit(beamOrigin, beamDir, maxDist, corridorWidth, amount, hooks) {
      let hitAny = false;
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.alive || u.beamCooldown > 0) continue;
        const center = new THREE.Vector3(u.pos.x, u.pos.y + 1.5, u.pos.z);
        const toU = center.clone().sub(beamOrigin);
        const proj = toU.dot(beamDir);
        if (proj < -1 || proj > maxDist + 4) continue;
        const closest = beamOrigin.clone().addScaledVector(beamDir, proj);
        if (closest.distanceTo(center) <= corridorWidth + 1.8) {
          u.beamCooldown = 1.2;
          if (this.damageUnit(u, amount, beamDir, hooks)) hitAny = true;
        }
      }
      return hitAny;
    },

    getNearestTarget(originPos, maxRange = 65) {
      let best = null;
      let bestDist = maxRange;
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.alive) continue;
        const d = originPos.distanceTo(u.pos);
        if (d < bestDist) {
          bestDist = d;
          best = u;
        }
      }
      return best;
    },

    update(dt, animTime, ctx) {
      const { player, worldBuilder, camera, gameStarted, shenronActive, onHitPlayer, onParrySuccess, onImpact, onDefeat } = ctx;

      // Update units
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (u.beamCooldown > 0) u.beamCooldown = Math.max(0, u.beamCooldown - dt);
        if (!u.alive) {
          u.respawnTimer -= dt;
          if (u.respawnTimer <= 0) {
            u.alive = true;
            u.hp = u.maxHp;
            u.hpFill.scale.x = 1;
            u.hpFill.position.x = 0;
            u.pos.copy(u.home);
            u.vel.set(0, 0, 0);
            u.group.visible = true;
          }
          continue;
        }

        if (u.hitFlash > 0) {
          u.hitFlash = Math.max(0, u.hitFlash - dt);
          const flashCol = u.hitFlash > 0 ? 0xff4422 : 0x000000;
          const mats = u.hitMaterials || [u.bodyMat];
          for (let m = 0; m < mats.length; m++) {
            if (mats[m] && mats[m].emissive) mats[m].emissive.setHex(flashCol);
          }
        }
        if (camera && u.hpTrack) {
          u.hpTrack.lookAt(camera.position);
        }

        if (!gameStarted || shenronActive) continue;

        if (u.stunTimer > 0) {
          u.stunTimer = Math.max(0, u.stunTimer - dt);
          u.vel.multiplyScalar(Math.max(0, 1 - dt * 6));
        } else {
          const dx = player.pos.x - u.pos.x;
          const dz = player.pos.z - u.pos.z;
          const dist = Math.hypot(dx, dz);
          const aggro = dist < (u.type === 'drone' ? 52 : 34) && !player.isNimbus;

          if (aggro) {
            u.rotY = Math.atan2(dx, dz);
            if (u.attackCooldown > 0) u.attackCooldown -= dt;

            if (u.type === 'drone') {
              // Hover & keep 18m ranged distance
              const idealDist = 18;
              const moveDir = dist > idealDist + 4 ? 1 : (dist < idealDist - 5 ? -0.7 : 0);
              u.vel.x += ((dx / Math.max(1, dist)) * moveDir * 11 - u.vel.x) * Math.min(1, dt * 4);
              u.vel.z += ((dz / Math.max(1, dist)) * moveDir * 11 - u.vel.z) * Math.min(1, dt * 4);
              if (u.attackCooldown <= 0 && dist < 44) {
                u.windupTimer += dt;
                u.eyeMesh.scale.setScalar(1.3 + Math.sin(animTime * 40) * 0.25);
                if (u.windupTimer >= 0.55) {
                  u.windupTimer = 0;
                  u.attackCooldown = 2.6;
                  u.eyeMesh.scale.setScalar(1.0);
                  this._fireProjectile(u, player.pos);
                }
              }
            } else {
              // Enforcer melee chase & telegraphed strike
              if (dist > 3.6) {
                u.vel.x += ((dx / dist) * 13.5 - u.vel.x) * Math.min(1, dt * 6);
                u.vel.z += ((dz / dist) * 13.5 - u.vel.z) * Math.min(1, dt * 6);
              } else {
                u.vel.multiplyScalar(Math.max(0, 1 - dt * 8));
                if (u.attackCooldown <= 0) {
                  u.windupTimer += dt;
                  if (u.armR) u.armR.rotation.x = -1.6;
                  if (u.windupTimer >= 0.42) {
                    u.windupTimer = 0;
                    u.attackCooldown = 1.85;
                    if (u.armR) u.armR.rotation.x = 0;
                    if (dist < 4.5 && Math.abs(player.pos.y - u.pos.y) < 3.5) {
                      const pushDir = new THREE.Vector3(dx, 0, dz).normalize();
                      if (player.perfectParryTimer > 0) {
                        u.stunTimer = 1.8;
                        if (onParrySuccess) onParrySuccess(u.pos);
                      } else if (onHitPlayer) {
                        onHitPlayer(pushDir, 10, u.name);
                      }
                    }
                  }
                }
              }
            }
          } else {
            u.windupTimer = 0;
            u.patrolAng += dt * 0.55;
            const tx = u.home.x + Math.cos(u.patrolAng) * u.patrolR;
            const tz = u.home.z + Math.sin(u.patrolAng) * u.patrolR;
            const pdx = tx - u.pos.x, pdz = tz - u.pos.z;
            const pd = Math.hypot(pdx, pdz);
            if (pd > 0.8) {
              u.rotY = Math.atan2(pdx, pdz);
              u.vel.x += ((pdx / pd) * 6.0 - u.vel.x) * Math.min(1, dt * 4);
              u.vel.z += ((pdz / pd) * 6.0 - u.vel.z) * Math.min(1, dt * 4);
            }
          }
        }

        u.pos.x += u.vel.x * dt;
        u.pos.z += u.vel.z * dt;
        const gY = Math.max(worldBuilder.waterY + 0.1, worldBuilder.getGroundHeight(u.pos.x, u.pos.z));
        if (u.type === 'drone') {
          u.pos.y = gY + 4.0 + Math.sin(animTime * 3.2 + u.id) * 0.55;
        } else {
          u.pos.y += (gY - u.pos.y) * Math.min(1, dt * 12);
          if (u.armL && u.armR && u.windupTimer <= 0) {
            const spd = Math.hypot(u.vel.x, u.vel.z);
            const sw = Math.sin(animTime * 8 + u.id) * Math.min(0.6, spd * 0.05);
            u.armL.rotation.x = sw;
            u.armR.rotation.x = -sw;
          }
        }
        u.group.position.copy(u.pos);
        u.group.rotation.y = u.rotY;
      }

      // Update ranged laser projectiles (pause while cutscenes are open)
      if (!gameStarted || shenronActive) return;
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.life -= dt;
        pr.mesh.position.addScaledVector(pr.vel, dt);

        let remove = pr.life <= 0;
        if (!remove && !pr.reflected) {
          if (!this._tmpPlayerCenter) this._tmpPlayerCenter = new THREE.Vector3();
          const pCenter = this._tmpPlayerCenter.set(player.pos.x, player.pos.y + 1.9, player.pos.z);
          if (pr.mesh.position.distanceTo(pCenter) < 1.85) {
            if (player.perfectParryTimer > 0) {
              // PERFECT PARRY REFLECTS LASER RIGHT BACK AT DRONE!
              pr.reflected = true;
              pr.vel.multiplyScalar(-1.6);
              pr.life = 2.0;
              if (onParrySuccess) onParrySuccess(player.pos);
            } else {
              remove = true;
              const push = pr.vel.clone().setY(0).normalize();
              if (onHitPlayer) onHitPlayer(push, 8, 'RR Battle Drone');
            }
          }
        } else if (!remove && pr.reflected && pr.owner && pr.owner.alive) {
          if (pr.mesh.position.distanceTo(pr.owner.pos) < 2.2) {
            remove = true;
            this.damageUnit(pr.owner, 40, pr.vel.clone().normalize(), { onImpact, onDefeat });
          }
        }

        if (remove) {
          this.scene.remove(pr.mesh);
          this.projectiles.splice(i, 1);
        }
      }
    }
  };

  if (global.Game && global.Game.Controllers) {
    global.Game.Controllers.GuardianController = GuardianSystem;
  }
})(window);
