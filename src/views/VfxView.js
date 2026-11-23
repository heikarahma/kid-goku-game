/* =====================================================================
   ZERO-GC OBJECT-POOLED 3D VFX ENGINE (js/vfx_engine.js)
   - Pre-allocated GPU mesh & sprite pools (zero runtime GC / dispose stalls)
   - Supports: Dust/Sparks/Water Particles, Shockwave Rings, Multi-Layer
     Volumetric Fireballs, Anime Melee Slash Arcs, Feathered Cloud Wisps,
     3D Jagged Ki Lightning Bolts, and Floating Combat Damage Popups
   ===================================================================== */
(function (global) {
  'use strict';

  const VfxEngine = {
    scene: null,
    wispTex: null,

    // Pre-allocated pools
    _particlePool: [],
    _ringPool: [],
    _fireballPool: [],
    _arcPool: [],
    _wispPool: [],
    _lightningPool: [],
    _popupPool: [],

    activeCount: 0,

    init(scene, wispTexture) {
      this.scene = scene;
      this.wispTex = wispTexture;

      // 1. Particle Pool (180 reusable meshes)
      const pGeo = new THREE.DodecahedronGeometry(0.45, 0);
      for (let i = 0; i < 180; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false });
        const mesh = new THREE.Mesh(pGeo, mat);
        mesh.visible = false;
        mesh.frustumCulled = false;
        scene.add(mesh);
        this._particlePool.push({ mesh, mat, active: false, life: 0, maxLife: 1, scale: 1, vx: 0, vy: 0, vz: 0, gravity: 0 });
      }

      // 2. Shockwave Ring Pool (36 reusable rings)
      const rGeo = new THREE.RingGeometry(0.75, 1.05, 32);
      for (let i = 0; i < 36; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0x00e5ff,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const mesh = new THREE.Mesh(rGeo, mat);
        mesh.visible = false;
        scene.add(mesh);
        this._ringPool.push({ mesh, mat, active: false, life: 0, maxLife: 1, maxScale: 10 });
      }

      // 3. Volumetric Explosion Fireball Pool (45 reusable spheres)
      const fGeo = new THREE.SphereGeometry(1.2, 12, 10);
      for (let i = 0; i < 45; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false });
        const mesh = new THREE.Mesh(fGeo, mat);
        mesh.visible = false;
        scene.add(mesh);
        this._fireballPool.push({ mesh, mat, active: false, life: 0, maxLife: 1, startScale: 1, endScale: 4, startOp: 0.9 });
      }

      // 4. Melee Crescent Slash Arc Pool (12 reusable arcs)
      const aGeo = new THREE.RingGeometry(1.45, 2.55, 22, 1, -Math.PI * 0.48, Math.PI * 0.96);
      for (let i = 0; i < 12; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0xfff3b0,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const mesh = new THREE.Mesh(aGeo, mat);
        mesh.visible = false;
        scene.add(mesh);
        this._arcPool.push({ mesh, mat, active: false, life: 0, maxLife: 0.22, baseScale: 1, spin: 9 });
      }

      // 5. Feathered Cloud Wisp Sprite Pool (48 sprites for Nimbus & waterfalls)
      if (wispTexture) {
        for (let i = 0; i < 48; i++) {
          const mat = new THREE.SpriteMaterial({
            map: wispTexture,
            transparent: true,
            opacity: 0.7,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          });
          const sp = new THREE.Sprite(mat);
          sp.visible = false;
          scene.add(sp);
          this._wispPool.push({ sp, mat, active: false, life: 0, maxLife: 0.65, scale: 2, vx: 0, vy: 0.4, vz: 0 });
        }
      }

      // 6. 3D Jagged Anime Ki Lightning Bolt Pool (14 reusable dynamic Line objects)
      for (let i = 0; i < 14; i++) {
        const positions = new Float32Array(7 * 3); // 7-point jagged lightning arc
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const mat = new THREE.LineBasicMaterial({
          color: 0x90f8ff,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const line = new THREE.Line(geo, mat);
        line.visible = false;
        line.frustumCulled = false;
        scene.add(line);
        this._lightningPool.push({ line, geo, mat, active: false, life: 0, maxLife: 0.14 });
      }

      // 7. Floating Combat Damage Popup Sprite Pool (10 reusable canvas sprites)
      for (let i = 0; i < 10; i++) {
        const cv = document.createElement('canvas');
        cv.width = 256;
        cv.height = 96;
        const ctx = cv.getContext('2d');
        const tex = new THREE.CanvasTexture(cv);
        const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
        const sp = new THREE.Sprite(mat);
        sp.visible = false;
        scene.add(sp);
        this._popupPool.push({ sp, mat, cv, ctx, tex, active: false, life: 0, maxLife: 0.85, baseScale: 3.4, vy: 3.8 });
      }
    },

    _acquire(pool) {
      let oldest = pool[0];
      for (let i = 0; i < pool.length; i++) {
        const item = pool[i];
        if (!item.active) return item;
        if (item.life < oldest.life) oldest = item;
      }
      return oldest; // Ring-buffer recycle oldest when saturated
    },

    spawnParticle(pos, colorHex = 0xe6dec3, scale = 0.6, life = 0.55, vy = 2.0, vx = 0, vz = 0, gravity = 0) {
      if (!this._particlePool.length) return;
      const p = this._acquire(this._particlePool);
      p.active = true;
      p.life = life;
      p.maxLife = life;
      p.scale = scale;
      p.vx = vx;
      p.vy = vy;
      p.vz = vz;
      p.gravity = gravity;
      p.mat.color.setHex(colorHex);
      p.mat.opacity = 0.85;
      p.mesh.position.set(
        pos.x + (Math.random() - 0.5) * 1.1,
        pos.y,
        pos.z + (Math.random() - 0.5) * 1.1
      );
      p.mesh.scale.setScalar(scale);
      p.mesh.visible = true;
    },

    spawnShockwaveRing(pos, colorHex = 0x00e5ff, maxScale = 16, duration = 0.65, tiltX = Math.PI / 2) {
      if (!this._ringPool.length) return;
      const r = this._acquire(this._ringPool);
      r.active = true;
      r.life = duration;
      r.maxLife = duration;
      r.maxScale = maxScale;
      r.mat.color.setHex(colorHex);
      r.mat.opacity = 0.9;
      r.mesh.position.copy(pos);
      r.mesh.rotation.set(tiltX, 0, 0);
      r.mesh.scale.setScalar(1);
      r.mesh.visible = true;
    },

    spawnFireball(pos, colorHex, startScale, endScale, life, startOp, additive = false) {
      if (!this._fireballPool.length) return;
      const fb = this._acquire(this._fireballPool);
      fb.active = true;
      fb.life = life;
      fb.maxLife = life;
      fb.startScale = startScale;
      fb.endScale = endScale;
      fb.startOp = startOp;
      fb.mat.color.setHex(colorHex);
      fb.mat.opacity = startOp;
      fb.mat.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending;
      fb.mesh.position.copy(pos);
      fb.mesh.scale.setScalar(startScale);
      fb.mesh.visible = true;
    },

    spawnExplosionBlast(pos, intensity = 1.0, isUltra = false, overWater = false, blastDir = null, worldBuilder = null) {
      const innerFireColor = overWater ? 0xe0fbff : (isUltra ? 0xfff08a : 0xffb703);
      const outerFireColor = overWater ? 0x48cae4 : (isUltra ? 0x22eeff : 0xff5400);

      this.spawnFireball(pos, 0xffffff, 0.85 * intensity, 3.4 * intensity, 0.48, 0.95, false);
      this.spawnFireball(new THREE.Vector3(pos.x, pos.y + 0.35 * intensity, pos.z), innerFireColor, 1.15 * intensity, 4.8 * intensity, 0.72, 0.88, false);
      this.spawnFireball(pos, outerFireColor, 1.3 * intensity, 6.2 * intensity, 0.82, 0.58, true);

      const rimColor = overWater ? 0x90e0ef : (isUltra ? 0xffe066 : 0xff9e00);
      this.spawnShockwaveRing(pos, rimColor, 13.5 * intensity, 0.68, Math.PI / 2);
      this.spawnShockwaveRing(pos, overWater ? 0xffffff : 0xff5400, 10.0 * intensity, 0.52, 0);

      const puffCount = Math.min(12, Math.round(7 * intensity));
      for (let i = 0; i < puffCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const horiz = (7 + Math.random() * 16) * intensity;
        const vy = (11 + Math.random() * 20) * intensity;
        const pColor = overWater
          ? (i % 2 === 0 ? 0xe6fbff : 0x90e0ef)
          : (i < 3 ? 0x26201d : (i % 2 === 0 ? 0xff5400 : 0xffb703));
        const life = overWater ? 0.85 : (i < 3 ? 1.15 : 0.76);
        this.spawnParticle(pos, pColor, (0.95 + Math.random() * 0.85) * intensity, life, vy, Math.cos(ang) * horiz, Math.sin(ang) * horiz, 18);
      }

      if (!overWater && worldBuilder && this.scene) {
        worldBuilder.spawnEarthBurst(pos.x, pos.y + 0.4, pos.z, this.scene, blastDir, Math.min(1.6, intensity));
      }
    },

    spawnMeleeArc(playerPos, rotY, step) {
      if (!this._arcPool.length) return;
      const colors = [0xfff3b0, 0x72efdd, 0xffbe0b, 0xff5400];
      const a = this._acquire(this._arcPool);
      a.active = true;
      a.life = 0.22;
      a.maxLife = 0.22;
      a.baseScale = step === 4 ? 1.55 : (step === 3 ? 1.25 : 0.95);
      a.spin = step % 2 === 0 ? -9 : 9;
      a.mat.color.setHex(colors[(step - 1) % colors.length]);
      a.mat.opacity = 0.92;
      const fwdX = Math.sin(rotY), fwdZ = Math.cos(rotY);
      a.mesh.position.set(playerPos.x + fwdX * 1.35, playerPos.y + (step === 3 ? 2.45 : 2.05), playerPos.z + fwdZ * 1.35);
      a.mesh.rotation.order = 'YXZ';
      a.mesh.rotation.y = rotY;
      if (step === 1) { a.mesh.rotation.x = Math.PI / 2 + 0.25; a.mesh.rotation.z = -0.5; }
      else if (step === 2) { a.mesh.rotation.x = Math.PI / 2 - 0.28; a.mesh.rotation.z = 0.5; }
      else if (step === 3) { a.mesh.rotation.x = Math.PI / 2 + 0.45; a.mesh.rotation.z = 0.0; }
      else { a.mesh.rotation.x = 0.15; a.mesh.rotation.z = Math.PI / 2; }
      a.mesh.scale.setScalar(a.baseScale);
      a.mesh.visible = true;
    },

    spawnNimbusWisp(pos, scale = 2.2, life = 0.65, vx = 0, vy = 0.4, vz = 0) {
      if (!this._wispPool.length) return;
      const w = this._acquire(this._wispPool);
      w.active = true;
      w.life = life;
      w.maxLife = life;
      w.scale = scale;
      w.vx = vx;
      w.vy = vy;
      w.vz = vz;
      w.mat.opacity = 0.68;
      w.sp.position.copy(pos);
      w.sp.scale.set(scale, scale * 0.72, 1);
      w.sp.visible = true;
    },

    spawnLightningArc(startPos, endPos, colorHex = 0x90f8ff, duration = 0.14, jitter = 1.15) {
      if (!this._lightningPool.length) return;
      const l = this._acquire(this._lightningPool);
      l.active = true;
      l.life = duration;
      l.maxLife = duration;
      l.mat.color.setHex(colorHex);
      l.mat.opacity = 0.96;

      const attr = l.geo.attributes.position;
      const pts = 7;
      for (let i = 0; i < pts; i++) {
        const u = i / (pts - 1);
        const midEnv = Math.sin(u * Math.PI); // 0 at endpoints, 1 in middle
        const x = startPos.x + (endPos.x - startPos.x) * u + (Math.random() - 0.5) * jitter * midEnv;
        const y = startPos.y + (endPos.y - startPos.y) * u + (Math.random() - 0.5) * jitter * midEnv;
        const z = startPos.z + (endPos.z - startPos.z) * u + (Math.random() - 0.5) * jitter * midEnv;
        attr.setXYZ(i, x, y, z);
      }
      attr.needsUpdate = true;
      l.line.visible = true;
    },

    spawnDamagePopup(worldPos, text, colorStr = '#ffe066', scale = 3.4) {
      if (!this._popupPool.length) return;
      const pop = this._acquire(this._popupPool);
      pop.active = true;
      pop.life = 0.85;
      pop.maxLife = 0.85;
      pop.baseScale = scale;
      pop.vy = 3.8;

      const ctx = pop.ctx;
      ctx.clearRect(0, 0, pop.cv.width, pop.cv.height);
      ctx.font = '1000 italic 48px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#18100a';
      ctx.strokeText(text, 128, 50);
      ctx.fillStyle = colorStr;
      ctx.fillText(text, 128, 50);
      pop.tex.needsUpdate = true;

      pop.mat.opacity = 1.0;
      pop.sp.position.set(
        worldPos.x + (Math.random() - 0.5) * 1.4,
        worldPos.y + 3.2,
        worldPos.z + (Math.random() - 0.5) * 1.4
      );
      pop.sp.scale.set(scale, scale * 0.375, 1);
      pop.sp.visible = true;
    },

    update(dt) {
      let active = 0;

      // 1. Particles
      for (let i = 0; i < this._particlePool.length; i++) {
        const p = this._particlePool[i];
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          p.mesh.visible = false;
        } else {
          active++;
          if (p.gravity) p.vy -= p.gravity * dt;
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
          const r = p.life / p.maxLife;
          p.mesh.scale.setScalar(Math.max(0.01, r * p.scale));
          p.mat.opacity = r * 0.85;
        }
      }

      // 2. Shockwave Rings
      for (let i = 0; i < this._ringPool.length; i++) {
        const sw = this._ringPool[i];
        if (!sw.active) continue;
        sw.life -= dt;
        if (sw.life <= 0) {
          sw.active = false;
          sw.mesh.visible = false;
        } else {
          active++;
          const prog = 1 - sw.life / sw.maxLife;
          const ease = 1 - Math.pow(1 - prog, 2);
          sw.mesh.scale.setScalar(1 + ease * sw.maxScale);
          sw.mat.opacity = (1 - prog) * 0.88;
        }
      }

      // 3. Fireballs
      for (let i = 0; i < this._fireballPool.length; i++) {
        const fb = this._fireballPool[i];
        if (!fb.active) continue;
        fb.life -= dt;
        if (fb.life <= 0) {
          fb.active = false;
          fb.mesh.visible = false;
        } else {
          active++;
          const prog = 1 - fb.life / fb.maxLife;
          const easeOut = 1 - Math.pow(1 - prog, 3);
          fb.mesh.scale.setScalar(THREE.MathUtils.lerp(fb.startScale, fb.endScale, easeOut));
          fb.mat.opacity = fb.startOp * (1 - prog * prog);
        }
      }

      // 4. Melee Arcs
      for (let i = 0; i < this._arcPool.length; i++) {
        const ma = this._arcPool[i];
        if (!ma.active) continue;
        ma.life -= dt;
        if (ma.life <= 0) {
          ma.active = false;
          ma.mesh.visible = false;
        } else {
          active++;
          const prog = 1 - ma.life / ma.maxLife;
          ma.mesh.scale.setScalar(ma.baseScale * (1 + prog * 0.45));
          ma.mesh.rotation.z += ma.spin * dt;
          ma.mat.opacity = (1 - prog) * 0.92;
        }
      }

      // 5. Cloud Wisps
      for (let i = 0; i < this._wispPool.length; i++) {
        const nw = this._wispPool[i];
        if (!nw.active) continue;
        nw.life -= dt;
        if (nw.life <= 0) {
          nw.active = false;
          nw.sp.visible = false;
        } else {
          active++;
          nw.sp.position.x += nw.vx * dt;
          nw.sp.position.y += nw.vy * dt;
          nw.sp.position.z += nw.vz * dt;
          const prog = 1 - nw.life / nw.maxLife;
          const s = nw.scale * (1 + prog * 0.9);
          nw.sp.scale.set(s, s * 0.72, 1);
          nw.mat.opacity = (1 - prog) * (1 - prog) * 0.68;
        }
      }

      // 6. 3D Ki Lightning Bolts
      for (let i = 0; i < this._lightningPool.length; i++) {
        const l = this._lightningPool[i];
        if (!l.active) continue;
        l.life -= dt;
        if (l.life <= 0) {
          l.active = false;
          l.line.visible = false;
        } else {
          active++;
          l.mat.opacity = l.life / l.maxLife;
        }
      }

      // 7. Floating Combat Damage Popups
      for (let i = 0; i < this._popupPool.length; i++) {
        const pop = this._popupPool[i];
        if (!pop.active) continue;
        pop.life -= dt;
        if (pop.life <= 0) {
          pop.active = false;
          pop.sp.visible = false;
        } else {
          active++;
          const prog = 1 - pop.life / pop.maxLife;
          pop.sp.position.y += pop.vy * (1 - prog * 0.65) * dt;
          const popScale = pop.baseScale * (prog < 0.16 ? (0.65 + (prog / 0.16) * 0.55) : (1.2 - prog * 0.25));
          pop.sp.scale.set(popScale, popScale * 0.375, 1);
          pop.mat.opacity = prog > 0.62 ? Math.max(0, 1 - (prog - 0.62) / 0.38) : 1.0;
        }
      }

      this.activeCount = active;
    }
  };

  if (global.Game && global.Game.Views) {
    global.Game.Views.VfxView = VfxEngine;
  }
  global.VfxEngine = VfxEngine;
})(window);
