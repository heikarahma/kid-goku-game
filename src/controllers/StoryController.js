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
      storyView.renderStory(ballId, data, player.collectedCount || 1, isNewPickup);

      if (isNewPickup) {
        player.celebrateTimer = 2.6;
      }

      clearTimeout(this._autoCloseTimer);
      this._autoCloseTimer = setTimeout(() => this.close(), 15000);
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

    stepChapter(dir) {
      const storyModel = global.Game.Models.StoryModel;
      const ids = global.Game.Models.PlayerModel.collectedBallIds || [];
      if (ids.length <= 1) return;
      const sorted = [...ids].sort((a, b) => a - b);
      const curIdx = sorted.indexOf(storyModel.activeBallId);
      const nextIdx = curIdx === -1 ? 0 : (curIdx + dir + sorted.length) % sorted.length;
      this.show(sorted[nextIdx], false);
    },

    openCollected(ballId) {
      const ids = global.Game.Models.PlayerModel.collectedBallIds || [];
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
  global.StorySystem = StoryController;
})(window);
