/* =====================================================================
   DRAGON BALL OPEN WORLD BUILDER
   - Seamless Mount Paozu Terrain + Procedural Detail Textures
   - Landmarks: Goku's Hut, Ancient Dragon Altar, Kame House Island,
     Korin's Tower (climbable/landable summit!), Cherry Blossom Shrine
   - 7 Accurate-Star Dragon Balls, Destructible Boulders & Crates,
     Sky Boost Rings, Ambient Motes, and Detailed 3D Shenron Dragon
   ===================================================================== */
window.WorldBuilder = {
  worldSize: 2800,
  playableRadius: 1020,
  waterY: 0.5,
  cloudHeight: 175,

  // Landmarks & Platforms Registry
  landmarks: [
    { name: 'Rumah Gunung Paozu', x: -28, z: 48, icon: '🏠' },
    { name: 'Altar Naga Shenron', x: 0, z: -78, icon: '⛩️' },
    { name: 'Reruntuhan Kuno', x: -145, z: 95, icon: '🪨' },
    { name: 'Pulau Kame House', x: 440, z: -180, icon: '🏝️' },
    { name: 'Pilar Karst Barat', x: -165, z: -175, icon: '⛰️' },
    { name: 'Taman Sakura Utara', x: 0, z: -380, icon: '🌸' },
    { name: 'Menara Karin (Korin)', x: -360, z: -260, icon: '🗼' }
  ],

  platforms: [],
  colliders: [],
  trees: [],
  destructibles: [],
  debrisParticles: [],
  scorchMarks: [],
  skyRings: [],
  clouds: [],
  ambientMotes: [],
  dragonBalls: [],
  altarPedestals: [],
  chimneySmoke: [],

  // Sky / Weather / Shenron refs
  skyMat: null,
  sunDisc: null,
  waterMesh: null,
  waterMat: null,
  sakuraPetals: [],
  lanternFlames: [],
  campfireFlames: [],
  waterfallMats: [],
  waterfallMist: [],
  skyIslands: [],
  birds: [],
  jumpingFish: [],
  dinosaur: null,
  hoverPod: null,
  shenronGroup: null,
  shenronSegments: [],
  shenronHead: null,
  shenronJaw: null,
  shenronWhiskers: [],
  shenronLimbs: [],
  shenronFrontArms: null,
  shenronHindLegs: null,
  shenronBeam: null,
  summonOrbGroup: null,
  summonOrbs: [],
  shenronLight: null,
  stormFlashes: [],

  // Exact rendered terrain mesh cache for pixel-accurate foot/ground contact
  terrainSegs: 160,
  terrainGrid: null,

  // Flat-topped karst pillars & plateau definitions
  pillars: [
    { x: -125, z: -140, topR: 15, baseR: 36, height: 22 },  // Stepping stone plateau
    { x: -165, z: -175, topR: 22, baseR: 48, height: 54 },  // 5-Star Pillar
    { x: 210, z: -130, topR: 22, baseR: 54, height: 64 },   // Eastern Karst
    { x: 255, z: 225, topR: 26, baseR: 60, height: 82 },    // Southeast Spire
    { x: -235, z: 245, topR: 24, baseR: 56, height: 68 },   // Southwest Spire
    { x: 0, z: -380, topR: 48, baseR: 88, height: 42 },     // Sakura Plateau (6-Star)
    { x: -360, z: -260, topR: 40, baseR: 76, height: 26 },  // Korin Base Plateau
    { x: 390, z: 210, topR: 26, baseR: 62, height: 76 }
  ],

  // Smoothly flattened zones for buildings & spawn
  flatZones: [
    { x: 0, z: 28, r: 34, blendR: 68, targetY: 14 },        // Spawn & Goku Hut clearing
    { x: -28, z: 48, r: 22, blendR: 46, targetY: 14 },      // Goku Hut
    { x: 0, z: -78, r: 26, blendR: 56, targetY: 14 },       // Dragon Altar
    { x: -145, z: 95, r: 28, blendR: 54, targetY: 11 },     // Ancient Ruins
    { x: 440, z: -180, r: 46, blendR: 88, targetY: 6.5 }    // Kame House Island!
  ],

  getTerrainHeight(x, z) {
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
    for (let i = 0; i < this.pillars.length; i++) {
      const p = this.pillars[i];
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
    for (let i = 0; i < this.flatZones.length; i++) {
      const f = this.flatZones[i];
      const d = Math.hypot(x - f.x, z - f.z);
      if (d < f.blendR) {
        const w = d <= f.r ? 1 : 0.5 + 0.5 * Math.cos(((d - f.r) / (f.blendR - f.r)) * Math.PI);
        h = h * (1 - w) + f.targetY * w;
      }
    }

    // Outer mountain ring boundary
    const distFromOrigin = Math.hypot(x, z);
    if (distFromOrigin > this.playableRadius) {
      const edge = Math.min(1, (distFromOrigin - this.playableRadius) / 260);
      h += edge * edge * 145;
    }

    return Math.max(h, -9);
  },

  // Exact triangle-interpolated height matching the rendered PlaneGeometry triangles 1:1
  getRenderedTerrainHeight(x, z) {
    if (!this.terrainGrid) return this.getTerrainHeight(x, z);
    const half = this.worldSize * 0.5;
    const segs = this.terrainSegs;
    const cell = this.worldSize / segs;
    const gx = Math.max(0, Math.min(segs - 0.0001, (x + half) / cell));
    const gz = Math.max(0, Math.min(segs - 0.0001, (z + half) / cell));
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const fx = gx - ix;
    const fz = gz - iz;
    const stride = segs + 1;
    const g = this.terrainGrid;

    const hA = g[ix + stride * iz];
    const hB = g[ix + stride * (iz + 1)];
    const hC = g[(ix + 1) + stride * (iz + 1)];
    const hD = g[(ix + 1) + stride * iz];

    // Three.js PlaneGeometry splits quad into (a, b, d) when fx + fz <= 1, and (b, c, d) when fx + fz > 1
    if (fx + fz <= 1) {
      return hA + fx * (hD - hA) + fz * (hB - hA);
    }
    return hC + (1 - fx) * (hB - hC) + (1 - fz) * (hD - hC);
  },

  getTerrainNormal(x, z, target = new THREE.Vector3()) {
    const eps = 1.2;
    const hL = this.getRenderedTerrainHeight(x - eps, z);
    const hR = this.getRenderedTerrainHeight(x + eps, z);
    const hD = this.getRenderedTerrainHeight(x, z - eps);
    const hU = this.getRenderedTerrainHeight(x, z + eps);
    return target.set(hL - hR, 2 * eps, hD - hU).normalize();
  },

  // Returns walkable surface height including elevated structures (Korin Tower top, Altar Dais, Dock)
  getGroundHeight(x, z, actorY = 999) {
    let ground = this.getRenderedTerrainHeight(x, z);
    for (let i = 0; i < this.platforms.length; i++) {
      const plat = this.platforms[i];
      let inside = false;
      if (plat.shape === 'circle') {
        inside = Math.hypot(x - plat.x, z - plat.z) <= plat.r;
      } else {
        inside = Math.abs(x - plat.x) <= plat.hx && Math.abs(z - plat.z) <= plat.hz;
      }
      if (inside && actorY >= plat.y - 2.4 && plat.y > ground) {
        ground = plat.y;
      }
    }
    return ground;
  },

  getSurfaceType(x, z, y) {
    const rawTerrain = this.getRenderedTerrainHeight(x, z);
    const ground = this.getGroundHeight(x, z, y + 1.5);
    if (ground <= this.waterY + 0.15 && rawTerrain < this.waterY) return 'water';
    // Stone around altar, ruins, stepping stones, or tower top
    if (Math.hypot(x, z + 78) < 22 || Math.hypot(x + 145, z - 95) < 24 || y > 180 || (ground > rawTerrain + 0.4)) return 'stone';
    return 'grass';
  },

  addCylinderCollider(x, z, r, minY, topY) {
    this.colliders.push({ shape: 'cylinder', x, z, r, minY, topY });
  },

  addBoxCollider(x, z, hx, hz, minY, topY) {
    this.colliders.push({ shape: 'box', x, z, hx, hz, minY, topY });
  },

  // Smooth sliding solid 3D collision resolution (prevents walking/flying through buildings, trees, boulders & props!)
  resolveCollision(pos, actorRadius = 1.05, actorHeight = 3.6, vel = null) {
    const actorBottom = pos.y + 0.28; // Allow stepping over tiny lip (<28cm)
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
          // Center inside box: push out along shallowest axis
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

    // 1. Static solid world colliders (Houses, Pillars, Korin Tower, Ruins, Hover-Pod, Dinosaur, Landscape Rocks)
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (c.shape === 'cylinder') {
        pushCylinder(c.x, c.z, c.r, c.minY, c.topY);
      } else {
        pushBox(c.x, c.z, c.hx, c.hz, c.minY, c.topY);
      }
    }

    // 2. Dynamic Forest & Sakura Tree Trunks (solid unless blasted by Kamehameha!)
    for (let i = 0; i < this.trees.length; i++) {
      const t = this.trees[i];
      if (t.blasted) continue;
      const dx = pos.x - t.pos.x;
      const dz = pos.z - t.pos.z;
      if (Math.abs(dx) > 4.0 || Math.abs(dz) > 4.0) continue;
      pushCylinder(t.pos.x, t.pos.z, 0.92, t.groundY - 1, t.groundY + 7.5);
    }

    // 3. Dynamic Destructible Boulders & Crates (solid until shattered!)
    for (let i = 0; i < this.destructibles.length; i++) {
      const d = this.destructibles[i];
      if (d.destroyed) continue;
      const dx = pos.x - d.pos.x;
      const dz = pos.z - d.pos.z;
      if (Math.abs(dx) > 8.0 || Math.abs(dz) > 8.0) continue;
      const baseY = d.pos.y - d.radius * 0.85;
      const topY = d.pos.y + d.radius * 0.95;
      pushCylinder(d.pos.x, d.pos.z, d.radius * 0.86, baseY, topY);
    }
  },

  _createGrassTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e5eedb';
    ctx.fillRect(0, 0, 256, 256);
    // Soft painterly ground patches
    for (let i = 0; i < 48; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const r = 14 + Math.random() * 26;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      const v = 212 + Math.floor(Math.random() * 34);
      g.addColorStop(0, `rgba(${v - 14}, ${v}, ${v - 20}, 0.32)`);
      g.addColorStop(1, 'rgba(220, 235, 210, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Crisp anime grass blade strokes
    for (let i = 0; i < 2800; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const shade = 200 + Math.floor(Math.random() * 52);
      ctx.fillStyle = `rgb(${shade - 12}, ${shade}, ${shade - 18})`;
      ctx.fillRect(x, y, 1.5 + Math.random() * 2.5, 2.5 + Math.random() * 4.5);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(48, 48);
    return tex;
  },

  _createWoodTexture() {
    if (this._woodTex) return this._woodTex;
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 16) {
      ctx.fillStyle = 'rgba(42, 22, 8, 0.32)';
      ctx.fillRect(0, y, 128, 2);
      for (let i = 0; i < 14; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(165, 114, 62, 0.25)' : 'rgba(65, 38, 16, 0.22)';
        ctx.fillRect(Math.random() * 128, y + 2 + Math.random() * 12, 18 + Math.random() * 36, 1.5);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    this._woodTex = tex;
    return tex;
  },

  _createStoneTexture() {
    if (this._stoneTex) return this._stoneTex;
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#9aa1a8';
    ctx.fillRect(0, 0, 128, 128);
    for (let row = 0; row < 4; row++) {
      const y = row * 32;
      const offset = (row % 2) * 32;
      for (let col = -1; col < 3; col++) {
        const x = col * 64 + offset;
        const shade = 138 + Math.floor(Math.random() * 36);
        ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 8})`;
        ctx.fillRect(x + 2, y + 2, 60, 28);
        ctx.strokeStyle = 'rgba(40, 46, 52, 0.45)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, 62, 30);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    this._stoneTex = tex;
    return tex;
  },

  _createKameSignTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 96;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff9f0';
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = '#d93829';
    ctx.lineWidth = 8;
    ctx.strokeRect(5, 5, 246, 86);
    ctx.fillStyle = '#d93829';
    ctx.font = '900 34px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KAME HOUSE', 128, 50);
    return new THREE.CanvasTexture(c);
  },

  _createAltarRuneTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(255, 212, 74, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(128, 128, 108, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(128, 128, 86, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
      ctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
      ctx.stroke();
    }
    return new THREE.CanvasTexture(c);
  },

  _createStarShape(outerR, innerR) {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = (i % 2 === 0) ? outerR : innerR;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    shape.closePath();
    return shape;
  },

  build(scene) {
    this._buildSkyDome(scene);
    this._buildTerrain(scene);
    this._buildLandmarks(scene);
    this._buildExpandedOpenWorld(scene);
    this._buildSkyIslandsAndWaterfall(scene);
    this._buildTreesAndFoliage(scene);
    this._buildWildlife(scene);
    this._buildCloudsAndMotes(scene);
    this._buildDestructibles(scene);
    this._buildSkyRings(scene);
    this._buildDragonBalls(scene);
    this._buildShenron(scene);
  },

  _buildSkyDome(scene) {
    const skyGeo = new THREE.SphereGeometry(2200, 36, 28);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x1668d6) },
        midColor: { value: new THREE.Color(0x5ebcf5) },
        bottomColor: { value: new THREE.Color(0xd8f3ff) },
        sunDir: { value: new THREE.Vector3(600, 920, -650).normalize() },
        stormBlend: { value: 0.0 },
        lightning: { value: 0.0 },
        uTime: { value: 0.0 }
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        uniform vec3 sunDir;
        uniform float stormBlend;
        uniform float lightning;
        uniform float uTime;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 dayCol = mix(bottomColor, midColor, smoothstep(0.0, 0.25, h));
          dayCol = mix(dayCol, topColor, smoothstep(0.22, 0.85, h));

          // Warm atmospheric sun glow & corona
          float sunAmt = max(dot(dir, sunDir), 0.0);
          dayCol += vec3(1.0, 0.92, 0.72) * pow(sunAmt, 8.0) * 0.28;
          dayCol += vec3(1.0, 0.98, 0.88) * pow(sunAmt, 96.0) * 0.75;

          // Subtle high-altitude wispy sky streaks
          float wisp = sin(dir.x * 11.0 + uTime * 0.08) * cos(dir.z * 9.0 - uTime * 0.06);
          float wispMask = smoothstep(0.12, 0.55, h) * (1.0 - smoothstep(0.55, 0.92, h));
          dayCol = mix(dayCol, vec3(0.95, 0.98, 1.0), clamp(wisp * 0.09, 0.0, 0.14) * wispMask);

          vec3 stormBottom = vec3(0.06, 0.13, 0.14);
          vec3 stormTop = vec3(0.015, 0.01, 0.06);
          vec3 stormCol = mix(stormBottom, stormTop, smoothstep(0.0, 0.72, h));
          stormCol += vec3(0.85, 0.95, 0.75) * lightning * (0.25 + 0.55 * (1.0 - h));

          gl_FragColor = vec4(mix(dayCol, stormCol, stormBlend), 1.0);
        }
      `
    });
    const skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    scene.add(skyDome);

    // Radiant Sun Disc + Soft Atmospheric Corona Halo
    this.sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(88, 32),
      new THREE.MeshBasicMaterial({ color: 0xfffce0, transparent: true, opacity: 0.96, fog: false })
    );
    this.sunDisc.position.set(600, 920, -650);
    this.sunDisc.lookAt(0, 0, 0);
    scene.add(this.sunDisc);

    this.sunHalo = new THREE.Mesh(
      new THREE.CircleGeometry(195, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffe89e,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
      })
    );
    this.sunHalo.position.set(596, 915, -646);
    this.sunHalo.lookAt(0, 0, 0);
    scene.add(this.sunHalo);
  },

  _buildTerrain(scene) {
    const segs = this.terrainSegs;
    const terrainGeo = new THREE.PlaneGeometry(this.worldSize, this.worldSize, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    this.terrainGrid = new Float32Array(pos.count);

    const cGrass = new THREE.Color(0x5ab83a);
    const cMeadow = new THREE.Color(0x74cc46);
    const cHigh = new THREE.Color(0x8bd455);
    const cRock = new THREE.Color(0x8b765b);
    const cCliff = new THREE.Color(0x72614b);
    const cSand = new THREE.Color(0xe6cf8e);
    const cPath = new THREE.Color(0xc99c62);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = this.getTerrainHeight(x, z);
      pos.setY(i, y);
      this.terrainGrid[i] = y;

      let c = ((Math.sin(x * 0.04) + Math.cos(z * 0.04)) > 0.2) ? cMeadow : cGrass;

      // Sandy beaches near water
      if (y < 2.6) c = cSand;
      else if (y > 85) c = cCliff;
      else if (y > 46) {
        // Check if on flat plateau top vs cliff wall
        const hDx = Math.abs(this.getTerrainHeight(x + 4, z) - y);
        const hDz = Math.abs(this.getTerrainHeight(x, z + 4) - y);
        c = (hDx + hDz > 2.2) ? cRock : cHigh;
      }

      // Dirt trail from Goku's Hut -> Spawn -> Dragon Altar
      if (Math.abs(x) < 6 && z < 48 && z > -78) {
        c = cPath;
      }

      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      map: this._createGrassTexture()
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    // Animated Stylized Anime Ocean & River Water Shader
    this.waterMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0.0 },
        uStorm: { value: 0.0 },
        uSunDir: { value: new THREE.Vector3(0.45, 0.78, 0.38).normalize() },
        uDeepColor: { value: new THREE.Color(0x0b7cc0) },
        uShallowColor: { value: new THREE.Color(0x32d4f0) },
        uFoamColor: { value: new THREE.Color(0xe6fbff) }
      },
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float w1 = sin(wp.x * 0.09 + uTime * 1.9) * cos(wp.z * 0.08 + uTime * 1.4) * 0.14;
          float w2 = sin(wp.x * 0.21 - uTime * 2.4 + wp.z * 0.16) * 0.06;
          wp.y += w1 + w2;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uStorm;
        uniform vec3 uSunDir;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uFoamColor;
        varying vec3 vWorldPos;
        void main() {
          vec2 p = vWorldPos.xz;
          float r1 = sin(p.x * 0.28 + uTime * 2.1 + sin(p.y * 0.18 + uTime));
          float r2 = cos(p.y * 0.34 - uTime * 1.7 + cos(p.x * 0.22 - uTime * 0.9));
          float wave = (r1 + r2) * 0.5;

          // Approximate animated surface normal for specular sun shimmer
          vec3 N = normalize(vec3(
            cos(p.x * 0.28 + uTime * 2.1) * 0.11,
            1.0,
            sin(p.y * 0.34 - uTime * 1.7) * 0.11
          ));
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 H = normalize(uSunDir + V);
          float spec = pow(max(dot(N, H), 0.0), 64.0);
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

          vec3 col = mix(uDeepColor, uShallowColor, 0.42 + 0.35 * wave + fresnel * 0.35);
          // Crisp stylized caustic highlight bands
          float caustic = smoothstep(0.62, 0.95, wave);
          col = mix(col, uFoamColor, caustic * 0.28);
          col += vec3(1.0, 0.97, 0.85) * spec * (1.0 - uStorm * 0.75) * 0.95;

          // Darken during Shenron summoning storm
          col = mix(col, vec3(0.05, 0.16, 0.22), uStorm * 0.68);
          float distFade = clamp(length(cameraPosition - vWorldPos) / 1400.0, 0.0, 1.0);
          col = mix(col, mix(vec3(0.65, 0.85, 0.98), vec3(0.07, 0.05, 0.14), uStorm), distFade * 0.65);

          gl_FragColor = vec4(col, 0.82);
        }
      `
    });
    this.waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(this.worldSize, this.worldSize, 64, 64).rotateX(-Math.PI / 2),
      this.waterMat
    );
    this.waterMesh.position.y = this.waterY;
    scene.add(this.waterMesh);
  },

  _buildLandmarks(scene) {
    /* 1. GOKU & GRANDPA GOHAN'S HUT (-28, 14, 48) */
    const hut = new THREE.Group();
    const hutY = this.getTerrainHeight(-28, 48);
    hut.position.set(-28, hutY, 48);
    hut.rotation.y = 0.55;

    const wallMat = new THREE.MeshLambertMaterial({ color: 0xf4ebd0 });
    const roofMat = new THREE.MeshPhongMaterial({ color: 0xd94b2b, shininess: 24 });
    const woodMat = new THREE.MeshLambertMaterial({ color: 0xc29364, map: this._createWoodTexture() });
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffe484 });

    // Stone foundation ring
    const hutBase = new THREE.Mesh(
      new THREE.CylinderGeometry(6.8, 7.2, 0.75, 20),
      new THREE.MeshLambertMaterial({ color: 0x9aa0a6, map: this._createStoneTexture() })
    );
    hutBase.position.y = 0.35;
    hutBase.receiveShadow = true;
    hut.add(hutBase);

    const body = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.6, 5.2, 20), wallMat);
    body.position.y = 3.0;
    body.castShadow = true;
    body.receiveShadow = true;
    hut.add(body);

    const roof = new THREE.Mesh(new THREE.SphereGeometry(6.9, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), roofMat);
    roof.position.y = 5.25;
    roof.castShadow = true;
    hut.add(roof);

    // Decorative roof finial cap
    const roofCap = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 0.7, 12), woodMat);
    roofCap.position.y = 12.1;
    hut.add(roofCap);

    // Cozy front porch awning & timber posts
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.32, 2.6), roofMat);
    porchRoof.position.set(0, 4.3, 7.4);
    porchRoof.rotation.x = 0.22;
    porchRoof.castShadow = true;
    hut.add(porchRoof);
    [-1.85, 1.85].forEach(px => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 4.1, 8), woodMat);
      post.position.set(px, 2.05, 8.3);
      post.castShadow = true;
      hut.add(post);
    });
    // Hanging warm porch lantern
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
    lantern.position.set(1.5, 3.65, 8.1);
    hut.add(lantern);
    this.lanternFlames.push(lantern);

    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.75, 3.4, 8), new THREE.MeshLambertMaterial({ color: 0x8f8a82 }));
    chimney.position.set(2.5, 9.6, -1.5);
    hut.add(chimney);

    // Chimney smoke puffs
    for (let i = 0; i < 6; i++) {
      const puff = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.65 + i * 0.12, 0),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })
      );
      puff.position.set(-28 + 2.5, hutY + 11.5 + i * 1.8, 48 - 1.5);
      puff.userData = { baseX: -28 + 2.5, baseY: hutY + 11.2, baseZ: 48 - 1.5, phase: i * 1.1 };
      scene.add(puff);
      this.chimneySmoke.push(puff);
    }

    const door = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.6, 0.5), woodMat);
    door.position.set(0, 1.8, 6.4);
    hut.add(door);

    [-3.8, 3.8].forEach(wx => {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 0.4), winMat);
      win.position.set(wx, 2.9, 5.4);
      win.rotation.y = wx < 0 ? -0.55 : 0.55;
      hut.add(win);
    });

    // Small Grandpa Gohan Shrine behind Goku's Hut (-38, 62)
    const shrineBase = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.1, 4.4), new THREE.MeshLambertMaterial({ color: 0x9b9589 }));
    shrineBase.position.set(-10, 0.55, 14);
    hut.add(shrineBase);
    scene.add(hut);
    this.addCylinderCollider(-28, 48, 7.0, hutY - 1, hutY + 11.5);

    /* 2. ANCIENT DRAGON ALTAR (0, 14, -78) */
    const altar = new THREE.Group();
    const altarY = this.getTerrainHeight(0, -78);
    altar.position.set(0, altarY, -78);

    const stoneMat = new THREE.MeshLambertMaterial({ color: 0xb6bcc2, map: this._createStoneTexture() });
    const darkStoneMat = new THREE.MeshLambertMaterial({ color: 0x7a828a, map: this._createStoneTexture() });

    const dais1 = new THREE.Mesh(new THREE.CylinderGeometry(16, 18, 1.2, 28), stoneMat);
    dais1.position.y = 0.6;
    dais1.receiveShadow = true;
    const dais2 = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 13, 1.0, 28), darkStoneMat);
    dais2.position.y = 1.6;
    dais2.receiveShadow = true;
    altar.add(dais1, dais2);

    // Sacred glowing golden rune circle inscribed on top of the Altar Dais
    const runeDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(18.5, 18.5).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: this._createAltarRuneTexture(),
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    runeDisc.position.y = 2.13;
    altar.add(runeDisc);
    this.altarRuneDisc = runeDisc;

    this.platforms.push({ shape: 'circle', x: 0, z: -78, r: 12, y: altarY + 2.1 });
    this.platforms.push({ shape: 'circle', x: 0, z: -78, r: 17, y: altarY + 1.2 });

    // 7 Stone Pedestals in a sacred ring
    this.altarPedestals = [];
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(ang) * 7.8;
      const pz = Math.sin(ang) * 7.8;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 1.6, 10), stoneMat);
      ped.position.set(px, 2.7, pz);
      ped.castShadow = true;
      altar.add(ped);

      const orbSlot = new THREE.Mesh(
        new THREE.SphereGeometry(0.65, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0x3b4248, transparent: true, opacity: 0.45 })
      );
      orbSlot.position.set(px, 3.85, pz);
      altar.add(orbSlot);
      this.altarPedestals.push(orbSlot);
    }

    // Ancient Torii-style Gate Pillars & Sacred Lanterns framing the Altar
    [-12, 12].forEach(px => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 13.5, 12), stoneMat);
      col.position.set(px, 6.75, -10);
      col.castShadow = true;
      altar.add(col);

      // Flanking stone lanterns with flickering spirit flames
      const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 2.8, 8), darkStoneMat);
      lBase.position.set(px * 0.95, 2.5, 11.5);
      const lFlame = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.45, 0),
        new THREE.MeshBasicMaterial({ color: 0xffd166 })
      );
      lFlame.position.set(px * 0.95, 4.35, 11.5);
      altar.add(lBase, lFlame);
      this.lanternFlames.push(lFlame);
      this.addCylinderCollider(px, -78 - 10, 1.45, altarY, altarY + 14);
      this.addCylinderCollider(px * 0.95, -78 + 11.5, 0.95, altarY, altarY + 4.8);
    });
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(28.5, 1.6, 2.4), darkStoneMat);
    lintel.position.set(0, 12.8, -10);
    lintel.castShadow = true;
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(31.5, 1.1, 3.0), new THREE.MeshLambertMaterial({ color: 0xd93829 }));
    topBeam.position.set(0, 14.1, -10);
    topBeam.castShadow = true;
    altar.add(lintel, topBeam);
    scene.add(altar);

    /* 3. ANCIENT STONE RUINS (-145, 11, 95) */
    const ruins = new THREE.Group();
    const ruinY = this.getTerrainHeight(-145, 95);
    ruins.position.set(-145, ruinY, 95);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const h = 6 + (i % 3) * 3.5;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, h, 8), stoneMat);
      pillar.position.set(Math.cos(a) * 14, h / 2, Math.sin(a) * 14);
      pillar.rotation.z = (i % 2 === 0 ? 0.06 : -0.04);
      pillar.castShadow = true;
      ruins.add(pillar);
      this.addCylinderCollider(-145 + Math.cos(a) * 14, 95 + Math.sin(a) * 14, 1.5, ruinY - 1, ruinY + h);
    }
    scene.add(ruins);

    /* 4. KAME HOUSE ISLAND (440, 6.5, -180) */
    const kame = new THREE.Group();
    const kameY = this.getTerrainHeight(440, -180);
    kame.position.set(440, kameY, -180);

    const pinkWall = new THREE.MeshLambertMaterial({ color: 0xff8fab });
    const redRoof = new THREE.MeshLambertMaterial({ color: 0xd93829 });
    const whiteMat = new THREE.MeshLambertMaterial({ color: 0xf8f9fa });

    const kBody = new THREE.Mesh(new THREE.BoxGeometry(14, 7.5, 11), pinkWall);
    kBody.position.set(0, 3.75, 0);
    kBody.castShadow = true;
    kBody.receiveShadow = true;
    kame.add(kBody);

    const kRoof = new THREE.Mesh(new THREE.ConeGeometry(10.5, 5.2, 4), redRoof);
    kRoof.rotation.y = Math.PI / 4;
    kRoof.position.set(0, 10.0, 0);
    kRoof.castShadow = true;
    kame.add(kRoof);

    const kDoor = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.2, 0.4), woodMat);
    kDoor.position.set(0, 2.1, 5.6);
    kame.add(kDoor);

    // Framed coastal windows on Kame House
    const kWinMat = new THREE.MeshBasicMaterial({ color: 0xb8f2ff });
    [-4.3, 4.3].forEach(wx => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.1, 0.35), whiteMat);
      frame.position.set(wx, 3.6, 5.55);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.55, 0.42), kWinMat);
      glass.position.set(wx, 3.6, 5.58);
      kame.add(frame, glass);
    });

    const kSignMat = new THREE.MeshBasicMaterial({ map: this._createKameSignTexture() });
    const kSign = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.1, 0.4), [whiteMat, whiteMat, whiteMat, whiteMat, kSignMat, whiteMat]);
    kSign.position.set(0, 6.2, 5.75);
    kame.add(kSign);

    // Beach Umbrella & Lounge Mat on Kame Island shore
    const umbPole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.4, 8), whiteMat);
    umbPole.position.set(11, 2.1, 12);
    umbPole.rotation.z = 0.12;
    const umbTop = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.15, 10), new THREE.MeshLambertMaterial({ color: 0xffbe0b }));
    umbTop.position.set(10.7, 4.4, 12);
    umbTop.rotation.z = 0.12;
    umbTop.castShadow = true;
    const towel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 4.2), new THREE.MeshLambertMaterial({ color: 0x00b4d8 }));
    towel.position.set(11.6, 0.08, 12.6);
    kame.add(umbPole, umbTop, towel);

    // Wooden Pier Dock extending over water with sturdy pilings
    const dock = new THREE.Mesh(new THREE.BoxGeometry(6, 0.8, 22), woodMat);
    dock.position.set(0, -4.4, 34);
    dock.receiveShadow = true;
    kame.add(dock);
    [-2.5, 2.5].forEach(dx => {
      [25, 34, 43].forEach(dz => {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 7.2, 8), woodMat);
        pile.position.set(dx, -6.5, dz);
        kame.add(pile);
      });
    });
    this.platforms.push({ shape: 'box', x: 440, z: -146, hx: 3.5, hz: 12, y: kameY - 4.0 });

    // Palm trees on Kame Island
    [[-16, -8], [16, -6], [-14, 14], [18, 12]].forEach(([px, pz]) => {
      const palm = this._createPalmTree();
      palm.position.set(px, 0, pz);
      kame.add(palm);
      this.addCylinderCollider(440 + px, -180 + pz, 0.75, kameY - 1, kameY + 12);
    });
    scene.add(kame);
    this.addBoxCollider(440, -180, 7.2, 5.8, kameY - 1, kameY + 12);

    // Stepping stone islands across lagoon toward Kame House
    [
      { x: 280, z: -165, r: 10, y: 2.2 },
      { x: 325, z: -172, r: 9, y: 2.8 },
      { x: 365, z: -178, r: 10, y: 3.4 }
    ].forEach(st => {
      const rock = new THREE.Mesh(new THREE.CylinderGeometry(st.r, st.r * 1.25, 10, 10), stoneMat);
      rock.position.set(st.x, st.y - 5, st.z);
      rock.receiveShadow = true;
      scene.add(rock);
      this.platforms.push({ shape: 'circle', x: st.x, z: st.z, r: st.r, y: st.y });
    });

    /* 5. KORIN'S TOWER (MENARA KARIN) at (-360, base, -260) */
    const korinX = -360, korinZ = -260;
    const korinBaseY = this.getTerrainHeight(korinX, korinZ);
    const towerTopY = 195;
    const towerH = towerTopY - korinBaseY;

    const korin = new THREE.Group();
    korin.position.set(korinX, korinBaseY, korinZ);

    const towerMat = new THREE.MeshLambertMaterial({ color: 0xecf4f8 });
    const tealMat = new THREE.MeshLambertMaterial({ color: 0x1e8b8b });

    // Slender central spire
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.6, towerH, 14), towerMat);
    shaft.position.y = towerH / 2;
    shaft.castShadow = true;
    korin.add(shaft);

    // Decorative teal rings along the shaft
    for (let h = 25; h < towerH - 15; h += 28) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.55, 8, 18), tealMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = h;
      korin.add(ring);
    }

    // Spherical Upper Sanctuary Dome
    const domeBase = new THREE.Mesh(new THREE.SphereGeometry(18, 22, 16), towerMat);
    domeBase.scale.set(1.15, 0.65, 1.15);
    domeBase.position.y = towerH - 6;
    domeBase.receiveShadow = true;
    korin.add(domeBase);

    const sanctuaryDeck = new THREE.Mesh(new THREE.CylinderGeometry(20, 17, 2.5, 24), tealMat);
    sanctuaryDeck.position.y = towerH - 1.25;
    sanctuaryDeck.receiveShadow = true;
    korin.add(sanctuaryDeck);

    // 8 Sanctuary Pillars around Korin Lookout + Ornate Pagoda Roof & Golden Spire
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 9.5, 8), towerMat);
      p.position.set(Math.cos(a) * 16.5, towerH + 4.75, Math.sin(a) * 16.5);
      korin.add(p);
    }
    const pagodaRoof = new THREE.Mesh(
      new THREE.ConeGeometry(22.5, 9.5, 16),
      new THREE.MeshPhongMaterial({ color: 0x1e8b8b, shininess: 45 })
    );
    pagodaRoof.position.y = towerH + 14.0;
    korin.add(pagodaRoof);
    const goldSpire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.9, 8.5, 10),
      new THREE.MeshPhongMaterial({ color: 0xffd166, emissive: 0x8a5a00, emissiveIntensity: 0.3, shininess: 110 })
    );
    goldSpire.position.y = towerH + 22.0;
    korin.add(goldSpire);
    scene.add(korin);
    this.platforms.push({ shape: 'circle', x: korinX, z: korinZ, r: 19.5, y: towerTopY });
    this.addCylinderCollider(korinX, korinZ, 4.8, korinBaseY - 2, towerTopY - 2.5);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.addCylinderCollider(korinX + Math.cos(a) * 16.5, korinZ + Math.sin(a) * 16.5, 0.85, towerTopY, towerTopY + 10);
    }
  },

  _buildExpandedOpenWorld(scene) {
    const woodMat = new THREE.MeshLambertMaterial({ color: 0xb68456, map: this._createWoodTexture() });
    const redLacquerMat = new THREE.MeshPhongMaterial({ color: 0xd92626, shininess: 40 });
    const goldMat = new THREE.MeshPhongMaterial({ color: 0xffd166, emissive: 0x7a5000, emissiveIntensity: 0.3, shininess: 110 });
    const stoneMat = new THREE.MeshLambertMaterial({ color: 0x9fa6ad, map: this._createStoneTexture() });

    /* 1. GRAND WALKABLE RED-TIMBER BRIDGE OVER PAOZU RIVER (-75, z=0) */
    const bridgeX = -75, bridgeZ = 0;
    const bridgeY = this.waterY + 4.2;
    const bridge = new THREE.Group();
    bridge.position.set(bridgeX, bridgeY, bridgeZ);
    const bridgeLen = 58;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(bridgeLen, 0.9, 8.6), woodMat);
    deck.receiveShadow = true;
    deck.castShadow = true;
    bridge.add(deck);
    // Support stone piers reaching into river bed
    [-22, -7, 7, 22].forEach(px => {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 14, 10), stoneMat);
      pier.position.set(px, -7.2, 0);
      bridge.add(pier);
    });
    // Crimson lacquered handrails & hanging warm lanterns along both sides
    [-4.0, 4.0].forEach(rz => {
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(bridgeLen, 0.35, 0.35), redLacquerMat);
      topRail.position.set(0, 2.0, rz);
      bridge.add(topRail);
      for (let px = -26; px <= 26; px += 8.6) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.35, 0.45), redLacquerMat);
        post.position.set(px, 1.15, rz);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), goldMat);
        cap.position.set(px, 2.45, rz);
        bridge.add(post, cap);
        if (Math.abs(px) < 18) {
          const glow = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
          glow.position.set(px, 2.95, rz);
          bridge.add(glow);
          this.lanternFlames.push(glow);
        }
      }
    });
    scene.add(bridge);
    this.platforms.push({ shape: 'box', x: bridgeX, z: bridgeZ, hx: bridgeLen * 0.5, hz: 4.5, y: bridgeY + 0.45 });

    /* 2. GOKU'S CAMPFIRE & GIANT ROASTED PAOZU FISH (-15, 41) */
    const campX = -15, campZ = 41;
    const campY = this.getRenderedTerrainHeight(campX, campZ);
    const camp = new THREE.Group();
    camp.position.set(campX, campY, campZ);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), stoneMat);
      rk.position.set(Math.cos(a) * 1.45, 0.25, Math.sin(a) * 1.45);
      rk.scale.set(1.2, 0.7, 1.0);
      camp.add(rk);
    }
    for (let l = 0; l < 3; l++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 2.1, 7), new THREE.MeshLambertMaterial({ color: 0x5c361a }));
      log.position.y = 0.22;
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (l / 3) * Math.PI;
      camp.add(log);
    }
    // Animated 3D Campfire Flames
    const flameColors = [0xff5400, 0xff9e00, 0xffe066];
    for (let f = 0; f < 3; f++) {
      const fl = new THREE.Mesh(
        new THREE.ConeGeometry(0.55 - f * 0.14, 1.45 - f * 0.22, 7),
        new THREE.MeshBasicMaterial({ color: flameColors[f], transparent: true, opacity: 0.9 })
      );
      fl.position.y = 0.72 + f * 0.12;
      fl.userData = { baseY: fl.position.y, phase: f * 1.7 };
      camp.add(fl);
      this.campfireFlames.push(fl);
    }
    // Wooden spit & giant Paozu roasted fish!
    [-1.8, 1.8].forEach(sx => {
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 2.6, 6), woodMat);
      fork.position.set(sx, 1.25, 0);
      camp.add(fork);
    });
    const spit = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.0, 6), woodMat);
    spit.position.y = 2.15;
    spit.rotation.z = Math.PI / 2;
    const roastFish = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 10), new THREE.MeshPhongMaterial({ color: 0xd97a29, shininess: 35 }));
    roastFish.scale.set(1.9, 0.85, 0.65);
    roastFish.position.y = 2.15;
    const fishTail = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.8, 4), new THREE.MeshLambertMaterial({ color: 0xb85d18 }));
    fishTail.position.set(1.35, 2.15, 0);
    fishTail.rotation.z = Math.PI / 2;
    camp.add(spit, roastFish, fishTail);
    scene.add(camp);
    this.addCylinderCollider(campX, campZ, 1.95, campY - 1, campY + 2.6);

    /* 3. ICONIC CAPSULE CORP RETRO HOVER-POD (34, 34) */
    const podX = 34, podZ = 34;
    const podY = this.getRenderedTerrainHeight(podX, podZ) + 1.85;
    const pod = new THREE.Group();
    pod.position.set(podX, podY, podZ);
    pod.rotation.y = -0.75;
    const capWhite = new THREE.MeshPhongMaterial({ color: 0xf4f8fc, shininess: 95 });
    const capBlue = new THREE.MeshPhongMaterial({ color: 0x0077d4, shininess: 85 });
    const capGlass = new THREE.MeshPhongMaterial({ color: 0x72efdd, emissive: 0x0a4d68, emissiveIntensity: 0.4, shininess: 140, transparent: true, opacity: 0.84 });

    const hull = new THREE.Mesh(new THREE.SphereGeometry(2.6, 22, 16), capWhite);
    hull.scale.set(1.05, 0.82, 1.35);
    hull.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.24, 10, 26), capBlue);
    stripe.rotation.x = Math.PI / 2;
    stripe.scale.set(1.04, 1.32, 1.0);
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.75, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), capGlass);
    canopy.position.set(0, 0.95, 0.55);
    canopy.scale.set(1.0, 0.95, 1.15);
    // Glowing hover engine ring underneath
    const hoverGlow = new THREE.Mesh(
      new THREE.RingGeometry(1.2, 2.1, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    hoverGlow.position.y = -1.65;
    pod.add(hull, stripe, canopy, hoverGlow);
    pod.userData = { baseY: podY };
    scene.add(pod);
    this.hoverPod = pod;
    this.addCylinderCollider(podX, podZ, 3.1, podY - 2.2, podY + 3.0);

    /* 4. SAKURA SHRINE GRAND CRIMSON TORII GATE (0, -334) */
    const toriiX = 0, toriiZ = -334;
    const toriiY = this.getRenderedTerrainHeight(toriiX, toriiZ);
    const torii = new THREE.Group();
    torii.position.set(toriiX, toriiY, toriiZ);
    [-6.2, 6.2].forEach(tx => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.92, 14.5, 12), redLacquerMat);
      col.position.set(tx, 7.25, 0);
      col.castShadow = true;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 1.6, 10), stoneMat);
      base.position.set(tx, 0.8, 0);
      torii.add(col, base);
    });
    const lowerBar = new THREE.Mesh(new THREE.BoxGeometry(16.5, 0.95, 1.1), redLacquerMat);
    lowerBar.position.y = 11.8;
    const upperBar = new THREE.Mesh(new THREE.BoxGeometry(20.5, 1.35, 1.8), redLacquerMat);
    upperBar.position.y = 14.5;
    const upperCap = new THREE.Mesh(new THREE.BoxGeometry(21.4, 0.55, 2.2), new THREE.MeshLambertMaterial({ color: 0x1c2026 }));
    upperCap.position.y = 15.35;
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.6, 0.35), goldMat);
    plaque.position.y = 13.1;
    torii.add(lowerBar, upperBar, upperCap, plaque);
    scene.add(torii);
    this.addCylinderCollider(toriiX - 6.2, toriiZ, 1.25, toriiY - 1, toriiY + 15);
    this.addCylinderCollider(toriiX + 6.2, toriiZ, 1.25, toriiY - 1, toriiY + 15);

    /* 5. INSTANCED MOSSY RIVERBANK & HILLSIDE LANDSCAPE ROCKS (1 draw call!) */
    if (typeof THREE.InstancedMesh !== 'undefined') {
      const rockCount = 175;
      const rockGeo = new THREE.DodecahedronGeometry(1.6, 1);
      const rockMat = new THREE.MeshLambertMaterial({ color: 0x8b867b });
      const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
      const dummy = new THREE.Object3D();
      const col = new THREE.Color();
      let placed = 0, tries = 0;
      while (placed < rockCount && tries < 950) {
        tries++;
        const rx = (Math.random() - 0.5) * 900;
        const rz = (Math.random() - 0.5) * 900;
        if (Math.hypot(rx, rz - 26) < 26) continue;
        if (Math.hypot(rx, rz + 78) < 26) continue;
        const ry = this.getRenderedTerrainHeight(rx, rz);
        if (ry < 0.2 || ry > 68) continue;
        dummy.position.set(rx, ry + 0.25, rz);
        dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        const sx = 0.7 + Math.random() * 2.1;
        const sy = 0.45 + Math.random() * 1.1;
        const sz = 0.7 + Math.random() * 2.0;
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        rockMesh.setMatrixAt(placed, dummy.matrix);
        col.setHex(placed % 3 === 0 ? 0x76826b : (placed % 2 === 0 ? 0x8d8374 : 0x7a7670));
        rockMesh.setColorAt(placed, col);
        this.addCylinderCollider(rx, rz, Math.max(sx, sz) * 1.25, ry - 1, ry + sy * 1.45);
        placed++;
      }
      rockMesh.count = placed;
      rockMesh.instanceMatrix.needsUpdate = true;
      if (rockMesh.instanceColor) rockMesh.instanceColor.needsUpdate = true;
      scene.add(rockMesh);
    }
  },

  _buildSkyIslandsAndWaterfall(scene) {
    /* 1. FOUR WALKABLE FLOATING SKY ISLANDS (PULAU MELAYANG) FOR AWAN KINTON EXPLORATION! */
    const islandSpecs = [
      { x: -195, y: 125, z: -225, r: 22 },
      { x: 145,  y: 112, z: -135, r: 20 },
      { x: 320,  y: 132, z: -160, r: 24 },
      { x: -75,  y: 148, z: -310, r: 19 }
    ];
    const grassTopMat = new THREE.MeshLambertMaterial({ color: 0x62cc44 });
    const rockUnderMat = new THREE.MeshLambertMaterial({ color: 0x7c6a58 });
    const crystalMat = new THREE.MeshPhongMaterial({ color: 0x72efdd, emissive: 0x00b4d8, emissiveIntensity: 0.45, shininess: 120 });

    islandSpecs.forEach((sp, idx) => {
      const g = new THREE.Group();
      g.position.set(sp.x, sp.y, sp.z);
      // Lush flat meadow top
      const top = new THREE.Mesh(new THREE.CylinderGeometry(sp.r, sp.r * 0.92, 3.2, 18), grassTopMat);
      top.position.y = -1.6;
      top.receiveShadow = true;
      // Tapered rocky stalactite underside
      const under = new THREE.Mesh(new THREE.ConeGeometry(sp.r * 0.92, sp.r * 1.45, 12), rockUnderMat);
      under.rotation.x = Math.PI;
      under.position.y = -3.2 - sp.r * 0.72;
      // Glowing floating sky crystal spire on island edge
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 0), crystalMat);
      crystal.scale.set(0.65, 2.2, 0.65);
      crystal.position.set(sp.r * 0.55, 4.2, -sp.r * 0.25);
      // Mini sky tree
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.75, 4.8, 6), new THREE.MeshLambertMaterial({ color: 0x6b4423 }));
      tr.position.set(-sp.r * 0.42, 2.4, sp.r * 0.25);
      const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(3.6, 1), new THREE.MeshLambertMaterial({ color: idx % 2 === 0 ? 0xffa6c9 : 0x52b744 }));
      cr.position.set(-sp.r * 0.42, 5.8, sp.r * 0.25);
      g.add(top, under, crystal, tr, cr);
      g.userData = { baseY: sp.y, phase: idx * 1.5, crystal };
      scene.add(g);
      this.skyIslands.push(g);
      this.platforms.push({ shape: 'circle', x: sp.x, z: sp.z, r: sp.r * 0.95, y: sp.y });
    });

    /* 2. CASCADING MOUNTAIN WATERFALL ON WESTERN KARST CLIFF (-142, -175) */
    const wfX = -142, wfZ = -175;
    const wfTopY = 66;
    const wfBotY = Math.max(this.waterY, this.getRenderedTerrainHeight(wfX + 18, wfZ));
    const wfH = Math.max(18, wfTopY - wfBotY);
    const wfMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0.0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float streak1 = sin(vUv.x * 26.0) * 0.5 + 0.5;
          float flow = sin((vUv.y * 14.0 + uTime * 7.5) + streak1 * 2.5) * 0.5 + 0.5;
          float foam = smoothstep(0.55, 0.95, flow) + smoothstep(0.18, 0.0, vUv.y) * 0.85;
          vec3 col = mix(vec3(0.22, 0.78, 0.96), vec3(0.92, 0.99, 1.0), clamp(foam * 0.75, 0.0, 1.0));
          float edgeFade = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
          gl_FragColor = vec4(col, 0.78 * edgeFade);
        }
      `
    });
    this.waterfallMats.push(wfMat);
    const wfRibbon = new THREE.Mesh(new THREE.PlaneGeometry(9.5, wfH, 1, 12), wfMat);
    wfRibbon.position.set(wfX + 9, wfBotY + wfH * 0.5, wfZ);
    wfRibbon.rotation.y = Math.PI / 2;
    wfRibbon.rotation.z = -0.32;
    scene.add(wfRibbon);

    // Billowing waterfall mist puffs at the base
    const mistMat = new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.52, depthWrite: false });
    for (let m = 0; m < 7; m++) {
      const mp = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4 + (m % 3) * 0.8, 1), mistMat);
      mp.position.set(wfX + 16 + (Math.random() - 0.5) * 5, wfBotY + 1.5, wfZ + (Math.random() - 0.5) * 8);
      mp.userData = { baseY: wfBotY + 1.2, phase: m * 0.9 };
      scene.add(mp);
      this.waterfallMist.push(mp);
    }
  },

  _buildWildlife(scene) {
    /* 1. SOARING 3D MOUNTAIN BIRDS / CRANES CIRCLING OVER MOUNT PAOZU */
    const wingGeo = new THREE.PlaneGeometry(1.9, 0.65);
    wingGeo.translate(0.95, 0, 0);
    const birdMat = new THREE.MeshBasicMaterial({ color: 0xfefefe, side: THREE.DoubleSide });
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x2b2d42 });

    for (let b = 0; b < 14; b++) {
      const bird = new THREE.Group();
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.4, 5), bodyMat);
      body.rotation.x = Math.PI / 2;
      const rWing = new THREE.Mesh(wingGeo, birdMat);
      const lWing = new THREE.Mesh(wingGeo, birdMat);
      lWing.scale.x = -1;
      bird.add(body, rWing, lWing);
      const centerX = b < 8 ? 0 : 410;
      const centerZ = b < 8 ? -40 : -180;
      const rad = 55 + (b % 5) * 32;
      const alt = 48 + (b % 4) * 18;
      bird.userData = { cx: centerX, cz: centerZ, rad, alt, speed: 0.22 + (b % 3) * 0.08, phase: b * 1.15, rWing, lWing };
      scene.add(bird);
      this.birds.push(bird);
    }

    /* 2. JUMPING GIANT PAOZU RIVER FISH (Iconic Episode 1 Dragon Ball nod!) */
    const fishMat = new THREE.MeshPhongMaterial({ color: 0x38b6ff, specular: 0xffffff, shininess: 110 });
    const fishSpots = [
      { x: -62, z: 22 },
      { x: -84, z: -26 },
      { x: -102, z: -64 }
    ];
    fishSpots.forEach((fs, idx) => {
      const fish = new THREE.Group();
      const fBody = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 10), fishMat);
      fBody.scale.set(0.65, 0.85, 2.0);
      const fTail = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.2, 4), fishMat);
      fTail.position.z = -2.1;
      fTail.rotation.x = Math.PI / 2;
      fish.add(fBody, fTail);
      fish.position.set(fs.x, this.waterY - 2, fs.z);
      fish.userData = { bx: fs.x, bz: fs.z, phase: idx * 2.1, cycleLen: 4.5 + idx * 0.8 };
      scene.add(fish);
      this.jumpingFish.push(fish);
    });

    /* 3. FRIENDLY PAOZU BRONTOSAURUS DINOSAUR GRAZING IN SOUTHERN MEADOW (72, 118) */
    const dinoX = 72, dinoZ = 118;
    const dinoY = this.getRenderedTerrainHeight(dinoX, dinoZ);
    const dino = new THREE.Group();
    dino.position.set(dinoX, dinoY, dinoZ);
    dino.rotation.y = -2.2;
    const dinoGreen = new THREE.MeshLambertMaterial({ color: 0x4ea865 });
    const dinoBelly = new THREE.MeshLambertMaterial({ color: 0xd9ed92 });

    const dBody = new THREE.Mesh(new THREE.SphereGeometry(5.2, 16, 14), dinoGreen);
    dBody.scale.set(0.95, 0.85, 1.45);
    dBody.position.y = 7.2;
    dBody.castShadow = true;
    const dBelly = new THREE.Mesh(new THREE.SphereGeometry(4.5, 12, 10), dinoBelly);
    dBelly.scale.set(0.85, 0.65, 1.35);
    dBelly.position.y = 5.9;
    dino.add(dBody, dBelly);

    // 4 Sturdy Legs
    [[-2.6, 3.8], [2.6, 3.8], [-2.6, -3.6], [2.6, -3.6]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.4, 7.2, 10), dinoGreen);
      leg.position.set(lx, 3.6, lz);
      leg.castShadow = true;
      dino.add(leg);
    });

    // Articulated Long Neck + Friendly Head
    const neckPivot = new THREE.Group();
    neckPivot.position.set(0, 9.0, 5.2);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.0, 12.5, 10), dinoGreen);
    neck.position.set(0, 5.5, 2.4);
    neck.rotation.x = 0.42;
    neck.castShadow = true;
    const dHead = new THREE.Mesh(new THREE.SphereGeometry(1.85, 12, 10), dinoGreen);
    dHead.scale.set(0.88, 0.82, 1.35);
    dHead.position.set(0, 11.2, 5.4);
    [-1.1, 1.1].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), new THREE.MeshBasicMaterial({ color: 0x111111 }));
      eye.position.set(ex, 11.6, 6.2);
      neckPivot.add(eye);
    });
    neckPivot.add(neck, dHead);
    dino.add(neckPivot);

    // Articulated Wagging Tail
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 6.8, -6.4);
    const dTail = new THREE.Mesh(new THREE.ConeGeometry(2.0, 12.5, 8), dinoGreen);
    dTail.rotation.x = -Math.PI / 2 - 0.15;
    dTail.position.set(0, -0.6, -6.0);
    tailPivot.add(dTail);
    dino.add(tailPivot);

    dino.userData = { neckPivot, tailPivot };
    scene.add(dino);
    this.dinosaur = dino;
    this.addCylinderCollider(dinoX, dinoZ, 5.8, dinoY - 1, dinoY + 12.5);
  },

  _createPalmTree() {
    const g = new THREE.Group();
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x8a5a32 });
    const leafMat = new THREE.MeshLambertMaterial({ color: 0x3eb848, side: THREE.DoubleSide });
    for (let i = 0; i < 5; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.42 - i * 0.04, 0.52 - i * 0.04, 2.8, 6), trunkMat);
      seg.position.set(i * 0.35, i * 2.5 + 1.2, 0);
      seg.rotation.z = -0.12;
      g.add(seg);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(1.1, 6.2, 4), leafMat);
      frond.position.set(1.5 + Math.cos(a) * 2.6, 12.6, Math.sin(a) * 2.6);
      frond.rotation.z = Math.cos(a) * -1.15;
      frond.rotation.x = Math.sin(a) * 1.15;
      g.add(frond);
    }
    return g;
  },

  _buildTreesAndFoliage(scene) {
    const trunkMat = new THREE.MeshPhongMaterial({ color: 0x7a4e2a, shininess: 10 });
    const stumpMat = new THREE.MeshLambertMaterial({ color: 0x2a1d17 });
    const greenMat = new THREE.MeshPhongMaterial({ color: 0x3da832, emissive: 0x0c2e0a, emissiveIntensity: 0.18, shininess: 14 });
    const lightGreenMat = new THREE.MeshPhongMaterial({ color: 0x62c93c, emissive: 0x16380a, emissiveIntensity: 0.22, shininess: 16 });
    const sakuraMat = new THREE.MeshPhongMaterial({ color: 0xffa6c9, emissive: 0x5c1836, emissiveIntensity: 0.22, shininess: 18 });

    const registerTree = (tree, crownParts, leafColor, tx, ty, tz, scale) => {
      const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.92, 1.35, 6), stumpMat);
      stump.position.y = 0.65;
      stump.visible = false;
      tree.add(stump);
      scene.add(tree);
      this.trees.push({
        mesh: tree,
        crownParts,
        stump,
        pos: new THREE.Vector3(tx, ty + 3.2 * scale, tz),
        groundY: ty,
        radius: 3.4 * scale,
        leafColor,
        blasted: false,
        regenTimer: 0
      });
    };

    // Cherry Blossom Trees on Northern Sakura Plateau (0, -380)
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const rad = 20 + Math.random() * 24;
      const tx = Math.cos(ang) * rad;
      const tz = -380 + Math.sin(ang) * rad;
      const ty = this.getTerrainHeight(tx, tz);
      const tree = new THREE.Group();
      tree.position.set(tx, ty, tz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 5.2, 6), trunkMat);
      trunk.position.y = 2.6;
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(3.8, 1), sakuraMat);
      crown.position.y = 6.2;
      crown.scale.set(1.2, 0.82, 1.2);
      tree.add(trunk, crown);
      registerTree(tree, [trunk, crown], 0xffa6c9, tx, ty, tz, 1.0);
    }

    // Drifting Falling Sakura Petals on Northern Sakura Plateau (0, -380)
    const petalGeo = new THREE.PlaneGeometry(0.45, 0.28);
    const petalMat = new THREE.MeshBasicMaterial({ color: 0xffb7d5, side: THREE.DoubleSide, transparent: true, opacity: 0.88 });
    for (let i = 0; i < 42; i++) {
      const p = new THREE.Mesh(petalGeo, petalMat);
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.random() * 44;
      const px = Math.cos(ang) * rad;
      const pz = -380 + Math.sin(ang) * rad;
      const baseY = this.getTerrainHeight(px, pz);
      p.position.set(px, baseY + 1 + Math.random() * 14, pz);
      p.userData = {
        cx: px, cz: pz, baseY,
        fallSpeed: 1.4 + Math.random() * 1.6,
        swayPhase: Math.random() * Math.PI * 2,
        heightSpan: 13 + Math.random() * 6
      };
      scene.add(p);
      this.sakuraPetals.push(p);
    }

    // Instanced Meadow Grass Tufts & Wildflowers around Mount Paozu Valley (1 draw call!)
    if (typeof THREE.InstancedMesh !== 'undefined') {
      const tuftCount = 340;
      const tuftGeo = new THREE.ConeGeometry(0.45, 1.35, 4);
      tuftGeo.translate(0, 0.62, 0);
      const tuftMat = new THREE.MeshLambertMaterial({ color: 0x6cd44a });
      const tuftMesh = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
      const dummy = new THREE.Object3D();
      const col = new THREE.Color();
      let placedTuft = 0, tries = 0;
      while (placedTuft < tuftCount && tries < 1400) {
        tries++;
        const gx = (Math.random() - 0.5) * 320;
        const gz = (Math.random() - 0.5) * 320 - 20;
        if (Math.abs(gx) < 6 && gz < 48 && gz > -78) continue; // Keep dirt path clean
        if (Math.hypot(gx, gz + 78) < 19) continue; // Keep altar clean
        const gy = this.getRenderedTerrainHeight(gx, gz);
        if (gy < 3.0 || gy > 36) continue;
        dummy.position.set(gx, gy - 0.08, gz);
        dummy.rotation.set((Math.random() - 0.5) * 0.2, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.2);
        const sc = 0.65 + Math.random() * 0.85;
        dummy.scale.set(sc, sc * (0.8 + Math.random() * 0.5), sc);
        dummy.updateMatrix();
        tuftMesh.setMatrixAt(placedTuft, dummy.matrix);
        // Occasional golden/pink/white wildflowers mixed into lush green grass
        if (placedTuft % 9 === 0) col.setHex(0xffe066);
        else if (placedTuft % 13 === 0) col.setHex(0xff9ebb);
        else col.setHex(placedTuft % 2 === 0 ? 0x62cc3e : 0x7ee052);
        tuftMesh.setColorAt(placedTuft, col);
        placedTuft++;
      }
      tuftMesh.count = placedTuft;
      tuftMesh.instanceMatrix.needsUpdate = true;
      if (tuftMesh.instanceColor) tuftMesh.instanceColor.needsUpdate = true;
      scene.add(tuftMesh);
    }

    // Lush Open-World Forest Trees across Mount Paozu
    let placed = 0;
    let attempts = 0;
    while (placed < 260 && attempts < 900) {
      attempts++;
      const tx = (Math.random() - 0.5) * 1950;
      const tz = (Math.random() - 0.5) * 1950;
      if (Math.hypot(tx, tz) > 960) continue;
      // Avoid spawn, hut, altar, ruins, kame island, korin tower
      if (Math.hypot(tx, tz - 25) < 28) continue;
      if (Math.hypot(tx + 28, tz - 48) < 22) continue;
      if (Math.hypot(tx, tz + 78) < 28) continue;
      if (Math.hypot(tx + 145, tz - 95) < 25) continue;
      if (Math.hypot(tx - 440, tz + 180) < 75) continue;
      if (Math.hypot(tx + 360, tz + 260) < 35) continue;
      if (Math.hypot(tx, tz + 380) < 55) continue;

      const ty = this.getTerrainHeight(tx, tz);
      if (ty < 3.2 || ty > 44) continue;

      const tree = new THREE.Group();
      tree.position.set(tx, ty, tz);
      const s = 0.85 + Math.random() * 0.75;
      tree.scale.setScalar(s);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.88, 5, 6), trunkMat);
      trunk.position.y = 2.5;
      trunk.castShadow = true;

      const isEven = (placed % 2 === 0);
      const mat = isEven ? greenMat : lightGreenMat;
      const top = new THREE.Mesh(new THREE.DodecahedronGeometry(3.5, 1), mat);
      top.position.y = 6.0;
      top.scale.set(1.12, 0.92, 1.12);
      top.castShadow = true;

      const top2 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.5, 1), lightGreenMat);
      top2.position.set(1.3, 7.6, -0.8);
      const top3 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1, 1), greenMat);
      top3.position.set(-1.4, 6.8, 1.1);
      tree.add(trunk, top, top2, top3);
      registerTree(tree, [trunk, top, top2, top3], isEven ? 0x3da832 : 0x62c93c, tx, ty, tz, s);
      placed++;
    }
  },

  _buildCloudsAndMotes(scene) {
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.88 });
    for (let c = 0; c < 52; c++) {
      const cloud = new THREE.Group();
      const bx = (Math.random() - 0.5) * 2200;
      const by = this.cloudHeight + (Math.random() - 0.5) * 48;
      const bz = (Math.random() - 0.5) * 2200;
      cloud.position.set(bx, by, bz);
      for (let p = 0; p < 5; p++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(14 + Math.random() * 6, 1), cloudMat);
        puff.position.set((Math.random() - 0.5) * 28, (Math.random() - 0.5) * 7, (Math.random() - 0.5) * 20);
        puff.scale.y = 0.55;
        cloud.add(puff);
      }
      cloud.userData = { speed: 1.5 + Math.random() * 2.5 };
      scene.add(cloud);
      this.clouds.push(cloud);
    }

    // Floating Golden Ki / Sunlight Motes
    const moteGeo = new THREE.OctahedronGeometry(0.28, 0);
    const moteMat = new THREE.MeshBasicMaterial({ color: 0xfff3a8, transparent: true, opacity: 0.72 });
    for (let i = 0; i < 90; i++) {
      const m = new THREE.Mesh(moteGeo, moteMat);
      const mx = (Math.random() - 0.5) * 600;
      const mz = (Math.random() - 0.5) * 600;
      const my = Math.max(4, this.getTerrainHeight(mx, mz)) + 2 + Math.random() * 20;
      m.position.set(mx, my, mz);
      m.userData = { baseY: my, phase: Math.random() * Math.PI * 2, radius: 1.5 + Math.random() * 2 };
      scene.add(m);
      this.ambientMotes.push(m);
    }
  },

  _buildDestructibles(scene) {
    const boulderMat = new THREE.MeshLambertMaterial({ color: 0x7d6c58 });
    const crackMat = new THREE.MeshBasicMaterial({ color: 0xffb703 });
    const crateMat = new THREE.MeshLambertMaterial({ color: 0xc1121f });
    const trimMat = new THREE.MeshLambertMaterial({ color: 0xf4a261 });

    // Shared shard geometry & pooled materials for zero-stall explosions
    this._shardGeo = new THREE.DodecahedronGeometry(0.65, 0);
    this._shardMats = {
      boulder: new THREE.MeshLambertMaterial({ color: 0x8a7965 }),
      crate: new THREE.MeshLambertMaterial({ color: 0xe63946 }),
      wood: new THREE.MeshLambertMaterial({ color: 0x5c381c }),
      leaf: new THREE.MeshLambertMaterial({ color: 0x4ea832 }),
      sakura: new THREE.MeshLambertMaterial({ color: 0xffa6c9 }),
      ember: new THREE.MeshBasicMaterial({ color: 0xff9e00 })
    };

    const spots = [
      // Valley & target clusters near Mount Paozu (great for immediate Kamehameha target practice!)
      { type: 'boulder', x: 24, z: -26, s: 1.35 },
      { type: 'boulder', x: -34, z: -22, s: 1.4 },
      { type: 'crate', x: 18, z: -52, s: 1.25 },
      { type: 'boulder', x: 46, z: 8, s: 1.5 },
      { type: 'boulder', x: -52, z: -6, s: 1.35 },
      { type: 'crate', x: -24, z: -48, s: 1.2 },
      // Open-world boulders & Red Ribbon crates
      { type: 'boulder', x: -135, z: 82, s: 1.5 },
      { type: 'boulder', x: -155, z: 86, s: 1.4 },
      { type: 'crate', x: -145, z: 112, s: 1.3 },
      { type: 'boulder', x: 35, z: -120, s: 1.6 },
      { type: 'crate', x: 68, z: -135, s: 1.2 },
      { type: 'boulder', x: -95, z: -50, s: 1.7 },
      { type: 'crate', x: 140, z: -90, s: 1.4 },
      { type: 'boulder', x: -24, z: -220, s: 1.8 },
      { type: 'crate', x: 24, z: -230, s: 1.4 },
      { type: 'boulder', x: 190, z: -165, s: 1.5 }
    ];

    spots.forEach(sp => {
      const y = this.getTerrainHeight(sp.x, sp.z);
      const group = new THREE.Group();
      group.position.set(sp.x, y, sp.z);

      let radius = 2.8 * sp.s;
      if (sp.type === 'boulder') {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6 * sp.s, 1), boulderMat);
        rock.position.y = 2.1 * sp.s;
        rock.scale.set(1.15, 0.95, 1.05);
        rock.castShadow = true;
        rock.receiveShadow = true;
        group.add(rock);

        // Glowing amber mineral vein indicating it can be blasted!
        const vein = new THREE.Mesh(new THREE.OctahedronGeometry(0.9 * sp.s, 0), crackMat);
        vein.position.set(0.6 * sp.s, 2.6 * sp.s, 1.3 * sp.s);
        group.add(vein);
      } else {
        const box = new THREE.Mesh(new THREE.BoxGeometry(3.2 * sp.s, 3.2 * sp.s, 3.2 * sp.s), crateMat);
        box.position.y = 1.6 * sp.s;
        box.castShadow = true;
        const band = new THREE.Mesh(new THREE.BoxGeometry(3.35 * sp.s, 0.65 * sp.s, 3.35 * sp.s), trimMat);
        band.position.y = 1.6 * sp.s;
        group.add(box, band);
        radius = 2.4 * sp.s;
      }

      scene.add(group);
      this.destructibles.push({
        type: sp.type,
        mesh: group,
        pos: new THREE.Vector3(sp.x, y + 2.0 * sp.s, sp.z),
        radius: radius,
        destroyed: false
      });
    });
  },

  _spawnDebrisChunk(pos, mat, scene, blastDir, scaleMul = 1, spread = 28, speedFwd = 22) {
    if (!this._shardGeo || this.debrisParticles.length > 140) return;
    const m = new THREE.Mesh(this._shardGeo, mat);
    m.position.copy(pos);
    m.position.x += (Math.random() - 0.5) * 2.2;
    m.position.z += (Math.random() - 0.5) * 2.2;
    scene.add(m);
    const vx = (Math.random() - 0.5) * spread + (blastDir ? blastDir.x * speedFwd * (0.6 + Math.random() * 0.8) : 0);
    const vy = (9 + Math.random() * 20) * Math.min(1.5, scaleMul);
    const vz = (Math.random() - 0.5) * spread + (blastDir ? blastDir.z * speedFwd * (0.6 + Math.random() * 0.8) : 0);
    this.debrisParticles.push({
      mesh: m,
      vel: new THREE.Vector3(vx, vy, vz),
      life: 1.35 + Math.random() * 0.55,
      maxLife: 1.9,
      baseScale: (0.6 + Math.random() * 0.75) * Math.min(1.4, scaleMul)
    });
  },

  _getScorchTexture() {
    if (this._scorchTex) return this._scorchTex;
    const size = 256;
    const cv = document.createElement('canvas');
    cv.width = size;
    cv.height = size;
    const ctx = cv.getContext('2d');
    const cx = size / 2;
    const cy = size / 2;

    // Feathery radial charred soot stain
    const grad = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.48);
    grad.addColorStop(0.0, 'rgba(14, 10, 9, 0.94)');
    grad.addColorStop(0.32, 'rgba(28, 21, 18, 0.86)');
    grad.addColorStop(0.62, 'rgba(42, 32, 24, 0.48)');
    grad.addColorStop(0.86, 'rgba(30, 24, 18, 0.14)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Jagged radial blast burn streaks & earth cracks
    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * Math.PI * 2 + ((i * 37) % 10) * 0.04;
      const len = size * (0.28 + ((i * 53) % 10) * 0.018);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(4, -2.5);
      ctx.lineTo(len * 0.55, -5.5 + (i % 3));
      ctx.lineTo(len, 0);
      ctx.lineTo(len * 0.55, 5.5 - (i % 3));
      ctx.lineTo(4, 2.5);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? 'rgba(18, 12, 10, 0.65)' : 'rgba(55, 42, 32, 0.42)';
      ctx.fill();
      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(cv);
    this._scorchTex = tex;
    return tex;
  },

  _getEmberCrackTexture() {
    if (this._emberCrackTex) return this._emberCrackTex;
    const size = 256;
    const cv = document.createElement('canvas');
    cv.width = size;
    cv.height = size;
    const ctx = cv.getContext('2d');
    const cx = size / 2;
    const cy = size / 2;

    const core = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.44);
    core.addColorStop(0.0, 'rgba(255, 220, 140, 0.92)');
    core.addColorStop(0.24, 'rgba(255, 130, 35, 0.68)');
    core.addColorStop(0.55, 'rgba(0, 210, 255, 0.25)');
    core.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, size, size);

    // Jagged glowing fissures radiating from crater center
    ctx.strokeStyle = 'rgba(255, 185, 70, 0.9)';
    ctx.lineWidth = 3.2;
    for (let i = 0; i < 9; i++) {
      let a = (i / 9) * Math.PI * 2 + 0.2;
      let r = 8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      for (let s = 0; s < 4; s++) {
        r += 16 + ((i + s) % 3) * 6;
        a += ((s % 2 === 0) ? 1 : -1) * 0.22;
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(cv);
    this._emberCrackTex = tex;
    return tex;
  },

  spawnScorchCrater(x, z, radius, scene, isUltra = false) {
    const th = this.getRenderedTerrainHeight(x, z);
    if (th < this.waterY + 0.15) return; // Over water -> steam geyser instead of earth crater

    // Cap pool at 36 scorch marks cleanly
    if (this.scorchMarks.length >= 36) {
      const oldest = this.scorchMarks.shift();
      if (oldest) {
        if (oldest.group.parent) oldest.group.parent.remove(oldest.group);
        oldest.charMat.dispose();
        oldest.rimMat.dispose();
      }
    }

    if (!this._scorchPlaneGeo) this._scorchPlaneGeo = new THREE.PlaneGeometry(2.3, 2.3);
    if (!this._rubbleGeo) this._rubbleGeo = new THREE.DodecahedronGeometry(0.32, 0);
    if (!this._rubbleMat) this._rubbleMat = new THREE.MeshLambertMaterial({ color: 0x3b2f26 });

    const g = new THREE.Group();
    g.position.set(x, th + 0.11, z);
    const n = this.getTerrainNormal(x, z);
    if (!this._upVec) this._upVec = new THREE.Vector3(0, 1, 0);
    g.quaternion.setFromUnitVectors(this._upVec, n);

    const rotRand = Math.random() * Math.PI * 2;
    const charMat = new THREE.MeshBasicMaterial({
      map: this._getScorchTexture(),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1
    });
    const charPlane = new THREE.Mesh(this._scorchPlaneGeo, charMat);
    charPlane.rotation.x = -Math.PI / 2;
    charPlane.rotation.z = rotRand;
    charPlane.scale.set(radius * (0.95 + Math.random() * 0.25), radius * (0.85 + Math.random() * 0.25), 1);
    g.add(charPlane);

    const rimMat = new THREE.MeshBasicMaterial({
      map: this._getEmberCrackTexture(),
      color: isUltra ? 0xffe066 : 0xffaa44,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const emberPlane = new THREE.Mesh(this._scorchPlaneGeo, rimMat);
    emberPlane.rotation.x = -Math.PI / 2;
    emberPlane.rotation.z = rotRand + 0.4;
    emberPlane.position.y = 0.03;
    emberPlane.scale.setScalar(radius * 0.85);
    g.add(emberPlane);

    // Scatter raised charred rubble chunks around crater perimeter
    for (let r = 0; r < 5; r++) {
      const a = (r / 5) * Math.PI * 2 + Math.random() * 0.6;
      const dist = radius * (0.72 + Math.random() * 0.25);
      const rock = new THREE.Mesh(this._rubbleGeo, this._rubbleMat);
      rock.position.set(Math.cos(a) * dist, 0.14, Math.sin(a) * dist);
      rock.scale.set(1.2 + Math.random() * 0.7, 0.55 + Math.random() * 0.35, 1.0 + Math.random() * 0.6);
      rock.rotation.set(Math.random(), Math.random() * 3, Math.random());
      g.add(rock);
    }

    scene.add(g);
    this.scorchMarks.push({ group: g, charMat, rimMat, life: 12.0, maxLife: 12.0 });
  },

  spawnEarthBurst(x, y, z, scene, blastDir, scaleMul = 1) {
    const origin = new THREE.Vector3(x, y, z);
    for (let i = 0; i < 4; i++) {
      this._spawnDebrisChunk(origin, this._shardMats.boulder, scene, blastDir, scaleMul, 30, 22);
    }
    for (let i = 0; i < 3; i++) {
      this._spawnDebrisChunk(origin, this._shardMats.ember, scene, blastDir, 0.75 * scaleMul, 26, 20);
    }
  },

  blastTree(tObj, scene, blastDir) {
    if (tObj.blasted) return;
    tObj.blasted = true;
    tObj.regenTimer = 32.0;
    tObj.crownParts.forEach(p => { p.visible = false; });
    tObj.stump.visible = true;

    const leafMat = (tObj.leafColor === 0xffa6c9) ? this._shardMats.sakura : this._shardMats.leaf;
    for (let i = 0; i < 6; i++) {
      this._spawnDebrisChunk(tObj.pos, this._shardMats.wood, scene, blastDir, 1.0, 24, 24);
    }
    for (let i = 0; i < 8; i++) {
      this._spawnDebrisChunk(tObj.pos, leafMat, scene, blastDir, 1.15, 32, 20);
    }
    this.spawnScorchCrater(tObj.pos.x, tObj.pos.z, tObj.radius * 1.15, scene, false);
  },

  shatterDestructible(d, scene, blastDir) {
    if (d.destroyed) return;
    d.destroyed = true;
    d.mesh.visible = false;

    const primaryMat = (d.type === 'crate') ? this._shardMats.crate : this._shardMats.boulder;
    for (let i = 0; i < 14; i++) {
      this._spawnDebrisChunk(d.pos, primaryMat, scene, blastDir, 1.25, 32, 28);
    }
    for (let i = 0; i < 5; i++) {
      this._spawnDebrisChunk(d.pos, this._shardMats.ember, scene, blastDir, 0.85, 26, 22);
    }
    this.spawnScorchCrater(d.pos.x, d.pos.z, Math.max(3.8, d.radius * 1.4), scene, false);
  },

  _buildSkyRings(scene) {
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide });
    const innerMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.36, side: THREE.DoubleSide });

    const ringCoords = [
      // Valley flight path toward Kame House
      { x: 110, y: 45, z: -115, ry: -1.1 },
      { x: 220, y: 52, z: -145, ry: -1.3 },
      { x: 335, y: 42, z: -165, ry: -1.45 },
      // Spiraling up around Korin's Tower!
      { x: -310, y: 65, z: -225, ry: 0.7 },
      { x: -390, y: 95, z: -210, ry: 1.9 },
      { x: -410, y: 128, z: -295, ry: 3.1 },
      { x: -330, y: 162, z: -310, ry: 4.5 },
      // Scenic Northern Canyon Rings
      { x: -85, y: 58, z: -225, ry: 0.4 },
      { x: -20, y: 74, z: -305, ry: 0.1 }
    ];

    ringCoords.forEach((rc, idx) => {
      const g = new THREE.Group();
      g.position.set(rc.x, rc.y, rc.z);
      g.rotation.y = rc.ry;

      const torus = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.75, 10, 28), ringMat);
      const portal = new THREE.Mesh(new THREE.CircleGeometry(7.8, 24), innerMat);
      g.add(torus, portal);
      scene.add(g);

      this.skyRings.push({
        group: g,
        pos: new THREE.Vector3(rc.x, rc.y, rc.z),
        radius: 9.2,
        cooldown: 0,
        phase: idx * 0.7
      });
    });
  },

  _buildDragonBalls(scene) {
    const ballMat = new THREE.MeshPhongMaterial({
      color: 0xffa600,
      emissive: 0xff6200,
      emissiveIntensity: 0.52,
      specular: 0xffffff,
      shininess: 130,
      transparent: true,
      opacity: 0.88
    });

    const starShape = this._createStarShape(0.32, 0.14);
    const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.08, bevelEnabled: false });
    starGeo.center();
    const starMat = new THREE.MeshBasicMaterial({ color: 0xd90429 });

    const haloMat = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.65, side: THREE.DoubleSide });
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffc300, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false });

    const starLayouts = {
      1: [[0, 0]],
      2: [[-0.45, 0], [0.45, 0]],
      3: [[0, 0.48], [-0.45, -0.35], [0.45, -0.35]],
      4: [[-0.42, 0.42], [0.42, 0.42], [-0.42, -0.42], [0.42, -0.42]],
      5: [[0, 0], [-0.55, 0.42], [0.55, 0.42], [-0.42, -0.5], [0.42, -0.5]],
      6: [[0, 0], [0, 0.62], [0.54, 0.31], [0.54, -0.31], [0, -0.62], [-0.54, -0.31]],
      7: [[0, 0], [0, 0.65], [0.56, 0.32], [0.56, -0.32], [0, -0.65], [-0.56, -0.32], [-0.56, 0.32]]
    };

    const initialSpawns = [
      { id: 1, name: 'Yi Xing Qiu (1★)', region: 'Lembah Sungai Paozu', x: 52, z: -145 },
      { id: 2, name: 'Er Xing Qiu (2★)', region: 'Reruntuhan Kuno', x: -145, z: 95 },
      { id: 3, name: 'San Xing Qiu (3★)', region: 'Pulau Kame House', x: 448, z: -142 },
      { id: 4, name: 'Si Xing Qiu (4★)', region: 'Kuil Rumah Goku', x: -38, z: 62 },
      { id: 5, name: 'Wu Xing Qiu (5★)', region: 'Puncak Karst Barat', x: -165, z: -175 },
      { id: 6, name: 'Liu Xing Qiu (6★)', region: 'Taman Sakura Utara', x: 0, z: -380 },
      { id: 7, name: 'Qi Xing Qiu (7★)', region: 'Puncak Menara Karin', x: -360, z: -260, forceY: 197.8 }
    ];

    initialSpawns.forEach(s => {
      const targetY = s.forceY !== undefined ? s.forceY : (this.getRenderedTerrainHeight(s.x, s.z) + 2.8);

      const group = new THREE.Group();
      group.position.set(s.x, targetY, s.z);

      const sphere = new THREE.Mesh(new THREE.SphereGeometry(1.55, 28, 28), ballMat.clone());
      sphere.castShadow = true;
      group.add(sphere);

      // Exact 1..7 Stars inside the Dragon Ball!
      const coords = starLayouts[s.id];
      coords.forEach(([sx, sy]) => {
        const star = new THREE.Mesh(starGeo, starMat);
        star.position.set(sx, sy, 0.05);
        group.add(star);
      });

      // Orbiting Golden Halo Ring
      const halo = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.25, 28), haloMat);
      halo.rotation.x = Math.PI / 2;
      group.add(halo);

      // Subtle Skyward Beacon Column so players can spot them across valleys
      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.45, 75, 12, 1, true), beamMat);
      beacon.position.y = 37;
      group.add(beacon);

      // Soft Additive Golden Aura (zero extra WebGL PointLight shader overhead!)
      const aura = new THREE.Mesh(
        new THREE.SphereGeometry(2.35, 16, 16),
        new THREE.MeshBasicMaterial({
          color: 0xffaa00,
          transparent: true,
          opacity: 0.24,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      group.add(aura);

      scene.add(group);
      this.dragonBalls.push({
        id: s.id,
        name: s.name,
        region: s.region,
        mesh: group,
        halo,
        beacon,
        collected: false,
        baseY: targetY,
        x: s.x,
        z: s.z
      });
    });
  },

  scatterDragonBallsAgain() {
    const altSpots = [
      { region: 'Lembah Timur', x: 165, z: 75 },
      { region: 'Puncak Tenggara', x: 255, z: 225 },
      { region: 'Pantai Kame House', x: 425, z: -210 },
      { region: 'Puncak Barat Daya', x: -235, z: 245 },
      { region: 'Puncak Karst Timur', x: 210, z: -130 },
      { region: 'Hutan Utara', x: -95, z: -295 },
      { region: 'Puncak Menara Karin', x: -360, z: -260, forceY: 197.8 }
    ];

    this.dragonBalls.forEach((b, idx) => {
      const spot = altSpots[idx];
      const jitterX = spot.forceY ? 0 : (Math.random() - 0.5) * 18;
      const jitterZ = spot.forceY ? 0 : (Math.random() - 0.5) * 18;
      b.x = spot.x + jitterX;
      b.z = spot.z + jitterZ;
      b.region = spot.region;
      b.baseY = spot.forceY !== undefined ? spot.forceY : (this.getRenderedTerrainHeight(b.x, b.z) + 2.8);
      b.collected = false;
      b.mesh.position.set(b.x, b.baseY, b.z);
      b.mesh.visible = true;
    });

    this.altarPedestals.forEach(p => {
      p.material.color.setHex(0x3b4248);
      p.material.opacity = 0.45;
    });
  },

  _makeShenronScaleTex() {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#338829';
    ctx.fillRect(0, 0, 128, 128);
    // Overlapping scalloped emerald dragon scales matching reference art
    const rows = 8, cols = 8, cw = 16, rh = 16;
    for (let r = 0; r <= rows; r++) {
      for (let c = -1; c <= cols; c++) {
        const cx = c * cw + (r % 2 ? cw * 0.5 : 0);
        const cy = r * rh;
        const g = ctx.createRadialGradient(cx, cy - 3, 1, cx, cy, 11);
        g.addColorStop(0, '#58b847');
        g.addColorStop(0.65, '#34892a');
        g.addColorStop(1, '#1d5717');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(14, 42, 12, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  },

  _makeShenronBellyTex() {
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#efe09a';
    ctx.fillRect(0, 0, 64, 128);
    // Horizontal cream-yellow segmented ventral scute plates
    for (let y = 0; y < 128; y += 16) {
      const g = ctx.createLinearGradient(0, y, 0, y + 16);
      g.addColorStop(0, '#fff4be');
      g.addColorStop(0.55, '#ebd889');
      g.addColorStop(1, '#baa350');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, 64, 14);
      ctx.fillStyle = '#6f5f28';
      ctx.fillRect(0, y + 14, 64, 2);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 2);
    return tex;
  },

  _buildShenron(scene) {
    this.shenronGroup = new THREE.Group();
    this.shenronGroup.visible = false;
    this.shenronSegments = [];
    this.shenronWhiskers = [];
    this.shenronLimbs = [];

    const scaleTex = this._makeShenronScaleTex();
    const bellyTex = this._makeShenronBellyTex();
    const scaleGreenMat  = new THREE.MeshLambertMaterial({ map: scaleTex, color: 0xffffff, emissive: 0x0a2909, emissiveIntensity: 0.34 });
    const deepGreenMat   = new THREE.MeshLambertMaterial({ color: 0x1b581e, emissive: 0x061f08, emissiveIntensity: 0.32 });
    const maneGreenMat   = new THREE.MeshLambertMaterial({ color: 0x459a3a, emissive: 0x0e2a0c, emissiveIntensity: 0.32 });
    const bellyCreamMat  = new THREE.MeshLambertMaterial({ map: bellyTex, color: 0xffffff, emissive: 0x352b0f, emissiveIntensity: 0.24 });
    const antlerBrownMat = new THREE.MeshLambertMaterial({ color: 0x5d4619, emissive: 0x191205, emissiveIntensity: 0.24 });
    const whiskerLimeMat = new THREE.MeshLambertMaterial({ color: 0xbce654, emissive: 0x466612, emissiveIntensity: 0.42 });
    const eyeRedMat      = new THREE.MeshBasicMaterial({ color: 0xff1926 });
    const eyeRimMat      = new THREE.MeshLambertMaterial({ color: 0x0c1e0a });
    const mouthPinkMat   = new THREE.MeshLambertMaterial({ color: 0xc24463, emissive: 0x480e1d, emissiveIntensity: 0.36 });
    const fangWhiteMat   = new THREE.MeshLambertMaterial({ color: 0xfaf6ea, emissive: 0x333028, emissiveIntensity: 0.24 });
    const clawBlackMat   = new THREE.MeshLambertMaterial({ color: 0x151813, emissive: 0x040604, emissiveIntensity: 0.2 });

    // Muscular 4-clawed Eastern Dragon limb (oriented cleanly in forward dragon space!)
    const buildDragonLimb = (side, isFront) => {
      const limb = new THREE.Group();
      const s = isFront ? 1.05 : 0.88;

      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(1.35 * s, 9, 8), scaleGreenMat);
      limb.add(shoulder);

      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.98 * s, 1.28 * s, 4.4 * s, 9), scaleGreenMat);
      upper.position.set(side * 1.9 * s, -0.9 * s, 1.3 * s);
      upper.rotation.set(0.65, 0, -side * 0.68);
      limb.add(upper);

      const elbow = new THREE.Mesh(new THREE.SphereGeometry(1.08 * s, 9, 8), scaleGreenMat);
      elbow.position.set(side * 3.6 * s, -1.8 * s, 2.5 * s);
      limb.add(elbow);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.76 * s, 0.98 * s, 4.4 * s, 9), scaleGreenMat);
      forearm.position.set(side * 2.9 * s, -1.3 * s, 4.6 * s);
      forearm.rotation.set(1.32, side * 0.34, side * 0.22);
      limb.add(forearm);

      const wristBelly = new THREE.Mesh(new THREE.SphereGeometry(0.86 * s, 8, 8), bellyCreamMat);
      wristBelly.position.set(side * 2.6 * s, -1.55 * s, 4.9 * s);
      wristBelly.scale.set(0.95, 0.62, 1.65);
      limb.add(wristBelly);

      // Broad clawed palm with 4 spread digits & curved jet-black talons
      const hand = new THREE.Group();
      hand.position.set(side * 2.25 * s, -0.95 * s, 6.7 * s);
      hand.rotation.set(-0.18, -side * 0.25, 0);
      const palm = new THREE.Mesh(new THREE.SphereGeometry(1.12 * s, 9, 8), bellyCreamMat);
      palm.scale.set(1.22, 0.72, 1.15);
      hand.add(palm);

      const clawDefs = [
        { ax: -0.62, ay: 0.18, z: 0.85, x: -0.82 },
        { ax: -0.20, ay: 0.26, z: 1.08, x: -0.28 },
        { ax:  0.24, ay: 0.22, z: 1.04, x:  0.34 },
        { ax:  0.86, ay: -0.14, z: 0.42, x: 0.88 }
      ];
      clawDefs.forEach(ca => {
        const finger = new THREE.Group();
        finger.position.set(side * ca.x * s, 0.05 * s, ca.z * s);
        finger.rotation.set(0.28 - ca.ay, side * ca.ax, 0);

        const knuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.26 * s, 0.35 * s, 1.35 * s, 6), scaleGreenMat);
        knuckle.rotation.x = Math.PI * 0.5;
        knuckle.position.z = 0.52 * s;
        finger.add(knuckle);

        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.28 * s, 1.45 * s, 6), clawBlackMat);
        claw.rotation.x = Math.PI * 0.72;
        claw.position.set(0, -0.28 * s, 1.42 * s);
        finger.add(claw);
        hand.add(finger);
      });

      limb.add(hand);
      return limb;
    };

    // 56 Seamless Tapered Dragon Body Segments (0 = tail tip -> 55 = upper neck)
    const totalSegs = 56;
    const unitSphereGeo = new THREE.SphereGeometry(1, 12, 10);
    const unitBellyGeo  = new THREE.SphereGeometry(1, 10, 8);
    const unitFinGeo    = new THREE.ConeGeometry(0.42, 1.45, 5);

    for (let i = 0; i < totalSegs; i++) {
      const frac = i / (totalSegs - 1);
      // Natural Shenlong silhouette: slim tail -> coiled body -> muscular chest -> strong neck
      const r = frac < 0.28
        ? 0.58 + (frac / 0.28) * 2.18
        : (2.76 + Math.sin(((frac - 0.28) / 0.72) * Math.PI * 0.86) * 0.58 - Math.max(0, frac - 0.84) * 2.4);

      const segGroup = new THREE.Group();
      const segLen = Math.max(r * 1.55, 1.45); // guarantees zero bead-gaps even along slender tail!

      const bodySeg = new THREE.Mesh(unitSphereGeo, scaleGreenMat);
      bodySeg.scale.set(r * 1.04, r * 0.96, segLen);
      segGroup.add(bodySeg);

      // Ribbed Cream-Yellow Ventral Belly Plates
      const belly = new THREE.Mesh(unitBellyGeo, bellyCreamMat);
      belly.position.set(0, -r * 0.30, 0);
      belly.scale.set(r * 0.94, r * 0.74, segLen * 0.94);
      segGroup.add(belly);

      // Sleek Dark-Green Sawtooth Dorsal Spine Ridge
      if (i > 1 && i < totalSegs - 1 && i % 2 === 0) {
        const fin = new THREE.Mesh(unitFinGeo, deepGreenMat);
        fin.scale.set(r * 0.36, r * 0.88, r * 1.15);
        fin.position.set(0, r * 1.00, -r * 0.12);
        fin.rotation.x = -0.62;
        segGroup.add(fin);
      }

      // Sleek Pointed Leafy Dark-Green Tail Fin Tuft (reference silhouette)
      if (i === 0) {
        const tuft = new THREE.Group();
        tuft.position.set(0, 0, -0.8);
        [
          { rz: 0, rx: 0, s: [0.22, 1.35, 3.4], y: 0, z: -2.1 },
          { rz: 0.45, rx: 0.12, s: [0.18, 0.95, 2.5], y: 0.55, z: -1.4 },
          { rz: -0.45, rx: -0.12, s: [0.18, 0.95, 2.5], y: -0.55, z: -1.4 },
          { rz: 0.82, rx: 0.16, s: [0.16, 0.75, 1.9], y: 0.85, z: -0.7 },
          { rz: -0.82, rx: -0.16, s: [0.16, 0.75, 1.9], y: -0.85, z: -0.7 }
        ].forEach(leaf => {
          const blade = new THREE.Mesh(unitFinGeo, deepGreenMat);
          blade.scale.set(leaf.s[0], leaf.s[2], leaf.s[1]);
          blade.position.set(0, leaf.y, leaf.z);
          blade.rotation.set(-Math.PI * 0.5 + leaf.rx, 0, leaf.rz);
          tuft.add(blade);
        });
        segGroup.add(tuft);
      }

      this.shenronGroup.add(segGroup);
      this.shenronSegments.push(segGroup);
    }

    // Dedicated Forward-Oriented Front Arms & Hind Legs Groups (never twisted by spine roll!)
    this.shenronFrontArms = new THREE.Group();
    [-1, 1].forEach(side => {
      const arm = buildDragonLimb(side, true);
      arm.position.set(side * 2.1, -0.4, 0.8);
      arm.userData = { side, isFront: true, baseRotX: arm.rotation.x };
      this.shenronFrontArms.add(arm);
      this.shenronLimbs.push(arm);
    });
    this.shenronGroup.add(this.shenronFrontArms);

    this.shenronHindLegs = new THREE.Group();
    [-1, 1].forEach(side => {
      const leg = buildDragonLimb(side, false);
      leg.position.set(side * 2.3, -1.1, 0.4);
      leg.rotation.set(0.32, side * 0.25, 0);
      leg.userData = { side, isFront: false, baseRotX: leg.rotation.x };
      this.shenronHindLegs.add(leg);
      this.shenronLimbs.push(leg);
    });
    this.shenronGroup.add(this.shenronHindLegs);

    // Sculpted Iconic Shenlong Head (prominent red eyes under V-brow, tapered roaring snout, brown deer antlers, feathery mane, flowing lime whiskers)
    const head = new THREE.Group();

    const cranium = new THREE.Mesh(new THREE.SphereGeometry(2.7, 14, 12), scaleGreenMat);
    cranium.scale.set(1.06, 0.95, 1.22);
    head.add(cranium);

    [-1, 1].forEach(side => {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8), scaleGreenMat);
      cheek.position.set(side * 2.0, -0.3, 1.1);
      cheek.scale.set(0.95, 0.82, 1.35);
      head.add(cheek);
    });

    // Sculpted Tapered Snout (narrower than brow so crimson eyes remain boldly visible from front!)
    const snoutGeo = new THREE.CylinderGeometry(1.08, 1.65, 4.7, 8);
    const upperSnout = new THREE.Mesh(snoutGeo, scaleGreenMat);
    upperSnout.rotation.x = Math.PI * 0.5 + 0.08;
    upperSnout.position.set(0, -0.15, 3.75);
    upperSnout.scale.set(1.12, 1.0, 0.72);
    head.add(upperSnout);

    const snoutTip = new THREE.Mesh(new THREE.SphereGeometry(1.22, 10, 8), scaleGreenMat);
    snoutTip.position.set(0, -0.25, 5.85);
    snoutTip.scale.set(1.08, 0.68, 0.85);
    head.add(snoutTip);

    [-0.78, 0.78].forEach(nx => {
      const nostrilBump = new THREE.Mesh(new THREE.SphereGeometry(0.46, 8, 8), scaleGreenMat);
      nostrilBump.position.set(nx, 0.25, 5.72);
      nostrilBump.scale.set(0.88, 0.72, 1.1);
      head.add(nostrilBump);

      const nostrilHole = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), eyeRimMat);
      nostrilHole.position.set(nx * 1.06, 0.16, 6.08);
      head.add(nostrilHole);
    });

    // Prominent Fierce V-Angled Brow Ridges & Large Glowing Crimson Eyes (clearly visible from front & below!)
    [-1, 1].forEach(side => {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.82, 2.35), scaleGreenMat);
      brow.position.set(side * 1.38, 1.92, 2.25);
      brow.rotation.set(0.24, -side * 0.24, -side * 0.36);
      head.add(brow);

      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.98, 10, 8), eyeRimMat);
      socket.position.set(side * 1.48, 1.18, 2.58);
      socket.scale.set(1.05, 0.68, 1.05);
      socket.rotation.z = -side * 0.32;
      head.add(socket);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.78, 10, 8), eyeRedMat);
      eye.position.set(side * 1.52, 1.15, 2.96);
      eye.scale.set(0.98, 0.56, 0.92);
      eye.rotation.set(0.12, side * 0.18, -side * 0.34);
      head.add(eye);
    });

    // Upper Mouth Roof & Ivory Fangs/Teeth
    const upperPalate = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.36, 3.8), mouthPinkMat);
    upperPalate.position.set(0, -0.82, 3.65);
    head.add(upperPalate);

    [-0.95, 0.95].forEach(fx => {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.02, 6), fangWhiteMat);
      fang.position.set(fx, -1.2, 5.25);
      fang.rotation.x = Math.PI;
      head.add(fang);
    });
    for (let ti = -2; ti <= 2; ti++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.52, 5), fangWhiteMat);
      tooth.position.set(ti * 0.36, -1.04, 5.52 - Math.abs(ti) * 0.12);
      tooth.rotation.x = Math.PI;
      head.add(tooth);
    }

    // Articulated Roaring Lower Jaw + Pink Tongue + Lower Teeth
    const jawPivot = new THREE.Group();
    jawPivot.position.set(0, -0.95, 1.35);
    jawPivot.rotation.x = 0.44;

    const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.95, 4.3), scaleGreenMat);
    lowerJaw.position.set(0, -0.42, 2.25);
    jawPivot.add(lowerJaw);

    const chinBelly = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.52, 4.1), bellyCreamMat);
    chinBelly.position.set(0, -0.86, 2.25);
    jawPivot.add(chinBelly);

    const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.96, 10, 8), mouthPinkMat);
    tongue.position.set(0, 0.08, 2.35);
    tongue.scale.set(0.92, 0.38, 1.72);
    jawPivot.add(tongue);

    [-0.82, 0.82].forEach(fx => {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.82, 6), fangWhiteMat);
      fang.position.set(fx, 0.34, 3.85);
      jawPivot.add(fang);
    });
    for (let ti = -2; ti <= 2; ti++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.45, 5), fangWhiteMat);
      tooth.position.set(ti * 0.32, 0.24, 4.05 - Math.abs(ti) * 0.10);
      jawPivot.add(tooth);
    }

    this.shenronJaw = jawPivot;
    head.add(jawPivot);

    // Gnarled Branching Wood-Brown Deer Antlers (exact Shenlong reference color & forks!)
    [-1, 1].forEach(side => {
      const antler = new THREE.Group();
      antler.position.set(side * 1.48, 2.25, -0.15);
      antler.rotation.set(-0.22, 0, -side * 0.24);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.64, 5.4, 8), antlerBrownMat);
      trunk.position.set(0, 2.5, 0);
      antler.add(trunk);

      const crownTip = new THREE.Mesh(new THREE.SphereGeometry(0.48, 7, 7), antlerBrownMat);
      crownTip.position.set(0, 5.2, 0);
      antler.add(crownTip);

      const outerFork = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.45, 3.3, 7), antlerBrownMat);
      outerFork.position.set(side * 1.18, 3.65, 0.2);
      outerFork.rotation.z = -side * 0.68;
      antler.add(outerFork);
      const outerCap = new THREE.Mesh(new THREE.SphereGeometry(0.38, 6, 6), antlerBrownMat);
      outerCap.position.set(side * 2.15, 4.82, 0.2);
      antler.add(outerCap);

      const innerTine = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.38, 2.35, 7), antlerBrownMat);
      innerTine.position.set(-side * 0.65, 2.55, 0.68);
      innerTine.rotation.set(0.50, 0, side * 0.56);
      antler.add(innerTine);
      const innerCap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), antlerBrownMat);
      innerCap.position.set(-side * 1.18, 3.48, 1.18);
      antler.add(innerCap);

      head.add(antler);
    });

    // Lush Layered Green Mane & Swept Cheek Ruffs (broad organic locks instead of thin spikes!)
    for (let m = 0; m < 18; m++) {
      const a = (m / 17) * Math.PI * 1.6 - Math.PI * 0.8;
      const lock = new THREE.Mesh(new THREE.ConeGeometry(0.95, 4.8 + (m % 2) * 1.2, 6), maneGreenMat);
      lock.scale.set(1.0, 1.0, 0.55);
      lock.position.set(Math.sin(a) * 2.65, Math.cos(a) * 2.25 + 0.15, -1.25);
      lock.rotation.set(-0.78, 0, -a * 0.92);
      head.add(lock);
    }
    [-0.65, 0, 0.65].forEach(bx => {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.9, 5), deepGreenMat);
      tuft.position.set(bx, -1.55, 1.1);
      tuft.rotation.x = Math.PI - 0.52;
      jawPivot.add(tuft);
    });

    // Long Flowing S-Curved Lime-Green Whiskers
    [-1, 1].forEach(side => {
      const pts = [
        new THREE.Vector3(side * 1.25, -0.2, 5.25),
        new THREE.Vector3(side * 4.6, -0.75, 5.9),
        new THREE.Vector3(side * 8.4, 0.6, 3.6),
        new THREE.Vector3(side * 10.6, 3.4, 0.4),
        new THREE.Vector3(side * 9.2, 6.6, -2.5),
        new THREE.Vector3(side * 11.4, 8.4, -4.2)
      ];
      const curve = new THREE.CatmullRomCurve3(pts);
      const whisker = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.17, 6, false), whiskerLimeMat);
      whisker.userData = { side };
      head.add(whisker);
      this.shenronWhiskers.push(whisker);
    });

    this.shenronHead = head;
    this.shenronGroup.add(head);

    // Soft Key Light illuminating Shenlong's scales, red eyes & roaring jaw in storm sky
    this.shenronLight = new THREE.PointLight(0xe4ffbe, 1.85, 85);
    this.shenronLight.position.set(0, 34, 18);
    this.shenronGroup.add(this.shenronLight);

    // Subtle Golden Summoning Light Pillar (does not wash out Shenlong's face/antlers)
    this.shenronBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 5.5, 220, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
    );
    this.shenronBeam.position.y = 95;
    this.shenronGroup.add(this.shenronBeam);

    // Orbiting 7 Summoning Dragon Balls Ring
    this.summonOrbGroup = new THREE.Group();
    const orbGeo = new THREE.SphereGeometry(1.15, 18, 18);
    const orbMat = new THREE.MeshBasicMaterial({ color: 0xffc300 });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const orb = new THREE.Mesh(orbGeo, orbMat.clone());
      orb.position.set(Math.cos(a) * 8.5, 3.2, Math.sin(a) * 8.5);
      this.summonOrbGroup.add(orb);
      this.summonOrbs.push(orb);
    }
    this.shenronGroup.add(this.summonOrbGroup);

    scene.add(this.shenronGroup);
  },

  updateWorld(dt, animTime, shenronState) {
    // Animate Stylized Ocean & River Water Shader + Sky wisps
    if (this.waterMat) {
      this.waterMat.uniforms.uTime.value = animTime;
      if (this.skyMat) {
        this.waterMat.uniforms.uStorm.value = this.skyMat.uniforms.stormBlend.value;
      }
    }
    if (this.skyMat && this.skyMat.uniforms.uTime) {
      this.skyMat.uniforms.uTime.value = animTime;
      if (shenronState.active) {
        // Dramatic periodic green-gold Shenron lightning flashes in the storm clouds
        const flashPulse = Math.pow(Math.max(0, Math.sin(animTime * 3.7) * Math.sin(animTime * 11.3)), 10.0);
        this.skyMat.uniforms.lightning.value = flashPulse * 1.15;
      } else {
        this.skyMat.uniforms.lightning.value *= Math.max(0, 1 - dt * 6);
      }
    }
    if (this.sunHalo && this.skyMat) {
      this.sunHalo.material.opacity = (0.25 + Math.sin(animTime * 1.8) * 0.05) * (1 - this.skyMat.uniforms.stormBlend.value);
    }

    // Flickering Altar, Bridge & Hut Lantern Flames + Rotating Sacred Altar Runes
    for (let i = 0; i < this.lanternFlames.length; i++) {
      const f = this.lanternFlames[i];
      const flicker = 0.92 + Math.sin(animTime * 11 + i * 2.1) * 0.12;
      f.scale.setScalar(flicker);
    }
    // Flickering Goku Campfire 3D Flames
    for (let i = 0; i < this.campfireFlames.length; i++) {
      const cf = this.campfireFlames[i];
      const u = cf.userData;
      const fl = 0.85 + Math.sin(animTime * 16 + u.phase) * 0.22;
      cf.scale.set(0.92 + Math.cos(animTime * 14 + u.phase) * 0.12, fl, 0.92 + Math.sin(animTime * 12 + u.phase) * 0.12);
      cf.rotation.y += dt * 2.5;
    }
    // Gentle Hovering Capsule Corp Pod
    if (this.hoverPod) {
      this.hoverPod.position.y = this.hoverPod.userData.baseY + Math.sin(animTime * 2.2) * 0.28;
      this.hoverPod.rotation.z = Math.sin(animTime * 1.4) * 0.03;
    }
    // Floating Sky Islands & Spinning Crystals
    for (let i = 0; i < this.skyIslands.length; i++) {
      const isl = this.skyIslands[i];
      const u = isl.userData;
      isl.position.y = u.baseY + Math.sin(animTime * 0.9 + u.phase) * 0.45;
      if (u.crystal) u.crystal.rotation.y += dt * 1.2;
    }
    // Cascading Mountain Waterfall Shader & Mist Spray
    for (let i = 0; i < this.waterfallMats.length; i++) {
      this.waterfallMats[i].uniforms.uTime.value = animTime;
    }
    for (let i = 0; i < this.waterfallMist.length; i++) {
      const mp = this.waterfallMist[i];
      const u = mp.userData;
      const cyc = (animTime * 0.55 + u.phase) % 1;
      mp.position.y = u.baseY + cyc * 6.5;
      mp.scale.setScalar(0.8 + cyc * 1.2);
    }
    // Soaring Flapping Mountain Birds
    for (let i = 0; i < this.birds.length; i++) {
      const b = this.birds[i];
      const u = b.userData;
      const ang = animTime * u.speed + u.phase;
      const nx = u.cx + Math.cos(ang) * u.rad;
      const nz = u.cz + Math.sin(ang) * u.rad;
      const ny = u.alt + Math.sin(animTime * 1.2 + u.phase) * 4.5;
      b.position.set(nx, ny, nz);
      b.rotation.y = Math.atan2(-Math.sin(ang), Math.cos(ang));
      const flap = Math.sin(animTime * 9.5 + u.phase * 3) * 0.52;
      u.rWing.rotation.z = flap;
      u.lWing.rotation.z = -flap;
    }
    // Jumping Giant Paozu River Fish!
    for (let i = 0; i < this.jumpingFish.length; i++) {
      const f = this.jumpingFish[i];
      const u = f.userData;
      const localT = (animTime + u.phase) % u.cycleLen;
      if (localT < 1.35) {
        const p = localT / 1.35; // 0..1 parabolic leap arc
        const arcY = Math.sin(p * Math.PI) * 5.6;
        f.visible = true;
        f.position.set(u.bx, this.waterY - 0.6 + arcY, u.bz + (p - 0.5) * 6.5);
        f.rotation.x = -(0.5 - p) * 2.1;
      } else {
        f.visible = false;
      }
    }
    // Friendly Grazing Paozu Dinosaur
    if (this.dinosaur && this.dinosaur.userData) {
      const { neckPivot, tailPivot } = this.dinosaur.userData;
      neckPivot.rotation.x = Math.sin(animTime * 0.75) * 0.14;
      neckPivot.rotation.y = Math.cos(animTime * 0.45) * 0.18;
      tailPivot.rotation.y = Math.sin(animTime * 1.1) * 0.22;
    }
    if (this.altarRuneDisc) {
      this.altarRuneDisc.rotation.z = animTime * 0.16;
      this.altarRuneDisc.material.opacity = shenronState.active
        ? 0.95
        : (0.48 + Math.sin(animTime * 2.2) * 0.16);
    }

    // Falling Sakura Petals drifting gently in the breeze
    for (let i = 0; i < this.sakuraPetals.length; i++) {
      const p = this.sakuraPetals[i];
      const u = p.userData;
      p.position.y -= u.fallSpeed * dt;
      if (p.position.y < u.baseY + 0.25) {
        p.position.y = u.baseY + u.heightSpan;
      }
      p.position.x = u.cx + Math.sin(animTime * 1.3 + u.swayPhase) * 2.4;
      p.position.z = u.cz + Math.cos(animTime * 1.1 + u.swayPhase) * 2.0;
      p.rotation.x += dt * 1.8;
      p.rotation.y += dt * 2.3;
    }

    // Gentle cloud drift
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 1200) c.position.x = -1200;
    }

    // Chimney smoke rise
    for (let i = 0; i < this.chimneySmoke.length; i++) {
      const p = this.chimneySmoke[i];
      const cycle = ((animTime * 0.45 + p.userData.phase) % 1);
      p.position.y = p.userData.baseY + cycle * 9.5;
      p.position.x = p.userData.baseX + Math.sin(animTime * 1.5 + i) * 0.8 + cycle * 1.8;
      p.scale.setScalar(0.6 + cycle * 1.4);
      p.material.opacity = (1 - cycle) * 0.5;
    }

    // Floating sunlight motes
    for (let i = 0; i < this.ambientMotes.length; i++) {
      const m = this.ambientMotes[i];
      m.position.y = m.userData.baseY + Math.sin(animTime * 1.4 + m.userData.phase) * m.userData.radius;
      m.rotation.y += dt * 1.2;
    }

    // Dragon Balls bobbing & rotating halo
    for (let i = 0; i < this.dragonBalls.length; i++) {
      const b = this.dragonBalls[i];
      if (!b.collected) {
        b.mesh.position.y = b.baseY + Math.sin(animTime * 2.4 + i) * 0.65;
        b.mesh.rotation.y += dt * 1.4;
        b.halo.rotation.z += dt * 2.2;
        b.beacon.material.opacity = 0.10 + Math.sin(animTime * 3 + i) * 0.05;
      }
    }

    // Sky Rings pulse & cooldown
    for (let i = 0; i < this.skyRings.length; i++) {
      const r = this.skyRings[i];
      r.group.rotation.z = Math.sin(animTime * 1.5 + r.phase) * 0.15;
      if (r.cooldown > 0) r.cooldown = Math.max(0, r.cooldown - dt);
    }

    // Shattered debris physics with terrain bounce
    for (let i = this.debrisParticles.length - 1; i >= 0; i--) {
      const d = this.debrisParticles[i];
      d.life -= dt;
      if (d.life <= 0) {
        if (d.mesh.parent) d.mesh.parent.remove(d.mesh);
        this.debrisParticles.splice(i, 1);
      } else {
        d.vel.y -= 38 * dt;
        d.mesh.position.addScaledVector(d.vel, dt);
        const floorY = this.getRenderedTerrainHeight(d.mesh.position.x, d.mesh.position.z) + 0.35;
        if (d.mesh.position.y < floorY && d.vel.y < 0) {
          d.mesh.position.y = floorY;
          d.vel.y *= -0.42;
          d.vel.x *= 0.72;
          d.vel.z *= 0.72;
        }
        d.mesh.rotation.x += dt * 7;
        d.mesh.rotation.z += dt * 5;
        const frac = Math.min(1, d.life / 0.55);
        d.mesh.scale.setScalar((d.baseScale || 1) * Math.max(0.05, frac));
      }
    }

    // Scorch craters cool down & fade gracefully
    for (let i = this.scorchMarks.length - 1; i >= 0; i--) {
      const s = this.scorchMarks[i];
      s.life -= dt;
      if (s.life <= 0) {
        if (s.group.parent) s.group.parent.remove(s.group);
        s.charMat.dispose();
        s.rimMat.dispose();
        this.scorchMarks.splice(i, 1);
      } else {
        const p = s.life / s.maxLife;
        s.rimMat.opacity = Math.max(0, Math.pow(p, 2.2) * 0.60);
        s.charMat.opacity = Math.min(0.76, p * 1.15);
      }
    }

    // Blasted trees smoothly regrow after exploration cooldown
    for (let i = 0; i < this.trees.length; i++) {
      const t = this.trees[i];
      if (!t.blasted) continue;
      t.regenTimer -= dt;
      if (t.regenTimer <= 0) {
        t.blasted = false;
        t.stump.visible = false;
        t.crownParts.forEach(p => { p.visible = true; });
      }
    }

    // Shenron Sky Blend & Silky-Smooth Serpentine Emergence / Departure Animation
    if (this.skyMat) {
      const targetStorm = (shenronState.active && !shenronState.departing) ? 1.0 : 0.0;
      this.skyMat.uniforms.stormBlend.value += (targetStorm - this.skyMat.uniforms.stormBlend.value) * Math.min(1, dt * 1.35);
      if (this.sunDisc) {
        this.sunDisc.material.opacity = 0.92 * (1 - this.skyMat.uniforms.stormBlend.value);
      }
    }

    if (shenronState.active) {
      const smooth = (a, b, x) => {
        const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
        return u * u * (3 - 2 * u);
      };
      const t = shenronState.timer || 0;
      const dep = shenronState.departing ? smooth(0, 1.35, shenronState.departTimer || 0) : 0;
      const depFade = 1 - smooth(0.28, 1.0, dep);
      const depLift = dep * dep * 34;

      // Stage 1: 7 Dragon Balls spiral up & golden pillar shoots cleanly into the storm sky
      const orbReveal = smooth(0.0, 1.05, t) * depFade;
      const orbRadius = 11.2 - smooth(0.0, 1.2, t) * 2.8 + dep * 4.5;
      this.summonOrbGroup.rotation.y += dt * (2.2 + (1 - smooth(0.6, 2.2, t)) * 2.4 + dep * 3.5);
      this.summonOrbs.forEach((orb, idx) => {
        const a = (idx / 7) * Math.PI * 2;
        const pulse = (0.85 + Math.sin(animTime * 8 + idx) * 0.22) * Math.max(0.001, orbReveal);
        orb.position.set(Math.cos(a) * orbRadius, 0.8 + smooth(0.0, 1.15, t) * 2.6 + Math.sin(animTime * 4 + idx) * 0.35 + dep * 5, Math.sin(a) * orbRadius);
        orb.scale.setScalar(pulse);
      });

      const beamGrow = smooth(0.12, 1.3, t);
      const beamSettle = smooth(2.4, 3.6, t);
      this.shenronBeam.scale.set(1 + dep * 0.45, Math.max(0.001, beamGrow), 1 + dep * 0.45);
      this.shenronBeam.position.y = 95 * beamGrow;
      const baseBeamOpacity = beamGrow * (0.28 - beamSettle * 0.16) + Math.sin(animTime * 6.5) * 0.03;
      const depFlash = shenronState.departing ? Math.sin(dep * Math.PI) * 0.32 : 0;
      this.shenronBeam.material.opacity = Math.max(0, (baseBeamOpacity * depFade) + depFlash);

      // Stage 2: Head-first serpentine emergence out of the golden light pillar (0.6s -> 3.3s)
      const emerge = smooth(0.6, 3.3, t);
      const wave = animTime * 2.0;
      const total = this.shenronSegments.length;
      if (!this._lookTarget) this._lookTarget = new THREE.Vector3();
      const _lookTarget = this._lookTarget;
      const breath = Math.sin(animTime * 2.1);
      const roar = Math.min(1, shenronState.roarTimer || 0);

      const sampleSpine = (frac, out) => {
        const segEmerge = smooth(0, 1, emerge * 1.48 - (1 - frac) * 0.48);
        const targetH = 5.5 + frac * 31.0 + Math.sin(frac * Math.PI * 2.15) * 3.8;
        const sway = Math.sin(wave * 0.72 - frac * 4.2) * 1.1 * segEmerge;
        const coilSpread = segEmerge * (1 - dep * 0.45);
        const coilX = Math.sin(frac * Math.PI * 2.85 - 0.55) * (12.2 * (1 - frac * 0.68)) * coilSpread + sway;
        const coilZ = Math.cos(frac * Math.PI * 2.85 - 0.55) * (8.5 * (1 - frac * 0.52)) * coilSpread + frac * 4.8 * segEmerge;
        const h = (2.5 + (targetH - 2.5) * segEmerge) + Math.sin(wave * 1.1 + frac * 4.5) * 0.8 * segEmerge + depLift;
        out.set(coilX, h, coilZ);
        return segEmerge;
      };

      let chestReveal = 0;
      let hipReveal = 0;
      let headReveal = 0;
      for (let i = 0; i < total; i++) {
        const seg = this.shenronSegments[i];
        const frac = i / (total - 1);
        const segReveal = sampleSpine(frac, seg.position);
        const sc = Math.max(0.001, segReveal * depFade);
        seg.scale.setScalar(sc);

        if (i === Math.floor(total * 0.80)) chestReveal = segReveal;
        if (i === Math.floor(total * 0.32)) hipReveal = segReveal;
        if (i === total - 1) headReveal = segReveal;

        const nextFrac = Math.min(1, frac + 0.035);
        sampleSpine(nextFrac, _lookTarget);
        if (i === total - 1) {
          _lookTarget.set(seg.position.x * 0.4, seg.position.y - 1.2, seg.position.z + 6.0);
        }
        this.shenronGroup.localToWorld(_lookTarget);
        seg.lookAt(_lookTarget);
      }

      // Connect Shenlong Head smoothly to neck & sweep downward into heroic gaze
      const neckPos = this.shenronSegments[total - 1].position;
      const headScale = Math.max(0.001, headReveal * depFade);
      this.shenronHead.scale.setScalar(headScale);
      this.shenronHead.position.set(neckPos.x, neckPos.y + 0.55 * headScale, neckPos.z + 1.85 * headScale);
      this.shenronHead.rotation.x = (-0.35 * (1 - headReveal)) + 0.36 * headReveal + breath * 0.05 - roar * 0.16 - dep * 0.45;
      this.shenronHead.rotation.y = Math.sin(wave * 0.45) * 0.12 * headReveal;
      this.shenronHead.rotation.z = Math.sin(wave * 0.35) * 0.04 * headReveal;

      // Anchor forward-facing clawed arms & hind legs with staggered smooth unfurl
      if (this.shenronFrontArms) {
        const chestPos = this.shenronSegments[Math.floor(total * 0.80)].position;
        const armScale = Math.max(0.001, smooth(0.25, 1.0, chestReveal) * depFade);
        this.shenronFrontArms.scale.setScalar(armScale);
        this.shenronFrontArms.position.set(chestPos.x, chestPos.y - 0.8 * armScale, chestPos.z + 1.1 * armScale);
        this.shenronFrontArms.rotation.y = Math.sin(wave * 0.45) * 0.10;
      }
      if (this.shenronHindLegs) {
        const hipPos = this.shenronSegments[Math.floor(total * 0.32)].position;
        const legScale = Math.max(0.001, smooth(0.25, 1.0, hipReveal) * depFade);
        this.shenronHindLegs.scale.setScalar(legScale);
        this.shenronHindLegs.position.set(hipPos.x, hipPos.y - 0.6 * legScale, hipPos.z + 0.8 * legScale);
      }

      if (this.shenronJaw) {
        this.shenronJaw.rotation.x = 0.28 + Math.max(0, breath) * 0.08 + roar * 0.38;
      }
      const whiskerUnfurl = Math.max(0.001, smooth(0.2, 1.0, headReveal));
      this.shenronWhiskers.forEach((w, idx) => {
        w.scale.setScalar(whiskerUnfurl);
        w.rotation.z = Math.sin(animTime * 2.5 + idx * Math.PI) * 0.09;
        w.rotation.x = Math.sin(animTime * 3.2 + idx) * 0.07;
      });
      this.shenronLimbs.forEach((limb, idx) => {
        limb.rotation.x = (limb.userData.baseRotX || 0) + Math.sin(animTime * 2.1 + idx * 1.4) * 0.08;
      });
      if (this.shenronLight) {
        this.shenronLight.position.set(neckPos.x, neckPos.y + 2, neckPos.z + 15);
        this.shenronLight.intensity = (beamGrow * 0.6 + headReveal * 1.35 + roar * 1.15) * depFade;
      }
    }
  }
};

if (window.Game && window.Game.Views) {
  window.Game.Views.WorldView = window.WorldBuilder;
}
