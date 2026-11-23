/* =====================================================================
   PLAYER ENTITY MODEL (src/models/PlayerModel.js)
   - Holds Kid Goku's physical, combat, movement, and collection state
   ===================================================================== */
(function (global) {
  'use strict';

  const PlayerModel = {
    pos: null,
    vel: null,
    rotY: 0.25,
    turnDelta: 0,
    horizontalSpeed: 0,
    prevSpeed: 0,
    altitude: 0,

    // Locomotion & stance flags
    isGrounded: true,
    wasGrounded: true,
    isNimbus: false,
    isVaulting: false,
    isWading: false,
    isSwimming: false,
    walkToggle: false,
    waterDepth: 0,
    terrainSlope: 0,
    smoothSlope: 0,

    // Jump, Vault, Dismount & Dash state
    coyoteTimer: 0,
    jumpBuffer: 0,
    airJumpsLeft: 1,
    doubleJumpSpin: 0,
    airTime: 0,
    heightAboveGround: 0,
    landSquash: 0,
    hardLandTimer: 0,
    vaultTimer: 0,
    vaultSpin: 0,
    vaultRetractLen: 0,
    vaultPoleActive: false,
    vaultAnchor: null,
    dismountFlipTimer: 0,
    dismountFlipTotal: 0.56,
    dashTimer: 0,
    dashCooldown: 0,
    dashDir: null,
    nimbusBoostTimer: 0,
    waterRippleTimer: 0,

    // Combat & Vitals
    hp: 100,
    maxHp: 100,
    invulnTimer: 0,
    perfectParryTimer: 0,
    meleeTimer: 0,
    meleeDuration: 0.28,
    meleeStep: 0,
    meleeHitDone: false,
    comboResetTimer: 0,
    isBlocking: false,
    hitstopTimer: 0,
    comboCount: 0,
    comboDisplayTimer: 0,

    // Progression & Pickups
    collectedCount: 0,
    collectedBallIds: [],
    celebrateTimer: 0,
    ringChainTimer: 0,
    ringChainCount: 0,

    init(startX, startY, startZ) {
      this.pos = new THREE.Vector3(startX, startY, startZ);
      this.vel = new THREE.Vector3();
      this.dashDir = new THREE.Vector3(0, 0, 1);
      this.vaultAnchor = new THREE.Vector3();
      this.rotY = 0.25;
      this.altitude = Math.round(startY);
      this.collectedBallIds = [];
      this.collectedCount = 0;
      return this;
    }
  };

  global.Game.Models.PlayerModel = PlayerModel;
})(window);
