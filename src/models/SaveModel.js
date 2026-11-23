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
      bestRingChain: 0
    },

    load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          this.data = Object.assign({}, this.data, parsed);
          if (!Array.isArray(this.data.unlockedStories)) this.data.unlockedStories = [];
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
    }
  };

  SaveModel.load();
  global.Game.Models.SaveModel = SaveModel;
  global.SaveSystem = SaveModel;
})(window);
