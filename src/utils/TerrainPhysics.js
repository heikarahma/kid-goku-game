/* =====================================================================
   TERRAIN MATH & 3D SLIDING COLLISION (src/utils/TerrainPhysics.js)
   - Pure heightfield evaluation, triangle-exact terrain interpolation,
     surface normal/type queries, elevated platform ground checks, and
     smooth cylinder/box solid world collision resolution
   ===================================================================== */
(function (global) {
  'use strict';

  const TerrainPhysics = {
    getTerrainHeight(w, x, z) {
      let h = Math.sin(x * 0.0065) * Math.cos(z * 0.0065) * 20;
      h += Math.sin(x * 0.017 + 1.1) * Math.cos(z * 0.015) * 8;
      h += 12; // Base Mount Paozu elevation

      // Winding crystal river channel
      const riverCenter = z * 0.72 - 75 + Math.sin(z * 0.01) * 45;
      const riverDist = Math.abs(x - riverCenter);
      if (riverDist < 62 && x < 240) {
        const t = 1 - riverDist / 62;
        h -= t * t * 22;
      }

      // Eastern Tropical Sea / Lagoon around Kame House
      const seaDx = (x - 455) / 230;
      const seaDz = (z + 180) / 245;
      const seaD = Math.hypot(seaDx, seaDz);
      if (seaD < 1.25) {
        const seaFactor = Math.max(0, Math.min(1, 1 - (seaD - 0.55) / 0.7));
        h = h * (1 - seaFactor) + (-6.5) * seaFactor;
      }

      // Flat-topped Karst Pillars
      for (let i = 0; i < w.pillars.length; i++) {
        const p = w.pillars[i];
        const d = Math.hypot(x - p.x, z - p.z);
        if (d < p.baseR) {
          if (d <= p.topR) {
            h = Math.max(h, 14 + p.height);
          } else {
            const u = (d - p.topR) / (p.baseR - p.topR);
            const s = 0.5 + 0.5 * Math.cos(u * Math.PI);
            h += p.height * Math.pow(s, 0.85);
          }
        }
      }

      // Smoothly blend flat zones for landmarks & Kame Island
      for (let i = 0; i < w.flatZones.length; i++) {
        const f = w.flatZones[i];
        const d = Math.hypot(x - f.x, z - f.z);
        if (d < f.blendR) {
          const blendW = d <= f.r ? 1 : 0.5 + 0.5 * Math.cos(((d - f.r) / (f.blendR - f.r)) * Math.PI);
          h = h * (1 - blendW) + f.targetY * blendW;
        }
      }

      // Outer mountain ring boundary
      const distFromOrigin = Math.hypot(x, z);
      if (distFromOrigin > w.playableRadius) {
        const edge = Math.min(1, (distFromOrigin - w.playableRadius) / 260);
        h += edge * edge * 145;
      }

      return Math.max(h, -9);
    },

    // Exact triangle-interpolated height matching the rendered PlaneGeometry triangles 1:1
    getRenderedTerrainHeight(w, x, z) {
      if (!w.terrainGrid) return this.getTerrainHeight(w, x, z);
      const half = w.worldSize * 0.5;
      const segs = w.terrainSegs;
      const cell = w.worldSize / segs;
      const gx = Math.max(0, Math.min(segs - 0.0001, (x + half) / cell));
      const gz = Math.max(0, Math.min(segs - 0.0001, (z + half) / cell));
      const ix = Math.floor(gx);
      const iz = Math.floor(gz);
      const fx = gx - ix;
      const fz = gz - iz;
      const stride = segs + 1;
      const g = w.terrainGrid;

      const hA = g[ix + stride * iz];
      const hB = g[ix + stride * (iz + 1)];
      const hC = g[(ix + 1) + stride * (iz + 1)];
      const hD = g[(ix + 1) + stride * iz];

      if (fx + fz <= 1) {
        return hA + fx * (hD - hA) + fz * (hB - hA);
      }
      return hC + (1 - fx) * (hB - hC) + (1 - fz) * (hD - hC);
    },

    getTerrainNormal(w, x, z, target = new THREE.Vector3()) {
      const eps = 1.2;
      const hL = this.getRenderedTerrainHeight(w, x - eps, z);
      const hR = this.getRenderedTerrainHeight(w, x + eps, z);
      const hD = this.getRenderedTerrainHeight(w, x, z - eps);
      const hU = this.getRenderedTerrainHeight(w, x, z + eps);
      return target.set(hL - hR, 2 * eps, hD - hU).normalize();
    },

    // Walkable surface height including elevated structures (Korin Tower top, Altar Dais, Dock)
    getGroundHeight(w, x, z, actorY = 999) {
      let ground = this.getRenderedTerrainHeight(w, x, z);
      for (let i = 0; i < w.platforms.length; i++) {
        const plat = w.platforms[i];
        const inside = plat.shape === 'circle'
          ? Math.hypot(x - plat.x, z - plat.z) <= plat.r
          : (Math.abs(x - plat.x) <= plat.hx && Math.abs(z - plat.z) <= plat.hz);
        if (inside && actorY >= plat.y - 2.4 && plat.y > ground) {
          ground = plat.y;
        }
      }
      return ground;
    },

    getSurfaceType(w, x, z, y) {
      const rawTerrain = this.getRenderedTerrainHeight(w, x, z);
      const ground = this.getGroundHeight(w, x, z, y + 1.5);
      if (ground <= w.waterY + 0.15 && rawTerrain < w.waterY) return 'water';
      if (Math.hypot(x, z + 78) < 22 || Math.hypot(x + 145, z - 95) < 24 || y > 180 || (ground > rawTerrain + 0.4)) return 'stone';
      return 'grass';
    },

    resolveCollision(w, pos, actorRadius = 1.05, actorHeight = 3.6, vel = null) {
      const actorBottom = pos.y + 0.28;
      const actorTop = pos.y + actorHeight;

      const pushCylinder = (cx, cz, cr, minY, topY) => {
        if (actorBottom >= topY || actorTop <= minY) return;
        const dx = pos.x - cx;
        const dz = pos.z - cz;
        const minDist = cr + actorRadius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          const nx = dist > 0.0001 ? dx / dist : 1;
          const nz = dist > 0.0001 ? dz / dist : 0;
          const overlap = minDist - dist;
          pos.x += nx * overlap;
          pos.z += nz * overlap;
          if (vel) {
            const vn = vel.x * nx + vel.z * nz;
            if (vn < 0) {
              vel.x -= nx * vn;
              vel.z -= nz * vn;
            }
          }
        }
      };

      const pushBox = (bx, bz, hx, hz, minY, topY) => {
        if (actorBottom >= topY || actorTop <= minY) return;
        const closestX = Math.max(bx - hx, Math.min(pos.x, bx + hx));
        const closestZ = Math.max(bz - hz, Math.min(pos.z, bz + hz));
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < actorRadius * actorRadius) {
          if (distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const nz = dz / dist;
            const overlap = actorRadius - dist;
            pos.x += nx * overlap;
            pos.z += nz * overlap;
            if (vel) {
              const vn = vel.x * nx + vel.z * nz;
              if (vn < 0) {
                vel.x -= nx * vn;
                vel.z -= nz * vn;
              }
            }
          } else {
            const penX = (hx + actorRadius) - Math.abs(pos.x - bx);
            const penZ = (hz + actorRadius) - Math.abs(pos.z - bz);
            if (penX < penZ) {
              const s = pos.x >= bx ? 1 : -1;
              pos.x += s * penX;
              if (vel && vel.x * s < 0) vel.x = 0;
            } else {
              const s = pos.z >= bz ? 1 : -1;
              pos.z += s * penZ;
              if (vel && vel.z * s < 0) vel.z = 0;
            }
          }
        }
      };

      for (let i = 0; i < w.colliders.length; i++) {
        const c = w.colliders[i];
        if (c.shape === 'cylinder') {
          pushCylinder(c.x, c.z, c.r, c.minY, c.topY);
        } else {
          pushBox(c.x, c.z, c.hx, c.hz, c.minY, c.topY);
        }
      }

      for (let i = 0; i < w.trees.length; i++) {
        const t = w.trees[i];
        if (t.blasted) continue;
        const dx = pos.x - t.pos.x;
        const dz = pos.z - t.pos.z;
        if (Math.abs(dx) > 4.0 || Math.abs(dz) > 4.0) continue;
        pushCylinder(t.pos.x, t.pos.z, 0.92, t.groundY - 1, t.groundY + 7.5);
      }

      for (let i = 0; i < w.destructibles.length; i++) {
        const d = w.destructibles[i];
        if (d.destroyed) continue;
        const dx = pos.x - d.pos.x;
        const dz = pos.z - d.pos.z;
        if (Math.abs(dx) > 8.0 || Math.abs(dz) > 8.0) continue;
        const baseY = d.pos.y - d.radius * 0.85;
        const topY = d.pos.y + d.radius * 0.95;
        pushCylinder(d.pos.x, d.pos.z, d.radius * 0.86, baseY, topY);
      }
    }
  };

  if (global.Game && global.Game.Utils) {
    global.Game.Utils.TerrainPhysics = TerrainPhysics;
  }
})(window);
