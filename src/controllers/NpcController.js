/* =====================================================================
   7 DRAGON BALL SIDE STORY CHARACTERS & INTERACTION SYSTEM
   (src/controllers/NpcController.js)
   - Loads Royalty-Free CC0 1.0 Rigged & Animated 3D GLB Character Models
     (Quaternius Ultimate Animated Character Pack + Kenney Cube Pets)
     with automatic procedural 3D fallback for offline file:// & Node tests:
       1★ Bulma (Lembah Sungai Paozu)         — assets/models/npcs/bulma.glb
       2★ Yamcha & Puar (Reruntuhan Kuno)     — assets/models/npcs/yamcha.glb
       3★ Master Roshi (Pulau Kame House)     — assets/models/npcs/krillin.glb (styled)
       4★ Roh Kakek Gohan (Rumah Paozu)       — assets/models/npcs/gohan.glb
       5★ Krillin (Puncak Pilar Karst)        — assets/models/npcs/krillin.glb
       6★ Chi-Chi (Taman Sakura Utara)        — assets/models/npcs/chichi.glb
       7★ Master Karin (Puncak Menara Karin)  — assets/models/npcs/karin.glb
   - Plays real THREE.AnimationMixer skeletal clips (Idle / Victory / Punch /
     gesture-positive), bone-attached Dragon Ball props, 3D floating nameplates,
     smooth face-toward-Goku turning, and character portraits for Dialogue/Journal.
   ===================================================================== */
