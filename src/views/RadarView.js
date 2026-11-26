/* =====================================================================
   2D DRAGON RADAR VIEW (src/views/RadarView.js)
   - Renders the real-time Capsule Corp Dragon Radar canvas:
     rotating sweep wedge, Goku facing arrow, pulsing Dragon Ball blips,
     Praroro rival diamond marker, and live distance readout
   ===================================================================== */
(function (global) {
  'use strict';

  const RadarView = {
    canvas: null,
    ctx: null,
    readoutEl: null,
    sweepAngle: 0,
    pingTimer: 0,

    init() {
      this.canvas = document.getElementById('radar-canvas');
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.readoutEl = document.getElementById('radar-readout');
      return this;
    },

    draw(dt, ctxData) {
      if (!this.canvas || !this.ctx) return;

      const { player, gameState, worldView, enemyController, nearestBall, onPing } = ctxData;
      this.sweepAngle += dt * 3.4;

      if (nearestBall) {
        const pingInterval = nearestBall.dist < 55 ? 0.95 : (nearestBall.dist < 160 ? 1.5 : 2.3);
        this.pingTimer += dt;
        if (this.pingTimer >= pingInterval && gameState.started && !gameState.shenron.active) {
          this.pingTimer = 0;
          if (onPing) onPing(nearestBall.dist < 55);
        }
        if (this.readoutEl) {
          this.readoutEl.innerText = `🎯 ${nearestBall.ball.id}★ · ${Math.round(nearestBall.dist)} m`;
        }
      } else if (this.readoutEl) {
        this.readoutEl.innerText = (enemyController && enemyController.stolenBallId)
          ? `🔥 PRARORO ★${enemyController.stolenBallId}`
          : '🐉 7 / 7 LENGKAP!';
      }

      const rCtx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const r = w / 2 - 4;
      const camYaw = gameState.camera.yaw;

      rCtx.clearRect(0, 0, w, h);
      rCtx.save();
      rCtx.beginPath();
      rCtx.arc(cx, cy, r, 0, Math.PI * 2);
      rCtx.fillStyle = '#062615';
      rCtx.fill();
      rCtx.clip();

      // Grid Rings & Crosshairs
      rCtx.strokeStyle = 'rgba(50, 210, 100, 0.32)';
      rCtx.lineWidth = 1;
      [0.33, 0.66, 0.95].forEach(f => {
        rCtx.beginPath();
        rCtx.arc(cx, cy, r * f, 0, Math.PI * 2);
        rCtx.stroke();
      });
      rCtx.beginPath();
      rCtx.moveTo(cx, 0); rCtx.lineTo(cx, h);
      rCtx.moveTo(0, cy); rCtx.lineTo(w, cy);
      rCtx.stroke();

      // Rotating Sweep Wedge
      rCtx.beginPath();
      rCtx.moveTo(cx, cy);
      rCtx.arc(cx, cy, r, this.sweepAngle, this.sweepAngle + 0.55);
      rCtx.closePath();
      const sweepGrad = rCtx.createRadialGradient(cx, cy, 0, cx, cy, r);
      sweepGrad.addColorStop(0, 'rgba(110, 255, 160, 0.48)');
      sweepGrad.addColorStop(1, 'rgba(50, 220, 100, 0.0)');
      rCtx.fillStyle = sweepGrad;
      rCtx.fill();

      // Goku Facing Arrow at Center
      rCtx.save();
      rCtx.translate(cx, cy);
      rCtx.rotate(-player.rotY + camYaw + Math.PI);
      rCtx.fillStyle = '#ffe066';
      rCtx.beginPath();
      rCtx.moveTo(0, -6.5);
      rCtx.lineTo(4.5, 5.5);
      rCtx.lineTo(-4.5, 5.5);
      rCtx.closePath();
      rCtx.fill();
      rCtx.restore();

      // Plot Uncollected Dragon Balls
      const radarRange = gameState.getRadarRange();
      const cosA = Math.cos(camYaw);
      const sinA = Math.sin(camYaw);

      worldView.dragonBalls.forEach(ball => {
        if (ball.collected || ball.stolenByEnemy) return;
        const dx = ball.x - player.pos.x;
        const dz = ball.z - player.pos.z;

        const rx = dx * cosA - dz * sinA;
        const rz = dx * sinA + dz * cosA;
        const dist2D = Math.hypot(rx, rz);
        const clampedRatio = Math.min(1, dist2D / radarRange);
        const angle = Math.atan2(rz, rx);

        const px = cx + Math.cos(angle) * clampedRatio * (r * 0.88);
        const py = cy + Math.sin(angle) * clampedRatio * (r * 0.88);

        const blink = (Math.sin(performance.now() * 0.008 + ball.id) + 1) / 2;
        const ballSize = dist2D > radarRange ? (2.6 + blink * 1.4) : (3.4 + blink * 2.2);

        rCtx.beginPath();
        rCtx.arc(px, py, ballSize, 0, Math.PI * 2);
        rCtx.fillStyle = `rgba(255, 215, 0, ${0.68 + blink * 0.32})`;
        rCtx.fill();
        rCtx.strokeStyle = '#ffffff';
        rCtx.lineWidth = 1;
        rCtx.stroke();
      });

      // Plot Praroro Rival Marker on Dragon Radar (crimson diamond)
      if (enemyController.group && enemyController.group.visible && enemyController.state !== 'COOLDOWN') {
        const edx = enemyController.pos.x - player.pos.x;
        const edz = enemyController.pos.z - player.pos.z;
        const erx = edx * cosA - edz * sinA;
        const erz = edx * sinA + edz * cosA;
        const eDist = Math.hypot(erx, erz);
        const eRatio = Math.min(1, eDist / radarRange);
        const eAng = Math.atan2(erz, erx);
        const ex = cx + Math.cos(eAng) * eRatio * (r * 0.88);
        const ey = cy + Math.sin(eAng) * eRatio * (r * 0.88);
        const sz = enemyController.stolenBallId ? 6.5 : 5.0;
        rCtx.save();
        rCtx.translate(ex, ey);
        rCtx.rotate(Math.PI / 4);
        rCtx.fillStyle = enemyController.stolenBallId ? '#ffd166' : '#ff3355';
        rCtx.fillRect(-sz / 2, -sz / 2, sz, sz);
        rCtx.strokeStyle = '#ffffff';
        rCtx.lineWidth = 1.4;
        rCtx.strokeRect(-sz / 2, -sz / 2, sz, sz);
        rCtx.restore();
      }

      // Plot 7 Side Story Characters on Dragon Radar (cyan dots)
      const npcCtrl = global.Game && global.Game.Controllers && global.Game.Controllers.NpcController;
      if (npcCtrl && Array.isArray(npcCtrl.npcs)) {
        for (let i = 0; i < npcCtrl.npcs.length; i++) {
          const npc = npcCtrl.npcs[i];
          const ndx = npc.pos.x - player.pos.x;
          const ndz = npc.pos.z - player.pos.z;
          const nrx = ndx * cosA - ndz * sinA;
          const nrz = ndx * sinA + ndz * cosA;
          const nDist = Math.hypot(nrx, nrz);
          if (nDist > radarRange) continue;
          const nRatio = nDist / radarRange;
          const nAng = Math.atan2(nrz, nrx);
          const nx = cx + Math.cos(nAng) * nRatio * (r * 0.88);
          const ny = cy + Math.sin(nAng) * nRatio * (r * 0.88);
          rCtx.beginPath();
          rCtx.arc(nx, ny, 2.8, 0, Math.PI * 2);
          rCtx.fillStyle = '#38bdf8';
          rCtx.fill();
          rCtx.strokeStyle = '#ffffff';
          rCtx.lineWidth = 0.9;
          rCtx.stroke();
        }
      }

      // Plot Active Red Ribbon Supply Drop Event Marker (pulsing crimson-gold crate icon)
      const adv = global.Game && global.Game.Models && global.Game.Models.AdventureModel;
      if (adv && adv.rrEvent && adv.rrEvent.active) {
        const rdx = adv.rrEvent.x - player.pos.x;
        const rdz = adv.rrEvent.z - player.pos.z;
        const rrx = rdx * cosA - rdz * sinA;
        const rrz = rdx * sinA + rdz * cosA;
        const rDist = Math.hypot(rrx, rrz);
        const rRatio = Math.min(1, rDist / radarRange);
        const rAng = Math.atan2(rrz, rrx);
        const bx = cx + Math.cos(rAng) * rRatio * (r * 0.86);
        const by = cy + Math.sin(rAng) * rRatio * (r * 0.86);
        const pulse = 4.6 + Math.sin(performance.now() * 0.012) * 1.4;
        rCtx.fillStyle = '#ff2a55';
        rCtx.fillRect(bx - pulse / 2, by - pulse / 2, pulse, pulse);
        rCtx.strokeStyle = '#ffd166';
        rCtx.lineWidth = 1.4;
        rCtx.strokeRect(bx - pulse / 2, by - pulse / 2, pulse, pulse);
      }

      rCtx.restore();
    }
  };

  global.Game.Views.RadarView = RadarView;
})(window);
