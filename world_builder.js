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
  shenronGroup: null,
  shenronSegments: [],
  shenronHead: null,
  shenronWhiskers: [],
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

  _createGrassTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e8efe2';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const shade = 210 + Math.floor(Math.random() * 44);
      ctx.fillStyle = `rgb(${shade - 10}, ${shade}, ${shade - 14})`;
      ctx.fillRect(x, y, 2 + Math.random() * 3, 2 + Math.random() * 3);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(42, 42);
    return tex;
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
    this._buildTreesAndFoliage(scene);
    this._buildCloudsAndMotes(scene);
    this._buildDestructibles(scene);
    this._buildSkyRings(scene);
    this._buildDragonBalls(scene);
    this._buildShenron(scene);
  },

  _buildSkyDome(scene) {
    const skyGeo = new THREE.SphereGeometry(2200, 32, 24);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x1f7ae0) },
        midColor: { value: new THREE.Color(0x6ec3f7) },
        bottomColor: { value: new THREE.Color(0xc9ecff) },
        stormBlend: { value: 0.0 }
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
        uniform float stormBlend;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
          vec3 dayCol = mix(bottomColor, midColor, smoothstep(0.0, 0.28, h));
          dayCol = mix(dayCol, topColor, smoothstep(0.24, 0.85, h));
          vec3 stormBottom = vec3(0.08, 0.14, 0.16);
          vec3 stormTop = vec3(0.02, 0.01, 0.07);
          vec3 stormCol = mix(stormBottom, stormTop, smoothstep(0.0, 0.7, h));
          gl_FragColor = vec4(mix(dayCol, stormCol, stormBlend), 1.0);
        }
      `
    });
    const skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    scene.add(skyDome);

    // Radiant Sun Disc
    this.sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(95, 32),
      new THREE.MeshBasicMaterial({ color: 0xfff8d6, transparent: true, opacity: 0.92, fog: false })
    );
    this.sunDisc.position.set(600, 920, -650);
    this.sunDisc.lookAt(0, 0, 0);
    scene.add(this.sunDisc);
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

    // Sparkling Water Plane
    this.waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(this.worldSize, this.worldSize, 1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshPhongMaterial({
        color: 0x22a6e0,
        emissive: 0x062d47,
        emissiveIntensity: 0.35,
        specular: 0xb8f2ff,
        shininess: 95,
        transparent: true,
        opacity: 0.78
      })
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
    const roofMat = new THREE.MeshLambertMaterial({ color: 0xd94b2b });
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x7c4f28 });
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffe07d });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.6, 5.2, 18), wallMat);
    body.position.y = 2.6;
    body.castShadow = true;
    body.receiveShadow = true;
    hut.add(body);

    const roof = new THREE.Mesh(new THREE.SphereGeometry(6.8, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), roofMat);
    roof.position.y = 4.9;
    roof.castShadow = true;
    hut.add(roof);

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

    /* 2. ANCIENT DRAGON ALTAR (0, 14, -78) */
    const altar = new THREE.Group();
    const altarY = this.getTerrainHeight(0, -78);
    altar.position.set(0, altarY, -78);

    const stoneMat = new THREE.MeshLambertMaterial({ color: 0x9ea3a8 });
    const darkStoneMat = new THREE.MeshLambertMaterial({ color: 0x6f767d });

    const dais1 = new THREE.Mesh(new THREE.CylinderGeometry(16, 18, 1.2, 24), stoneMat);
    dais1.position.y = 0.6;
    dais1.receiveShadow = true;
    const dais2 = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 13, 1.0, 24), darkStoneMat);
    dais2.position.y = 1.6;
    dais2.receiveShadow = true;
    altar.add(dais1, dais2);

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

    // Ancient Stone Pillars framing the Altar
    [-12, 12].forEach(px => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 13, 10), stoneMat);
      col.position.set(px, 6.5, -10);
      col.castShadow = true;
      altar.add(col);
    });
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(28, 1.6, 2.2), darkStoneMat);
    lintel.position.set(0, 12.8, -10);
    lintel.castShadow = true;
    altar.add(lintel);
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

    const kSign = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.7, 0.4), whiteMat);
    kSign.position.set(0, 6.2, 5.7);
    kame.add(kSign);

    // Wooden Pier Dock extending over water
    const dock = new THREE.Mesh(new THREE.BoxGeometry(6, 0.8, 22), woodMat);
    dock.position.set(0, -4.4, 34);
    dock.receiveShadow = true;
    kame.add(dock);
    this.platforms.push({ shape: 'box', x: 440, z: -146, hx: 3.5, hz: 12, y: kameY - 4.0 });

    // Palm trees on Kame Island
    [[-16, -8], [16, -6], [-14, 14], [18, 12]].forEach(([px, pz]) => {
      const palm = this._createPalmTree();
      palm.position.set(px, 0, pz);
      kame.add(palm);
    });
    scene.add(kame);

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

    // 8 Sanctuary Pillars around Korin Lookout
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 9, 8), towerMat);
      p.position.set(Math.cos(a) * 16.5, towerH + 4.5, Math.sin(a) * 16.5);
      korin.add(p);
    }
    scene.add(korin);
    this.platforms.push({ shape: 'circle', x: korinX, z: korinZ, r: 19.5, y: towerTopY });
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
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6b4423 });
    const stumpMat = new THREE.MeshLambertMaterial({ color: 0x2a1d17 });
    const greenMat = new THREE.MeshLambertMaterial({ color: 0x45a332 });
    const lightGreenMat = new THREE.MeshLambertMaterial({ color: 0x62bd3c });
    const sakuraMat = new THREE.MeshLambertMaterial({ color: 0xffa6c9 });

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
      top.castShadow = true;

      const top2 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4, 1), mat);
      top2.position.set(1.2, 7.6, -0.8);
      tree.add(trunk, top, top2);
      registerTree(tree, [trunk, top, top2], isEven ? 0x45a332 : 0x62bd3c, tx, ty, tz, s);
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

  _buildShenron(scene) {
    this.shenronGroup = new THREE.Group();
    this.shenronGroup.visible = false;

    const scaleGreenMat = new THREE.MeshLambertMaterial({ color: 0x16803c, emissive: 0x052810, emissiveIntensity: 0.4 });
    const bellyGoldMat = new THREE.MeshLambertMaterial({ color: 0xf4d35e, emissive: 0x453200, emissiveIntensity: 0.3 });
    const hornGoldMat = new THREE.MeshLambertMaterial({ color: 0xffc300, emissive: 0x996600, emissiveIntensity: 0.4 });
    const eyeRedMat = new THREE.MeshBasicMaterial({ color: 0xff1e27 });
    const crestMat = new THREE.MeshLambertMaterial({ color: 0xffe066, emissive: 0xffaa00, emissiveIntensity: 0.45 });

    // 36 Articulated Tapered Dragon Body Segments
    const totalSegs = 36;
    for (let i = 0; i < totalSegs; i++) {
      const t = i / totalSegs;
      const r = 3.2 * (1 - t * 0.65);
      const segGroup = new THREE.Group();

      const bodySeg = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), scaleGreenMat);
      bodySeg.scale.set(1.0, 0.95, 1.35);
      segGroup.add(bodySeg);

      // Ribbed Golden Belly Plate
      const belly = new THREE.Mesh(new THREE.SphereGeometry(r * 0.88, 10, 8), bellyGoldMat);
      belly.position.set(0, -r * 0.25, 0);
      belly.scale.set(0.95, 0.65, 1.25);
      segGroup.add(belly);

      // Golden Dorsal Spike Crest
      if (i % 2 === 0) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(r * 0.35, r * 1.35, 5), crestMat);
        spike.position.set(0, r * 0.95, 0);
        spike.rotation.x = -0.35;
        segGroup.add(spike);
      }

      this.shenronGroup.add(segGroup);
      this.shenronSegments.push(segGroup);
    }

    // Detailed Majestic Shenron Head
    const head = new THREE.Group();
    const cranium = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.6, 5.4), scaleGreenMat);
    head.add(cranium);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 4.8), scaleGreenMat);
    snout.position.set(0, 0.2, 4.4);
    head.add(snout);

    const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.1, 4.2), bellyGoldMat);
    lowerJaw.position.set(0, -1.2, 3.9);
    lowerJaw.rotation.x = 0.22; // Slightly open roaring jaw!
    head.add(lowerJaw);

    // Ivory Fangs
    [-1.05, 1.05].forEach(fx => {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.9, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      fang.position.set(fx, -0.7, 5.8);
      fang.rotation.x = Math.PI;
      head.add(fang);
    });

    // Glowing Crimson Eyes
    [-1.7, 1.7].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 10), eyeRedMat);
      eye.position.set(ex, 1.25, 2.5);
      eye.scale.set(0.8, 0.65, 1.3);
      head.add(eye);
    });

    // Branching Golden Antlers
    [-1.4, 1.4].forEach(ax => {
      const side = Math.sign(ax);
      const mainHorn = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.48, 8.5, 8), hornGoldMat);
      mainHorn.position.set(ax * 1.5, 4.4, -1.6);
      mainHorn.rotation.z = -side * 0.42;
      mainHorn.rotation.x = -0.55;
      head.add(mainHorn);

      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 3.8, 6), hornGoldMat);
      branch.position.set(ax * 2.6, 6.2, -2.1);
      branch.rotation.z = side * 0.38;
      head.add(branch);
    });

    // Long Flowing Golden Whiskers
    [-1.5, 1.5].forEach(wx => {
      const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.04, 11.5, 6), hornGoldMat);
      whisker.position.set(wx * 1.7, 0.0, 5.8);
      whisker.rotation.z = Math.sign(wx) * 1.25;
      whisker.rotation.y = Math.sign(wx) * 0.35;
      head.add(whisker);
      this.shenronWhiskers.push(whisker);
    });

    const headAura = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 14, 12),
      new THREE.MeshBasicMaterial({
        color: 0xffe066,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    headAura.position.set(0, 1.5, 4);
    head.add(headAura);

    this.shenronHead = head;
    this.shenronGroup.add(head);

    // Towering Golden Summoning Light Pillar
    this.shenronBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 6.5, 220, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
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

    // Shenron Sky Blend & Dragon Coiling Animation
    if (this.skyMat) {
      const targetStorm = shenronState.active ? 1.0 : 0.0;
      this.skyMat.uniforms.stormBlend.value += (targetStorm - this.skyMat.uniforms.stormBlend.value) * Math.min(1, dt * 1.8);
      if (this.sunDisc) {
        this.sunDisc.material.opacity = 0.92 * (1 - this.skyMat.uniforms.stormBlend.value);
      }
    }

    if (shenronState.active && this.shenronGroup.visible) {
      const rise = Math.min(1, shenronState.timer / 2.2);
      const easeRise = 1 - Math.pow(1 - rise, 3);
      const wave = animTime * 2.2;

      this.summonOrbGroup.rotation.y += dt * 2.4;
      this.summonOrbs.forEach((orb, idx) => {
        const pulse = 1 + Math.sin(animTime * 8 + idx) * 0.25;
        orb.scale.setScalar(pulse);
      });

      this.shenronBeam.material.opacity = 0.22 + Math.sin(animTime * 7) * 0.08;

      // Sinuous coiling dragon spine rising gracefully out of the golden pillar!
      const total = this.shenronSegments.length;
      if (!this._lookTarget) this._lookTarget = new THREE.Vector3();
      const _lookTarget = this._lookTarget;
      for (let i = 0; i < total; i++) {
        const seg = this.shenronSegments[i];
        const frac = i / total; // 0 = tail, 1 = neck
        const h = (4 + frac * 42) * easeRise;
        const coilRadius = (1 - frac * 0.35) * 11 * Math.sin(frac * Math.PI * 0.95 + 0.2);
        const ang = wave - frac * 5.2;
        seg.position.set(
          Math.cos(ang) * coilRadius,
          h + Math.sin(wave * 1.5 + frac * 4) * 1.4,
          Math.sin(ang) * coilRadius
        );
        // Orient segment along curve tangent (convert local -> world for Object3D.lookAt)
        const nextFrac = Math.min(1, (i + 1) / total);
        const nextAng = wave - nextFrac * 5.2;
        const nextR = (1 - nextFrac * 0.35) * 11 * Math.sin(nextFrac * Math.PI * 0.95 + 0.2);
        const nextH = (4 + nextFrac * 42) * easeRise;
        _lookTarget.set(Math.cos(nextAng) * nextR, nextH, Math.sin(nextAng) * nextR);
        this.shenronGroup.localToWorld(_lookTarget);
        seg.lookAt(_lookTarget);
      }

      // Position Head towering above and looking majestically down toward Goku!
      const headY = 47 * easeRise + Math.sin(wave * 1.5) * 1.5;
      this.shenronHead.position.set(Math.sin(wave * 0.6) * 2.2, headY, 4.5);
      this.shenronHead.rotation.x = 0.32 + Math.sin(wave * 1.2) * 0.06;
      this.shenronHead.rotation.y = Math.sin(wave * 0.5) * 0.14;
      this.shenronWhiskers.forEach((w, idx) => {
        w.rotation.x = Math.sin(animTime * 4 + idx) * 0.18;
      });
    }
  }
};
