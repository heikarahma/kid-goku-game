/* =====================================================================
   PERSISTENT SAVE & RECORDS MODEL (src/models/SaveModel.js)
   - Persists unlocked Dragon Ball Side Stories, Best Combo, Enemies
     Defeated, Wishes Granted, and Sky Ring Chain Record in localStorage
   ===================================================================== */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'kid_goku_open_world_save_v1';

  const SaveModel = {
    data: {
      unlockedStories: [],
      bestCombo: 0,
      enemiesDefeated: 0,
      wishesGranted: 0,
      bestRingChain: 0,
      bp: 10,
      discoveredLandmarks: [],
      storyChoices: {},
      completedQuests: [],
      senzuCount: 1,
      fishCount: 0,
      trialMedals: {},
      praroroLevel: 1,
      dinoBefriended: false,
      metNpcs: []
    },

    load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          this.data = Object.assign({}, this.data, parsed);
          if (!Array.isArray(this.data.unlockedStories)) this.data.unlockedStories = [];
          if (!Array.isArray(this.data.discoveredLandmarks)) this.data.discoveredLandmarks = [];
          if (!Array.isArray(this.data.completedQuests)) this.data.completedQuests = [];
          if (!Array.isArray(this.data.metNpcs)) this.data.metNpcs = [];
          if (!this.data.storyChoices || typeof this.data.storyChoices !== 'object') this.data.storyChoices = {};
          if (!this.data.trialMedals || typeof this.data.trialMedals !== 'object') this.data.trialMedals = {};
          this.data.bp = Math.max(10, Number(this.data.bp) || 10);
          this.data.senzuCount = Math.max(0, Number(this.data.senzuCount) || 0);
          this.data.fishCount = Math.max(0, Number(this.data.fishCount) || 0);
          this.data.praroroLevel = Math.max(1, Math.min(5, Number(this.data.praroroLevel) || 1));
        }
      } catch (e) {}
      return this.data;
    },

    save() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      } catch (e) {}
    },

    unlockStory(ballId) {
      if (!this.data.unlockedStories.includes(ballId)) {
        this.data.unlockedStories.push(ballId);
        this.save();
      }
    },

    recordCombo(count) {
      if (count > this.data.bestCombo) {
        this.data.bestCombo = count;
        this.save();
      }
    },

    recordEnemyDefeat() {
      this.data.enemiesDefeated++;
      this.save();
    },

    recordWish() {
      this.data.wishesGranted++;
      this.save();
    },

    recordRingChain(chain) {
      if (chain > this.data.bestRingChain) {
        this.data.bestRingChain = chain;
        this.save();
      }
    },

    addBp(amount) {
      if (!amount || amount <= 0) return this.data.bp;
      this.data.bp = Math.min(9999, (this.data.bp || 10) + Math.round(amount));
      this.save();
      return this.data.bp;
    },

    discoverLandmark(name) {
      if (!name || this.data.discoveredLandmarks.includes(name)) return false;
      this.data.discoveredLandmarks.push(name);
      this.save();
      return true;
    },

    recordStoryChoice(ballId, choiceKey) {
      if (this.data.storyChoices[ballId]) return false;
      this.data.storyChoices[ballId] = choiceKey;
      this.save();
      return true;
    },

    completeQuest(questId) {
      if (!questId || this.data.completedQuests.includes(questId)) return false;
      this.data.completedQuests.push(questId);
      this.save();
      return true;
    },

    addSenzu(delta) {
      this.data.senzuCount = Math.max(0, Math.min(9, (this.data.senzuCount || 0) + delta));
      this.save();
      return this.data.senzuCount;
    },

    addFish(delta) {
      this.data.fishCount = Math.max(0, Math.min(9, (this.data.fishCount || 0) + delta));
      this.save();
      return this.data.fishCount;
    },

    recordTrialMedal(routeId, medal, sec) {
      const rank = { bronze: 1, silver: 2, gold: 3 };
      const prev = this.data.trialMedals[routeId];
      const improvedMedal = !prev || (rank[medal] || 0) > (rank[prev.medal] || 0);
      const improvedTime = !prev || sec < prev.bestSec;
      if (improvedMedal || improvedTime) {
        this.data.trialMedals[routeId] = {
          medal: improvedMedal ? medal : prev.medal,
          bestSec: improvedTime ? Math.round(sec * 10) / 10 : prev.bestSec
        };
        this.save();
      }
      return improvedMedal;
    },

    levelUpPraroro() {
      const next = Math.min(5, (this.data.praroroLevel || 1) + 1);
      if (next !== this.data.praroroLevel) {
        this.data.praroroLevel = next;
        this.save();
        return true;
      }
      return false;
    },

    befriendDino() {
      if (this.data.dinoBefriended) return false;
      this.data.dinoBefriended = true;
      this.save();
      return true;
    },

    meetNpc(npcId) {
      if (!npcId || this.data.metNpcs.includes(npcId)) return false;
      this.data.metNpcs.push(npcId);
      this.save();
      return true;
    }
  };

  SaveModel.load();
  global.Game.Models.SaveModel = SaveModel;
})(window);
