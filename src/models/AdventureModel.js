/* =====================================================================
   ADVENTURE, QUEST, PROGRESSION & LIVING WORLD MODEL
   (src/models/AdventureModel.js)
   - Central runtime state & definitions for:
     Battle Power (BP) ranks, 3 Mentor Quests, 2 Sky Ring Time-Trials,
     Day-Night cycle, Food/Story buffs, Red Ribbon Supply Drop events,
     and contextual world interaction state
   ===================================================================== */
(function (global) {
  'use strict';

  const BP_RANKS = Object.freeze([
    { min: 700, title: 'Legenda Dewa Naga' },
    { min: 450, title: 'Jawara Tenkaichi' },
    { min: 250, title: 'Pendekar Awan Kinton' },
    { min: 100, title: 'Murid Aliran Kura-Kura' },
    { min: 0,   title: 'Anak Gunung Paozu' }
  ]);

  const QUESTS = Object.freeze({
    roshi_trial: {
      id: 'roshi_trial',
      giver: 'roshi',
      title: 'Ujian Aliran Kura-Kura',
      desc: 'Hancurkan 4 Batu/Peti atau kalahkan 2 Penjaga Red Ribbon dalam 60d',
      goal: 4,
      timeLimit: 60,
      rewardBp: 100,
      rewardLabel: 'Mastery Kura-Kura (Charge Kame -20%)'
    },
    karin_trial: {
      id: 'karin_trial',
      giver: 'karin',
      title: 'Uji Ketangkasan Awan',
      desc: 'Lewati 4 Cincin Langit atau lakukan 2x Perfect Parry',
      goal: 4,
      timeLimit: 0,
      rewardBp: 120,
      rewardLabel: '+2 Kacang Senzu & Isi Ulang Senzu'
    },
    bulma_signal: {
      id: 'bulma_signal',
      giver: 'hoverpod',
      title: 'Sinyal Radio Bulma',
      desc: 'Hancurkan 3 Peti Energi Red Ribbon di Lembah Paozu',
      goal: 3,
      timeLimit: 0,
      rewardBp: 100,
      rewardLabel: '+1 Senzu & Radar Event Jarak Jauh'
    }
  });

  const TRIAL_ROUTES = Object.freeze({
    kame_valley: {
      id: 'kame_valley',
      name: 'Lembah Kame House',
      rings: [0, 1, 2],
      gold: 14,
      silver: 20,
      bronze: 28,
      rewardBp: { gold: 110, silver: 70, bronze: 40 }
    },
    korin_spiral: {
      id: 'korin_spiral',
      name: 'Spiral Menara Karin',
      rings: [3, 4, 5, 6],
      gold: 20,
      silver: 28,
      bronze: 38,
      rewardBp: { gold: 130, silver: 85, bronze: 50 }
    }
  });

  const RR_DROP_SPOTS = Object.freeze([
    { region: 'Padang Timur Paozu', x: 96, z: -24 },
    { region: 'Tepi Sungai Utara', x: -64, z: -135 },
    { region: 'Lembah Reruntuhan', x: -115, z: 54 },
    { region: 'Bukit Selatan', x: 32, z: 128 },
    { region: 'Gurun Diablo', x: 760, z: 520 },
    { region: 'Lembah Salju Utara', x: 705, z: -720 }
  ]);

  const AdventureModel = {
    BP_RANKS,
    QUESTS,
    TRIAL_ROUTES,
    RR_DROP_SPOTS,
    LANDMARK_DISCOVERY_RADIUS: 78,
    CAMPFIRE_POS: { x: -15, z: 41 },
    HOVERPOD_POS: { x: 34, z: 34 },
    DINO_POS: { x: 72, z: 118 },

    // Day-Night Cycle (0..24 hours; 1 full day = 6 minutes = 360s)
    timeOfDay: 11.5,
    hoursPerSecond: 24 / 360,

    // Active temporary buffs
    foodBuffTimer: 0,
    storyBuffTimer: 0,
    storyBuffKind: null, // 'ki' | 'melee' | null

    // Active Quest, Time-Trial, Dynamic Red Ribbon Event & Modal flags
    activeQuest: null,
    activeTrial: null,
    rrEvent: {
      active: false,
      x: 0,
      y: 14,
      z: 0,
      region: '',
      timer: 0,
      cooldown: 42
    },
    nearestInteract: null,
    dialogueNpc: null,
    journalOpen: false,
    campfireOpen: false,

    _saveData() {
      const sm = global.Game && global.Game.Models && global.Game.Models.SaveModel;
      return (sm && sm.data) ? sm.data : {};
    },

    getBp() {
      return this._saveData().bp || 10;
    },

    getRank(bp) {
      const val = bp !== undefined ? bp : this.getBp();
      for (let i = 0; i < BP_RANKS.length; i++) {
        if (val >= BP_RANKS[i].min) return BP_RANKS[i].title;
      }
      return BP_RANKS[BP_RANKS.length - 1].title;
    },

    hasCompletedQuest(questId) {
      const list = this._saveData().completedQuests;
      return Array.isArray(list) && list.includes(questId);
    },

    getStoryChoice(ballId) {
      const map = this._saveData().storyChoices;
      return map ? (map[ballId] || null) : null;
    },

    getDamageMultiplier() {
      const bp = this.getBp();
      let mul = 1 + Math.min(0.45, Math.max(0, bp - 10) / 1400);
      if (this.foodBuffTimer > 0) mul *= 1.15;
      if (this.getStoryChoice(4) === 'A') mul *= 1.12;
      if (this.storyBuffKind === 'melee' && this.storyBuffTimer > 0) mul *= 1.2;
      return mul;
    },

    getSpeedMultiplier() {
      return this.foodBuffTimer > 0 ? 1.22 : 1.0;
    },

    getKiRegenMultiplier() {
      let mul = this.foodBuffTimer > 0 ? 1.35 : 1.0;
      if (this.storyBuffKind === 'ki' && this.storyBuffTimer > 0) mul *= 1.45;
      return mul;
    },

    getKameChargeMultiplier() {
      return this.hasCompletedQuest('roshi_trial') ? 0.80 : 1.0;
    },

    getKameKiCost(isUltra) {
      if (isUltra) return 0;
      return this.getStoryChoice(3) === 'B' ? 30 : 35;
    },

    getDashCooldownMultiplier() {
      return this.getStoryChoice(5) === 'A' ? 0.85 : 1.0;
    },

    getPraroroLevel() {
      return Math.max(1, Math.min(5, this._saveData().praroroLevel || 1));
    },

    getTimePhase() {
      const h = ((this.timeOfDay % 24) + 24) % 24;
      if (h >= 5.5 && h < 9.5) return 'Pagi';
      if (h >= 9.5 && h < 16.5) return 'Siang';
      if (h >= 16.5 && h < 19.8) return 'Senja';
      return 'Malam';
    },

    getNightFactor() {
      const h = ((this.timeOfDay % 24) + 24) % 24;
      if (h >= 20.0 || h <= 4.5) return 1.0;
      if (h > 17.5 && h < 20.0) return (h - 17.5) / 2.5;
      if (h > 4.5 && h < 6.5) return 1.0 - (h - 4.5) / 2.0;
      return 0.0;
    },

    getSunsetFactor() {
      const h = ((this.timeOfDay % 24) + 24) % 24;
      const dusk = Math.max(0, 1 - Math.abs(h - 17.8) / 2.0);
      const dawn = Math.max(0, 1 - Math.abs(h - 6.2) / 1.6);
      return Math.max(dusk, dawn * 0.72);
    }
  };

  if (global.Game && global.Game.Models) {
    global.Game.Models.AdventureModel = AdventureModel;
  }
})(window);
