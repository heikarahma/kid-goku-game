/* =====================================================================
   SHENLONG (ETERNAL DRAGON) 3D VIEW (src/views/ShenlongView.js)
   - Builds the reference-matched Eastern dragon mesh (56 scaled segments,
     ribbed ventral scutes, dorsal spines, 4-clawed arms & legs, deer
     antlers, crimson eyes, roaring jaw, flowing lime whiskers & aura)
   - Drives smooth 3-stage serpentine emergence & skyward departure
   ===================================================================== */
(function (global) {
  'use strict';

  const ShenlongView = {
    group: null,
    segments: [],
    head: null,
    jaw: null,
    whiskers: [],
    limbs: [],
    frontArms: null,
    hindLegs: null,
    beam: null,
    summonOrbGroup: null,
    summonOrbs: [],
    light: null,
    _lookTarget: null,

    _makeScaleTex() {
      const cv = document.createElement('canvas');
      cv.width = 128; cv.height = 128;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#338829';
      ctx.fillRect(0, 0, 128, 128);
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

    _makeBellyTex() {
      const cv = document.createElement('canvas');
      cv.width = 64; cv.height = 128;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#efe09a';
      ctx.fillRect(0, 0, 64, 128);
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

    build(scene) {
      this.group = new THREE.Group();
      this.group.visible = false;
      this.segments = [];
      this.whiskers = [];
      this.limbs = [];
      this.summonOrbs = [];

      const scaleTex = this._makeScaleTex();
      const bellyTex = this._makeBellyTex();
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
        const r = frac < 0.28
          ? 0.58 + (frac / 0.28) * 2.18
          : (2.76 + Math.sin(((frac - 0.28) / 0.72) * Math.PI * 0.86) * 0.58 - Math.max(0, frac - 0.84) * 2.4);

        const segGroup = new THREE.Group();
        const segLen = Math.max(r * 1.55, 1.45);

        const bodySeg = new THREE.Mesh(unitSphereGeo, scaleGreenMat);
        bodySeg.scale.set(r * 1.04, r * 0.96, segLen);
        segGroup.add(bodySeg);

        const belly = new THREE.Mesh(unitBellyGeo, bellyCreamMat);
        belly.position.set(0, -r * 0.30, 0);
        belly.scale.set(r * 0.94, r * 0.74, segLen * 0.94);
        segGroup.add(belly);

        if (i > 1 && i < totalSegs - 1 && i % 2 === 0) {
          const fin = new THREE.Mesh(unitFinGeo, deepGreenMat);
          fin.scale.set(r * 0.36, r * 0.88, r * 1.15);
          fin.position.set(0, r * 1.00, -r * 0.12);
          fin.rotation.x = -0.62;
          segGroup.add(fin);
        }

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

        this.group.add(segGroup);
        this.segments.push(segGroup);
      }

      // Forward-oriented Front Arms & Hind Legs Groups
      this.frontArms = new THREE.Group();
      [-1, 1].forEach(side => {
        const arm = buildDragonLimb(side, true);
        arm.position.set(side * 2.1, -0.4, 0.8);
        arm.userData = { side, isFront: true, baseRotX: arm.rotation.x };
        this.frontArms.add(arm);
        this.limbs.push(arm);
      });
      this.group.add(this.frontArms);

      this.hindLegs = new THREE.Group();
      [-1, 1].forEach(side => {
        const leg = buildDragonLimb(side, false);
        leg.position.set(side * 2.3, -1.1, 0.4);
        leg.rotation.set(0.32, side * 0.25, 0);
        leg.userData = { side, isFront: false, baseRotX: leg.rotation.x };
        this.hindLegs.add(leg);
        this.limbs.push(leg);
      });
      this.group.add(this.hindLegs);

      // Sculpted Shenlong Head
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

      this.jaw = jawPivot;
      head.add(jawPivot);

      // Gnarled Branching Wood-Brown Deer Antlers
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

      // Layered Green Mane & Cheek Ruffs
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

      // Flowing S-Curved Lime-Green Whiskers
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
        this.whiskers.push(whisker);
      });

      const fallbackHeadNodes = head.children.filter((c) => this.whiskers.indexOf(c) === -1);
      const glb = global.Game && global.Game.Utils && global.Game.Utils.GlbAssetLoader;
      if (glb) {
        glb.attach('assets/models/blender/shenlong_head.glb', head, {
          fallbackNodes: fallbackHeadNodes,
          onLoaded: (model) => {
            const glbJaw = model.getObjectByName('Jaw');
            if (glbJaw) this.jaw = glbJaw;
          }
        });
      }

      this.head = head;
      this.group.add(head);

      this.light = new THREE.PointLight(0xe4ffbe, 1.85, 85);
      this.light.position.set(0, 34, 18);
      this.group.add(this.light);

      this.beam = new THREE.Mesh(
        new THREE.CylinderGeometry(2.4, 5.5, 220, 20, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
      );
      this.beam.position.y = 95;
      this.group.add(this.beam);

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
      this.group.add(this.summonOrbGroup);

      scene.add(this.group);
      return this.group;
    },

    update(dt, animTime, shenronState) {
      if (!shenronState.active || !this.group) return;

      const smooth = (a, b, x) => {
        const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
        return u * u * (3 - 2 * u);
      };
      const t = shenronState.timer || 0;
      const dep = shenronState.departing ? smooth(0, 1.35, shenronState.departTimer || 0) : 0;
      const depFade = 1 - smooth(0.28, 1.0, dep);
      const depLift = dep * dep * 34;

      // Stage 1: 7 Dragon Balls spiral up & golden pillar shoots into the storm sky
      const orbReveal = smooth(0.0, 1.05, t) * depFade;
      const orbRadius = 11.2 - smooth(0.0, 1.2, t) * 2.8 + dep * 4.5;
      this.summonOrbGroup.rotation.y += dt * (2.2 + (1 - smooth(0.6, 2.2, t)) * 2.4 + dep * 3.5);
      this.summonOrbs.forEach((orb, idx) => {
        const a = (idx / 7) * Math.PI * 2;
        const pulse = (0.85 + Math.sin(animTime * 8 + idx) * 0.22) * Math.max(0.001, orbReveal);
        orb.position.set(
          Math.cos(a) * orbRadius,
          0.8 + smooth(0.0, 1.15, t) * 2.6 + Math.sin(animTime * 4 + idx) * 0.35 + dep * 5,
          Math.sin(a) * orbRadius
        );
        orb.scale.setScalar(pulse);
      });

      const beamGrow = smooth(0.12, 1.3, t);
      const beamSettle = smooth(2.4, 3.6, t);
      this.beam.scale.set(1 + dep * 0.45, Math.max(0.001, beamGrow), 1 + dep * 0.45);
      this.beam.position.y = 95 * beamGrow;
      const baseBeamOpacity = beamGrow * (0.28 - beamSettle * 0.16) + Math.sin(animTime * 6.5) * 0.03;
      const depFlash = shenronState.departing ? Math.sin(dep * Math.PI) * 0.32 : 0;
      this.beam.material.opacity = Math.max(0, (baseBeamOpacity * depFade) + depFlash);

      // Stage 2: Head-first serpentine emergence out of the golden light pillar (0.6s -> 3.3s)
      const emerge = smooth(0.6, 3.3, t);
      const wave = animTime * 2.0;
      const total = this.segments.length;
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
        const seg = this.segments[i];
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
        this.group.localToWorld(_lookTarget);
        seg.lookAt(_lookTarget);
      }

      // Connect Shenlong Head smoothly to neck & sweep downward into heroic gaze
      const neckPos = this.segments[total - 1].position;
      const headScale = Math.max(0.001, headReveal * depFade);
      this.head.scale.setScalar(headScale);
      this.head.position.set(neckPos.x, neckPos.y + 0.55 * headScale, neckPos.z + 1.85 * headScale);
      this.head.rotation.x = (-0.35 * (1 - headReveal)) + 0.36 * headReveal + breath * 0.05 - roar * 0.16 - dep * 0.45;
      this.head.rotation.y = Math.sin(wave * 0.45) * 0.12 * headReveal;
      this.head.rotation.z = Math.sin(wave * 0.35) * 0.04 * headReveal;

      if (this.frontArms) {
        const chestPos = this.segments[Math.floor(total * 0.80)].position;
        const armScale = Math.max(0.001, smooth(0.25, 1.0, chestReveal) * depFade);
        this.frontArms.scale.setScalar(armScale);
        this.frontArms.position.set(chestPos.x, chestPos.y - 0.8 * armScale, chestPos.z + 1.1 * armScale);
        this.frontArms.rotation.y = Math.sin(wave * 0.45) * 0.10;
      }
      if (this.hindLegs) {
        const hipPos = this.segments[Math.floor(total * 0.32)].position;
        const legScale = Math.max(0.001, smooth(0.25, 1.0, hipReveal) * depFade);
        this.hindLegs.scale.setScalar(legScale);
        this.hindLegs.position.set(hipPos.x, hipPos.y - 0.6 * legScale, hipPos.z + 0.8 * legScale);
      }

      if (this.jaw) {
        this.jaw.rotation.x = 0.28 + Math.max(0, breath) * 0.08 + roar * 0.38;
      }
      const whiskerUnfurl = Math.max(0.001, smooth(0.2, 1.0, headReveal));
      this.whiskers.forEach((w, idx) => {
        w.scale.setScalar(whiskerUnfurl);
        w.rotation.z = Math.sin(animTime * 2.5 + idx * Math.PI) * 0.09;
        w.rotation.x = Math.sin(animTime * 3.2 + idx) * 0.07;
      });
      this.limbs.forEach((limb, idx) => {
        limb.rotation.x = (limb.userData.baseRotX || 0) + Math.sin(animTime * 2.1 + idx * 1.4) * 0.08;
      });
      if (this.light) {
        this.light.position.set(neckPos.x, neckPos.y + 2, neckPos.z + 15);
        this.light.intensity = (beamGrow * 0.6 + headReveal * 1.35 + roar * 1.15) * depFade;
      }
    }
  };

  if (global.Game && global.Game.Views) {
    global.Game.Views.ShenlongView = ShenlongView;
  }
})(window);
