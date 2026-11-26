/* =====================================================================
   GAME CONFIGURATION (src/config/GameConfig.js)
   - Central physics, movement, atmosphere, combat & radar constants
   - Bootstraps the shared MVC namespace: window.Game
   ===================================================================== */
(function (global) {
  'use strict';

  const Game = global.Game || {
    Config: {},
    Utils: {},
    Models: {},
    Views: {},
    Controllers: {}
  };

  Game.Config = Object.freeze({
    gravity: 42,
    walkSpeed: 9.5,
    runSpeed: 21,
    sprintSpeed: 38,
    swimSpeed: 15,
    groundAcceleration: 9.0,
    groundDeceleration: 14,
    airAcceleration: 4.5,
    flightAcceleration: 5.8,
    turnSharpness: 11,
    cameraSharpness: 8.5,
    jumpSpeed: 22.5,
    vaultSpeed: 40,
    nimbusFlySpeed: 54,
    nimbusBoostSpeed: 102,
    fogColorDay: 0xa6d8fa,
    fogColorStorm: 0x110c24,
    kameBeamLength: 135,
    radarRanges: [380, 950, 2100],
    defaultSpawn: { x: 0, z: 26 }
  });

  global.Game = Game;
})(window);
