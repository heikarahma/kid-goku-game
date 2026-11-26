/* =====================================================================
   INPUT & UI EVENT CONTROLLER (src/controllers/InputController.js)
   - Binds keyboard, mouse orbit/zoom/attack, mobile touch D-pad & camera,
     viewport resize, and all declarative HUD / Modal button actions
   ===================================================================== */
(function (global) {
  'use strict';

  const InputController = {
    _prevMouseX: 0,
    _prevMouseY: 0,
    _mouseMovedDist: 0,
    _touchCamId: null,
    _lastTouchX: 0,
    _lastTouchY: 0,
    _joyPointerId: null,
    _joyOriginX: 0,
    _joyOriginY: 0,
    _joyMaxRadius: 38,

    init() {
      this._bindKeyboard();
      this._bindMouse();
      this._bindTouchControls();
      this._bindTouchCamera();
      this._bindUiButtons();
      window.addEventListener('resize', () => {
        global.Game.Views.SceneView.handleResize();
        global.Game.Controllers.GameController.syncAutoMobileLayout();
      });
    },

    computeJoystickState(dx, dy, maxRadius = 38) {
      const dist = Math.hypot(dx, dy);
      const clampedDist = Math.min(dist, maxRadius);
      const ratio = maxRadius > 0 ? clampedDist / maxRadius : 0;
      const knobX = dist > 0 ? (dx / dist) * clampedDist : 0;
      const knobY = dist > 0 ? (dy / dist) * clampedDist : 0;
      if (ratio < 0.12) {
        return { x: 0, y: 0, active: false, sprint: false, knobX, knobY };
      }
      const normX = knobX / maxRadius;
      const normY = -knobY / maxRadius; // screen-up (-dy) maps to forward (+y)
      return {
        x: normX,
        y: normY,
        active: true,
        sprint: ratio >= 0.82,
        knobX,
        knobY
      };
    },

    _bindKeyboard() {
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const keys = state.keys;

      window.addEventListener('keydown', e => {
        const gameCtrl = global.Game.Controllers.GameController;
        const playerCtrl = global.Game.Controllers.PlayerController;
        const combatCtrl = global.Game.Controllers.CombatController;
        const worldCtrl = global.Game.Controllers.WorldController;
        const storyCtrl = global.Game.Controllers.StoryController;
        const hud = global.Game.Views.HudView;

        if (!state.started) {
          if (e.key === 'Enter' || e.key === ' ') gameCtrl.startAdventure();
          return;
        }
        global.Game.Views.AudioView.init();

        const k = e.key.toLowerCase();
        if (k === 'w' || k === 'arrowup') keys.w = true;
        if (k === 's' || k === 'arrowdown') keys.s = true;
        if (k === 'a' || k === 'arrowleft') keys.a = true;
        if (k === 'd' || k === 'arrowright') keys.d = true;
        if (k === 'c' || k === 'control') keys.c = true;
        if (k === ' ') {
          keys.space = true;
          player.jumpBuffer = 0.16;
          e.preventDefault();
        }
        if (k === 'shift') keys.shift = true;
        if (k === 'alt') { keys.alt = true; e.preventDefault(); }
        if (k === 'b') {
          if (!e.repeat && !keys.b) player.perfectParryTimer = 0.28;
          keys.b = true;
        }
        if (!e.repeat && k === 'tab') {
          e.preventDefault();
          combatCtrl.toggleLockOn();
        }
        const advCtrl = global.Game.Controllers.AdventureController;
        if (!e.repeat && k === 't') {
          if (advCtrl && advCtrl.triggerInteract) advCtrl.triggerInteract();
          else worldCtrl.triggerNpcTalk();
        }
        if (!e.repeat && k === 'u' && advCtrl && advCtrl.useSenzu) advCtrl.useSenzu();
        if (!e.repeat && k === 'l' && advCtrl && advCtrl.toggleJournal) advCtrl.toggleJournal();
        if (!e.repeat && k === 'v') {
          player.walkToggle = !player.walkToggle;
          hud.showToast(player.walkToggle ? '🚶 Mode Jalan Santai Aktif' : '🏃 Mode Lari Normal Aktif');
        }
        if (!e.repeat && (k === 'f' || k === 'q')) playerCtrl.toggleNimbus();
        if (!e.repeat && k === 'e') playerCtrl.triggerVault();
        if (!e.repeat && k === 'x') playerCtrl.triggerKiDash();
        if (!e.repeat && k === 'j') combatCtrl.triggerMeleeAttack();
        if (!e.repeat && k === 'k') combatCtrl.fireKamehameha();
        if (!e.repeat && k === 'g') playerCtrl.playGreeting();
        if (!e.repeat && k === 'r') worldCtrl.triggerRadarPulse();
        if (!e.repeat && k === 'm') gameCtrl.toggleMute();
        if (!e.repeat && k === 'h') gameCtrl.toggleControlsLegend();
        if (!e.repeat && e.key === 'F3') {
          e.preventDefault();
          hud.togglePerfOverlay();
        }
        if (!e.repeat && (k === 'escape' || k === 'enter')) {
          storyCtrl.close();
          if (advCtrl) {
            if (advCtrl.closeJournal) advCtrl.closeJournal();
            if (advCtrl.closeCampfireMenu) advCtrl.closeCampfireMenu();
            if (advCtrl.closeNpcDialogue) advCtrl.closeNpcDialogue();
          }
        }
      });

      window.addEventListener('keyup', e => {
        const k = e.key.toLowerCase();
        if (k === 'w' || k === 'arrowup') keys.w = false;
        if (k === 's' || k === 'arrowdown') keys.s = false;
        if (k === 'a' || k === 'arrowleft') keys.a = false;
        if (k === 'd' || k === 'arrowright') keys.d = false;
        if (k === 'c' || k === 'control') keys.c = false;
        if (k === ' ') {
          keys.space = false;
          if (!player.isNimbus && !player.isVaulting && player.vel.y > 0) {
            player.vel.y *= 0.62;
          }
        }
        if (k === 'shift') keys.shift = false;
        if (k === 'alt') keys.alt = false;
        if (k === 'b') keys.b = false;
      });

      window.addEventListener('blur', () => {
        state.resetKeys();
      });
    },

    _bindMouse() {
      const state = global.Game.Models.GameStateModel;
      const keys = state.keys;
      const canvas = global.Game.Views.SceneView.canvas;
      if (!canvas) return;

      canvas.addEventListener('mousedown', e => {
        keys.mouseDragging = true;
        this._prevMouseX = e.clientX;
        this._prevMouseY = e.clientY;
        this._mouseMovedDist = 0;
      });

      window.addEventListener('mousemove', e => {
        if (!keys.mouseDragging) return;
        const dx = e.clientX - this._prevMouseX;
        const dy = e.clientY - this._prevMouseY;
        this._mouseMovedDist += Math.hypot(dx, dy);
        state.camera.yaw -= dx * 0.0055;
        state.camera.pitch = THREE.MathUtils.clamp(state.camera.pitch + dy * 0.0048, -0.15, Math.PI / 2.25);

        if (state.kamePhase !== 'NONE' && state.kameState) {
          state.kameState.aimYaw -= dx * 0.0062;
          state.kameState.aimPitch = THREE.MathUtils.clamp(state.kameState.aimPitch - dy * 0.0052, -0.68, 0.88);
        }
        this._prevMouseX = e.clientX;
        this._prevMouseY = e.clientY;
      });

      window.addEventListener('mouseup', e => {
        const wasClick = keys.mouseDragging && this._mouseMovedDist < 6 && e.target === canvas;
        keys.mouseDragging = false;
        if (wasClick && state.started) {
          global.Game.Controllers.CombatController.triggerMeleeAttack();
        }
      });

      window.addEventListener('wheel', e => {
        state.camera.targetDist = THREE.MathUtils.clamp(state.camera.targetDist + e.deltaY * 0.02, 7, 46);
      }, { passive: true });
    },

    _bindTouchControls() {
      const state = global.Game.Models.GameStateModel;
      const player = global.Game.Models.PlayerModel;
      const keys = state.keys;

      // 360° Virtual Analog Thumbstick (push to outer ring >= 82% for auto Sprint/Turbo)
      const joyEl = document.getElementById('touch-joystick');
      const knobEl = document.getElementById('touch-stick-knob');
      if (joyEl && knobEl) {
        const updateStick = (clientX, clientY) => {
          const out = this.computeJoystickState(
            clientX - this._joyOriginX,
            clientY - this._joyOriginY,
            this._joyMaxRadius
          );
          state.joy.x = out.x;
          state.joy.y = out.y;
          state.joy.active = out.active;
          state.joy.sprint = out.sprint;
          knobEl.style.transform = `translate(${out.knobX}px, ${out.knobY}px)`;
          joyEl.classList.toggle('sprinting', out.sprint);
        };

        const resetStick = () => {
          this._joyPointerId = null;
          state.joy.x = 0;
          state.joy.y = 0;
          state.joy.active = false;
          state.joy.sprint = false;
          knobEl.style.transform = 'translate(0px, 0px)';
          joyEl.classList.remove('active', 'sprinting');
        };

        joyEl.addEventListener('pointerdown', e => {
          e.preventDefault();
          global.Game.Views.AudioView.init();
          if (this._joyPointerId !== null) return;
          this._joyPointerId = e.pointerId;
          const rect = joyEl.getBoundingClientRect ? joyEl.getBoundingClientRect() : { left: 0, top: 0, width: 112, height: 112 };
          this._joyOriginX = rect.left + rect.width / 2;
          this._joyOriginY = rect.top + rect.height / 2;
          this._joyMaxRadius = Math.max(28, rect.width * 0.34);
          joyEl.classList.add('active');
          if (joyEl.setPointerCapture) {
            try { joyEl.setPointerCapture(e.pointerId); } catch (_) {}
          }
          updateStick(e.clientX, e.clientY);
        });

        joyEl.addEventListener('pointermove', e => {
          if (e.pointerId !== this._joyPointerId) return;
          e.preventDefault();
          updateStick(e.clientX, e.clientY);
        });

        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => {
          joyEl.addEventListener(type, e => {
            if (e.pointerId !== this._joyPointerId) return;
            e.preventDefault();
            resetStick();
          });
        });
      }

      const bindHoldButton = (el, onDown, onUp) => {
        if (!el) return;
        el.addEventListener('pointerdown', e => {
          e.preventDefault();
          global.Game.Views.AudioView.init();
          el.classList.add('pressed');
          onDown();
        });
        const release = e => {
          e.preventDefault();
          el.classList.remove('pressed');
          onUp();
        };
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(type => el.addEventListener(type, release));
      };

      // Jump / Fly Up button
      bindHoldButton(
        document.getElementById('touch-jump'),
        () => {
          keys.space = true;
          player.jumpBuffer = 0.16;
        },
        () => { keys.space = false; }
      );

      // Guard / Perfect Parry button (ground-only)
      bindHoldButton(
        document.getElementById('touch-guard-btn'),
        () => {
          if (!keys.b) player.perfectParryTimer = 0.28;
          keys.b = true;
        },
        () => { keys.b = false; }
      );

      // Descend button (flight-only, sits directly beneath Fly Up)
      bindHoldButton(
        document.getElementById('touch-descend-btn'),
        () => { keys.c = true; },
        () => { keys.c = false; }
      );
    },

    _bindTouchCamera() {
      const state = global.Game.Models.GameStateModel;
      const canvas = global.Game.Views.SceneView.canvas;
      if (!canvas) return;

      canvas.addEventListener('touchstart', e => {
        if (this._touchCamId === null && e.changedTouches.length > 0) {
          const t = e.changedTouches[0];
          this._touchCamId = t.identifier;
          this._lastTouchX = t.clientX;
          this._lastTouchY = t.clientY;
          state.keys.mouseDragging = true;
        }
      }, { passive: true });

      canvas.addEventListener('touchmove', e => {
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === this._touchCamId) {
            const dx = t.clientX - this._lastTouchX;
            const dy = t.clientY - this._lastTouchY;
            state.camera.yaw -= dx * 0.0065;
            state.camera.pitch = THREE.MathUtils.clamp(state.camera.pitch + dy * 0.0052, -0.15, Math.PI / 2.25);
            if (state.kamePhase !== 'NONE' && state.kameState) {
              state.kameState.aimYaw -= dx * 0.007;
              state.kameState.aimPitch = THREE.MathUtils.clamp(state.kameState.aimPitch - dy * 0.0058, -0.68, 0.88);
            }
            this._lastTouchX = t.clientX;
            this._lastTouchY = t.clientY;
            break;
          }
        }
      }, { passive: true });

      const endTouchCam = e => {
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === this._touchCamId) {
            this._touchCamId = null;
            state.keys.mouseDragging = false;
            break;
          }
        }
      };
      canvas.addEventListener('touchend', endTouchCam, { passive: true });
      canvas.addEventListener('touchcancel', endTouchCam, { passive: true });
    },

    _bindUiButtons() {
      const onClick = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('click', fn);
      };

      const gameCtrl = () => global.Game.Controllers.GameController;
      const playerCtrl = () => global.Game.Controllers.PlayerController;
      const combatCtrl = () => global.Game.Controllers.CombatController;
      const worldCtrl = () => global.Game.Controllers.WorldController;
      const storyCtrl = () => global.Game.Controllers.StoryController;
      const advCtrl = () => global.Game.Controllers.AdventureController;

      onClick('start-btn', () => gameCtrl().startAdventure());
      onClick('scatter-btn', () => worldCtrl().scatterBallsAgain(false));
      onClick('hand-mode-btn', () => gameCtrl().cycleMobileLayout());
      onClick('gfx-btn', () => gameCtrl().toggleGraphicsMode());
      onClick('mute-btn', () => gameCtrl().toggleMute());
      onClick('mute-help-btn', () => gameCtrl().toggleControlsLegend());
      onClick('senzu-btn', () => advCtrl() && advCtrl().useSenzu());
      onClick('journal-btn', () => advCtrl() && advCtrl().toggleJournal());
      onClick('bp-pill', () => advCtrl() && advCtrl().toggleJournal());
      onClick('radar-zoom-btn', () => worldCtrl().cycleRadarZoom());
      onClick('radar-canvas', () => worldCtrl().triggerRadarPulse());
      onClick('npc-prompt', () => (advCtrl() && advCtrl().triggerInteract) ? advCtrl().triggerInteract() : worldCtrl().triggerNpcTalk());
      onClick('story-body', () => storyCtrl().skipTypewriter());
      onClick('story-choice-a', () => storyCtrl().choose('A'));
      onClick('story-choice-b', () => storyCtrl().choose('B'));
      onClick('story-prev-btn', () => storyCtrl().stepChapter(-1));
      onClick('story-next-btn', () => storyCtrl().stepChapter(1));
      onClick('story-close-btn', () => storyCtrl().close());
      onClick('campfire-cook-btn', () => advCtrl() && advCtrl().cookFishAtCampfire());
      onClick('campfire-rest-btn', () => advCtrl() && advCtrl().restAtCampfire());
      onClick('campfire-close-btn', () => advCtrl() && advCtrl().closeCampfireMenu());
      onClick('journal-close-btn', () => advCtrl() && advCtrl().closeJournal());
      onClick('npc-dialogue-close-btn', () => advCtrl() && advCtrl().closeNpcDialogue());
      onClick('npc-talk-gift-btn', () => advCtrl() && advCtrl().claimNpcGift());
      onClick('npc-talk-story-btn', () => advCtrl() && advCtrl().openNpcSideStory());
      onClick('npc-talk-quest-btn', () => advCtrl() && advCtrl().acceptNpcQuest());
      onClick('npc-talk-ossu-btn', () => advCtrl() && advCtrl().greetNpcOssu());

      // Dragon Ball 1-7 archive slots
      document.querySelectorAll('.db-slot[data-ball-id]').forEach(slot => {
        const ballId = parseInt(slot.getAttribute('data-ball-id'), 10);
        slot.addEventListener('click', () => storyCtrl().openCollected(ballId));
      });

      // Action buttons (desktop dock + mobile touch buttons)
      const actionMap = {
        melee: () => combatCtrl().triggerMeleeAttack(),
        kame: () => combatCtrl().fireKamehameha(),
        vault: () => playerCtrl().triggerVault(),
        nimbus: () => playerCtrl().toggleNimbus(),
        dash: () => playerCtrl().triggerKiDash(),
        scan: () => worldCtrl().triggerRadarPulse()
      };
      document.querySelectorAll('[data-action]').forEach(btn => {
        const action = btn.getAttribute('data-action');
        if (!actionMap[action]) return;
        const isTouchBtn = btn.classList && btn.classList.contains('touch-btn');
        if (isTouchBtn) {
          // Instant contact trigger on mobile (prevents missed rapid taps from slight thumb slide)
          let lastPointerAt = 0;
          btn.addEventListener('pointerdown', e => {
            e.preventDefault();
            lastPointerAt = Date.now();
            global.Game.Views.AudioView.init();
            actionMap[action]();
          });
          btn.addEventListener('click', () => {
            if (Date.now() - lastPointerAt < 400) return;
            actionMap[action]();
          });
        } else {
          btn.addEventListener('click', actionMap[action]);
        }
      });

      // Shenron Wish Modal choices
      document.querySelectorAll('.wish-btn[data-wish]').forEach(btn => {
        const wish = btn.getAttribute('data-wish');
        btn.addEventListener('click', () => worldCtrl().grantWish(wish));
      });
    }
  };

  global.Game.Controllers.InputController = InputController;
})(window);
