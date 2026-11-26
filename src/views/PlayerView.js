/* =====================================================================
   PLAYER 3D VISUALS & 69-BONE BIOMECHANICS VIEW (src/views/PlayerView.js)
   - Kid Goku 69-bone Collada rig loader & skeletal pose interpolator
   - Seamless GLSL Anime Flying Nimbus (Awan Kinton) & volumetric tail
   - Multi-layered Kamehameha plasma beam, dual helixes & pulse rings
   - Nyoi-bo Power Pole (back, melee smash, world-space vault pole)
   - Animated GLSL Fresnel Ki Aura Shell & ground contact shadow
   ===================================================================== */
(function (global) {
  'use strict';

  // Verified 8-phase Walk & Run biomechanics (0=Heel Strike, 0.25=Mid-Stance, 0.5=Toe-Off, 0.75=Mid-Swing)
  const WALK_THIGH = [-0.46, -0.30,  0.02,  0.32,  0.44,  0.18, -0.24, -0.48];
  const WALK_KNEE  = [ 0.12,  0.24,  0.14,  0.12,  0.34,  0.78,  0.84,  0.28];
  const WALK_ANKLE = [-0.20,  0.02,  0.00,  0.08,  0.28,  0.24,  0.06, -0.14];

  const RUN_THIGH  = [-0.82, -0.48,  0.05,  0.52,  0.76,  0.30, -0.48, -0.84];
  const RUN_KNEE   = [ 0.22,  0.44,  0.28,  0.22,  0.56,  1.38,  1.38,  0.48];
  const RUN_ANKLE  = [-0.16,  0.04,  0.02,  0.15,  0.40,  0.32,  0.08, -0.10];

  const WALK_ARM   = [ 0.36,  0.24,  0.00, -0.28, -0.42, -0.26,  0.04,  0.28];
  const WALK_ELBOW = [ 0.35,  0.42,  0.52,  0.65,  0.74,  0.64,  0.48,  0.38];

  const RUN_ARM    = [ 0.78,  0.52,  0.02, -0.58, -0.88, -0.55,  0.04,  0.62];
  const RUN_ELBOW  = [ 0.72,  0.85,  1.05,  1.28,  1.45,  1.25,  0.98,  0.78];

  function createCloudWispTexture() {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    const puffs = [
      [64, 64, 52, 0.72],
      [44, 62, 34, 0.55],
      [84, 60, 34, 0.55],
      [64, 46, 36, 0.62],
      [54, 76, 32, 0.45],
      [76, 74, 30, 0.45]
    ];
    puffs.forEach(([x, y, r, a]) => {
      const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
      g.addColorStop(0.0, `rgba(255, 250, 210, ${a})`);
      g.addColorStop(0.5, `rgba(255, 214, 56, ${a * 0.68})`);
      g.addColorStop(1.0, 'rgba(255, 175, 20, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });
    return new THREE.CanvasTexture(cv);
  }

  function createContinuousNimbusTailGeo(length = 7.4, segsLen = 28, segsRad = 16) {
    const geo = new THREE.BufferGeometry();
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    for (let i = 0; i <= segsLen; i++) {
      const u = i / segsLen;
      const z = -1.65 - u * length;
      const rBase = Math.pow(1 - u, 1.35) * 1.18 + Math.sin(u * Math.PI) * 0.14;
      const rx = rBase * 1.15;
      const ry = rBase * 0.62;
      for (let j = 0; j <= segsRad; j++) {
        const v = j / segsRad;
        const ang = v * Math.PI * 2;
        const cx = Math.cos(ang);
        const cy = Math.sin(ang);
        positions.push(cx * rx, cy * ry, z);
        const nx = cx / Math.max(0.01, rx);
        const ny = cy / Math.max(0.01, ry);
        const nLen = Math.hypot(nx, ny) || 1;
        normals.push(nx / nLen, ny / nLen, 0.15);
        uvs.push(u, v);
      }
    }
    const stride = segsRad + 1;
    for (let i = 0; i < segsLen; i++) {
      for (let j = 0; j < segsRad; j++) {
        const a = i * stride + j;
        const b = a + stride;
        const c = b + 1;
        const d = a + 1;
        indices.push(a, b, d, b, c, d);
      }
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }

  function createNyoiBo(length, radius, withStrap = false) {
    const poleGroup = new THREE.Group();
    const shaftMat = new THREE.MeshLambertMaterial({ color: 0xd90429 });
    const capMat = new THREE.MeshPhongMaterial({ color: 0xffd166, shininess: 90 });

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 10), shaftMat);
    poleGroup.add(shaft);

    const capH = length * 0.07;
    [-1, 1].forEach(side => {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.15, radius * 1.15, capH, 10), capMat);
      cap.position.y = side * (length * 0.5 - capH * 0.4);
      poleGroup.add(cap);
    });

    if (withStrap) {
      const strap = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 1.28, radius * 1.28, length * 0.14, 10),
        new THREE.MeshLambertMaterial({ color: 0x4a2c18 })
      );
      poleGroup.add(strap);
    }
    return poleGroup;
  }

  const PlayerView = {
    // Scene graph roots
    playerGroup: null,
    gokuWrapper: null,
    backPole: null,
    powerPoleMesh: null,
    vaultPoleGroup: null,
    vaultPoleShaft: null,
    vaultPoleTopCap: null,
    contactShadow: null,
    contactShadowMat: null,
    auraMat: null,
    auraShell: null,

    // Flying Nimbus refs
    nimbusGroup: null,
    nimbusWispTex: null,
    nimbusCloudMat: null,
    nimbusTailMat: null,
    nimbusPuffs: [],
    nimbusRimWisps: [],

    // Kamehameha beam refs
    kameGroup: null,
    kiSphere: null,
    kiCoreGlow: null,
    kiBeamCore: null,
    kiBeamOuter: null,
    kiHelix1: null,
    kiHelix2: null,
    beamPulseRings: [],
    kameLight: null,

    // Skeleton state
    gokuBones: {},
    gokuMaterials: [],
    boneTargets: {},
    boneCurrent: {},
    isSkeletonReady: false,

    // Biomechanics animation cursors
    walkPhase: 0,
    swimPhase: 0,
    prevHalfStep: 0,
    prevSwimSign: 1,
    gaitBlend: 0,
    gokuOffsetY: 0,
    targetWrapperY: 0,

    // Reusable scratch vectors
    _euler: null,
    _qDelta: null,
    _vpUp: null,
    _vpDir: null,
    _vpHandPos: null,
    _tmpFootR: null,
    _tmpFootL: null,
    _shadowUpVec: null,

    init(scene, player) {
      this._euler = new THREE.Euler();
      this._qDelta = new THREE.Quaternion();
      this._vpUp = new THREE.Vector3(0, 1, 0);
      this._vpDir = new THREE.Vector3();
      this._vpHandPos = new THREE.Vector3();
      this._tmpFootR = new THREE.Vector3();
      this._tmpFootL = new THREE.Vector3();
      this._shadowUpVec = new THREE.Vector3(0, 1, 0);

      this._buildNimbus(scene);
      this._buildKamehameha(scene);
      this._buildPlayerMeshes(scene, player);
      return this;
    },

    _buildNimbus(scene) {
      this.nimbusGroup = new THREE.Group();
      this.nimbusWispTex = createCloudWispTexture();

      this.nimbusCloudMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0.0 },
          uBoost: { value: 0.0 },
          uTopColor: { value: new THREE.Color(0xfffbe0) },
          uMidColor: { value: new THREE.Color(0xffd630) },
          uBotColor: { value: new THREE.Color(0xf08c16) },
          uSunDir: { value: new THREE.Vector3(0.45, 0.82, 0.35).normalize() }
        },
        vertexShader: `
          uniform float uTime;
          varying vec3 vWorldNormal;
          varying vec3 vViewDir;
          varying float vHeight;
          varying float vNoise;
          void main() {
            vec3 p = position;
            float n1 = sin(p.x * 3.1 + uTime * 2.2) * cos(p.y * 3.6 - uTime * 1.8) * sin(p.z * 2.7 + uTime * 2.0);
            float n2 = sin(p.x * 6.2 - uTime * 3.1 + p.z * 5.4) * 0.5;
            float disp = (n1 * 0.085 + n2 * 0.035);
            p += normal * disp;
            vNoise = n1 * 0.5 + 0.5;
            vec4 localInGroup = vec4(p, 1.0);
            vec4 worldPos = modelMatrix * localInGroup;
            vHeight = p.y;
            vWorldNormal = normalize(mat3(modelMatrix) * normal);
            vViewDir = normalize(cameraPosition - worldPos.xyz);
            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `,
        fragmentShader: `
          uniform vec3 uTopColor;
          uniform vec3 uMidColor;
          uniform vec3 uBotColor;
          uniform vec3 uSunDir;
          uniform float uBoost;
          varying vec3 vWorldNormal;
          varying vec3 vViewDir;
          varying float vHeight;
          varying float vNoise;
          void main() {
            vec3 N = normalize(vWorldNormal);
            vec3 V = normalize(vViewDir);
            float ndl = dot(N, uSunDir) * 0.5 + 0.5;
            float upGrad = smoothstep(-0.65, 0.72, N.y * 0.75 + vHeight * 0.35 + vNoise * 0.14);
            vec3 col = mix(uBotColor, uMidColor, smoothstep(0.05, 0.58, upGrad));
            col = mix(col, uTopColor, smoothstep(0.52, 0.96, upGrad * 0.8 + ndl * 0.32));
            float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.1);
            col = mix(col, uTopColor, fresnel * (0.58 + uBoost * 0.25));
            col += vec3(0.18, 0.13, 0.02) * uBoost;
            gl_FragColor = vec4(col, 1.0);
          }
        `
      });

      this.nimbusTailMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0.0 },
          uFlySpeed: { value: 0.0 },
          uTurnWhip: { value: 0.0 },
          uBoost: { value: 0.0 },
          uTopColor: { value: new THREE.Color(0xfffbe0) },
          uMidColor: { value: new THREE.Color(0xffd630) },
          uBotColor: { value: new THREE.Color(0xf08c16) }
        },
        vertexShader: `
          uniform float uTime;
          uniform float uFlySpeed;
          uniform float uTurnWhip;
          varying float vU;
          varying vec3 vNorm;
          varying vec3 vViewDir;
          void main() {
            vec3 p = position;
            float u = uv.x;
            vU = u;
            p.z *= (1.0 + uFlySpeed * 0.65);
            float waveX = sin(uTime * (6.2 + uFlySpeed * 5.5) - u * 6.5) * (0.18 + u * 0.72);
            float waveY = cos(uTime * (5.0 + uFlySpeed * 4.5) - u * 5.8) * (0.08 + u * 0.32) + u * 0.42;
            p.x += waveX - uTurnWhip * u * u;
            p.y += waveY;
            float puff = sin(u * 18.0 - uTime * 9.0) * 0.08 * (1.0 - u * 0.6);
            p += normal * puff;
            vec4 wp = modelMatrix * vec4(p, 1.0);
            vNorm = normalize(mat3(modelMatrix) * normal);
            vViewDir = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uTopColor;
          uniform vec3 uMidColor;
          uniform vec3 uBotColor;
          uniform float uBoost;
          varying float vU;
          varying vec3 vNorm;
          varying vec3 vViewDir;
          void main() {
            vec3 N = normalize(vNorm);
            vec3 V = normalize(vViewDir);
            float up = smoothstep(-0.5, 0.7, N.y);
            vec3 col = mix(uBotColor, uMidColor, up);
            col = mix(col, uTopColor, smoothstep(0.45, 0.95, up) * 0.7 + pow(1.0 - max(dot(N, V), 0.0), 2.0) * 0.55);
            col += vec3(0.2, 0.14, 0.03) * uBoost;
            float alpha = smoothstep(1.0, 0.76, vU) * (0.94 - vU * 0.18);
            gl_FragColor = vec4(col, alpha);
          }
        `
      });

      const nimbusBodyGeo = new THREE.SphereGeometry(1.0, 22, 16);
      this.nimbusPuffs = [];
      const cumulusSculpt = [
        { x: 0.0,   y: 0.02,  z: 0.15,  sx: 2.05, sy: 0.76, sz: 2.35 },
        { x: 0.0,   y: 0.08,  z: 1.95,  sx: 1.38, sy: 0.72, sz: 1.28 },
        { x: 0.0,   y: -0.05, z: 2.75,  sx: 0.85, sy: 0.48, sz: 0.82 },
        { x: -1.48, y: 0.10,  z: 0.95,  sx: 1.28, sy: 0.72, sz: 1.22 },
        { x:  1.48, y: 0.10,  z: 0.95,  sx: 1.28, sy: 0.72, sz: 1.22 },
        { x: -1.92, y: -0.02, z: -0.25, sx: 1.22, sy: 0.66, sz: 1.32 },
        { x:  1.92, y: -0.02, z: -0.25, sx: 1.22, sy: 0.66, sz: 1.32 },
        { x: -1.32, y: 0.06,  z: -1.45, sx: 1.18, sy: 0.64, sz: 1.24 },
        { x:  1.32, y: 0.06,  z: -1.45, sx: 1.18, sy: 0.64, sz: 1.24 },
        { x: 0.0,   y: 0.05,  z: -1.85, sx: 1.48, sy: 0.68, sz: 1.45 },
        { x: -0.68, y: 0.28,  z: 0.35,  sx: 1.05, sy: 0.56, sz: 1.15 },
        { x:  0.68, y: 0.28,  z: 0.35,  sx: 1.05, sy: 0.56, sz: 1.15 },
        { x: 0.0,   y: 0.26,  z: -0.75, sx: 1.15, sy: 0.56, sz: 1.22 }
      ];
      cumulusSculpt.forEach((cl, idx) => {
        const lobe = new THREE.Mesh(nimbusBodyGeo, this.nimbusCloudMat);
        lobe.position.set(cl.x, cl.y, cl.z);
        lobe.scale.set(cl.sx, cl.sy, cl.sz);
        lobe.castShadow = true;
        lobe.userData = { bx: cl.x, by: cl.y, bz: cl.z, sx: cl.sx, sy: cl.sy, sz: cl.sz, phase: idx * 0.62 };
        this.nimbusGroup.add(lobe);
        this.nimbusPuffs.push(lobe);
      });

      const nimbusTailMesh = new THREE.Mesh(createContinuousNimbusTailGeo(7.6, 28, 16), this.nimbusTailMat);
      this.nimbusGroup.add(nimbusTailMesh);

      this.nimbusRimWisps = [];
      const rimWispSpots = [
        [-1.8, 0.12, 0.8, 3.0], [1.8, 0.12, 0.8, 3.0],
        [-2.1, -0.05, -0.5, 2.8], [2.1, -0.05, -0.5, 2.8],
        [0.0, 0.18, 2.2, 2.8], [0.0, 0.10, -2.1, 3.2]
      ];
      rimWispSpots.forEach(([wx, wy, wz, ws], idx) => {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: this.nimbusWispTex,
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        }));
        sp.position.set(wx, wy, wz);
        sp.scale.set(ws, ws * 0.72, 1);
        sp.userData = { bx: wx, by: wy, bz: wz, bs: ws, phase: idx * 1.1 };
        this.nimbusGroup.add(sp);
        this.nimbusRimWisps.push(sp);
      });

      const nimbusLight = new THREE.PointLight(0xffd23f, 2.6, 26);
      nimbusLight.position.y = -0.15;
      this.nimbusGroup.add(nimbusLight);
      this.nimbusGroup.visible = false;
      scene.add(this.nimbusGroup);
    },

    _buildKamehameha(scene) {
      const BEAM_LEN = global.Game.Config.kameBeamLength;
      this.kameGroup = new THREE.Group();
      scene.add(this.kameGroup);

      this.kiSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.95, 20, 20),
        new THREE.MeshBasicMaterial({ color: 0xb8f8ff, transparent: true, opacity: 0.94 })
      );
      this.kiSphere.visible = false;
      this.kameGroup.add(this.kiSphere);

      this.kiCoreGlow = new THREE.Mesh(
        new THREE.SphereGeometry(1.45, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0x00b4ff, transparent: true, opacity: 0.45 })
      );
      this.kiSphere.add(this.kiCoreGlow);

      const kiBeamGeo = new THREE.CylinderGeometry(1.45, 0.55, BEAM_LEN, 18, 1, true);
      kiBeamGeo.rotateX(Math.PI / 2);
      kiBeamGeo.translate(0, 0, BEAM_LEN / 2);
      this.kiBeamCore = new THREE.Mesh(
        kiBeamGeo,
        new THREE.MeshBasicMaterial({ color: 0xe6ffff, transparent: true, opacity: 0.95, side: THREE.DoubleSide })
      );
      this.kiBeamCore.visible = false;
      this.kameGroup.add(this.kiBeamCore);

      const kiOuterGeo = new THREE.CylinderGeometry(2.8, 0.95, BEAM_LEN, 20, 1, true);
      kiOuterGeo.rotateX(Math.PI / 2);
      kiOuterGeo.translate(0, 0, BEAM_LEN / 2);
      this.kiBeamOuter = new THREE.Mesh(
        kiOuterGeo,
        new THREE.MeshBasicMaterial({ color: 0x00b8ff, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false })
      );
      this.kiBeamOuter.visible = false;
      this.kameGroup.add(this.kiBeamOuter);

      this.beamPulseRings = [];
      for (let i = 0; i < 6; i++) {
        const r = new THREE.Mesh(
          new THREE.TorusGeometry(2.8, 0.28, 8, 24),
          new THREE.MeshBasicMaterial({ color: 0x80f0ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        r.visible = false;
        this.kameGroup.add(r);
        this.beamPulseRings.push({ mesh: r, offset: i / 6 });
      }

      const buildBeamHelix = (phaseOffset, colorHex) => {
        const pts = [];
        const steps = 42;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const ang = u * Math.PI * 12 + phaseOffset;
          const rad = 1.15 + u * 2.15;
          pts.push(new THREE.Vector3(Math.cos(ang) * rad, Math.sin(ang) * rad, u * BEAM_LEN));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const geo = new THREE.TubeGeometry(curve, 64, 0.22, 6, false);
        const mat = new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const m = new THREE.Mesh(geo, mat);
        m.visible = false;
        this.kameGroup.add(m);
        return m;
      };
      this.kiHelix1 = buildBeamHelix(0, 0x90f8ff);
      this.kiHelix2 = buildBeamHelix(Math.PI, 0x00b4ff);

      this.kameLight = new THREE.PointLight(0x00d9ff, 0, 125);
      this.kameGroup.add(this.kameLight);
    },

    _buildPlayerMeshes(scene, player) {
      this.playerGroup = new THREE.Group();
      scene.add(this.playerGroup);

      this.gokuWrapper = new THREE.Group();
      this.playerGroup.add(this.gokuWrapper);

      // Properly proportioned Nyoi-bo attached behind Goku's upper back
      this.backPole = createNyoiBo(0.80, 0.016, true);
      this.backPole.position.set(0.0, 0.01, -0.265);
      this.backPole.rotation.set(-0.12, 0, 0.62);

      // Extending Power Pole for Melee Finisher
      this.powerPoleMesh = createNyoiBo(2.8, 0.032, false);
      this.powerPoleMesh.visible = false;
      this.playerGroup.add(this.powerPoleMesh);

      // Realistic World-Space Telescoping Nyoi-bo for Pole Vault
      this.vaultPoleGroup = new THREE.Group();
      const vpShaftMat = new THREE.MeshPhongMaterial({ color: 0xe6092b, emissive: 0x3a0008, emissiveIntensity: 0.25, shininess: 65 });
      const vpCapMat = new THREE.MeshPhongMaterial({ color: 0xffd166, emissive: 0x664400, emissiveIntensity: 0.3, shininess: 110 });
      const vpShaftGeo = new THREE.CylinderGeometry(0.085, 0.085, 1.0, 12);
      vpShaftGeo.translate(0, 0.5, 0);
      this.vaultPoleShaft = new THREE.Mesh(vpShaftGeo, vpShaftMat);
      this.vaultPoleShaft.castShadow = true;
      const vaultPoleBotCap = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.28, 12), vpCapMat);
      vaultPoleBotCap.position.y = 0.14;
      this.vaultPoleTopCap = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.28, 12), vpCapMat);
      this.vaultPoleTopCap.position.y = 1.0;
      this.vaultPoleGroup.add(this.vaultPoleShaft, vaultPoleBotCap, this.vaultPoleTopCap);
      this.vaultPoleGroup.visible = false;
      scene.add(this.vaultPoleGroup);

      // Ground Contact Shadow Disc
      const shadowTexCanvas = document.createElement('canvas');
      shadowTexCanvas.width = 64;
      shadowTexCanvas.height = 64;
      const sCtx = shadowTexCanvas.getContext('2d');
      const sGrad = sCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
      sGrad.addColorStop(0, 'rgba(10, 18, 14, 0.62)');
      sGrad.addColorStop(0.55, 'rgba(10, 18, 14, 0.28)');
      sGrad.addColorStop(1, 'rgba(10, 18, 14, 0)');
      sCtx.fillStyle = sGrad;
      sCtx.fillRect(0, 0, 64, 64);
      this.contactShadowMat = new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(shadowTexCanvas),
        transparent: true,
        opacity: 0.85,
        depthWrite: false
      });
      this.contactShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2),
        this.contactShadowMat
      );
      scene.add(this.contactShadow);

      // Animated GLSL Fresnel Flame/Ki Aura Shell
      this.auraMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0.0 },
          uOpacity: { value: 0.0 },
          uColorInner: { value: new THREE.Color(0xfff3a8) },
          uColorOuter: { value: new THREE.Color(0xffb703) }
        },
        vertexShader: `
          uniform float uTime;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 p = position;
            float flare = sin(p.y * 4.5 - uTime * 14.0 + p.x * 3.0) * 0.14;
            p.xz *= 1.0 + flare * (0.4 + uv.y);
            vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uOpacity;
          uniform vec3 uColorInner;
          uniform vec3 uColorOuter;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          varying vec2 vUv;
          void main() {
            float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vViewDir)));
            float flame = sin(vUv.x * 24.0 + uTime * 6.0) * cos(vUv.y * 14.0 - uTime * 16.0);
            float alpha = pow(rim, 1.45) * (0.72 + 0.28 * flame) * smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
            vec3 col = mix(uColorOuter, uColorInner, smoothstep(0.35, 0.85, rim + flame * 0.15));
            gl_FragColor = vec4(col, clamp(alpha * uOpacity * 2.4, 0.0, 0.92));
          }
        `
      });
      this.auraShell = new THREE.Mesh(new THREE.SphereGeometry(2.45, 22, 20), this.auraMat);
      this.auraShell.scale.set(0.88, 1.42, 0.88);
      this.auraShell.position.y = 2.05;
      this.playerGroup.add(this.auraShell);

      this.playerGroup.position.copy(player.pos);
      this.playerGroup.rotation.y = player.rotY;
    },

    loadRiggedGoku(onReady) {
      if (!global.GOKU_USER_DAE_XML) {
        console.error('GOKU_USER_DAE_XML not found!');
        if (onReady) onReady();
        return;
      }

      try {
        const loader = new THREE.ColladaLoader();
        const collada = loader.parse(global.GOKU_USER_DAE_XML, '');
        const daeScene = collada.scene;
        daeScene.updateMatrixWorld(true);

        daeScene.traverse(obj => {
          if (obj.isBone) {
            this.gokuBones[obj.name] = obj;
            obj.userData.restLocalQuat = obj.quaternion.clone();
            obj.userData.restLocalPos = obj.position.clone();
            const wq = new THREE.Quaternion();
            obj.getWorldQuaternion(wq);
            obj.userData.restWorldQuat = wq;
            obj.userData.restWorldQuatInv = wq.clone().invert();

            this.boneTargets[obj.name] = { rx: 0, ry: 0, rz: 0, order: 'XYZ' };
            this.boneCurrent[obj.name] = { rx: 0, ry: 0, rz: 0, order: 'XYZ' };
          }
          if (obj.isMesh || obj.isSkinnedMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            obj.frustumCulled = false;
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach(m => {
              if (m) {
                m.side = THREE.DoubleSide;
                m.skinning = true;
                if (m.shininess !== undefined) m.shininess = Math.max(m.shininess || 0, 26);
                if (!this.gokuMaterials.includes(m)) this.gokuMaterials.push(m);
              }
            });
          }
        });

        this.gokuWrapper.add(daeScene);
        this.gokuWrapper.scale.setScalar(1.9);

        if (this.gokuBones['bone_017']) {
          const chestCharAnchor = new THREE.Group();
          chestCharAnchor.quaternion.copy(this.gokuBones['bone_017'].userData.restWorldQuatInv);
          chestCharAnchor.add(this.backPole);
          this.gokuBones['bone_017'].add(chestCharAnchor);
        } else {
          this.backPole.position.set(0.0, 1.32, -0.22);
          this.gokuWrapper.add(this.backPole);
        }

        this.isSkeletonReady = true;

        const player = global.Game.Models.PlayerModel;
        const gameState = global.Game.Models.GameStateModel;
        this.computeTargetPose(0, 0, 'IDLE', player, gameState, global.Game.Views.WorldView);
        this.snapCurrentToTarget();
        this.applySkeletonRotations();
      } catch (err) {
        console.error('Error loading Goku skeleton:', err);
      }

      if (onReady) onReady();
    },

    setBoneTarget(name, rx, ry, rz, order = 'XYZ') {
      if (!this.boneTargets[name]) return;
      this.boneTargets[name].rx = rx;
      this.boneTargets[name].ry = ry;
      this.boneTargets[name].rz = rz;
      this.boneTargets[name].order = order;
    },

    snapCurrentToTarget() {
      for (const name in this.boneTargets) {
        this.boneCurrent[name].rx = this.boneTargets[name].rx;
        this.boneCurrent[name].ry = this.boneTargets[name].ry;
        this.boneCurrent[name].rz = this.boneTargets[name].rz;
        this.boneCurrent[name].order = this.boneTargets[name].order;
      }
    },

    rotateBoneCharSpace(boneName, rx, ry, rz, order = 'XYZ') {
      const bone = this.gokuBones[boneName];
      if (!bone) return;
      this._euler.set(rx, ry, rz, order);
      this._qDelta.setFromEuler(this._euler);
      bone.quaternion.copy(bone.userData.restLocalQuat)
        .multiply(bone.userData.restWorldQuatInv)
        .multiply(this._qDelta)
        .multiply(bone.userData.restWorldQuat);
    },

    applySkeletonRotations() {
      for (const name in this.boneCurrent) {
        const c = this.boneCurrent[name];
        this.rotateBoneCharSpace(name, c.rx, c.ry, c.rz, c.order);
      }
    },

    setFingerCurl(curlAmount) {
      const rFingers = ['bone_023', 'bone_024', 'bone_025', 'bone_026', 'bone_027', 'bone_028', 'bone_029', 'bone_030'];
      const lFingers = ['bone_037', 'bone_038', 'bone_039', 'bone_040', 'bone_041', 'bone_042', 'bone_043', 'bone_044'];
      rFingers.forEach(b => this.setBoneTarget(b, 0, curlAmount, curlAmount * 0.7, 'XYZ'));
      lFingers.forEach(b => this.setBoneTarget(b, 0, -curlAmount, -curlAmount * 0.7, 'XYZ'));
    },

    computeTargetPose(dt, moveSpeedRatio, stateName, player, gameState, worldView) {
      const cfg = global.Game.Config;
      const M = global.Game.Utils.Math;
      const Vfx = global.Game.Views.VfxView;
      const Audio = global.Game.Views.AudioView;
      const t = gameState.animTime;
      const keys = gameState.keys;
      const kameState = gameState.kameState;
      const setBoneTarget = this.setBoneTarget.bind(this);
      const setFingerCurl = this.setFingerCurl.bind(this);

      setBoneTarget('bone_002', 0, 0, 0, 'YXZ');
      setBoneTarget('bone_016', 0, 0, 0, 'YXZ');
      setBoneTarget('bone_017', 0, 0, 0, 'YXZ');
      setBoneTarget('bone_046', 0, 0, 0, 'YXZ');
      setBoneTarget('bone_047', 0, 0, 0, 'YXZ');
      setBoneTarget('bone_018', 0, 0, 0, 'XYZ');
      setBoneTarget('bone_032', 0, 0, 0, 'XYZ');
      setBoneTarget('bone_021', 0, 0, 0, 'XYZ');
      setBoneTarget('bone_035', 0, 0, 0, 'XYZ');

      this.targetWrapperY = 0;
      const turnBank = THREE.MathUtils.clamp(player.turnDelta * 3.8, -0.35, 0.35);

      const wantsGait = (stateName === 'LOCOMOTION') ? 1 : 0;
      this.gaitBlend = M.damp(this.gaitBlend, wantsGait, 14, dt);

      if (stateName === 'KAME_CHARGE') {
        const cp = kameState ? THREE.MathUtils.clamp(kameState.chargeProg || 0, 0, 1) : 0.5;
        const coil = 0.58 + 0.42 * cp;
        const stanceBend = 0.85 + 0.25 * cp;
        setBoneTarget('bone_009', -0.46 * stanceBend, 0, -0.26, 'XYZ');
        setBoneTarget('bone_010', 0.78 * stanceBend, 0, 0, 'XYZ');
        setBoneTarget('bone_011', -0.32, 0, 0, 'XYZ');
        setBoneTarget('bone_013', -0.40 * stanceBend, 0, 0.26, 'XYZ');
        setBoneTarget('bone_014', 0.72 * stanceBend, 0, 0, 'XYZ');
        setBoneTarget('bone_015', -0.26, 0, 0, 'XYZ');

        const shakeAmp = 0.012 + 0.042 * cp * cp + (kameState ? kameState.pulseBoost * 0.05 : 0);
        const shake = Math.sin(t * 52) * shakeAmp;
        setBoneTarget('bone_016', 0.16 + 0.12 * coil, -0.62 * coil, 0, 'YXZ');
        setBoneTarget('bone_017', 0.12 + 0.08 * coil, -0.42 * coil, 0, 'YXZ');
        setBoneTarget('bone_047', -0.10 - 0.10 * cp, 0.82 * coil, 0, 'YXZ');

        setBoneTarget('bone_019', 0.32 + 0.08 * cp + shake, 0, 1.15, 'XYZ');
        setBoneTarget('bone_020', 0, 1.45, 0, 'XYZ');
        setBoneTarget('bone_033', -0.60 - 0.10 * cp + shake, -0.55, -0.85, 'XYZ');
        setBoneTarget('bone_034', 0, -1.15, 0, 'XYZ');
        setFingerCurl(0.15);

      } else if (stateName === 'KAME_BLAST') {
        const aimP = (kameState && typeof kameState.aimPitch === 'number') ? kameState.aimPitch : 0;
        setBoneTarget('bone_009', 0.45, 0, -0.16, 'XYZ');
        setBoneTarget('bone_010', 0.36, 0, 0, 'XYZ');
        setBoneTarget('bone_013', -0.68, 0, 0.16, 'XYZ');
        setBoneTarget('bone_014', 0.88, 0, 0, 'XYZ');

        const recoil = Math.sin(t * 62) * 0.04;
        setBoneTarget('bone_016', 0.34 - aimP * 0.48, 0, 0, 'YXZ');
        setBoneTarget('bone_017', 0.22 - aimP * 0.34, 0, 0, 'YXZ');
        setBoneTarget('bone_047', -0.25 - aimP * 0.38, 0, 0, 'YXZ');

        setBoneTarget('bone_019', -0.15 - aimP * 0.45 + recoil, 1.48, 0.22, 'YXZ');
        setBoneTarget('bone_020', 0, 0.18, 0, 'XYZ');
        setBoneTarget('bone_021', -0.5, 0, 0, 'XYZ');
        setBoneTarget('bone_033', -0.15 - aimP * 0.45 + recoil, -1.48, -0.22, 'YXZ');
        setBoneTarget('bone_034', 0, -0.18, 0, 'XYZ');
        setBoneTarget('bone_035', -0.5, 0, 0, 'XYZ');
        setFingerCurl(0.0);

      } else if (stateName === 'STORY_CELEBRATE') {
        const bounce = Math.abs(Math.sin(t * 7.5));
        this.targetWrapperY = bounce * 0.24;
        setBoneTarget('bone_002', 0, Math.sin(t * 3.5) * 0.12, Math.sin(t * 3.5) * 0.06, 'YXZ');
        setBoneTarget('bone_016', -0.10 + bounce * 0.08, -0.14, 0, 'YXZ');
        setBoneTarget('bone_017', -0.08, -0.10, 0, 'YXZ');
        setBoneTarget('bone_047', -0.16 + Math.sin(t * 6) * 0.08, Math.sin(t * 3.2) * 0.16, 0.08, 'YXZ');
        setBoneTarget('bone_019', -2.55 + Math.sin(t * 8) * 0.14, 0.15, 0.35, 'XYZ');
        setBoneTarget('bone_020', 0, 0.32, 0, 'XYZ');
        setBoneTarget('bone_033', -0.25, 0, -1.05, 'XYZ');
        setBoneTarget('bone_034', 0, -1.25, 0, 'XYZ');
        setBoneTarget('bone_009', -0.16 - bounce * 0.22, 0, -0.10, 'XYZ');
        setBoneTarget('bone_010', 0.32 + bounce * 0.36, 0, 0, 'XYZ');
        setBoneTarget('bone_011', -0.16, 0, 0, 'XYZ');
        setBoneTarget('bone_013', -0.12 - bounce * 0.18, 0, 0.10, 'XYZ');
        setBoneTarget('bone_014', 0.28 + bounce * 0.32, 0, 0, 'XYZ');
        setBoneTarget('bone_015', -0.14, 0, 0, 'XYZ');
        setFingerCurl(0.92);

      } else if (stateName === 'OSSU') {
        const gElapsed = (performance.now() - gameState.greetingStartTime) * 0.001;
        const isFirstPhrase = gElapsed < 0.56;
        const wave = isFirstPhrase ? Math.sin(t * 15) * 0.25 : Math.sin(t * 14) * 0.35;
        setBoneTarget('bone_016', isFirstPhrase ? -0.08 : 0.04, isFirstPhrase ? 0.10 : -0.14, 0.05, 'YXZ');
        setBoneTarget('bone_047', 0.12 * Math.sin(t * 7), isFirstPhrase ? -0.08 : 0.12, 0.10, 'YXZ');
        setBoneTarget('bone_019', -0.45, 0.22, -0.35 + wave * 0.45, 'XYZ');
        setBoneTarget('bone_020', 0, isFirstPhrase ? (0.45 + wave) : (0.72 + wave), 0.6, 'XYZ');
        setBoneTarget('bone_033', -0.12, isFirstPhrase ? 0 : 0.25, isFirstPhrase ? -1.18 : -0.95, 'XYZ');
        setBoneTarget('bone_034', 0, isFirstPhrase ? -0.65 : -1.15, 0, 'XYZ');
        setBoneTarget('bone_009', -0.08, 0, -0.08, 'XYZ');
        setBoneTarget('bone_010', 0.16, 0, 0, 'XYZ');
        setBoneTarget('bone_011', -0.08, 0, 0, 'XYZ');
        setBoneTarget('bone_013', -0.08, 0, 0.08, 'XYZ');
        setBoneTarget('bone_014', 0.16, 0, 0, 'XYZ');
        setBoneTarget('bone_015', -0.08, 0, 0, 'XYZ');
        setFingerCurl(0.1);

      } else if (stateName === 'NIMBUS') {
        const isBoost = gameState.isSprintHeld() && moveSpeedRatio > 0.1;
        this.targetWrapperY = -0.28 + Math.sin(t * 3.8) * 0.10;

        const surfTwist = -0.45;
        const forwardLean = isBoost ? 0.54 : (0.20 + moveSpeedRatio * 0.22);

        setBoneTarget('bone_002', 0, surfTwist, turnBank * 0.85, 'YXZ');
        setBoneTarget('bone_016', forwardLean, -surfTwist * 0.6, turnBank * 0.55, 'YXZ');
        setBoneTarget('bone_017', forwardLean * 0.5, -surfTwist * 0.4, 0, 'YXZ');
        setBoneTarget('bone_046', -forwardLean * 0.6, 0, 0, 'YXZ');
        setBoneTarget('bone_047', -forwardLean * 0.5, -turnBank * 0.6, 0, 'YXZ');

        const kneeFlex = 0.78 + Math.sin(t * 6) * 0.08;
        setBoneTarget('bone_009', -0.58, 0, -0.25, 'XYZ');
        setBoneTarget('bone_010', kneeFlex, 0, 0, 'XYZ');
        setBoneTarget('bone_011', -0.25, 0, 0, 'XYZ');
        setBoneTarget('bone_013', -0.42, 0, 0.28, 'XYZ');
        setBoneTarget('bone_014', kneeFlex * 0.9, 0, 0, 'XYZ');
        setBoneTarget('bone_015', -0.20, 0, 0, 'XYZ');

        const armWave = Math.sin(t * 5) * 0.08;
        if (isBoost) {
          setBoneTarget('bone_019', 0.55 + armWave, 0, 0.95, 'XYZ');
          setBoneTarget('bone_020', 0, 0.45, 0, 'XYZ');
          setBoneTarget('bone_033', -0.75, -0.3, -0.85, 'XYZ');
          setBoneTarget('bone_034', 0, -1.25, 0, 'XYZ');
        } else {
          setBoneTarget('bone_019', 0.25 + armWave, 0, 0.75, 'XYZ');
          setBoneTarget('bone_020', 0, 0.85, 0, 'XYZ');
          setBoneTarget('bone_033', -0.35 - armWave, 0, -0.75, 'XYZ');
          setBoneTarget('bone_034', 0, -0.85, 0, 'XYZ');
        }
        setFingerCurl(0.5);

      } else if (stateName === 'SWIM') {
        const isMovingSwim = player.horizontalSpeed > 1.1;
        const swimSpdRatio = THREE.MathUtils.clamp(player.horizontalSpeed / cfg.swimSpeed, 0, 1.2);
        const rate = isMovingSwim ? (5.2 + swimSpdRatio * 2.6) : 2.5;
        this.swimPhase += dt * rate;
        const s = Math.sin(this.swimPhase);
        const c = Math.cos(this.swimPhase);

        player.waterRippleTimer = (player.waterRippleTimer || 0) - dt;
        if (isMovingSwim) {
          const swimSign = Math.sign(s);
          if (swimSign !== this.prevSwimSign && swimSign !== 0) {
            this.prevSwimSign = swimSign;
            Audio.playSwimStroke();
            const fwdX = Math.sin(player.rotY), fwdZ = Math.cos(player.rotY);
            const sideX = Math.cos(player.rotY) * swimSign, sideZ = -Math.sin(player.rotY) * swimSign;
            const handSplashPos = new THREE.Vector3(
              player.pos.x + fwdX * 1.15 + sideX * 0.75,
              worldView.waterY + 0.05,
              player.pos.z + fwdZ * 1.15 + sideZ * 0.75
            );
            Vfx.spawnShockwaveRing(handSplashPos, 0xcaf0f8, 4.4, 0.75);
            for (let sp = 0; sp < 5; sp++) {
              Vfx.spawnParticle(
                handSplashPos,
                sp % 2 === 0 ? 0xffffff : 0x90e0ef,
                0.34 + Math.random() * 0.22,
                0.45 + Math.random() * 0.2,
                3.2 + Math.random() * 4.2,
                -fwdX * 3.5 + (Math.random() - 0.5) * 4.5,
                -fwdZ * 3.5 + (Math.random() - 0.5) * 4.5
              );
            }
          }
          if (player.waterRippleTimer <= 0) {
            player.waterRippleTimer = 0.20;
            const fwdX = Math.sin(player.rotY), fwdZ = Math.cos(player.rotY);
            const wakePos = new THREE.Vector3(player.pos.x - fwdX * 1.2, worldView.waterY + 0.04, player.pos.z - fwdZ * 1.2);
            Vfx.spawnShockwaveRing(wakePos, 0xb8f2ff, 3.6 + swimSpdRatio * 1.6, 0.72);
            Vfx.spawnParticle(wakePos, 0xe0fbff, 0.36, 0.42, 1.8 + Math.random() * 2.2, -fwdX * 2.5, -fwdZ * 2.5);
          }
        } else if (player.waterRippleTimer <= 0) {
          player.waterRippleTimer = 0.65;
          Vfx.spawnShockwaveRing(new THREE.Vector3(player.pos.x, worldView.waterY + 0.04, player.pos.z), 0xb8f2ff, 3.4, 0.95);
        }

        if (isMovingSwim) {
          const bodyTilt = 1.24;
          const bodyRoll = s * 0.36;
          this.targetWrapperY = -0.26 + Math.sin(t * 3.2) * 0.07;

          setBoneTarget('bone_002', 0, s * 0.16, bodyRoll * 0.65 + turnBank * 0.45, 'YXZ');
          setBoneTarget('bone_016', bodyTilt, -s * 0.22, bodyRoll + turnBank * 0.35, 'YXZ');
          setBoneTarget('bone_017', bodyTilt * 0.22, -s * 0.14, bodyRoll * 0.55, 'YXZ');
          setBoneTarget('bone_046', -bodyTilt * 0.48, 0, -bodyRoll * 0.4, 'YXZ');
          setBoneTarget('bone_047', -bodyTilt * 0.62, s * 0.26 - turnBank * 0.35, -bodyRoll * 0.45, 'YXZ');

          const fk = Math.sin(this.swimPhase * 3.0);
          const fk2 = Math.cos(this.swimPhase * 3.0);
          setBoneTarget('bone_009', 0.18 + fk * 0.36, 0, -0.04, 'XYZ');
          setBoneTarget('bone_010', 0.26 + Math.max(0, -fk2) * 0.42, 0, 0, 'XYZ');
          setBoneTarget('bone_011', 0.58, 0, 0, 'XYZ');

          setBoneTarget('bone_013', 0.18 - fk * 0.36, 0, 0.04, 'XYZ');
          setBoneTarget('bone_014', 0.26 + Math.max(0, fk2) * 0.42, 0, 0, 'XYZ');
          setBoneTarget('bone_015', 0.58, 0, 0, 'XYZ');

          const rPull = Math.sin(this.swimPhase);
          const rLift = Math.cos(this.swimPhase);
          const lPull = Math.sin(this.swimPhase + Math.PI);
          const lLift = Math.cos(this.swimPhase + Math.PI);

          const rArmPitch = -0.85 + rPull * 1.25;
          const rArmOut = 0.65 + Math.max(0, rLift) * 0.58;
          const rElbBend = rLift > 0 ? (0.45 + rLift * 1.15) : (0.35 + Math.max(0, -rPull) * 0.45);
          setBoneTarget('bone_019', rArmPitch, rLift * 0.38, rArmOut, 'XYZ');
          setBoneTarget('bone_020', 0, rElbBend, 0, 'XYZ');

          const lArmPitch = -0.85 + lPull * 1.25;
          const lArmOut = -(0.65 + Math.max(0, lLift) * 0.58);
          const lElbBend = -(lLift > 0 ? (0.45 + lLift * 1.15) : (0.35 + Math.max(0, -lPull) * 0.45));
          setBoneTarget('bone_033', lArmPitch, -lLift * 0.38, lArmOut, 'XYZ');
          setBoneTarget('bone_034', 0, lElbBend, 0, 'XYZ');
          setFingerCurl(0.08);
        } else {
          this.targetWrapperY = 0.06 + Math.sin(t * 2.5) * 0.11;
          setBoneTarget('bone_002', 0, s * 0.06, Math.sin(t * 1.7) * 0.05, 'YXZ');
          setBoneTarget('bone_016', 0.16 + Math.sin(t * 2.5) * 0.04, -s * 0.05, 0, 'YXZ');
          setBoneTarget('bone_017', 0.08, 0, 0, 'YXZ');
          setBoneTarget('bone_046', -0.08, 0, 0, 'YXZ');
          setBoneTarget('bone_047', -0.10, Math.sin(t * 1.1) * 0.14, 0, 'YXZ');

          setBoneTarget('bone_009', -0.25 + s * 0.24, 0, -0.12, 'XYZ');
          setBoneTarget('bone_010', 0.55 + Math.max(0, -c) * 0.38, 0, 0, 'XYZ');
          setBoneTarget('bone_011', 0.38, 0, 0, 'XYZ');
          setBoneTarget('bone_013', -0.25 - s * 0.24, 0, 0.12, 'XYZ');
          setBoneTarget('bone_014', 0.55 + Math.max(0, c) * 0.38, 0, 0, 'XYZ');
          setBoneTarget('bone_015', 0.38, 0, 0, 'XYZ');

          setBoneTarget('bone_019', -0.28 + c * 0.26, s * 0.32, 0.72 + s * 0.28, 'XYZ');
          setBoneTarget('bone_020', 0, 0.78 + c * 0.22, 0, 'XYZ');
          setBoneTarget('bone_033', -0.28 + c * 0.26, -s * 0.32, -0.72 - s * 0.28, 'XYZ');
          setBoneTarget('bone_034', 0, -(0.78 + c * 0.22), 0, 'XYZ');
          setFingerCurl(0.12);
        }

      } else if (stateName === 'VAULT_EXTEND') {
        const vp = THREE.MathUtils.clamp((player.vaultTimer || 0) / 0.28, 0, 1);
        setBoneTarget('bone_002', -0.08 + vp * 0.12, 0.14, 0, 'YXZ');
        setBoneTarget('bone_016', 0.18 - vp * 0.12, -0.14, 0, 'YXZ');
        setBoneTarget('bone_017', 0.12, -0.08, 0, 'YXZ');
        setBoneTarget('bone_047', -0.22 - vp * 0.14, 0, 0, 'YXZ');
        setBoneTarget('bone_019', -1.28, 0.42, 0.44, 'XYZ');
        setBoneTarget('bone_020', 0, 1.05, 0, 'XYZ');
        setBoneTarget('bone_033', -0.78, -0.42, -0.44, 'XYZ');
        setBoneTarget('bone_034', 0, -1.08, 0, 'XYZ');
        setBoneTarget('bone_009', -0.92, 0, -0.08, 'XYZ');
        setBoneTarget('bone_010', 1.25, 0, 0, 'XYZ');
        setBoneTarget('bone_011', 0.25, 0, 0, 'XYZ');
        setBoneTarget('bone_013', 0.22 - vp * 0.55, 0, 0.08, 'XYZ');
        setBoneTarget('bone_014', 0.48 + vp * 0.65, 0, 0, 'XYZ');
        setBoneTarget('bone_015', 0.30, 0, 0, 'XYZ');
        setFingerCurl(0.98);

      } else if (stateName === 'VAULT_FLIP') {
        setBoneTarget('bone_016', 0.48, 0, turnBank * 0.4, 'YXZ');
        setBoneTarget('bone_017', 0.34, 0, 0, 'YXZ');
        setBoneTarget('bone_047', 0.32, 0, 0, 'YXZ');
        setBoneTarget('bone_009', -1.48, 0, -0.12, 'XYZ');
        setBoneTarget('bone_010', 2.05, 0, 0, 'XYZ');
        setBoneTarget('bone_011', 0.35, 0, 0, 'XYZ');
        setBoneTarget('bone_013', -1.42, 0, 0.12, 'XYZ');
        setBoneTarget('bone_014', 2.00, 0, 0, 'XYZ');
        setBoneTarget('bone_015', 0.35, 0, 0, 'XYZ');
        setBoneTarget('bone_019', -0.88, 0.35, 0.58, 'XYZ');
        setBoneTarget('bone_020', 0, 1.45, 0, 'XYZ');
        setBoneTarget('bone_033', -0.88, -0.35, -0.58, 'XYZ');
        setBoneTarget('bone_034', 0, -1.45, 0, 'XYZ');
        setFingerCurl(0.85);

      } else if (stateName === 'SKY_FALL') {
        const fallRatio = THREE.MathUtils.clamp((-player.vel.y - 10) / 35, 0, 1);
        const windFlutter = Math.sin(t * 14) * 0.08 * (0.5 + fallRatio * 0.5);
        const windFlutter2 = Math.cos(t * 12.5) * 0.09 * (0.5 + fallRatio * 0.5);

        setBoneTarget('bone_002', 0.22 + fallRatio * 0.16, 0, turnBank * 0.75, 'YXZ');
        setBoneTarget('bone_016', 0.36 + fallRatio * 0.22 + windFlutter * 0.4, 0, turnBank * 0.55, 'YXZ');
        setBoneTarget('bone_017', 0.18 + fallRatio * 0.14, 0, 0, 'YXZ');
        setBoneTarget('bone_046', -0.22, 0, 0, 'YXZ');
        setBoneTarget('bone_047', 0.26 + fallRatio * 0.18, -turnBank * 0.45, 0, 'YXZ');

        setBoneTarget('bone_009', -0.62 - fallRatio * 0.18 + windFlutter, 0, -0.14, 'XYZ');
        setBoneTarget('bone_010', 0.92 + fallRatio * 0.32 + windFlutter2, 0, 0, 'XYZ');
        setBoneTarget('bone_011', 0.28, 0, 0, 'XYZ');

        setBoneTarget('bone_013', -0.22 + fallRatio * 0.12 - windFlutter, 0, 0.14, 'XYZ');
        setBoneTarget('bone_014', 0.65 + fallRatio * 0.28 - windFlutter2, 0, 0, 'XYZ');
        setBoneTarget('bone_015', 0.22, 0, 0, 'XYZ');

        setBoneTarget('bone_019', -0.82 - fallRatio * 0.35 + windFlutter, 0.25, 0.48 - fallRatio * 0.18 + windFlutter2, 'XYZ');
        setBoneTarget('bone_020', 0, 0.85 + windFlutter, 0, 'XYZ');
        setBoneTarget('bone_033', -0.78 - fallRatio * 0.35 - windFlutter, -0.25, -0.48 + fallRatio * 0.18 - windFlutter2, 'XYZ');
        setBoneTarget('bone_034', 0, -(0.85 - windFlutter), 0, 'XYZ');
        setFingerCurl(0.35);

      } else if (stateName === 'HARD_LAND') {
        const p = THREE.MathUtils.clamp((player.hardLandTimer || 0) / 0.42, 0, 1);
        const depth = Math.sin(p * Math.PI * 0.85);
        setBoneTarget('bone_002', 0.18 * depth, -0.22 * depth, 0, 'YXZ');
        setBoneTarget('bone_016', 0.58 * depth, 0.20 * depth, 0, 'YXZ');
        setBoneTarget('bone_017', 0.28 * depth, 0.10 * depth, 0, 'YXZ');
        setBoneTarget('bone_047', -0.32 * depth, 0, 0, 'YXZ');
        setBoneTarget('bone_009', -1.15 * depth, 0, -0.18, 'XYZ');
        setBoneTarget('bone_010', 1.65 * depth, 0, 0, 'XYZ');
        setBoneTarget('bone_011', -0.45 * depth, 0, 0, 'XYZ');
        setBoneTarget('bone_013', -0.55 * depth, 0, 0.18, 'XYZ');
        setBoneTarget('bone_014', 1.45 * depth, 0, 0, 'XYZ');
        setBoneTarget('bone_015', -0.35 * depth, 0, 0, 'XYZ');
        setBoneTarget('bone_019', -1.18 * depth, 0.28, 0.65, 'XYZ');
        setBoneTarget('bone_020', 0, 0.45, 0, 'XYZ');
        setBoneTarget('bone_033', 0.72 * depth, -0.25, -0.78, 'XYZ');
        setBoneTarget('bone_034', 0, -0.65, 0, 'XYZ');
        setFingerCurl(0.92);

      } else if (stateName === 'JUMP') {
        const vy = player.vel.y;
        const airRise = THREE.MathUtils.clamp(vy / 22, -1, 1);
        const airTilt = THREE.MathUtils.clamp(-vy * 0.014, -0.26, 0.30);

        setBoneTarget('bone_016', 0.16 + airTilt, 0, turnBank, 'YXZ');
        setBoneTarget('bone_047', -0.18 - airTilt * 0.4, 0, 0, 'YXZ');

        const tuck = THREE.MathUtils.lerp(0.58, 1.18, Math.max(0, airRise));
        setBoneTarget('bone_009', -tuck, 0, -0.08, 'XYZ');
        setBoneTarget('bone_010', 0.80 + tuck * 0.5, 0, 0, 'XYZ');
        setBoneTarget('bone_011', 0.20 - (1 - Math.max(0, airRise)) * 0.25, 0, 0, 'XYZ');

        setBoneTarget('bone_013', -0.28 + airTilt * 0.8, 0, 0.08, 'XYZ');
        setBoneTarget('bone_014', 0.52 + (1 - Math.max(0, airRise)) * 0.35, 0, 0, 'XYZ');
        setBoneTarget('bone_015', -0.16, 0, 0, 'XYZ');

        setBoneTarget('bone_019', -0.55 + (1 - airRise) * 0.35, 0, 0.72, 'XYZ');
        setBoneTarget('bone_020', 0, 0.95, 0, 'XYZ');
        setBoneTarget('bone_033', 0.35 - (1 - airRise) * 0.35, 0, -0.72, 'XYZ');
        setBoneTarget('bone_034', 0, -0.88, 0, 'XYZ');
        setFingerCurl(0.7);

      } else if (stateName === 'MELEE_1') {
        const p = 1 - THREE.MathUtils.clamp(player.meleeTimer / player.meleeDuration, 0, 1);
        const snap = Math.sin(p * Math.PI);
        setBoneTarget('bone_016', 0.16, 0.58 * snap, 0, 'YXZ');
        setBoneTarget('bone_017', 0.10, 0.35 * snap, 0, 'YXZ');
        setBoneTarget('bone_047', -0.06, -0.52 * snap, 0, 'YXZ');
        setBoneTarget('bone_019', -0.15 - 1.35 * snap, 0.25, 1.35 - 0.9 * snap, 'XYZ');
        setBoneTarget('bone_020', 0, 1.35 - 1.25 * snap, 0, 'XYZ');
        setBoneTarget('bone_033', -0.35, 0, -1.05, 'XYZ');
        setBoneTarget('bone_034', 0, -1.25, 0, 'XYZ');
        setBoneTarget('bone_009', 0.22, 0, -0.10, 'XYZ');
        setBoneTarget('bone_010', 0.32, 0, 0, 'XYZ');
        setBoneTarget('bone_013', -0.35, 0, 0.10, 'XYZ');
        setBoneTarget('bone_014', 0.48, 0, 0, 'XYZ');
        setFingerCurl(0.95);

      } else if (stateName === 'MELEE_2') {
        const p = 1 - THREE.MathUtils.clamp(player.meleeTimer / player.meleeDuration, 0, 1);
        const snap = Math.sin(p * Math.PI);
        setBoneTarget('bone_016', 0.20, -0.64 * snap, 0, 'YXZ');
        setBoneTarget('bone_017', 0.12, -0.40 * snap, 0, 'YXZ');
        setBoneTarget('bone_047', -0.06, 0.58 * snap, 0, 'YXZ');
        setBoneTarget('bone_033', -0.15 - 1.40 * snap, -0.25, -1.35 + 0.9 * snap, 'XYZ');
        setBoneTarget('bone_034', 0, -1.35 + 1.25 * snap, 0, 'XYZ');
        setBoneTarget('bone_019', -0.35, 0, 1.05, 'XYZ');
        setBoneTarget('bone_020', 0, 1.25, 0, 'XYZ');
        setBoneTarget('bone_009', -0.36, 0, -0.10, 'XYZ');
        setBoneTarget('bone_010', 0.46, 0, 0, 'XYZ');
        setBoneTarget('bone_013', 0.24, 0, 0.10, 'XYZ');
        setBoneTarget('bone_014', 0.34, 0, 0, 'XYZ');
        setFingerCurl(0.95);

      } else if (stateName === 'MELEE_3') {
        const p = 1 - THREE.MathUtils.clamp(player.meleeTimer / player.meleeDuration, 0, 1);
        const kick = Math.sin(p * Math.PI);
        setBoneTarget('bone_002', -0.18 * kick, 0.45 * kick, -0.16 * kick, 'YXZ');
        setBoneTarget('bone_016', -0.24 * kick, -0.35 * kick, 0.12 * kick, 'YXZ');
        setBoneTarget('bone_047', 0.18 * kick, 0.25 * kick, 0, 'YXZ');
        setBoneTarget('bone_009', -1.48 * kick, 0.22 * kick, -0.18, 'XYZ');
        setBoneTarget('bone_010', 0.18 + 0.15 * (1 - kick), 0, 0, 'XYZ');
        setBoneTarget('bone_011', 0.25 * kick, 0, 0, 'XYZ');
        setBoneTarget('bone_013', 0.16, 0, 0.08, 'XYZ');
        setBoneTarget('bone_014', 0.24, 0, 0, 'XYZ');
        setBoneTarget('bone_019', -0.45, 0, 0.88, 'XYZ');
        setBoneTarget('bone_033', 0.25, 0, -1.05, 'XYZ');
        setFingerCurl(0.85);

      } else if (stateName === 'DASH') {
        const dashLean = 0.62;
        setBoneTarget('bone_002', 0.12, -0.25, turnBank * 0.6, 'YXZ');
        setBoneTarget('bone_016', dashLean, 0.25, turnBank * 0.4, 'YXZ');
        setBoneTarget('bone_017', dashLean * 0.45, 0.15, 0, 'YXZ');
        setBoneTarget('bone_046', -dashLean * 0.6, 0, 0, 'YXZ');
        setBoneTarget('bone_047', -dashLean * 0.55, 0, 0, 'YXZ');
        setBoneTarget('bone_009', -0.78, 0, -0.10, 'XYZ');
        setBoneTarget('bone_010', 1.15, 0, 0, 'XYZ');
        setBoneTarget('bone_011', 0.22, 0, 0, 'XYZ');
        setBoneTarget('bone_013', 0.48, 0, 0.10, 'XYZ');
        setBoneTarget('bone_014', 0.42, 0, 0, 'XYZ');
        setBoneTarget('bone_015', 0.28, 0, 0, 'XYZ');
        setBoneTarget('bone_019', 0.68, 0, 0.92, 'XYZ');
        setBoneTarget('bone_020', 0, 0.52, 0, 'XYZ');
        setBoneTarget('bone_033', 0.68, 0, -0.92, 'XYZ');
        setBoneTarget('bone_034', 0, -0.52, 0, 'XYZ');
        setFingerCurl(0.85);

      } else if (stateName === 'MELEE_4') {
        const p = 1 - THREE.MathUtils.clamp(player.meleeTimer / player.meleeDuration, 0, 1);
        const swing = p < 0.35 ? -(p / 0.35) : Math.sin(((p - 0.35) / 0.65) * Math.PI * 0.78);
        setBoneTarget('bone_002', 0.10 * swing, -0.22 * swing, 0, 'YXZ');
        setBoneTarget('bone_016', 0.42 * swing, 0.28 * swing, 0, 'YXZ');
        setBoneTarget('bone_017', 0.24 * swing, 0.18 * swing, 0, 'YXZ');
        setBoneTarget('bone_047', -0.18 * swing, -0.20 * swing, 0, 'YXZ');
        setBoneTarget('bone_019', -1.85 + 1.55 * Math.max(0, swing), 0.32, 0.48, 'XYZ');
        setBoneTarget('bone_020', 0, 0.65 - 0.45 * Math.max(0, swing), 0, 'XYZ');
        setBoneTarget('bone_033', -1.75 + 1.45 * Math.max(0, swing), -0.32, -0.48, 'XYZ');
        setBoneTarget('bone_034', 0, -0.65 + 0.45 * Math.max(0, swing), 0, 'XYZ');
        setBoneTarget('bone_009', -0.45, 0, -0.16, 'XYZ');
        setBoneTarget('bone_010', 0.68, 0, 0, 'XYZ');
        setBoneTarget('bone_013', 0.34, 0, 0.16, 'XYZ');
        setBoneTarget('bone_014', 0.42, 0, 0, 'XYZ');
        setFingerCurl(0.95);

      } else if (stateName === 'GUARD') {
        setBoneTarget('bone_016', 0.14, 0.12, 0, 'YXZ');
        setBoneTarget('bone_047', 0.06, -0.10, 0, 'YXZ');
        setBoneTarget('bone_019', -0.95, 0.45, 0.42, 'XYZ');
        setBoneTarget('bone_020', 0, 1.55, 0, 'XYZ');
        setBoneTarget('bone_033', -0.95, -0.45, -0.42, 'XYZ');
        setBoneTarget('bone_034', 0, -1.55, 0, 'XYZ');
        setBoneTarget('bone_009', -0.32, 0, -0.14, 'XYZ');
        setBoneTarget('bone_010', 0.56, 0, 0, 'XYZ');
        setBoneTarget('bone_013', -0.24, 0, 0.14, 'XYZ');
        setBoneTarget('bone_014', 0.48, 0, 0, 'XYZ');
        setFingerCurl(0.9);

      } else if (stateName === 'LOCOMOTION' || this.gaitBlend > 0.03) {
        const spd = player.horizontalSpeed;
        const runBlend = THREE.MathUtils.clamp((spd - cfg.walkSpeed) / (cfg.runSpeed - cfg.walkSpeed), 0, 1);
        const sprintBlend = THREE.MathUtils.clamp((spd - cfg.runSpeed) / (cfg.sprintSpeed - cfg.runSpeed), 0, 1);
        const isWading = player.isWading;
        const gb = this.gaitBlend;

        const sSlope = THREE.MathUtils.clamp(player.smoothSlope || 0, -0.85, 0.85);
        const uphill = Math.max(0, sSlope);
        const downhill = Math.max(0, -sSlope);

        const slopeCadence = 1.0 - uphill * 0.14 + downhill * 0.22;
        const cyclesPerSec = (THREE.MathUtils.lerp(1.12, 1.72, runBlend) + sprintBlend * 0.58) * slopeCadence;
        this.walkPhase = (this.walkPhase + dt * (isWading ? cyclesPerSec * 0.82 : cyclesPerSec)) % 1;

        if (isWading && stateName === 'LOCOMOTION') {
          player.waterRippleTimer = (player.waterRippleTimer || 0) - dt;
          if (player.waterRippleTimer <= 0) {
            player.waterRippleTimer = Math.max(0.13, 0.28 - runBlend * 0.12);
            const rPos = new THREE.Vector3(player.pos.x, worldView.waterY + 0.04, player.pos.z);
            Vfx.spawnShockwaveRing(rPos, 0xb8f2ff, 2.6 + runBlend * 2.0, 0.62);
            if (runBlend > 0.25) {
              for (let sp = 0; sp < 3; sp++) {
                Vfx.spawnParticle(
                  rPos,
                  sp === 0 ? 0xffffff : 0x90e0ef,
                  0.26 + Math.random() * 0.22,
                  0.38 + Math.random() * 0.15,
                  2.8 + runBlend * 3.8,
                  (Math.random() - 0.5) * 5.5,
                  (Math.random() - 0.5) * 5.5
                );
              }
            }
          }
        }

        const halfStep = Math.floor(this.walkPhase * 2);
        if (stateName === 'LOCOMOTION' && halfStep !== this.prevHalfStep) {
          this.prevHalfStep = halfStep;
          const surface = worldView.getSurfaceType(player.pos.x, player.pos.z, player.pos.y);
          Audio.playStep(runBlend > 0.45, 0.48 + runBlend * 0.4 + sprintBlend * 0.3, surface);
          if (surface === 'water' || isWading) {
            const splashPos = new THREE.Vector3(player.pos.x, worldView.waterY + 0.06, player.pos.z);
            Vfx.spawnShockwaveRing(splashPos, 0xcaf0f8, 3.4 + runBlend * 2.2, 0.65);
            const dropCount = runBlend > 0.4 ? 6 : 4;
            for (let d = 0; d < dropCount; d++) {
              Vfx.spawnParticle(
                splashPos,
                d % 2 === 0 ? 0xffffff : 0x90e0ef,
                0.32 + Math.random() * 0.26,
                0.42 + Math.random() * 0.18,
                3.6 + runBlend * 4.5 + Math.random() * 2.5,
                (Math.random() - 0.5) * (4.5 + runBlend * 5.5),
                (Math.random() - 0.5) * (4.5 + runBlend * 5.5)
              );
            }
          } else if (runBlend > 0.35 || downhill > 0.22) {
            Vfx.spawnParticle(
              new THREE.Vector3(player.pos.x, player.pos.y + 0.05, player.pos.z),
              0xe6dec3,
              0.34 + sprintBlend * 0.22 + downhill * 0.18,
              0.42,
              1.5 + downhill * 1.4
            );
          }
        }

        const squash = player.landSquash > 0 ? Math.sin((player.landSquash / 0.26) * Math.PI) : 0;
        const slopeLean = uphill * 0.44 - downhill * 0.36;
        const forwardLean = (THREE.MathUtils.lerp(0.05, 0.24, runBlend) + sprintBlend * 0.14) * gb + 0.04 * (1 - gb) + slopeLean * gb + squash * 0.16;

        const twistWave = Math.cos(this.walkPhase * Math.PI * 2);
        const twistAmp = (THREE.MathUtils.lerp(0.08, 0.18, runBlend) + sprintBlend * 0.06) * (1 + uphill * 0.35);
        const torsoTwist = -twistWave * twistAmp * gb;
        const hipRoll = Math.sin(this.walkPhase * Math.PI * 2) * THREE.MathUtils.lerp(0.035, 0.058, runBlend) * gb;

        setBoneTarget('bone_002', (uphill * 0.10 - downhill * 0.08) * gb, -torsoTwist * 0.55, hipRoll + turnBank * 0.38, 'YXZ');
        setBoneTarget('bone_016', forwardLean * 0.64, torsoTwist, turnBank * 0.50, 'YXZ');
        setBoneTarget('bone_017', forwardLean * 0.44, torsoTwist * 0.55, 0, 'YXZ');
        setBoneTarget('bone_046', -forwardLean * 0.48, -torsoTwist * 0.55, 0, 'YXZ');
        setBoneTarget('bone_047', -forwardLean * 0.42 + downhill * 0.14, -torsoTwist * 0.50, 0, 'YXZ');

        setBoneTarget('bone_018', 0, torsoTwist * 0.45, -0.04, 'XYZ');
        setBoneTarget('bone_032', 0, torsoTwist * 0.45, 0.04, 'XYZ');

        const sampleLeg = (u) => {
          const wT = M.sampleCycle(WALK_THIGH, u), rT = M.sampleCycle(RUN_THIGH, u);
          const wK = M.sampleCycle(WALK_KNEE, u),  rK = M.sampleCycle(RUN_KNEE, u);
          const wA = M.sampleCycle(WALK_ANKLE, u), rA = M.sampleCycle(RUN_ANKLE, u);
          const strideMul = (1 + sprintBlend * 0.12 - downhill * 0.16);
          const thighLift = (-uphill * 0.28 + downhill * 0.12) * gb;
          const thigh = THREE.MathUtils.lerp(wT, rT, runBlend) * strideMul * gb + thighLift + (-0.08) * (1 - gb);
          const kneeMul = (isWading ? 1.28 : 1.0) + uphill * 0.32 + downhill * 0.24;
          const knee  = THREE.MathUtils.lerp(wK, rK, runBlend) * kneeMul * gb + 0.16 * (1 - gb) + squash * 0.55 + downhill * 0.22 * gb;
          const ankleSlope = (-uphill * 0.26 + downhill * 0.22) * gb;
          const ankle = THREE.MathUtils.lerp(wA, rA, runBlend) * gb + ankleSlope - 0.08 * (1 - gb) - squash * 0.22;
          return { thigh, knee, ankle };
        };

        const rLeg = sampleLeg(this.walkPhase);
        const lLeg = sampleLeg(this.walkPhase + 0.5);

        setBoneTarget('bone_009', rLeg.thigh, 0, 0.02, 'XYZ');
        setBoneTarget('bone_010', rLeg.knee, 0, 0, 'XYZ');
        setBoneTarget('bone_011', rLeg.ankle, 0, 0, 'XYZ');

        setBoneTarget('bone_013', lLeg.thigh, 0, -0.02, 'XYZ');
        setBoneTarget('bone_014', lLeg.knee, 0, 0, 'XYZ');
        setBoneTarget('bone_015', lLeg.ankle, 0, 0, 'XYZ');

        const armDrive = 1 + sprintBlend * 0.14 + uphill * 0.34 - downhill * 0.15;
        const rArmP = THREE.MathUtils.lerp(M.sampleCycle(WALK_ARM, this.walkPhase), M.sampleCycle(RUN_ARM, this.walkPhase), runBlend) * armDrive * gb - 0.10 * (1 - gb);
        const lArmP = THREE.MathUtils.lerp(M.sampleCycle(WALK_ARM, this.walkPhase + 0.5), M.sampleCycle(RUN_ARM, this.walkPhase + 0.5), runBlend) * armDrive * gb - 0.10 * (1 - gb);

        const rElb = (THREE.MathUtils.lerp(M.sampleCycle(WALK_ELBOW, this.walkPhase), M.sampleCycle(RUN_ELBOW, this.walkPhase), runBlend) + uphill * 0.28) * gb + 0.68 * (1 - gb);
        const lElb = (THREE.MathUtils.lerp(M.sampleCycle(WALK_ELBOW, this.walkPhase + 0.5), M.sampleCycle(RUN_ELBOW, this.walkPhase + 0.5), runBlend) + uphill * 0.28) * gb + 0.68 * (1 - gb);

        const baseAdduct = THREE.MathUtils.lerp(1.18, 1.08, runBlend * gb) - downhill * 0.34 * gb - (isWading ? 0.18 * gb : 0);
        setBoneTarget('bone_019', rArmP, -rArmP * 0.14, baseAdduct + Math.max(0, -rArmP) * 0.12, 'XYZ');
        setBoneTarget('bone_020', 0, rElb, 0, 'XYZ');
        setBoneTarget('bone_021', 0, 0, -0.12 * gb, 'XYZ');

        setBoneTarget('bone_033', lArmP, lArmP * 0.14, -(baseAdduct + Math.max(0, -lArmP) * 0.12), 'XYZ');
        setBoneTarget('bone_034', 0, -lElb, 0, 'XYZ');
        setBoneTarget('bone_035', 0, 0, 0.12 * gb, 'XYZ');

        setFingerCurl(THREE.MathUtils.lerp(0.35, 0.85, runBlend * gb));

      } else {
        const squash = player.landSquash > 0 ? Math.sin((player.landSquash / 0.26) * Math.PI) : 0;
        const breath = Math.sin(t * 2.4);
        const lookSlow = Math.sin(t * 0.85) * 0.10;

        setBoneTarget('bone_016', 0.04 + breath * 0.022 + squash * 0.24, 0.06, 0, 'YXZ');
        setBoneTarget('bone_017', 0.03 + breath * 0.025, 0.04, 0, 'YXZ');
        setBoneTarget('bone_047', -0.04 + breath * 0.025 - squash * 0.14, lookSlow, 0, 'YXZ');

        setBoneTarget('bone_019', -0.10 + breath * 0.03 + squash * 0.22, 0, 1.16 - breath * 0.03 - squash * 0.18, 'XYZ');
        setBoneTarget('bone_020', 0, 0.72 + breath * 0.05 + squash * 0.25, 0, 'XYZ');
        setBoneTarget('bone_033', -0.10 + breath * 0.03 + squash * 0.22, 0, -1.16 + breath * 0.03 + squash * 0.18, 'XYZ');
        setBoneTarget('bone_034', 0, -0.72 - breath * 0.05 - squash * 0.25, 0, 'XYZ');

        const kneeIdle = 0.18 + squash * 0.68;
        setBoneTarget('bone_009', -0.09 - squash * 0.36, 0, -0.04, 'XYZ');
        setBoneTarget('bone_010', kneeIdle, 0, 0, 'XYZ');
        setBoneTarget('bone_011', -kneeIdle * 0.48, 0, 0, 'XYZ');

        setBoneTarget('bone_013', -0.08 - squash * 0.36, 0, 0.04, 'XYZ');
        setBoneTarget('bone_014', kneeIdle, 0, 0, 'XYZ');
        setBoneTarget('bone_015', -kneeIdle * 0.48, 0, 0, 'XYZ');

        setFingerCurl(0.42);
      }

      // Secondary Physics: Hair Spikes & Belt Sash Ribbons
      const spdFactor = THREE.MathUtils.clamp(player.horizontalSpeed / cfg.sprintSpeed, 0, 1.3);
      const isFastState = (
        stateName === 'LOCOMOTION' || stateName === 'NIMBUS' || stateName === 'KAME_BLAST' ||
        stateName === 'SWIM' || stateName === 'DASH' || stateName === 'SKY_FALL'
      );
      const windIntensity = isFastState ? (0.55 + spdFactor * 0.95) : (stateName === 'KAME_CHARGE' ? 0.95 : 0.22);
      const windFreq = windIntensity > 0.6 ? (14 + spdFactor * 10) : 4.2;
      const windWave = Math.sin(t * windFreq);
      setBoneTarget('bone_087', 0.28 * windIntensity + windWave * 0.20, 0, windWave * 0.14 + turnBank * 0.35, 'XYZ');
      setBoneTarget('bone_088', 0.38 * windIntensity + Math.cos(t * (windFreq * 0.85)) * 0.24, 0, turnBank * 0.25, 'XYZ');
      setBoneTarget('bone_089', 0.28 * windIntensity - windWave * 0.20, 0, -windWave * 0.14 + turnBank * 0.35, 'XYZ');
      setBoneTarget('bone_090', 0.38 * windIntensity - Math.cos(t * (windFreq * 0.85)) * 0.24, 0, turnBank * 0.25, 'XYZ');

      ['bone_079', 'bone_080', 'bone_081', 'bone_082', 'bone_083', 'bone_084', 'bone_085', 'bone_086'].forEach((hb, idx) => {
        const hw = Math.sin(t * (9 + spdFactor * 6) + idx * 0.85) * 0.07 * windIntensity;
        setBoneTarget(hb, -0.14 * windIntensity + hw, 0, hw + turnBank * 0.18, 'XYZ');
      });
    },

    updateSkeletonSmooth(dt, animState, kamePhase) {
      if (!this.isSkeletonReady) return;
      const M = global.Game.Utils.Math;
      const isMelee = animState.startsWith('MELEE_') || animState === 'GUARD' || animState === 'DASH';
      const speed = isMelee ? 46 : ((animState === 'LOCOMOTION' || animState === 'SWIM') ? 32 : (kamePhase !== 'NONE' ? 24 : 18));
      const blendSpeed = M.dampFactor(speed, dt);
      for (const name in this.boneTargets) {
        const tgt = this.boneTargets[name];
        const cur = this.boneCurrent[name];
        cur.rx = THREE.MathUtils.lerp(cur.rx, tgt.rx, blendSpeed);
        cur.ry = THREE.MathUtils.lerp(cur.ry, tgt.ry, blendSpeed);
        cur.rz = THREE.MathUtils.lerp(cur.rz, tgt.rz, blendSpeed);
        cur.order = tgt.order;
      }
      this.applySkeletonRotations();
    },

    updateNimbusVisuals(dt, animTime, player, keys) {
      const cfg = global.Game.Config;
      const M = global.Game.Utils.Math;
      const Vfx = global.Game.Views.VfxView;
      const state = global.Game.Models.GameStateModel;
      const boostActive = (state ? state.isSprintHeld() : keys.shift) || player.nimbusBoostTimer > 0;

      this.nimbusGroup.position.copy(player.pos);
      this.nimbusGroup.position.y -= 0.48;
      this.nimbusGroup.rotation.y = player.rotY;
      const targetNimbusBank = THREE.MathUtils.clamp(-player.turnDelta * 5.2, -0.45, 0.45);
      const targetNimbusPitch = THREE.MathUtils.clamp(-player.vel.y * 0.012, -0.35, 0.35);
      this.nimbusGroup.rotation.z = M.damp(this.nimbusGroup.rotation.z, targetNimbusBank, 10, dt);
      this.nimbusGroup.rotation.x = M.damp(this.nimbusGroup.rotation.x, targetNimbusPitch, 8, dt);

      const flyRatio = THREE.MathUtils.clamp(Math.hypot(player.vel.x, player.vel.z) / cfg.nimbusBoostSpeed, 0, 1.2);
      const turnWhip = THREE.MathUtils.clamp(player.turnDelta * 26, -2.8, 2.8);
      this.nimbusCloudMat.uniforms.uTime.value = animTime;
      this.nimbusCloudMat.uniforms.uBoost.value = M.damp(this.nimbusCloudMat.uniforms.uBoost.value, boostActive ? 1.0 : 0.0, 8, dt);
      this.nimbusTailMat.uniforms.uTime.value = animTime;
      this.nimbusTailMat.uniforms.uFlySpeed.value = M.damp(this.nimbusTailMat.uniforms.uFlySpeed.value, flyRatio, 7, dt);
      this.nimbusTailMat.uniforms.uTurnWhip.value = M.damp(this.nimbusTailMat.uniforms.uTurnWhip.value, turnWhip, 8, dt);
      this.nimbusTailMat.uniforms.uBoost.value = this.nimbusCloudMat.uniforms.uBoost.value;

      this.nimbusPuffs.forEach(p => {
        const u = p.userData;
        p.position.y = u.by + Math.sin(animTime * 4.4 + u.phase) * 0.06;
        const breathe = 1 + Math.sin(animTime * 3.6 + u.phase) * 0.04;
        p.scale.set(u.sx * breathe, u.sy * breathe, u.sz * (1 + flyRatio * 0.12));
      });
      this.nimbusRimWisps.forEach(sp => {
        const u = sp.userData;
        sp.position.y = u.by + Math.sin(animTime * 4.2 + u.phase) * 0.12;
        const sc = u.bs * (0.94 + Math.sin(animTime * 5 + u.phase) * 0.08 + (boostActive ? 0.18 : 0));
        sp.scale.set(sc, sc * 0.72, 1);
        sp.material.opacity = boostActive ? 0.56 : 0.36;
      });

      if (Math.random() < (boostActive ? 0.75 : (flyRatio > 0.15 ? 0.38 : 0.12))) {
        const fwdX = Math.sin(player.rotY), fwdZ = Math.cos(player.rotY);
        const tailDist = 3.2 + flyRatio * 3.8;
        const wispOrigin = new THREE.Vector3(
          player.pos.x - fwdX * tailDist + (Math.random() - 0.5) * 1.4,
          player.pos.y - 0.35 + (Math.random() - 0.5) * 0.5,
          player.pos.z - fwdZ * tailDist + (Math.random() - 0.5) * 1.4
        );
        Vfx.spawnNimbusWisp(
          wispOrigin,
          boostActive ? (2.8 + Math.random() * 1.4) : (1.8 + Math.random() * 0.9),
          boostActive ? 0.72 : 0.55,
          -player.vel.x * 0.06,
          0.45 + Math.random() * 0.5,
          -player.vel.z * 0.06
        );
      }
    },

    updateVaultPoleAndFlipVisuals(dt, player) {
      const M = global.Game.Utils.Math;
      const Vfx = global.Game.Views.VfxView;

      if (player.isVaulting) {
        player.vaultTimer = (player.vaultTimer || 0) + dt;
        if (player.vaultTimer < 0.28) {
          this.gokuWrapper.rotation.x = M.damp(this.gokuWrapper.rotation.x, -0.10, 14, dt);
          const fwdX = Math.sin(player.rotY), fwdZ = Math.cos(player.rotY);
          this._vpHandPos.set(player.pos.x + fwdX * 0.56, player.pos.y + 2.35, player.pos.z + fwdZ * 0.56);
          this._vpDir.subVectors(this._vpHandPos, player.vaultAnchor);
          const dist = Math.max(1.6, this._vpDir.length());
          const poleLen = dist + 1.15;
          this.vaultPoleGroup.visible = true;
          this.vaultPoleGroup.position.copy(player.vaultAnchor);
          this.vaultPoleGroup.quaternion.setFromUnitVectors(this._vpUp, this._vpDir.normalize());
          this.vaultPoleShaft.scale.y = poleLen;
          this.vaultPoleTopCap.position.y = poleLen;
          player.vaultRetractLen = poleLen;
          if (Math.random() < 0.55) {
            Vfx.spawnParticle(this._vpHandPos, 0xffd166, 0.34, 0.22, -2, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3);
          }
        } else {
          if (player.vaultPoleActive) {
            player.vaultPoleActive = false;
            Vfx.spawnShockwaveRing(new THREE.Vector3(player.pos.x, player.pos.y + 1.8, player.pos.z), 0xffd166, 6.2, 0.36);
          }
          if (this.vaultPoleGroup.visible) {
            player.vaultRetractLen = Math.max(0, (player.vaultRetractLen || 0) - dt * 62);
            if (player.vaultRetractLen <= 0.4) {
              this.vaultPoleGroup.visible = false;
              this.backPole.visible = true;
            } else {
              this.vaultPoleShaft.scale.y = player.vaultRetractLen;
              this.vaultPoleTopCap.position.y = player.vaultRetractLen;
            }
          }
          const flipProg = THREE.MathUtils.clamp((player.vaultTimer - 0.28) / 0.48, 0, 1);
          const easedFlip = flipProg < 0.5
            ? 2 * flipProg * flipProg
            : 1 - Math.pow(-2 * flipProg + 2, 2) / 2;
          player.vaultSpin = easedFlip * Math.PI * 2;
          this.gokuWrapper.rotation.x = player.vaultSpin;
        }
      } else {
        if (this.vaultPoleGroup.visible) {
          this.vaultPoleGroup.visible = false;
          this.backPole.visible = true;
        }
        if (player.dismountFlipTimer > 0) {
          player.dismountFlipTimer = Math.max(0, player.dismountFlipTimer - dt);
          const total = player.dismountFlipTotal || 0.56;
          const p = 1 - (player.dismountFlipTimer / total);
          const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          this.gokuWrapper.rotation.x = eased * Math.PI * 2;
        } else if (player.doubleJumpSpin > 0) {
          player.doubleJumpSpin += dt * 13.5;
          if (player.doubleJumpSpin >= Math.PI * 2) {
            player.doubleJumpSpin = 0;
            this.gokuWrapper.rotation.x = 0;
          } else {
            this.gokuWrapper.rotation.x = player.doubleJumpSpin;
          }
        } else {
          this.gokuWrapper.rotation.x = M.damp(this.gokuWrapper.rotation.x, 0, 12, dt);
        }
      }
    },

    updateFrameVisuals(dt, animTime, animState, moveSpeedRatio, groundNorm, player, gameState, worldView) {
      const M = global.Game.Utils.Math;
      const keys = gameState.keys;
      const kamePhase = gameState.kamePhase;
      const kameState = gameState.kameState;

      this.playerGroup.position.copy(player.pos);
      this.playerGroup.rotation.y = player.rotY;

      this.computeTargetPose(dt, moveSpeedRatio, animState, player, gameState, worldView);
      this.updateSkeletonSmooth(dt, animState, kamePhase);

      // Exact Foot-Plant Grounding
      if (this.isSkeletonReady && this.gokuBones['bone_011'] && this.gokuBones['bone_015'] &&
          !player.isNimbus && !player.isSwimming && !player.isVaulting &&
          (player.isGrounded || kamePhase !== 'NONE')) {
        this.gokuWrapper.position.y = 0;
        this.playerGroup.updateMatrixWorld(true);
        this.gokuBones['bone_011'].getWorldPosition(this._tmpFootR);
        this.gokuBones['bone_015'].getWorldPosition(this._tmpFootL);
        const minAnkleRelY = Math.min(this._tmpFootR.y, this._tmpFootL.y) - this.playerGroup.position.y;
        const sprintFactor = THREE.MathUtils.clamp((player.horizontalSpeed - 22) / 16, 0, 1);
        const flightLift = (animState === 'LOCOMOTION' && sprintFactor > 0.05)
          ? Math.max(0, -Math.cos(this.walkPhase * Math.PI * 4)) * 0.14 * sprintFactor
          : 0;
        const exactOffset = 0.203 - minAnkleRelY + flightLift;
        this.gokuOffsetY = M.damp(this.gokuOffsetY, exactOffset, 34, dt);
        this.gokuWrapper.position.y = this.gokuOffsetY;
      } else {
        this.gokuOffsetY = M.damp(this.gokuOffsetY, this.targetWrapperY, 16, dt);
        this.gokuWrapper.position.y = this.gokuOffsetY;
      }

      // Animated GLSL Flame/Ki Aura Visual Effect
      const sprintHeld = gameState.isSprintHeld();
      const isAuraActive = gameState.wishSuperAura || (player.isNimbus && sprintHeld) || kamePhase !== 'NONE' || player.dashTimer > 0;
      const targetAuraOpacity = kamePhase !== 'NONE'
        ? 0.62
        : (player.dashTimer > 0
          ? 0.55
          : (gameState.wishSuperAura ? 0.58 : (player.isNimbus && sprintHeld ? 0.36 : 0.0)));
      this.auraMat.uniforms.uTime.value = animTime;
      this.auraMat.uniforms.uOpacity.value = M.damp(this.auraMat.uniforms.uOpacity.value, targetAuraOpacity, 10, dt);
      if (kamePhase !== 'NONE') {
        this.auraMat.uniforms.uColorInner.value.setHex(0xe6ffff);
        this.auraMat.uniforms.uColorOuter.value.setHex(0x00c8ff);
      } else if (player.dashTimer > 0 && !gameState.wishSuperAura) {
        this.auraMat.uniforms.uColorInner.value.setHex(0xd8ffff);
        this.auraMat.uniforms.uColorOuter.value.setHex(0x00e5ff);
      } else {
        this.auraMat.uniforms.uColorInner.value.setHex(0xfff5b0);
        this.auraMat.uniforms.uColorOuter.value.setHex(0xffaa00);
      }
      if (isAuraActive) {
        this.auraShell.scale.set(
          0.88 + Math.sin(animTime * 22) * 0.06,
          1.42 + Math.cos(animTime * 19) * 0.09,
          0.88 + Math.sin(animTime * 22) * 0.06
        );
      }

      // Ground Contact Shadow
      const shadowFloor = worldView.getGroundHeight(player.pos.x, player.pos.z, player.pos.y + 1.0);
      const overWater = shadowFloor < worldView.waterY;
      const shadowSurfaceY = overWater ? (worldView.waterY + 0.03) : (shadowFloor + 0.04);
      const heightAbove = Math.max(0, player.pos.y - shadowSurfaceY);
      if (player.isSwimming) {
        this.contactShadow.visible = false;
      } else {
        this.contactShadow.visible = true;
        this.contactShadow.position.set(player.pos.x, shadowSurfaceY, player.pos.z);
        if (overWater || shadowFloor > worldView.getRenderedTerrainHeight(player.pos.x, player.pos.z) + 0.2) {
          this.contactShadow.quaternion.set(0, 0, 0, 1);
        } else {
          this.contactShadow.quaternion.setFromUnitVectors(this._shadowUpVec, groundNorm);
        }
        const shScale = THREE.MathUtils.clamp(1.0 - heightAbove * 0.025, 0.38, 1.0);
        this.contactShadow.scale.setScalar(shScale);
        this.contactShadowMat.opacity = overWater ? 0.28 : THREE.MathUtils.clamp(0.72 - heightAbove * 0.025, 0.14, 0.72);
      }

      // Dynamic Goku Character Ki Rim-Emissive Glow
      if (this.gokuMaterials.length > 0) {
        let targetEmHex = 0x000000;
        let targetEmInt = 0.0;
        if (kamePhase === 'BLAST') { targetEmHex = 0x00b4ff; targetEmInt = 0.34; }
        else if (kamePhase === 'CHARGE') { targetEmHex = 0x0096ff; targetEmInt = 0.14 + (kameState ? kameState.chargeProg * 0.22 : 0.1); }
        else if (player.dashTimer > 0) { targetEmHex = 0x00e5ff; targetEmInt = 0.28; }
        else if (gameState.wishSuperAura) { targetEmHex = 0xffaa00; targetEmInt = 0.22; }
        for (let mIdx = 0; mIdx < this.gokuMaterials.length; mIdx++) {
          const gm = this.gokuMaterials[mIdx];
          if (gm && gm.emissive) {
            gm.emissive.setHex(targetEmHex);
            if (gm.emissiveIntensity !== undefined) {
              gm.emissiveIntensity = M.damp(gm.emissiveIntensity, targetEmInt, 10, dt);
            }
          }
        }
      }
    }
  };

  global.Game.Views.PlayerView = PlayerView;
})(window);