(function (global) {
  'use strict';

  function makeNameplateSprite(ballId, label, accentHex) {
    const cv = document.createElement('canvas');
    cv.width = 360;
    cv.height = 86;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = 'rgba(10, 16, 30, 0.86)';
    ctx.beginPath();
    ctx.roundRect(10, 10, 340, 66, 16);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = accentHex;
    ctx.stroke();

    ctx.fillStyle = accentHex;
    ctx.font = '900 18px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`★ BOLA ${ballId} · SIDE STORY`, 180, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px "Segoe UI", sans-serif';
    ctx.fillText(label, 180, 62);

    const tex = new THREE.CanvasTexture(cv);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(2.85, 0.68, 1);
    return sp;
  }

  function buildHumanoidBase(opts) {
    const g = new THREE.Group();
    const skinMat = new THREE.MeshPhongMaterial({ color: opts.skin || 0xf1c29b, shininess: 18, transparent: !!opts.ghost, opacity: opts.ghost ? 0.88 : 1 });
    const topMat = new THREE.MeshPhongMaterial({ color: opts.top, shininess: 20, emissive: opts.emissive || 0x000000, emissiveIntensity: opts.ghost ? 0.35 : 0.08, transparent: !!opts.ghost, opacity: opts.ghost ? 0.90 : 1 });
    const botMat = new THREE.MeshLambertMaterial({ color: opts.bottom, transparent: !!opts.ghost, opacity: opts.ghost ? 0.88 : 1 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x151820 });
    const hScale = opts.scale || 1.0;

    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.38 * hScale, 0.42 * hScale, 1.25 * hScale, 10), botMat);
    legs.position.y = 0.62 * hScale;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.46 * hScale, 0.44 * hScale, 1.3 * hScale, 12), topMat);
    torso.position.y = 1.82 * hScale;
    torso.castShadow = !opts.ghost;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.44 * hScale, 14, 12), skinMat);
    head.position.y = 2.86 * hScale;

    [-0.14, 0.14].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055 * hScale, 8, 8), eyeMat);
      eye.position.set(ex * hScale, 2.91 * hScale, 0.39 * hScale);
      g.add(eye);
    });

    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * hScale, 0.10 * hScale, 0.95 * hScale, 8), skinMat);
    armR.position.set(0.60 * hScale, 2.02 * hScale, 0.12);
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * hScale, 0.10 * hScale, 0.95 * hScale, 8), skinMat);
    armL.position.set(-0.60 * hScale, 1.88 * hScale, 0.05);
    armL.rotation.z = -0.18;

    g.add(legs, torso, head, armR, armL);
    return { group: g, arm: armR, head, torso, skinMat, topMat };
  }

  function buildPuarBuddy() {
    const puar = new THREE.Group();
    const pMat = new THREE.MeshLambertMaterial({ color: 0x38bdf8 });
    const pBody = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), pMat);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshLambertMaterial({ color: 0xe0f2fe }));
    belly.position.set(0, -0.04, 0.14);
    [-0.2, 0.2].forEach(ex => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 4), pMat);
      ear.position.set(ex, 0.36, 0);
      puar.add(ear);
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x11151c });
    [-0.11, 0.11].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), eyeMat);
      eye.position.set(ex, 0.05, 0.30);
      puar.add(eye);
    });
    puar.add(pBody, belly);
    const glb = global.Game && global.Game.Utils && global.Game.Utils.GlbAssetLoader;
    if (glb) {
      glb.attach('assets/models/blender/puar.glb', puar, {
        fallbackNodes: puar.children.slice()
      });
    }
    return puar;
  }

  // Attach iconic Dragon Ball character props directly onto the CC0 GLB skeleton/container
  function attachSignatureGlbProps(npc, model, rootContainer) {
    const findNode = (name) => model.getObjectByName(name);
    const id = npc.id;

    if (id === 'bulma') {
      const head = findNode('Head');
      const bow = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.18), new THREE.MeshLambertMaterial({ color: 0xe63946 }));
      if (head) { bow.position.set(0.24, 0.56, 0.12); head.add(bow); }
      const radar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 12), new THREE.MeshBasicMaterial({ color: 0x48ff9b }));
      radar.rotation.x = Math.PI / 2;
      const fist = findNode('Fist.L');
      if (fist) { radar.position.set(0, 0.06, 0.16); fist.add(radar); }
      else { radar.position.set(-0.62, 1.75, 0.42); rootContainer.add(radar); }
    } else if (id === 'yamcha') {
      const sword = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 0.08), new THREE.MeshPhongMaterial({ color: 0xcbd5e1, shininess: 90 }));
      sword.position.set(0, 1.92, -0.45);
      sword.rotation.z = -0.52;
      rootContainer.add(sword);
    } else if (id === 'roshi') {
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.68, 14, 12), new THREE.MeshPhongMaterial({ color: 0x6b2d5c, shininess: 35 }));
      shell.scale.set(0.92, 1.05, 0.56);
      shell.position.set(0, 1.78, -0.50);
      const glb = global.Game && global.Game.Utils && global.Game.Utils.GlbAssetLoader;
      if (glb) {
        glb.attach('assets/models/blender/roshi_shell.glb', rootContainer, {
          position: new THREE.Vector3(0, 1.78, -0.50),
          fallbackNodes: [shell]
        });
      }
      const glasses = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.20, 0.16), new THREE.MeshBasicMaterial({ color: 0x11151c }));
      glasses.position.set(0, 2.52, 0.36);
      const beard = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.65, 8), new THREE.MeshLambertMaterial({ color: 0xf8f9fa }));
      beard.rotation.x = Math.PI;
      beard.position.set(0, 2.12, 0.34);
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 3.1, 8), new THREE.MeshLambertMaterial({ color: 0x7c4f28 }));
      staff.position.set(-0.74, 1.55, 0.25);
      rootContainer.add(shell, glasses, beard, staff);
    } else if (id === 'gohan') {
      // gohan.glb already includes built-in 3D mustache, eyebrows, hair & hat — add golden halo + subtle spirit aura
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.05, 8, 20), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 3.38;
      const aura = new THREE.Mesh(
        new THREE.SphereGeometry(1.02, 14, 12),
        new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      aura.position.y = 1.65;
      aura.scale.set(0.86, 1.32, 0.86);
      rootContainer.add(halo, aura);
    } else if (id === 'krillin') {
      const dotMat = new THREE.MeshBasicMaterial({ color: 0x5c3a21 });
      for (let r = 0; r < 2; r++) {
        for (let c = -1; c <= 1; c++) {
          const dot = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), dotMat);
          dot.position.set(c * 0.072, 2.38 + r * 0.062, 0.36);
          rootContainer.add(dot);
        }
      }
    } else if (id === 'chichi') {
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.50), new THREE.MeshPhongMaterial({ color: 0x2563eb, shininess: 75 }));
      helmet.position.set(0, 2.58, 0.0);
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.48, 5), new THREE.MeshPhongMaterial({ color: 0xf472b6, shininess: 80 }));
      crest.position.set(0, 3.04, 0.22);
      crest.rotation.x = 0.24;
      const cape = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.32, 0.08), new THREE.MeshLambertMaterial({ color: 0x1d4ed8 }));
      cape.position.set(0, 1.48, -0.36);
      cape.rotation.x = 0.14;
      rootContainer.add(helmet, crest, cape);
    } else if (id === 'karin') {
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.45, 8), new THREE.MeshLambertMaterial({ color: 0x8d5524 }));
      staff.position.set(-0.76, 1.22, 0.32);
      staff.rotation.z = 0.10;
      rootContainer.add(staff);
    }
  }

  const NpcSystem = {
    npcs: [],
    nearestNpc: null,
    _gltfLoader: null,
    glbLoadedCount: 0,

    _canLoadGlb() {
      return typeof THREE !== 'undefined'
        && typeof THREE.GLTFLoader === 'function'
        && typeof window !== 'undefined'
        && window.location
        && window.location.protocol !== 'file:';
    },

    _loadGlbForNpc(npc) {
      if (!this._canLoadGlb() || !npc.modelUrl) return;
      if (!this._gltfLoader) this._gltfLoader = new THREE.GLTFLoader();

      this._gltfLoader.load(
        npc.modelUrl,
        (gltf) => {
          const model = gltf.scene;
          if (!model) return;
          model.updateMatrixWorld(true);

          const box = new THREE.Box3().setFromObject(model);
          const rawH = (isFinite(box.max.y) && isFinite(box.min.y) && (box.max.y - box.min.y) > 0.25)
            ? (box.max.y - box.min.y)
            : (npc.rawHeight || 3.15);
          const scale = (npc.targetHeight || 3.0) / rawH;
          model.scale.setScalar(scale);
          model.updateMatrixWorld(true);

          const scaledBox = new THREE.Box3().setFromObject(model);
          if (isFinite(scaledBox.min.y)) {
            model.position.y = -scaledBox.min.y;
          }

          // Convert PBR MeshStandardMaterial -> cel-bright MeshPhongMaterial (prevents dark metalness without envMap!)
          const matColors = npc.matColors || {};
          model.traverse((child) => {
            if (!child.isMesh || !child.material) return;
            child.castShadow = !npc.ghost;
            child.receiveShadow = true;
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            const converted = mats.map((orig) => {
              const col = matColors[orig.name] !== undefined
                ? new THREE.Color(matColors[orig.name])
                : (orig.color ? orig.color.clone() : new THREE.Color(0xffffff));
              const m = new THREE.MeshPhongMaterial({
                name: orig.name,
                color: col,
                map: orig.map || null,
                shininess: 22,
                skinning: !!child.isSkinnedMesh,
                transparent: !!npc.ghost || !!orig.transparent,
                opacity: npc.ghost ? 0.88 : (orig.opacity !== undefined ? orig.opacity : 1.0)
              });
              if (npc.ghost) {
                m.emissive.setHex(0xffb703);
                m.emissiveIntensity = 0.28;
              }
              return m;
            });
            child.material = Array.isArray(child.material) ? converted : converted[0];
          });

          const glbRoot = new THREE.Group();
          glbRoot.add(model);
          attachSignatureGlbProps(npc, model, glbRoot);

          // Setup real skeletal AnimationMixer (Idle loop + Happy/Victory reaction!)
          if (Array.isArray(gltf.animations) && gltf.animations.length > 0 && typeof THREE.AnimationMixer === 'function') {
            const mixer = new THREE.AnimationMixer(model);
            const findClip = (names) => {
              for (const nm of names) {
                const lo = nm.toLowerCase();
                const hit = gltf.animations.find(a => a.name && (a.name.toLowerCase() === lo || a.name.toLowerCase().endsWith('|' + lo)));
                if (hit) return hit;
              }
              return gltf.animations[0];
            };
            const idleClip = findClip(['Idle', 'idle', 'Idle_2']);
            const happyClip = findClip(npc.happyClips || ['Victory', 'Jump_ToIdle', 'Idle_2', 'Punch']);
            const idleAction = mixer.clipAction(idleClip);
            const happyAction = happyClip && happyClip !== idleClip ? mixer.clipAction(happyClip) : null;
            idleAction.play();
            npc.mixer = mixer;
            npc.actions = { idle: idleAction, happy: happyAction, current: 'idle' };
          }

          if (npc.fallbackMesh) npc.fallbackMesh.visible = false;
          npc.glbRoot = glbRoot;
          npc.glbLoaded = true;
          npc.group.add(glbRoot);
          this.glbLoadedCount++;
        },
        undefined,
        () => {
          // Keep stylized procedural 3D fallback cleanly on offline/error
          npc.glbLoaded = false;
        }
      );
    },

    build(scene, worldBuilder) {
      this.npcs = [];
      this.glbLoadedCount = 0;

      const addNpc = (def, fallbackGroup, arm, nameplateY = 4.15, extraPersistent = null) => {
        const y = def.forceY !== undefined ? def.forceY : worldBuilder.getGroundHeight(def.x, def.z);
        const root = new THREE.Group();
        root.position.set(def.x, y, def.z);
        root.rotation.y = def.rotY || 0;
        root.userData = Object.assign({}, fallbackGroup.userData || {});

        root.add(fallbackGroup);
        if (extraPersistent) root.add(extraPersistent);

        const badge = makeNameplateSprite(def.ballId, def.shortName, def.accent);
        badge.position.set(0, nameplateY, 0);
        root.add(badge);
        scene.add(root);

        const npcObj = Object.assign({}, def, {
          group: root,
          fallbackMesh: fallbackGroup,
          arm,
          badge,
          baseY: y,
          pos: new THREE.Vector3(def.x, y, def.z),
          rewardCooldown: 0,
          happyTimer: 0,
          mixer: null,
          actions: null,
          glbLoaded: false
        });
        this.npcs.push(npcObj);
        this._loadGlbForNpc(npcObj);
      };

      // 1★ BULMA — Lembah Sungai Paozu (44, -138)
      {
        const b = buildHumanoidBase({ top: 0xff7aa2, bottom: 0x3b82f6, scale: 0.96 });
        const hair = new THREE.Mesh(new THREE.SphereGeometry(0.49, 14, 12), new THREE.MeshPhongMaterial({ color: 0x2dd4bf, shininess: 40 }));
        hair.position.set(0, 2.86, -0.05);
        hair.scale.set(1.06, 0.96, 1.04);
        const bow = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.16), new THREE.MeshLambertMaterial({ color: 0xe63946 }));
        bow.position.set(0.18, 3.24, 0.22);
        const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 6, 14), new THREE.MeshLambertMaterial({ color: 0xf43f5e }));
        scarf.rotation.x = Math.PI / 2;
        scarf.position.y = 2.40;
        const radar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 12), new THREE.MeshBasicMaterial({ color: 0x48ff9b }));
        radar.rotation.x = Math.PI / 2;
        radar.position.set(-0.62, 1.85, 0.36);
        b.group.add(hair, bow, scarf, radar);
        addNpc({
          id: 'bulma',
          ballId: 1,
          name: 'Bulma (Capsule Corp)',
          shortName: 'BULMA',
          title: 'Penemu Dragon Radar · Bintang 1★',
          icon: '👩‍🔬',
          accent: '#2dd4bf',
          portrait: 'assets/portraits/bulma.png',
          modelUrl: 'assets/models/npcs/bulma.glb',
          targetHeight: 3.05,
          rawHeight: 3.21,
          matColors: { Skin: 0xf8d0b4, Face: 0x1b2030, Hair: 0x2dd4bf, Main: 0xff7aa2, Black: 0x2563eb, Brown: 0x334155 },
          happyClips: ['Victory', 'Jump'],
          x: 44, z: -138, rotY: 0.3,
          questId: 'bulma_signal',
          greeting: '“Hei Goku! Radar Nagaku menangkap sinyal kuat di Lembah Sungai ini! Kamu siap memulai petualangan besar kita?”',
          gokuLine: '“Ossu Bulma! Alat radarmu keren banget! Aku pasti temukan semua 7 Bola Naga!”',
          replyLine: '“Mantap! Aku kalibrasi ulang Dragon Radar-mu dan isi penuh energimu—jangan lupa cek sinyal Hover-Pod juga ya!”',
          giftLabel: '📡 Pindai Bola Naga + Ki 100%',
          giftType: 'bulma_scan',
          dialogue: '“Radar Nagaku sudah dikalibrasi ulang, Goku! Ikuti sinyal terdekat dan jangan biarkan Praroro mendahuluimu!”'
        }, b.group, b.arm, 4.05);
      }

      // 2★ YAMCHA & PUAR — Reruntuhan Kuno Barat (-137, 89)
      {
        const y = buildHumanoidBase({ top: 0xeab308, bottom: 0xd97706, scale: 1.04 });
        const hair = new THREE.Mesh(new THREE.SphereGeometry(0.49, 12, 10), new THREE.MeshLambertMaterial({ color: 0x16181f }));
        hair.position.set(0, 3.05, -0.05);
        hair.scale.set(1.12, 1.05, 1.15);
        const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.50, 0.26, 10), new THREE.MeshLambertMaterial({ color: 0xdc2626 }));
        sash.position.y = 1.32;
        const sword = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 0.08), new THREE.MeshPhongMaterial({ color: 0xcbd5e1, shininess: 90 }));
        sword.position.set(0, 2.15, -0.52);
        sword.rotation.z = -0.55;
        y.group.add(hair, sash, sword);
        const puar = buildPuarBuddy();
        puar.position.set(-1.18, 2.55, 0.28);
        y.group.userData = { buddy: puar };
        addNpc({
          id: 'yamcha',
          ballId: 2,
          name: 'Yamcha & Puar',
          shortName: 'YAMCHA & PUAR',
          title: 'Pendekar Tinju Serigala · Bintang 2★',
          icon: '🐺',
          accent: '#facc15',
          portrait: 'assets/portraits/yamcha.png',
          modelUrl: 'assets/models/npcs/yamcha.glb',
          targetHeight: 3.28,
          rawHeight: 3.21,
          matColors: { Skin: 0xf2bf99, Face: 0x1b2030, Hair: 0x16181f, Shirt: 0xeab308, Pants: 0xd97706, Belt: 0xdc2626 },
          happyClips: ['Punch', 'Victory'],
          x: -137, z: 89, rotY: 0.7,
          questId: null,
          greeting: '“Yo Goku! Aku dan Puar sedang menyelidiki ukiran kuno di reruntuhan ini. Mau latihan Tinju Serigala sebentar?”',
          gokuLine: '“Ayo Yamcha! Puar, lihat jurus beladiriku sekarang makin kuat kan?!”',
          replyLine: '“Haha, semangatmu luar biasa! Ambil teknik Tinju Serigala ini—serangan jarak dekatmu jadi makin ganas!”',
          giftLabel: '🐺 Buff Tinju Serigala (+20% Melee 60d + HP 100%)',
          giftType: 'yamcha_fury',
          dialogue: '“Hajar batu & penjaga Red Ribbon dengan Tinju Serigala, Goku! Puar juga ikut menyemangatimu!”'
        }, y.group, y.arm, 4.25, puar);
      }

      // 3★ MASTER ROSHI (KAME SENNIN) — Pulau Kame House (434, -168)
      {
        const r = buildHumanoidBase({ top: 0xff6b35, bottom: 0x264653, skin: 0xe6b590, scale: 1.0 });
        const shell = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 12), new THREE.MeshPhongMaterial({ color: 0x6b2d5c, shininess: 35 }));
        shell.scale.set(0.92, 1.05, 0.55);
        shell.position.set(0, 1.95, -0.58);
        const beard = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 8), new THREE.MeshLambertMaterial({ color: 0xf8f9fa }));
        beard.rotation.x = Math.PI;
        beard.position.set(0, 2.42, 0.34);
        const glasses = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 0.16), new THREE.MeshBasicMaterial({ color: 0x11151c }));
        glasses.position.set(0, 2.94, 0.42);
        const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 3.2, 8), new THREE.MeshLambertMaterial({ color: 0x7c4f28 }));
        staff.position.set(-0.72, 1.6, 0.32);
        r.group.add(shell, beard, glasses, staff);
        addNpc({
          id: 'roshi',
          ballId: 3,
          name: 'Master Roshi (Kame Sennin)',
          shortName: 'MASTER ROSHI',
          title: 'Guru Aliran Kura-Kura · Bintang 3★',
          icon: '🐢',
          accent: '#ff7b54',
          portrait: 'assets/portraits/roshi.png',
          modelUrl: 'assets/models/npcs/krillin.glb',
          targetHeight: 2.98,
          rawHeight: 3.15,
          matColors: { Skin: 0xe6b590, Shirt: 0xff6b35, Pants: 0x264653, Belt: 0x1e293b },
          happyClips: ['Victory', 'Punch'],
          x: 434, z: -168, rotY: 0.45,
          questId: 'roshi_trial',
          greeting: '“Hohoho! Goku, jauh-jauh terbang ke Kame House! Sudah siap menjalani latihan sejati aliran Kura-Kura?”',
          gokuLine: '“Guru Roshi! Aku sudah bisa menembakkan Kamehameha raksasa! Ajari aku supaya makin hebat!”',
          replyLine: '“Bagus sekali! Terima energi Aliran Kura-Kura ini—Ki-mu langsung penuh dan gerakanmu secepat ombak!”',
          giftLabel: '🐢 Berkah Kura-Kura (HP/Ki 100% + Kinton Turbo)',
          giftType: 'roshi_buff',
          dialogue: '“Hohoho! Goku, latihanmu makin hebat! Ambil energi aliran Kura-Kura ini—Ki penuh dan kecepatan meningkat!”'
        }, r.group, r.arm, 4.05);
      }

      // 4★ ROH KAKEK GOHAN (GRANDPA GOHAN SPIRIT) — Halaman Depan Rumah Gunung Paozu (-19, 57)
      {
        const g = buildHumanoidBase({ top: 0xe9d8a6, bottom: 0x9c6644, skin: 0xf6d5b0, emissive: 0xffb703, ghost: true, scale: 0.96 });
        const hat = new THREE.Mesh(new THREE.SphereGeometry(0.43, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), new THREE.MeshLambertMaterial({ color: 0x7f4f24 }));
        hat.position.y = 2.85;
        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.05, 8, 20), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
        halo.rotation.x = Math.PI / 2;
        halo.position.y = 3.55;
        const beard = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.52, 8), new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.92 }));
        beard.rotation.x = Math.PI;
        beard.position.set(0, 2.38, 0.36);
        const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.11, 0.12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        mustache.position.set(0, 2.66, 0.40);
        const aura = new THREE.Mesh(
          new THREE.SphereGeometry(1.02, 14, 12),
          new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.10, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        aura.position.y = 1.85;
        aura.scale.set(0.85, 1.32, 0.85);
        g.group.add(hat, halo, beard, mustache, aura);
        g.group.userData = { floatGhost: true };
        addNpc({
          id: 'gohan',
          ballId: 4,
          name: 'Roh Kakek Gohan',
          shortName: 'KAKEK GOHAN',
          title: 'Penjaga Bola Bintang 4 · Gunung Paozu',
          icon: '👴',
          accent: '#ffd166',
          portrait: 'assets/portraits/gohan.png',
          modelUrl: 'assets/models/npcs/gohan.glb',
          targetHeight: 3.15,
          rawHeight: 3.77,
          ghost: true,
          matColors: { Skin: 0xfce7c8, Face: 0x2a241b, Shirt: 0xfff3d6, Pants: 0xd4a373, Belt: 0xb07d4f, Hat: 0x8b5a2b, Hair: 0xf8fafc, Detail: 0xffd166 },
          happyClips: ['Victory', 'Jump'],
          x: -19, z: 57, rotY: 2.3,
          questId: null,
          greeting: '“Goku, cucuku yang pemberani... Kakek selalu mengawasimu dari rumah kecil di Gunung Paozu ini.”',
          gokuLine: '“Kakek Gohan!! Aku kangen sekali! Aku masih menjaga Tongkat Nyoi-bo dan Bola Bintang 4 peninggalan Kakek!”',
          replyLine: '“Hoho, anak baik! Terimalah kehangatan doa Kakek—staminamu pulih 100%, ditambah 1 Ikan Paozu untuk dipanggang di Api Unggun!”',
          giftLabel: '✨ Doa Kakek Gohan (HP/Ki 100% + 1 Ikan Paozu)',
          giftType: 'gohan_blessing',
          dialogue: '“Jangan pernah berhenti tersenyum dan jadilah pendekar berhati murni, Goku!”'
        }, g.group, g.arm, 4.25);
      }

      // 5★ KRILLIN (KURIRIN) — Puncak Pilar Karst Barat (-158, -169)
      {
        const k = buildHumanoidBase({ top: 0xf97316, bottom: 0xea580c, scale: 0.84 });
        const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.22, 10), new THREE.MeshLambertMaterial({ color: 0x1e3a8a }));
        belt.position.y = 1.12;
        const dotMat = new THREE.MeshBasicMaterial({ color: 0x5c3a21 });
        for (let r = 0; r < 2; r++) {
          for (let c = -1; c <= 1; c++) {
            const dot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), dotMat);
            dot.position.set(c * 0.085, 2.52 + r * 0.075, 0.36);
            k.group.add(dot);
          }
        }
        k.group.add(belt);
        addNpc({
          id: 'krillin',
          ballId: 5,
          name: 'Krillin (Kuririn)',
          shortName: 'KRILLIN',
          title: 'Sahabat Latihan Kura-Kura · Bintang 5★',
          icon: '🥋',
          accent: '#fb923c',
          portrait: 'assets/portraits/krillin.png',
          modelUrl: 'assets/models/npcs/krillin.glb',
          targetHeight: 2.68,
          rawHeight: 3.15,
          matColors: { Skin: 0xf8d0b4, Face: 0x1b2030, Shirt: 0xf97316, Pants: 0xea580c, Belt: 0x1e3a8a },
          happyClips: ['Punch', 'Victory'],
          x: -158, z: -169, rotY: 0.5,
          questId: null,
          greeting: '“Wah Goku, kamu juga berhasil memanjat puncak tebing karst setinggi ini?! Pemandangannya gila keren!”',
          gokuLine: '“Hehe, Krillin! Ayo lomba terbang dari puncak tebing ini—siapa paling cepat menang!”',
          replyLine: '“Siap! Ini dorongan Ki dariku—kecepatan lari & Awan Kinton-mu langsung ngebut penuh!”',
          giftLabel: '💨 Dorongan Latihan Krillin (Ki 100% + Kinton Turbo 15d)',
          giftType: 'krillin_boost',
          dialogue: '“Jangan kalah dari Praroro ya Goku! Kita berdua murid terbaik Master Roshi!”'
        }, k.group, k.arm, 3.75);
      }

      // 6★ CHI-CHI — Taman Sakura Utara (8, -372)
      {
        const c = buildHumanoidBase({ top: 0x3b82f6, bottom: 0xec4899, scale: 0.88 });
        const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), new THREE.MeshPhongMaterial({ color: 0x2563eb, shininess: 75 }));
        helmet.position.y = 2.56;
        const crest = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.56, 5), new THREE.MeshPhongMaterial({ color: 0xf472b6, shininess: 80 }));
        crest.position.set(0, 3.05, 0.24);
        crest.rotation.x = 0.25;
        const cape = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.08), new THREE.MeshLambertMaterial({ color: 0x1d4ed8 }));
        cape.position.set(0, 1.55, -0.45);
        cape.rotation.x = 0.16;
        c.group.add(helmet, crest, cape);
        addNpc({
          id: 'chichi',
          ballId: 6,
          name: 'Chi-Chi',
          shortName: 'CHI-CHI',
          title: 'Putri Gunung Api Frypan · Bintang 6★',
          icon: '🌸',
          accent: '#f472b6',
          portrait: 'assets/portraits/chichi.png',
          modelUrl: 'assets/models/npcs/chichi.glb',
          targetHeight: 2.86,
          rawHeight: 3.21,
          matColors: { Skin: 0xf9d2ba, Face: 0x1b2030, Hair: 0x181820, Shirt: 0x3b82f6, Pants: 0xec4899, Belt: 0xf472b6 },
          happyClips: ['Victory', 'Jump'],
          x: 8, z: -372, rotY: -0.35,
          questId: null,
          greeting: '“Goku! Bunga sakura di taman ini indah sekali ya! Aku sudah menyiapkan bekal makan siang spesial buatmu!”',
          gokuLine: '“Wah, makanan?! Terima kasih Chi-Chi! Perutku memang sudah keroncongan habis berkeliling!”',
          replyLine: '“Makan yang banyak ya Goku! Bento spesialku ini langsung bikin badanmu bugar dan kuat lagi!”',
          giftLabel: '🍱 Bento Chi-Chi (HP/Ki 100% + Buff Kenyang 60d)',
          giftType: 'chichi_bento',
          dialogue: '“Hati-hati di perjalanan ya Goku! Kalau sempat, mampir juga ke Gunung Api Frypan tempat Ayahku di barat daya!”'
        }, c.group, c.arm, 3.95);
      }

      // 7★ MASTER KARIN (KORIN) — Puncak Menara Karin (-354, 195, -254)
      {
        const karin = new THREE.Group();
        const furMat = new THREE.MeshPhongMaterial({ color: 0xf4f7fb, shininess: 22 });
        const kBody = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 12), furMat);
        kBody.scale.set(0.9, 1.25, 0.85);
        kBody.position.y = 0.82;
        const kHead = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 12), furMat);
        kHead.position.y = 1.72;
        [-0.24, 0.24].forEach(ex => {
          const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 4), furMat);
          ear.position.set(ex, 2.2, 0);
          karin.add(ear);
        });
        const kArm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.10, 0.72, 8), furMat);
        kArm.position.set(0.55, 1.1, 0.12);
        const kStaff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.4, 8), new THREE.MeshLambertMaterial({ color: 0x8d5524 }));
        kStaff.position.set(-0.55, 1.2, 0.25);
        karin.add(kBody, kHead, kArm, kStaff);
        addNpc({
          id: 'karin',
          ballId: 7,
          name: 'Master Karin (Korin)',
          shortName: 'MASTER KARIN',
          title: 'Penjaga Menara Suci & Senzu · Bintang 7★',
          icon: '🐱',
          accent: '#48ff9b',
          portrait: 'assets/portraits/karin.png',
          modelUrl: 'assets/models/npcs/karin.glb',
          targetHeight: 1.72,
          rawHeight: 1.85,
          matColors: { Main: 0xf8fafc, Main_Light: 0xffffff, Grey: 0xe2e8f0, Black: 0x475569, Eyes: 0x11151c },
          happyClips: ['Jump_ToIdle', 'Idle_2'],
          x: -354, z: -254, forceY: 195, rotY: -0.6,
          questId: 'karin_trial',
          greeting: '“Meong~ Hebat sekali kamu bisa mencapai Puncak Menara Karin, Goku! Siap menerima ujian ketangkasan langit?”',
          gokuLine: '“Master Karin! Kacang Senzu milikmu selalu menyelamatkanku! Aku siap berlatih lebih keras lagi!”',
          replyLine: '“Meong~ Bagus! Ini Kacang Senzu segar dariku—HP & Energi Ki-mu langsung pulih sempurna!”',
          giftLabel: '🫘 Senzu Segar (HP/Ki 100% + Isi Ulang Senzu)',
          giftType: 'karin_senzu',
          dialogue: '“Meong~ Kerja bagus berhasil mencapai Puncak Menara Karin, Goku! Ini Kacang Senzu segar untukmu!”'
        }, karin, kArm, 3.25);
      }
    },

    update(dt, animTime, playerPos) {
      let nearest = null;
      let bestDist = 12.5;
      const M = global.Game && global.Game.Utils && global.Game.Utils.Math;

      for (let i = 0; i < this.npcs.length; i++) {
        const n = this.npcs[i];
        if (n.rewardCooldown > 0) n.rewardCooldown = Math.max(0, n.rewardCooldown - dt);
        if (n.happyTimer > 0) n.happyTimer = Math.max(0, n.happyTimer - dt);
        const dist = playerPos.distanceTo(n.pos);
        if (dist < bestDist) {
          bestDist = dist;
          nearest = n;
        }
        // Smoothly turn to face Goku when nearby!
        if (n.group && dist < 16) {
          const faceAng = Math.atan2(playerPos.x - n.pos.x, playerPos.z - n.pos.z);
          n.group.rotation.y = M ? M.lerpAngle(n.group.rotation.y, faceAng, Math.min(1, dt * 6)) : faceAng;
        }
        // Gentle float for Grandpa Gohan Spirit & Puar buddy
        if (n.group && n.group.userData) {
          if (n.group.userData.floatGhost) {
            n.group.position.y = n.baseY + 0.35 + Math.sin(animTime * 2.2) * 0.25;
          }
          if (n.group.userData.buddy) {
            n.group.userData.buddy.position.y = 2.55 + Math.sin(animTime * 3.4) * 0.24;
          }
        }
        // Real skeletal animation mixer for loaded CC0 GLBs
        if (n.mixer) {
          n.mixer.update(dt);
          if (n.actions && n.actions.happy) {
            const wantHappy = n.happyTimer > 0;
            if (wantHappy && n.actions.current !== 'happy') {
              n.actions.happy.reset().fadeIn(0.25).play();
              n.actions.idle.fadeOut(0.25);
              n.actions.current = 'happy';
            } else if (!wantHappy && n.actions.current !== 'idle') {
              n.actions.idle.reset().fadeIn(0.3).play();
              n.actions.happy.fadeOut(0.3);
              n.actions.current = 'idle';
            }
          }
        } else if (n.arm) {
          // Friendly idle wave for procedural fallback
          const waveFast = n.happyTimer > 0 || dist < 15;
          n.arm.rotation.z = waveFast
            ? (2.25 + Math.sin(animTime * (n.happyTimer > 0 ? 13 : 8)) * 0.38)
            : (0.15 + Math.sin(animTime * 2 + i) * 0.05);
        }
      }
      this.nearestNpc = nearest;
      return nearest;
    },

    interact(hooks) {
      const n = this.nearestNpc;
      if (!n) return false;
      if (n.rewardCooldown > 0) {
        if (hooks && hooks.onCooldown) hooks.onCooldown(n);
        return false;
      }
      n.rewardCooldown = 15.0;
      n.happyTimer = 2.4;
      if (hooks && hooks.onTalk) {
        hooks.onTalk(n);
      }
      return true;
    }
  };

  if (global.Game && global.Game.Controllers) {
    global.Game.Controllers.NpcController = NpcSystem;
  }
})(window);
