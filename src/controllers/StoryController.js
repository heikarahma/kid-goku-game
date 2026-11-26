/* =====================================================================
   DRAGON BALL SIDE STORY CONTROLLER (src/controllers/StoryController.js)
   - Coordinates StoryModel data, StoryView animated cutscene rendering,
     PlayerModel unlock checks, and archive chapter navigation
   ===================================================================== */
(function (global) {
  'use strict';

  const StoryController = {
    _autoCloseTimer: null,

    show(ballId, isNewPickup = false) {
      const storyModel = global.Game.Models.StoryModel;
      const player = global.Game.Models.PlayerModel;
      const storyView = global.Game.Views.StoryView;

      const data = storyModel.getStory(ballId);
      if (!data) return;

      storyModel.activeBallId = ballId;
      if (global.Game.Models.GameStateModel) {
        global.Game.Models.GameStateModel.resetKeys();
      }
      const unlockedCount = Math.max(player.collectedCount || 0, this._getUnlockedIds().length) || 1;
      storyView.renderStory(ballId, data, unlockedCount, isNewPickup);

      if (isNewPickup) {
        player.celebrateTimer = 2.6;
      }

      clearTimeout(this._autoCloseTimer);
      this._autoCloseTimer = setTimeout(() => this.close(), 15000);
    },

    _getUnlockedIds() {
      const collected = global.Game.Models.PlayerModel.collectedBallIds || [];
      const saved = (global.Game.Models.SaveModel && global.Game.Models.SaveModel.data && global.Game.Models.SaveModel.data.unlockedStories) || [];
      return Array.from(new Set([...collected, ...saved])).sort((a, b) => a - b);
    },

    close() {
      const storyModel = global.Game.Models.StoryModel;
      const storyView = global.Game.Views.StoryView;
      clearTimeout(this._autoCloseTimer);
      this._autoCloseTimer = null;
      storyView.hide();
      storyModel.activeBallId = null;
    },

    skipTypewriter() {
      global.Game.Views.StoryView.skipTypewriter();
    },

    choose(choiceKey) {
      const storyModel = global.Game.Models.StoryModel;
      const ballId = storyModel.activeBallId;
      if (!ballId) return false;
      const advCtrl = global.Game.Controllers.AdventureController;
      const applied = advCtrl && advCtrl.applyStoryChoice ? advCtrl.applyStoryChoice(ballId, choiceKey) : false;
      const data = storyModel.getStory(ballId);
      if (global.Game.Views.StoryView.renderChoices) {
        global.Game.Views.StoryView.renderChoices(ballId, data);
      }
      this.skipTypewriter();
      clearTimeout(this._autoCloseTimer);
      this._autoCloseTimer = setTimeout(() => this.close(), 12000);
      return applied;
    },

    stepChapter(dir) {
      const storyModel = global.Game.Models.StoryModel;
      const sorted = this._getUnlockedIds();
      if (sorted.length <= 1) return;
      const curIdx = sorted.indexOf(storyModel.activeBallId);
      const nextIdx = curIdx === -1 ? 0 : (curIdx + dir + sorted.length) % sorted.length;
      this.show(sorted[nextIdx], false);
    },

    openCollected(ballId) {
      const ids = this._getUnlockedIds();
      if (ids.includes(ballId)) {
        this.show(ballId, false);
      } else {
        global.Game.Views.HudView.showToast(
          `🔒 Temukan Bola Naga Bintang ${ballId}★ terlebih dahulu untuk membuka Side Story-nya!`
        );
      }
    }
  };

  global.Game.Controllers.StoryController = StoryController;
})(window);
