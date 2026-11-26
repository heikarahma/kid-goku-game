/* =====================================================================
   ICONIC DRAGON BALL NPC SYSTEM (js/npc_system.js)
   - Master Roshi (Kame Sennin) at Kame House Island -> Kame Master Buff!
   - Master Karin (Korin) at Korin's Tower Summit -> Senzu Bean Full Heal!
   - Proximity interaction prompt ([T] Bicara) + animated wave/idle
   ===================================================================== */
(function (global) {
  'use strict';

  const NpcSystem = {
    npcs: [],
    nearestNpc: null,

    build(scene, worldBuilder) {
      this.npcs = [];

      // 1. MASTER ROSHI (KAME SENNIN) outside Kame House (434, -168)
      const roshiX = 434, roshiZ = -168;
      const roshiY = worldBuilder.getGroundHeight(roshiX, roshiZ);
      const roshi = new THREE.Group();
      roshi.position.set(roshiX, roshiY, roshiZ);
      roshi.rotation.y = 0.45;

      const skinMat = new THREE.MeshPhongMaterial({ color: 0xe6b590, shininess: 18 });
      const shirtMat = new THREE.MeshPhongMaterial({ color: 0xff6b35, shininess: 15 });
      const shortsMat = new THREE.MeshLambertMaterial({ color: 0x264653 });
      const shellMat = new THREE.MeshPhongMaterial({ color: 0x6b2d5c, shininess: 35 });
      const whiteMat = new THREE.MeshLambertMaterial({ color: 0xf8f9fa });
      const darkMat = new THREE.MeshBasicMaterial({ color: 0x11151c });

      const rLegs = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 1.35, 10), shortsMat);
      rLegs.position.y = 0.68;
      const rTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.50, 1.35, 12), shirtMat);
      rTorso.position.y = 1.95;
      rTorso.castShadow = true;
      const rShell = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 12), shellMat);
      rShell.scale.set(0.92, 1.05, 0.55);
      rShell.position.set(0, 2.0, -0.58);
      const rHead = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 14), skinMat);
      rHead.position.y = 3.05;
      const rBeard = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 8), whiteMat);
      rBeard.rotation.x = Math.PI;
      rBeard.position.set(0, 2.58, 0.34);
      const rGlasses = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 0.16), darkMat);
      rGlasses.position.set(0, 3.12, 0.44);
      const rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 1.0, 8), skinMat);
      rArm.position.set(0.68, 2.15, 0.15);
      const rStaff = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 3.2, 8), new THREE.MeshLambertMaterial({ color: 0x7c4f28 }));
      rStaff.position.set(-0.72, 1.6, 0.32);
      roshi.add(rLegs, rTorso, rShell, rHead, rBeard, rGlasses, rArm, rStaff);
      scene.add(roshi);

      this.npcs.push({
        id: 'roshi',
        name: 'Master Roshi (Kame Sennin)',
        group: roshi,
        arm: rArm,
        pos: new THREE.Vector3(roshiX, roshiY, roshiZ),
        rewardCooldown: 0,
        dialogue: '“Hohoho! Goku, latihanmu makin hebat! Ambil energi aliran Kura-Kura ini—Ki penuh dan kecepatan meningkat! Jangan lupa kumpulkan 7 Bola Naga!”'
      });

      // 2. MASTER KARIN (KORIN) at Summit of Korin's Tower (-354, 195, -254)
      const karinX = -354, karinZ = -254, karinY = 195;
      const karin = new THREE.Group();
      karin.position.set(karinX, karinY, karinZ);
      karin.rotation.y = -0.6;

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
      scene.add(karin);

      this.npcs.push({
        id: 'karin',
        name: 'Master Karin (Korin)',
        group: karin,
        arm: kArm,
        pos: new THREE.Vector3(karinX, karinY, karinZ),
        rewardCooldown: 0,
        dialogue: '“Meong~ Kerja bagus berhasil mencapai Puncak Menara Karin, Goku! Ini Kacang Senzu segar—HP dan Energi Ki-mu langsung pulih 100%!”'
      });
    },

    update(dt, animTime, playerPos) {
      let nearest = null;
      let bestDist = 11.5;

      for (let i = 0; i < this.npcs.length; i++) {
        const n = this.npcs[i];
        if (n.rewardCooldown > 0) n.rewardCooldown = Math.max(0, n.rewardCooldown - dt);
        const dist = playerPos.distanceTo(n.pos);
        if (dist < bestDist) {
          bestDist = dist;
          nearest = n;
        }
        // Friendly idle wave when Goku is close!
        if (n.arm) {
          n.arm.rotation.z = dist < 14 ? (2.2 + Math.sin(animTime * 8) * 0.35) : (0.15 + Math.sin(animTime * 2) * 0.05);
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
