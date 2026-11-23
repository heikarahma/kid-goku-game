/* =====================================================================
   MATH & INTERPOLATION UTILITIES (src/utils/MathUtils.js)
   - Frame-rate-independent damping, shortest-arc angle lerp, and
     periodic Catmull-Rom spline sampling for biomechanics cycles
   ===================================================================== */
(function (global) {
  'use strict';

  const MathUtils = {
    lerpAngle(a, b, t) {
      let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      return a + diff * t;
    },

    dampFactor(sharpness, dt) {
      return 1 - Math.exp(-sharpness * dt);
    },

    damp(current, target, sharpness, dt) {
      return THREE.MathUtils.lerp(current, target, this.dampFactor(sharpness, dt));
    },

    shortestAngleDelta(from, to) {
      return Math.atan2(Math.sin(to - from), Math.cos(to - from));
    },

    sampleCycle(arr, u) {
      const n = arr.length;
      const f = (((u % 1) + 1) % 1) * n;
      const i1 = Math.floor(f) % n;
      const t = f - Math.floor(f);
      const i0 = (i1 - 1 + n) % n;
      const i2 = (i1 + 1) % n;
      const i3 = (i1 + 2) % n;
      const t2 = t * t;
      const t3 = t2 * t;
      const p0 = arr[i0], p1 = arr[i1], p2 = arr[i2], p3 = arr[i3];
      return 0.5 * (
        (2 * p1) +
        (-p0 + p2) * t +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
        (-p0 + 3 * p1 - 3 * p2 + p3) * t3
      );
    }
  };

  global.Game.Utils.Math = MathUtils;
})(window);
