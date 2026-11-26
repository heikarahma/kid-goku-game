/* =====================================================================
   GAME STATE MODEL (src/models/GameStateModel.js)
   - Central runtime state shared across Controllers and Views:
     session flags, Ki, Shenron wishes, radar zoom, camera state,
     input key map, Kamehameha phase, Lock-On target, and greeting state
   ===================================================================== */
(function (global) {
  'use strict';

  const cfg = global.Game.Config;

  const GameStateModel = {
    started: false,
    ki: 100,
    wishSuperAura: false,
    wishUltraKame: false,
    wishInfiniteNimbus: false,
    radarRanges: cfg.radarRanges.slice(),
    radarZoomIdx: 1,
    cameraShake: 0,
    isLiteGraphics: typeof window !== 'undefined' ? window.innerWidth < 768 : false,

    shenron: {
      active: false,
      modalShown: false,
      timer: 0,
      wishesLeft: 3,
      grantedWishes: [],
      scatterOnExit: false,
      roarTimer: 0,
      roarPlayed: false,
      departing: false,
      departTimer: 0
    },

    camera: {
      yaw: 0.0,
      pitch: 0.24,
      dist: 14.5,
      targetDist: 14.5
    },

    keys: {
      w: false,
      a: false,
      s: false,
      d: false,
      space: false,
      shift: false,
      c: false,
      alt: false,
      b: false,
      mouseDragging: false
    },

    // Virtual 360° mobile thumbstick (x: -1..1 right, y: -1..1 forward)
    joy: {
      x: 0,
      y: 0,
      active: false,
      sprint: false
    },

    // Mobile hand layout: 'one-right' | 'one-left' | 'two-hand'
    mobileLayout: 'one-right',

    // Combat & action runtime state
    kamePhase: 'NONE', // 'NONE' | 'CHARGE' | 'BLAST'
    kameState: null,
    lockedTarget: null,
    isGreetingPlaying: false,
    greetingStartTime: 0,
    animTime: 0,

    isSprintHeld() {
      return this.keys.shift || this.joy.sprint;
    },

    isCutsceneActive() {
      const story = global.Game && global.Game.Models && global.Game.Models.StoryModel;
      const adv = global.Game && global.Game.Models && global.Game.Models.AdventureModel;
      return !!(this.shenron.active || (story && story.activeBallId) || (adv && (adv.journalOpen || adv.campfireOpen || adv.dialogueNpc)));
    },

    getRadarRange() {
      return this.radarRanges[this.radarZoomIdx];
    },

    cycleRadarZoom() {
      this.radarZoomIdx = (this.radarZoomIdx + 1) % this.radarRanges.length;
      return this.getRadarRange();
    },

    resetKeys() {
      const k = this.keys;
      k.w = k.a = k.s = k.d = k.c = k.space = k.shift = k.alt = k.b = k.mouseDragging = false;
      this.joy.x = 0;
      this.joy.y = 0;
      this.joy.active = false;
      this.joy.sprint = false;
    }
  };

  global.Game.Models.GameStateModel = GameStateModel;
})(window);
