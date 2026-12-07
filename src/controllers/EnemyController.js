/* =====================================================================
   DRAGON BALL RIVAL & COMBAT SYSTEM ("Praroro - Pemburu Bola Naga")
   - Stylized articulated 3D martial-arts challenger (Khaki Safari + Peci + Glasses)
   - Patrols Mount Paozu, hunts & tries to steal Goku's collected Dragon Balls
   - Full melee duel AI (telegraphed strike, guard, escape when holding ball,
     dizzy KO & retreat cooldown) + 3D nameplate & Dragon Radar integration
   ===================================================================== */
(function (global) {
  'use strict';

  const EnemyController = {
  group: null,
  bodyRoot: null,
  torso: null,
  headGroup: null,
  rShoulder: null,
  rElbow: null,
  lShoulder: null,
  lElbow: null,
  rHip: null,
  rKnee: null,
  lHip: null,
  lKnee: null,
  stolenBallMesh: null,
  dizzyGroup: null,
  rivalAura: null,
  fistChargeOrb: null,
  contactShadow: null,
  nameSprite: null,
  nameCanvas: null,
  nameCtx: null,
  nameTex: null,
  hitFlashMaterials: [],
  hitSquashTimer: 0,

  state: 'PATROL', // 'PATROL' | 'CHASE' | 'WINDUP' | 'STRIKE' | 'GUARD' | 'STUN' | 'ESCAPE' | 'KO_RETREAT' | 'COOLDOWN'
  stateTimer: 0,
  hp: 100,
  maxHp: 100,
  level: 1,
  pos: null,
  vel: null,
  rotY: 0,
  walkPhase: 0,
  hitFlashTimer: 0,
  attackCooldown: 0,
  guardTimer: 0,
  cooldownTimer: 0,
  patrolAngle: 0,
  homePos: null,
  stolenBallId: null,
  hitDuringCurrentBeam: false,
  beamHitCooldown: 0,
  hasAnnouncedHunt: false,
  lastHudHash: '',

  build(scene, worldBuilder) {
    this.pos = new THREE.Vector3(38, worldBuilder.getGroundHeight(38, -28), -28);
    this.homePos = new THREE.Vector3(38, 0, -28);
    this.vel = new THREE.Vector3();
    this.hitFlashMaterials = [];

    this.group = new THREE.Group();
    this.group.position.copy(this.pos);
    scene.add(this.group);

    // Soft contact shadow directly under enemy feet
    this.contactShadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.15, 20),
      new THREE.MeshBasicMaterial({ color: 0x091206, transparent: true, opacity: 0.58, depthWrite: false })
    );
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.05;
    this.group.add(this.contactShadow);

    // Stylized materials (Tailored Khaki Safari Suit, Dark Slacks, Velvet Peci, Skin, Glasses)
    const skinMat = new THREE.MeshPhongMaterial({ color: 0xe6b690, shininess: 18 });
    const safariMat = new THREE.MeshPhongMaterial({ color: 0xdcc69e, shininess: 16 });
    const pocketMat = new THREE.MeshPhongMaterial({ color: 0xc4ad82, shininess: 12 });
    const collarMat = new THREE.MeshPhongMaterial({ color: 0xf4ead5, shininess: 14 });
    const pantsMat = new THREE.MeshPhongMaterial({ color: 0x262a36, shininess: 22 });
    const shoeMat = new THREE.MeshPhongMaterial({ color: 0x161820, shininess: 75 });
    const peciMat = new THREE.MeshPhongMaterial({ color: 0x15151c, shininess: 10 });
    const beltMat = new THREE.MeshPhongMaterial({ color: 0x3f2818, shininess: 40 });
    const goldMat = new THREE.MeshPhongMaterial({ color: 0xfbbf24, emissive: 0x6b4400, emissiveIntensity: 0.35, shininess: 110 });
    const frameMat = new THREE.MeshPhongMaterial({ color: 0x1e293b, shininess: 90 });

    this.hitFlashMaterials.push(safariMat, skinMat, pantsMat, peciMat);

    // Dynamic Crimson-Gold Fighting Aura Shell (flares during Windup / Strike / Escape)
    this.rivalAura = new THREE.Mesh(
      new THREE.SphereGeometry(1.55, 16, 14),
      new THREE.MeshBasicMaterial({
        color: 0xff4d4d,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    this.rivalAura.scale.set(0.85, 1.45, 0.85);
    this.rivalAura.position.y = 2.35;
    this.group.add(this.rivalAura);

    this.bodyRoot = new THREE.Group();
    this.bodyRoot.position.y = 1.95; // Hip height (hero ~4.45m tall next to ~4.0m Kid Goku)
    this.group.add(this.bodyRoot);

    // Helper for articulated limb segments
    const buildLeg = (xOff) => {
      const hip = new THREE.Group();
      hip.position.set(xOff, 0, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.98, 10), pantsMat);
      thigh.position.y = -0.49;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.96;
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.17, 0.92, 10), pantsMat);
      shin.position.y = -0.46;
      shin.castShadow = true;
      knee.add(shin);

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.20, 0.54), shoeMat);
      shoe.position.set(0, -0.90, 0.10);
      shoe.castShadow = true;
      knee.add(shoe);

      hip.add(knee);
      this.bodyRoot.add(hip);
      return { hip, knee };
    };

    const rLeg = buildLeg(-0.29);
    const lLeg = buildLeg(0.29);
    this.rHip = rLeg.hip; this.rKnee = rLeg.knee;
    this.lHip = lLeg.hip; this.lKnee = lLeg.knee;

    // Torso (Tailored Khaki Safari Jacket)
    this.torso = new THREE.Group();
    this.bodyRoot.add(this.torso);

    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.42, 0.58), safariMat);
    pelvis.position.y = 0.14;
    pelvis.castShadow = true;
    this.torso.add(pelvis);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.05, 0.66), safariMat);
    chest.position.y = 0.82;
    chest.castShadow = true;
    this.torso.add(chest);

    const belt = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.14, 0.62), beltMat);
    belt.position.y = 0.28;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.15, 0.65), goldMat);
    buckle.position.y = 0.28;
    this.torso.add(belt, buckle);

    // Safari pockets & chest lapel pin
    [-0.31, 0.31].forEach(px => {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.08), pocketMat);
      pocket.position.set(px, 0.88, 0.34);
      this.torso.add(pocket);
    });
    for (let b = 0; b < 3; b++) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 8), beltMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0, 0.55 + b * 0.24, 0.34);
      this.torso.add(btn);
    }
    const pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), goldMat);
    pin.position.set(0.32, 1.12, 0.35);
    this.torso.add(pin);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.20, 10), collarMat);
    collar.position.set(0, 1.38, 0.02);
    this.torso.add(collar);

    // Head + Black Velvet Peci + Rectangular Glasses
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.48, 0);
    this.torso.add(this.headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.23, 0.24, 10), skinMat);
    neck.position.y = 0.08;
    this.headGroup.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 14), skinMat);
    head.position.y = 0.50;
    head.scale.set(0.95, 1.05, 0.96);
    head.castShadow = true;
    this.headGroup.add(head);

    // Neat hair fringe beneath peci + eyebrows + determined eyes
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), peciMat);
    hairBack.position.set(0, 0.54, -0.05);
    hairBack.rotation.x = -0.25;
    this.headGroup.add(hairBack);

    const browMat = new THREE.MeshBasicMaterial({ color: 0x1b1d22 });
    const eyeWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
    [-0.15, 0.15].forEach(ex => {
      const ew = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.05), eyeWhite);
      ew.position.set(ex, 0.52, 0.41);
      const pu = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), pupilMat);
      pu.position.set(ex, 0.52, 0.425);
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.05), browMat);
      br.position.set(ex, 0.60, 0.42);
      br.rotation.z = ex < 0 ? -0.14 : 0.14;
      this.headGroup.add(ew, pu, br);

      // Glasses rim around each eye
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.03), frameMat);
      rim.position.set(ex, 0.52, 0.45);
      const lens = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, 0.08, 0.035),
        new THREE.MeshBasicMaterial({ color: 0xbfefff, transparent: true, opacity: 0.45 })
      );
      lens.position.set(ex, 0.52, 0.452);
      this.headGroup.add(rim, lens);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.025, 0.03), frameMat);
    bridge.position.set(0, 0.53, 0.455);
    this.headGroup.add(bridge);

    // Classic Black Velvet Peci (Songkok)
    const peci = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.46, 0.36, 16), peciMat);
    peci.scale.set(0.92, 1.0, 1.15);
    peci.position.set(0, 0.90, -0.02);
    peci.rotation.x = -0.12;
    peci.castShadow = true;
    this.headGroup.add(peci);

    // Dizzy KO Stars orbiting above head
    this.dizzyGroup = new THREE.Group();
    this.dizzyGroup.position.set(0, 1.32, 0);
    this.dizzyGroup.visible = false;
    for (let s = 0; s < 3; s++) {
      const a = (s / 3) * Math.PI * 2;
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), goldMat);
      star.position.set(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55);
      this.dizzyGroup.add(star);
    }
    this.headGroup.add(this.dizzyGroup);

    // Articulated Arms
    const buildArm = (xOff) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(xOff, 1.24, 0);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.68, 10), safariMat);
      upper.position.y = -0.34;
      upper.castShadow = true;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.y = -0.66;
      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.56, 10), safariMat);
      fore.position.y = -0.28;
      fore.castShadow = true;
      const fist = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), skinMat);
      fist.position.y = -0.60;
      elbow.add(fore, fist);

      shoulder.add(elbow);
      this.torso.add(shoulder);
      return { shoulder, elbow };
    };

    const rArm = buildArm(-0.72);
    const lArm = buildArm(0.72);
    this.rShoulder = rArm.shoulder; this.rElbow = rArm.elbow;
    this.lShoulder = lArm.shoulder; this.lElbow = lArm.elbow;

    // Shoulder Epaulettes for crisp safari-jacket silhouette
    [-0.58, 0.58].forEach(ex => {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.24), pocketMat);
      ep.position.set(ex, 1.37, 0);
      this.torso.add(ep);
    });

    // Telegraph Fist Charge Glow Orb on Right Fist (warns player to Guard/Dodge!)
    this.fistChargeOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 12, 10),
      new THREE.MeshBasicMaterial({
        color: 0xff5522,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.fistChargeOrb.position.set(0, -0.60, 0);
    this.rElbow.add(this.fistChargeOrb);

    // Visible Stolen Dragon Ball carried in hands when escaping!
    const stolenGroup = new THREE.Group();
    stolenGroup.position.set(0, 1.05, 0.72);
    const stolenOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 16, 14),
      new THREE.MeshBasicMaterial({ color: 0xffa600 })
    );
    const stolenGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.68, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    stolenGroup.add(stolenOrb, stolenGlow);
    stolenGroup.visible = false;
    this.torso.add(stolenGroup);
    this.stolenBallMesh = stolenGroup;

    // Floating 3D Nameplate & HP Bar Sprite above head
    this.nameCanvas = document.createElement('canvas');
    this.nameCanvas.width = 320;
    this.nameCanvas.height = 96;
    this.nameCtx = this.nameCanvas.getContext('2d');
    this.nameTex = new THREE.CanvasTexture(this.nameCanvas);
    this.nameSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.nameTex, transparent: true, depthTest: false })
    );
    this.nameSprite.position.set(0, 5.25, 0);
    this.nameSprite.scale.set(4.6, 1.38, 1);
    this.group.add(this.nameSprite);

    this._redrawOverheadLabel(true);

    const glb = global.Game && global.Game.Utils && global.Game.Utils.GlbAssetLoader;
    if (glb) {
      glb.attach('assets/models/blender/praroro.glb', this.group, {
        uniqueMaterials: true,
        fallbackNodes: [this.bodyRoot],
        onLoaded: (model, materials) => {
          const find = (nm) => model.getObjectByName(nm);
          const newBodyRoot = find('BodyRoot') || model;
          const newTorso = find('Torso') || this.torso;
          const newHead = find('HeadGroup') || this.headGroup;
          const newRShoulder = find('RShoulder') || this.rShoulder;
          const newRElbow = find('RElbow') || this.rElbow;
          const newLShoulder = find('LShoulder') || this.lShoulder;
          const newLElbow = find('LElbow') || this.lElbow;
          const newRHip = find('RHip') || this.rHip;
          const newRKnee = find('RKnee') || this.rKnee;
          const newLHip = find('LHip') || this.lHip;
          const newLKnee = find('LKnee') || this.lKnee;

          if (this.dizzyGroup && newHead) newHead.add(this.dizzyGroup);
          if (this.fistChargeOrb && newRElbow) newRElbow.add(this.fistChargeOrb);
          if (this.stolenBallMesh && newTorso) newTorso.add(this.stolenBallMesh);

          this.bodyRoot = newBodyRoot;
          this.torso = newTorso;
          this.headGroup = newHead;
          this.rShoulder = newRShoulder;
          this.rElbow = newRElbow;
          this.lShoulder = newLShoulder;
          this.lElbow = newLElbow;
          this.rHip = newRHip;
          this.rKnee = newRKnee;
          this.lHip = newLHip;
          this.lKnee = newLKnee;
          if (materials && materials.length) {
            this.hitFlashMaterials = materials;
          }
        }
      });
    }
  },

  _redrawOverheadLabel(force = false) {
    const key = `${this.hp}|${this.state}|${this.stolenBallId || 0}`;
    if (!force && this._lastLabelKey === key) return;
    this._lastLabelKey = key;

    const ctx = this.nameCtx;
    const w = this.nameCanvas.width;
    const h = this.nameCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Rounded dark plate (compatible fallback without ctx.roundRect)
    const rx = 14, ry = 10, rw = w - 28, rh = h - 20, rr = 16;
    ctx.fillStyle = 'rgba(12, 16, 28, 0.84)';
    ctx.beginPath();
    ctx.moveTo(rx + rr, ry);
    ctx.lineTo(rx + rw - rr, ry);
    ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rr);
    ctx.lineTo(rx + rw, ry + rh - rr);
    ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rr, ry + rh);
    ctx.lineTo(rx + rr, ry + rh);
    ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rr);
    ctx.lineTo(rx, ry + rr);
    ctx.quadraticCurveTo(rx, ry, rx + rr, ry);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = this.stolenBallId ? '#ffd166' : '#ff4d6d';
    ctx.stroke();

    // Rival Name & Tag
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    const lvTag = this.level > 1 ? ` Lv.${this.level}` : '';
    const title = this.stolenBallId ? `PRARORO${lvTag} (★${this.stolenBallId})` : `PRARORO${lvTag}`;
    ctx.fillText(title, w / 2, 42);

    // HP Bar inside Sprite
    const barX = 42, barY = 54, barW = w - 84, barH = 14;
    ctx.fillStyle = 'rgba(40, 20, 26, 0.9)';
    ctx.fillRect(barX, barY, barW, barH);
    const pct = Math.max(0, Math.min(1, this.hp / this.maxHp));
    ctx.fillStyle = pct > 0.45 ? '#ff4d6d' : '#ff9f1c';
    ctx.fillRect(barX + 2, barY + 2, (barW - 4) * pct, barH - 4);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX, barY, barW, barH);

    this.nameTex.needsUpdate = true;
  },

  applyLevel(lvl = 1) {
    this.level = Math.max(1, Math.min(5, Math.round(lvl) || 1));
    const hpTable = [100, 130, 165, 205, 250];
    this.maxHp = hpTable[this.level - 1] || 100;
    this.hp = Math.min(this.hp > 0 ? this.maxHp : 0, this.maxHp);
    if (this.nameCtx) this._redrawOverheadLabel(true);
  },

  reset(worldBuilder) {
    const adv = global.Game && global.Game.Models && global.Game.Models.AdventureModel;
    this.applyLevel(adv ? adv.getPraroroLevel() : 1);
    this.hp = this.maxHp;
    this.state = 'PATROL';
    this.stolenBallId = null;
    this.stolenBallMesh.visible = false;
    this.dizzyGroup.visible = false;
    this.hasAnnouncedHunt = false;
    this.pos.set(38, worldBuilder.getGroundHeight(38, -28), -28);
    this.vel.set(0, 0, 0);
    this.group.visible = true;
    this._redrawOverheadLabel(true);
  },

  damage(amount, knockDir, ctx) {
    if (!this.group.visible || this.state === 'KO_RETREAT' || this.state === 'COOLDOWN') return false;

    const isGuarding = (this.state === 'GUARD' && !ctx.isHeavy);
    const actualDamage = isGuarding ? Math.round(amount * 0.3) : amount;
    this.hp = Math.max(0, this.hp - actualDamage);
    this.hitFlashTimer = 0.18;
    this.hitSquashTimer = ctx.isHeavy || ctx.isBeam ? 0.28 : 0.16;

    // Knockback impulse along terrain
    const kbPower = ctx.isBeam ? 30 : (ctx.isHeavy ? 18 : 9);
    if (knockDir) {
      this.vel.x = knockDir.x * kbPower;
      this.vel.z = knockDir.z * kbPower;
    }

    if (ctx.onImpactFx) ctx.onImpactFx(this.pos, ctx.isHeavy || ctx.isBeam, isGuarding);

    // Dropping <= 45% HP or heavy hit/KO knocks stolen Dragon Ball loose!
    if (this.stolenBallId && (ctx.isHeavy || ctx.isBeam || this.hp <= 45)) {
      const droppedId = this.stolenBallId;
      this.stolenBallId = null;
      this.stolenBallMesh.visible = false;
      if (ctx.onBallRecovered) ctx.onBallRecovered(droppedId, this.pos.clone());
    }

    if (this.hp <= 0) {
      this.state = 'KO_RETREAT';
      this.stateTimer = 2.6;
      this.dizzyGroup.visible = true;
      if (ctx.onDefeated) ctx.onDefeated();
    } else if (!isGuarding && (ctx.isHeavy || ctx.isBeam)) {
      this.state = 'STUN';
      this.stateTimer = 0.85;
      this.dizzyGroup.visible = true;
    } else if (this.state === 'PATROL') {
      this.state = 'CHASE';
    }

    this._redrawOverheadLabel();
    return true;
  },

  checkMeleeHit(originPos, reach, hitCenterDir, amount, isHeavy, ctx) {
    if (!this.group.visible || this.state === 'KO_RETREAT' || this.state === 'COOLDOWN') return false;
    const dx = this.pos.x - originPos.x;
    const dz = this.pos.z - originPos.z;
    const dist = Math.hypot(dx, dz);
    const dy = Math.abs(this.pos.y - originPos.y);
    if (dist > reach || dy > 5.0) return false;

    const toEnemy = new THREE.Vector3(dx, 0, dz);
    if (toEnemy.lengthSq() > 0.001) toEnemy.normalize();
    else if (hitCenterDir) toEnemy.copy(hitCenterDir);

    // Wide martial-arts cone or close-range spin
    const dot = hitCenterDir ? toEnemy.dot(hitCenterDir) : 1;
    if (dist > 2.4 && dot < 0.15) return false;

    return this.damage(amount, toEnemy, {
      isHeavy,
      isBeam: false,
      onImpactFx: ctx.onImpactFx,
      onBallRecovered: ctx.onBallRecovered,
      onDefeated: ctx.onDefeated
    });
  },

  checkBeamHit(beamOrigin, beamDir, maxDist, corridorWidth, amount, ctx) {
    if (!this.group.visible || this.state === 'KO_RETREAT' || this.state === 'COOLDOWN') return false;
    if (this.beamHitCooldown > 0) return false;

    const targetCenter = new THREE.Vector3(this.pos.x, this.pos.y + 2.2, this.pos.z);
    const toEnemy = targetCenter.clone().sub(beamOrigin);
    const proj = toEnemy.dot(beamDir);
    if (proj < -1 || proj > maxDist + 4) return false;

    const closest = beamOrigin.clone().addScaledVector(beamDir, proj);
    const perpDist = closest.distanceTo(targetCenter);
    if (perpDist <= corridorWidth + 2.0) {
      this.beamHitCooldown = 1.6;
      return this.damage(amount, beamDir, {
        isHeavy: true,
        isBeam: true,
        onImpactFx: ctx.onImpactFx,
        onBallRecovered: ctx.onBallRecovered,
        onDefeated: ctx.onDefeated
      });
    }
    return false;
  },

  _relocateNearPlayer(playerPos, worldBuilder) {
    for (let attempt = 0; attempt < 16; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 42 + Math.random() * 18;
      const nx = playerPos.x + Math.cos(ang) * dist;
      const nz = playerPos.z + Math.sin(ang) * dist;
      if (Math.hypot(nx, nz) > worldBuilder.playableRadius - 40) continue;
      const ny = worldBuilder.getGroundHeight(nx, nz);
      if (ny > worldBuilder.waterY + 0.6) {
        this.pos.set(nx, ny, nz);
        this.vel.set(0, 0, 0);
        return true;
      }
    }
    return false;
  },

  update(dt, animTime, ctx) {
    const { player, worldBuilder, gameStarted, shenronActive } = ctx;
    if (this.beamHitCooldown > 0) this.beamHitCooldown = Math.max(0, this.beamHitCooldown - dt);
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);

    // Hitflash visual feedback
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      const em = this.hitFlashTimer > 0 ? 0xff4422 : 0x000000;
      this.hitFlashMaterials.forEach(m => { m.emissive.setHex(em); });
    }

    if (!gameStarted || shenronActive) {
      this._animateCharacter(dt, animTime, 0, 'PATROL');
      return;
    }

    // Respawn Cooldown after defeat
    if (this.state === 'COOLDOWN') {
      this.cooldownTimer -= dt;
      if (this.cooldownTimer <= 0) {
        this.hp = this.maxHp;
        this.group.visible = true;
        this.dizzyGroup.visible = false;
        this.stolenBallMesh.visible = false;
        this.stolenBallId = null;
        this._relocateNearPlayer(player.pos, worldBuilder);
        this.state = player.collectedBallIds.length > 0 ? 'CHASE' : 'PATROL';
        if (ctx.onToast) ctx.onToast('⚠️ PRARORO BANGKIT LAGI! Hati-hati menjaga Bola Nagamu!');
        this._redrawOverheadLabel(true);
      }
      return;
    }

    const toPlayerX = player.pos.x - this.pos.x;
    const toPlayerZ = player.pos.z - this.pos.z;
    const distToPlayer = Math.hypot(toPlayerX, toPlayerZ);
    const hasBalls = player.collectedBallIds.length > 0;

    // Trigger hunt aggressively once Goku has >= 1 Dragon Ball or approaches patrol
    if (this.state === 'PATROL') {
      if (hasBalls || distToPlayer < 26) {
        this.state = 'CHASE';
        if (!this.hasAnnouncedHunt && hasBalls) {
          this.hasAnnouncedHunt = true;
          if (ctx.onToast) {
            ctx.onToast('⚠️ PRARORO MENGINCAR BOLA NAGAMU! Serang dengan [J] / Klik atau [K] Kamehameha!');
          }
        }
      }
    }

    // If chasing across vast open-world distance (e.g. player flew on Nimbus), catch up nearby
    if (this.state === 'CHASE' && hasBalls && distToPlayer > 145 && !player.isNimbus) {
      if (this._relocateNearPlayer(player.pos, worldBuilder) && ctx.onToast) {
        ctx.onToast('⚠️ PRARORO MENGEJAR DARI DEKAT! Jaga Bola Naga milikmu!');
      }
    }

    let desiredVx = 0, desiredVz = 0;
    let moveMag = 0;

    if (this.state === 'KO_RETREAT') {
      this.stateTimer -= dt;
      this.dizzyGroup.rotation.y += dt * 7;
      if (this.stateTimer > 1.4) {
        // Stagger/dizzy shake in place
        this.vel.multiplyScalar(Math.max(0, 1 - dt * 5));
      } else {
        // Comical fast retreat run away from Goku before cooldown
        const fleeAng = Math.atan2(-toPlayerX, -toPlayerZ);
        this.rotY = window.Game.Utils.Math.lerpAngle(this.rotY, fleeAng, 1 - Math.exp(-8 * dt));
        desiredVx = Math.sin(fleeAng) * 26;
        desiredVz = Math.cos(fleeAng) * 26;
        moveMag = 26;
        this.vel.x += (desiredVx - this.vel.x) * Math.min(1, dt * 8);
        this.vel.z += (desiredVz - this.vel.z) * Math.min(1, dt * 8);
      }
      if (this.stateTimer <= 0) {
        this.group.visible = false;
        this.state = 'COOLDOWN';
        this.cooldownTimer = 24.0;
        return;
      }
    } else if (this.state === 'STUN') {
      this.stateTimer -= dt;
      this.dizzyGroup.rotation.y += dt * 8;
      this.vel.multiplyScalar(Math.max(0, 1 - dt * 6));
      if (this.stateTimer <= 0) {
        this.dizzyGroup.visible = false;
        this.state = this.stolenBallId ? 'ESCAPE' : 'CHASE';
      }
    } else if (this.state === 'ESCAPE') {
      // Sprinting away holding stolen Dragon Ball!
      const awayX = this.pos.x - player.pos.x;
      const awayZ = this.pos.z - player.pos.z;
      let fleeAng = Math.atan2(awayX, awayZ) + Math.sin(animTime * 1.4) * 0.45;
      if (Math.hypot(this.pos.x, this.pos.z) > worldBuilder.playableRadius - 120) {
        // Curve inward rather than hitting map rim
        fleeAng = Math.atan2(-this.pos.x, -this.pos.z);
      }
      this.rotY = window.Game.Utils.Math.lerpAngle(this.rotY, fleeAng, 1 - Math.exp(-9 * dt));
      const lvSpeedMul = 1 + (this.level - 1) * 0.08;
      const escSpeed = 19.5 * lvSpeedMul;
      desiredVx = Math.sin(fleeAng) * escSpeed;
      desiredVz = Math.cos(fleeAng) * escSpeed;
      this.vel.x += (desiredVx - this.vel.x) * Math.min(1, dt * 7);
      this.vel.z += (desiredVz - this.vel.z) * Math.min(1, dt * 7);
      moveMag = escSpeed;
    } else if (this.state === 'GUARD') {
      this.stateTimer -= dt;
      this.vel.multiplyScalar(Math.max(0, 1 - dt * 9));
      const faceAng = Math.atan2(toPlayerX, toPlayerZ);
      this.rotY = window.Game.Utils.Math.lerpAngle(this.rotY, faceAng, 1 - Math.exp(-12 * dt));
      if (this.stateTimer <= 0) {
        this.state = 'CHASE';
      }
    } else if (this.state === 'WINDUP') {
      this.stateTimer -= dt;
      this.vel.multiplyScalar(Math.max(0, 1 - dt * 10));
      const faceAng = Math.atan2(toPlayerX, toPlayerZ);
      this.rotY = window.Game.Utils.Math.lerpAngle(this.rotY, faceAng, 1 - Math.exp(-14 * dt));
      if (this.stateTimer <= 0) {
        // Execute strike lunge!
        this.state = 'STRIKE';
        this.stateTimer = 0.28;
        this.vel.x = Math.sin(this.rotY) * 20;
        this.vel.z = Math.cos(this.rotY) * 20;
        this._strikeHitChecked = false;
      }
    } else if (this.state === 'STRIKE') {
      this.stateTimer -= dt;
      this.vel.multiplyScalar(Math.max(0, 1 - dt * 6));
      if (!this._strikeHitChecked && this.stateTimer < 0.20) {
        this._strikeHitChecked = true;
        if (distToPlayer < 4.4 && Math.abs(player.pos.y - this.pos.y) < 3.6 && !player.isNimbus) {
          const pushDir = new THREE.Vector3(toPlayerX, 0, toPlayerZ);
          if (pushDir.lengthSq() > 0.001) pushDir.normalize();
          if (ctx.onHitPlayer) {
            const snatchedId = ctx.onHitPlayer(pushDir);
            if (snatchedId) {
              this.stolenBallId = snatchedId;
              this.stolenBallMesh.visible = true;
              this.state = 'ESCAPE';
              this._redrawOverheadLabel();
              return;
            }
          }
        }
      }
      if (this.stateTimer <= 0) {
        this.attackCooldown = 1.15;
        this.state = 'CHASE';
      }
    } else if (this.state === 'CHASE') {
      const faceAng = Math.atan2(toPlayerX, toPlayerZ);
      this.rotY = window.Game.Utils.Math.lerpAngle(this.rotY, faceAng, 1 - Math.exp(-9 * dt));
      if (distToPlayer > 3.3) {
        const lvSpeedMul = 1 + (this.level - 1) * 0.08;
        const chaseSpd = (hasBalls ? 19.5 : 14.5) * lvSpeedMul;
        desiredVx = Math.sin(faceAng) * chaseSpd;
        desiredVz = Math.cos(faceAng) * chaseSpd;
        this.vel.x += (desiredVx - this.vel.x) * Math.min(1, dt * 7);
        this.vel.z += (desiredVz - this.vel.z) * Math.min(1, dt * 7);
        moveMag = chaseSpd;
      } else {
        this.vel.multiplyScalar(Math.max(0, 1 - dt * 10));
        if (this.attackCooldown <= 0 && !player.isNimbus) {
          // Occasional guard vs direct strike
          if (Math.random() < 0.22 && !this.stolenBallId) {
            this.state = 'GUARD';
            this.stateTimer = 0.75;
          } else {
            this.state = 'WINDUP';
            this.stateTimer = 0.42;
          }
        }
      }
    } else {
      // PATROL gently around Mount Paozu eastern ridge
      this.patrolAngle += dt * 0.42;
      const tx = this.homePos.x + Math.cos(this.patrolAngle) * 14;
      const tz = this.homePos.z + Math.sin(this.patrolAngle) * 14;
      const dx = tx - this.pos.x;
      const dz = tz - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 1.0) {
        const ang = Math.atan2(dx, dz);
        this.rotY = window.Game.Utils.Math.lerpAngle(this.rotY, ang, 1 - Math.exp(-5 * dt));
        this.vel.x = Math.sin(ang) * 6.5;
        this.vel.z = Math.cos(ang) * 6.5;
        moveMag = 6.5;
      }
    }

    // Apply velocity + solid 3D world collision + clean terrain surface following
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    if (worldBuilder.resolveCollision) {
      worldBuilder.resolveCollision(this.pos, 1.15, 4.2, this.vel);
    }
    const groundY = Math.max(worldBuilder.waterY + 0.1, worldBuilder.getGroundHeight(this.pos.x, this.pos.z));
    this.pos.y += (groundY - this.pos.y) * Math.min(1, dt * 14);

    this.group.position.copy(this.pos);
    this.group.rotation.y = this.rotY;

    const actualSpeed = Math.hypot(this.vel.x, this.vel.z);
    this._animateCharacter(dt, animTime, actualSpeed, this.state);
  },

  _animateCharacter(dt, animTime, speed, state) {
    const moveBlend = Math.min(1, speed / 15);
    const isRunning = speed > 10.5;
    if (speed > 0.8) {
      this.walkPhase = (this.walkPhase + dt * (isRunning ? 2.25 : 1.4)) % 1;
    }

    const w = Math.sin(this.walkPhase * Math.PI * 2);
    const c = Math.cos(this.walkPhase * Math.PI * 2);
    const blend = 1 - Math.exp(-16 * dt);
    const lerpR = (obj, tx, ty, tz) => {
      obj.rotation.x += (tx - obj.rotation.x) * blend;
      obj.rotation.y += (ty - obj.rotation.y) * blend;
      obj.rotation.z += (tz - obj.rotation.z) * blend;
    };

    // Hit squash & recoil spring
    if (this.hitSquashTimer > 0) {
      this.hitSquashTimer = Math.max(0, this.hitSquashTimer - dt);
      const sq = Math.sin((this.hitSquashTimer / 0.28) * Math.PI);
      this.bodyRoot.scale.set(1 + sq * 0.16, 1 - sq * 0.14, 1 + sq * 0.16);
    } else {
      if (!this._unitScale) this._unitScale = new THREE.Vector3(1, 1, 1);
      this.bodyRoot.scale.lerp(this._unitScale, blend);
    }

    // Dynamic Rival Aura & Telegraph Fist Glow
    if (this.rivalAura) {
      const wantAura = (state === 'WINDUP' || state === 'STRIKE' || (state === 'ESCAPE' && this.stolenBallId) || this.level >= 3) ? (this.level >= 3 && state === 'CHASE' ? 0.14 : 0.26) : 0.0;
      this.rivalAura.material.opacity += (wantAura - this.rivalAura.material.opacity) * Math.min(1, dt * 10);
      const auraCol = state === 'ESCAPE' ? 0xffc300 : (this.level >= 5 ? 0xff9f1c : (this.level >= 3 ? 0xc77dff : 0xff3b30));
      this.rivalAura.material.color.setHex(auraCol);
      this.rivalAura.scale.set(
        0.85 + Math.sin(animTime * 24) * 0.07,
        1.45 + Math.cos(animTime * 20) * 0.09,
        0.85 + Math.sin(animTime * 24) * 0.07
      );
    }
    if (this.fistChargeOrb) {
      const wantOrb = (state === 'WINDUP') ? 0.88 : (state === 'STRIKE' ? 0.55 : 0.0);
      this.fistChargeOrb.material.opacity += (wantOrb - this.fistChargeOrb.material.opacity) * Math.min(1, dt * 18);
      const orbS = state === 'WINDUP' ? (1.1 + Math.sin(animTime * 35) * 0.25) : 0.85;
      this.fistChargeOrb.scale.setScalar(orbS);
    }

    // Legs walk/run stride (smooth damped)
    const legSwing = moveBlend * (isRunning ? 0.78 : 0.44);
    lerpR(this.rHip, w * legSwing, 0, 0);
    lerpR(this.lHip, -w * legSwing, 0, 0);
    lerpR(this.rKnee, moveBlend * Math.max(0.08, -c * (isRunning ? 1.0 : 0.48) + 0.25), 0, 0);
    lerpR(this.lKnee, moveBlend * Math.max(0.08, c * (isRunning ? 1.0 : 0.48) + 0.25), 0, 0);

    const targetHipY = 1.95 + moveBlend * Math.abs(c) * 0.12;
    this.bodyRoot.position.y += (targetHipY - this.bodyRoot.position.y) * blend;

    let tx = 0, ty = 0, tz = 0;
    let hx = 0, hy = 0, hz = 0;
    let rsx = 0, rsy = 0, rsz = -0.18, rex = -0.42;
    let lsx = 0, lsy = 0, lsz = 0.18, lex = -0.42;

    if (state === 'WINDUP') {
      tx = 0.18; ty = -0.62;
      hy = 0.45;
      rsx = 0.52; rsz = -0.42; rex = -1.45;
      lsx = -0.82; lsz = 0.28; lex = -1.15;
    } else if (state === 'STRIKE') {
      tx = 0.30; ty = 0.68;
      hy = -0.38;
      rsx = -1.62; rsz = -0.08; rex = -0.10;
      lsx = 0.42; lsz = 0.28; lex = -1.05;
    } else if (state === 'GUARD') {
      tx = 0.12;
      rsx = -1.18; rsy = 0.45; rsz = 0.38; rex = -1.50;
      lsx = -1.18; lsy = -0.45; lsz = -0.38; lex = -1.50;
    } else if (state === 'ESCAPE' && this.stolenBallId) {
      tx = 0.26; ty = w * 0.14;
      rsx = -1.08; rsy = 0.34; rsz = 0.12; rex = -0.95;
      lsx = -1.08; lsy = -0.34; lsz = -0.12; lex = -0.95;
    } else if (state === 'STUN' || state === 'KO_RETREAT') {
      tx = -0.18 + Math.sin(animTime * 15) * 0.14;
      hz = Math.sin(animTime * 13) * 0.26;
      rsx = -0.42; rsz = -0.82; rex = -0.4;
      lsx = -0.42; lsz = 0.82; lex = -0.4;
    } else if (moveBlend > 0.1) {
      tx = isRunning ? 0.24 : 0.08;
      ty = w * 0.16;
      tz = -w * 0.04;
      rsx = -w * legSwing * 1.18; rsz = -0.14; rex = isRunning ? -1.05 : -0.55;
      lsx = w * legSwing * 1.18; lsz = 0.14; lex = isRunning ? -1.05 : -0.55;
    } else {
      const breath = Math.sin(animTime * 2.6);
      tx = 0.02 + breath * 0.02;
      hy = Math.sin(animTime * 0.9) * 0.14;
      rsx = -0.12 + breath * 0.04; rsz = -0.18; rex = -0.42;
      lsx = -0.12 + breath * 0.04; lsz = 0.18; lex = -0.42;
    }

    lerpR(this.torso, tx, ty, tz);
    lerpR(this.headGroup, hx, hy, hz);
    lerpR(this.rShoulder, rsx, rsy, rsz);
    lerpR(this.rElbow, rex, 0, 0);
    lerpR(this.lShoulder, lsx, lsy, lsz);
    lerpR(this.lElbow, lex, 0, 0);
  },

  getHudState(playerPos) {
    if (!this.group || !this.group.visible) return { visible: false };
    const dist = Math.round(Math.hypot(this.pos.x - playerPos.x, this.pos.z - playerPos.z));
    const showBar = this.state !== 'COOLDOWN' && (dist < 110 || this.state !== 'PATROL' || this.stolenBallId !== null);
    return {
      visible: showBar,
      hp: this.hp,
      maxHp: this.maxHp,
      level: this.level,
      state: this.state,
      stolenBallId: this.stolenBallId,
      dist
    };
  }
};

  if (global.Game && global.Game.Controllers) {
    global.Game.Controllers.EnemyController = EnemyController;
  }
})(window);
